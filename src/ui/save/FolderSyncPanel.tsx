import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { slugify } from '../../core/filter/name.ts';
import {
  BRAVE_FILE_ACCESS_FLAG,
  LINUX_WRITE_COMMAND,
  browserKind,
  writeHint,
  type Platform,
} from '../../sync/platform.ts';
import type { WriteProbe } from '../../sync/file-system.ts';
import { copyText } from '../download.ts';

/** `2026-12-12 14:05` in the reader's local calendar and timezone. */
export function savedDateTime(value: number | string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return typeof value === 'string' ? value.slice(0, 10) : '—';
  }
  const pad = (part: number) => `${part}`.padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Enough file metadata for the last-saved timestamp. */
export interface SavedFileInfo {
  name: string;
  modified: number;
}

/** The folder state both filter pages and the Build Planner already expose. */
export interface FolderSyncState {
  supported: boolean;
  platform: Platform;
  handle: FileSystemDirectoryHandle | null;
  permission: PermissionState | 'unknown';
  probe: WriteProbe | null;
  status: string | null;
  busy: boolean;
  /** The listed files, when this folder exposes them. */
  files?: readonly SavedFileInfo[];
  choose: () => Promise<void>;
  grant: () => Promise<void>;
  test: () => Promise<void>;
  forget: () => Promise<void>;
}

function platformLabel(platform: Platform): string {
  if (platform === 'windows') return 'Windows';
  if (platform === 'linux') return 'Linux (Steam/Proton likely)';
  if (platform === 'mac') return 'macOS';
  return 'OS unknown';
}

function browserLabel(): string {
  const browser = browserKind();
  if (browser === 'brave') return 'Brave';
  if (browser === 'chromium') return 'Chromium';
  if (browser === 'firefox') return 'Firefox';
  if (browser === 'safari') return 'Safari/WebKit';
  return 'Unknown browser';
}

function connectionLabel(folder: FolderSyncState): string {
  if (!folder.supported) return 'download only';
  if (!folder.handle) return 'not connected';
  if (folder.permission !== 'granted') return 'permission needed';
  if (folder.probe === 'read-only') return 'read only';
  if (folder.probe === 'error') return 'test failed';
  if (folder.probe === 'ok') return 'read/write OK';
  return 'permission granted';
}

function dotClass(folder: FolderSyncState): string {
  if (!folder.supported || !folder.handle) return 'bg-zinc-500';
  if (folder.permission !== 'granted' || folder.probe === 'error') {
    return 'bg-red-400';
  }
  if (folder.probe === 'read-only') return 'bg-amber-400';
  return 'bg-emerald-400';
}

function stripAffixes(name: string, prefix: string, suffix: string): string {
  if (name.startsWith(prefix) && name.endsWith(suffix)) {
    return name.slice(prefix.length, name.length - suffix.length);
  }
  return name;
}

function BrowserFolderNotice({ folderLabel }: { folderLabel: string }) {
  const browser = browserKind();
  return (
    <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
      {browser === 'brave' && (
        <>
          <p>
            Brave disables folder writing by default. Open{' '}
            <code className="break-all rounded bg-ink-900 px-1">
              {BRAVE_FILE_ACCESS_FLAG}
            </code>
            , set <strong>File System Access API</strong> to <strong>Enabled</strong>,
            relaunch Brave, then reload this page.
          </p>
          <div className="mt-1 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void copyText(BRAVE_FILE_ACCESS_FLAG)}
              className="text-[10px] underline underline-offset-2"
            >
              Copy brave:// flag
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="text-[10px] underline underline-offset-2"
            >
              Reload after enabling
            </button>
          </div>
        </>
      )}
      {browser === 'chromium' && (
        <p>
          This Chromium browser should support folder writing, but the API is
          missing. Check that the site is on HTTPS and that an extension or
          enterprise policy is not blocking it. Chrome, Chromium and Edge
          support folder writing by default.
        </p>
      )}
      {(browser === 'firefox' || browser === 'safari') && (
        <p>
          This browser does not implement the File System Access API. Use
          Chrome, Chromium or Edge for folder writing, or download the file and
          copy it into the {folderLabel} yourself.
        </p>
      )}
      {browser === 'unknown' && (
        <>
          <p>
            This browser cannot write to folders. Brave needs{' '}
            <code className="break-all rounded bg-ink-900 px-1">
              {BRAVE_FILE_ACCESS_FLAG}
            </code>
            ; Chrome, Chromium and Edge support it by default; Firefox and
            Safari do not. Download the file and copy it into the {folderLabel}{' '}
            yourself.
          </p>
          <div className="mt-1 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void copyText(BRAVE_FILE_ACCESS_FLAG)}
              className="text-[10px] underline underline-offset-2"
            >
              Copy brave:// flag
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="text-[10px] underline underline-offset-2"
            >
              Reload after enabling
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * The folder connection, filename and download/write controls shared by the
 * filter builder and the PoE 2 Build Planner. It renders state and calls
 * callbacks only; each page keeps its own write, validation and sync logic.
 */
export default function FolderSyncPanel({
  title,
  folder,
  fileName,
  autoFileName,
  fileNamePrefix,
  fileNameSuffix,
  onFileNameChange,
  downloadLabel,
  onDownload,
  downloadDisabled = false,
  writeLabel,
  onWrite,
  writeDisabled = false,
  permissionHint,
  extraActions,
  className = '',
  compact = false,
  children,
}: {
  title: string;
  folder: FolderSyncState;
  fileName: string;
  autoFileName: string;
  fileNamePrefix: string;
  fileNameSuffix: string;
  onFileNameChange?: (name: string | null) => void;
  downloadLabel: string;
  onDownload: (fileName: string) => void;
  downloadDisabled?: boolean;
  writeLabel?: string;
  onWrite?: (fileName: string) => void;
  writeDisabled?: boolean;
  permissionHint?: string;
  extraActions?: ReactNode;
  className?: string;
  compact?: boolean;
  children?: ReactNode;
}) {
  const autoLabel = stripAffixes(autoFileName, fileNamePrefix, fileNameSuffix);
  const initialLabel = stripAffixes(fileName, fileNamePrefix, fileNameSuffix);
  const [draft, setDraft] = useState(initialLabel);
  const lastFileName = useRef(fileName);
  const currentFile = folder.files?.find(
    (file) => file.name.toLowerCase() === fileName.toLowerCase(),
  );

  const draftSlug = slugify(draft);
  const resolved = draftSlug
    ? `${fileNamePrefix}${draftSlug}${fileNameSuffix}`
    : autoFileName;

  useEffect(() => {
    if (lastFileName.current === fileName) return;
    lastFileName.current = fileName;
    setDraft(stripAffixes(fileName, fileNamePrefix, fileNameSuffix));
  }, [fileName, fileNamePrefix, fileNameSuffix]);

  const change = (value: string) => {
    setDraft(value);
  };

  const commit = () => {
    const slug = slugify(draft);
    if (!slug) {
      setDraft('');
      onFileNameChange?.(null);
      return;
    }
    setDraft(slug);
    const next = `${fileNamePrefix}${slug}${fileNameSuffix}`;
    onFileNameChange?.(next === autoFileName ? null : next);
  };

  const fileNameEditor = onFileNameChange && (
        <div className="mt-3">
          <label
            htmlFor="folder-sync-file-name"
            className="text-[10px] uppercase tracking-wide text-zinc-500"
          >
            File name
          </label>
          <div className="mt-1 flex min-w-0 items-center gap-1 rounded border border-ink-600 bg-ink-900/60 px-2 py-1 focus-within:border-ink-500">
            <span className="shrink-0 font-mono text-[10px] text-zinc-500">
              {fileNamePrefix}
            </span>
            <input
              id="folder-sync-file-name"
              type="text"
              value={draft}
              placeholder={autoLabel}
              onChange={(event) => change(event.target.value)}
              onBlur={commit}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  commit();
                  event.currentTarget.blur();
                }
              }}
              spellCheck={false}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent font-mono text-[11px] text-zinc-200 outline-none placeholder:text-zinc-600"
            />
            <span className="shrink-0 font-mono text-[10px] text-zinc-500">
              {fileNameSuffix}
            </span>
            <button
              type="button"
              onClick={() => {
                setDraft('');
                onFileNameChange(null);
              }}
              className="shrink-0 rounded border border-ink-600 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-zinc-400 hover:text-zinc-200"
            >
              Auto
            </button>
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
            Lowercase letters, digits and hyphens. Leave empty to use the
            generated name.
          </p>
        </div>
  );

  return (
    <div className={compact ? `flex flex-col ${className}` : className}>
      <div className={compact ? "order-2 mt-2 flex flex-wrap items-center gap-x-3 gap-y-2" : "flex flex-wrap items-start justify-between gap-x-3 gap-y-2"}>
        <div className="min-w-0">
          {compact ? <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
            <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass(folder)}`} />
            <span>{title}: <span className="break-all text-zinc-300">{folder.handle?.name ?? 'Not connected'}</span></span>
            {folder.handle && <span className="text-[10px] text-zinc-500">· {connectionLabel(folder)}</span>}
          </p> : <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-400">{title}</h3>}
          {!compact && <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
            {platformLabel(folder.platform)} · {browserLabel()} ·{' '}
            {folder.supported ? 'folder writing available' : 'download only'}
          </p>}
        </div>
        <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2 pr-1">
          {folder.supported && (
            <button
              type="button"
              onClick={() => void folder.choose()}
              disabled={folder.busy}
              className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 disabled:opacity-40"
            >
              {folder.handle ? 'Change folder' : 'Choose folder'}
            </button>
          )}
          {folder.supported &&
            folder.handle &&
            folder.permission !== 'granted' && (
              <button
                type="button"
                onClick={() => void folder.grant()}
                disabled={folder.busy}
                className="rounded border border-gold-400/50 px-2 py-1 text-[11px] text-gold-300 disabled:opacity-40"
              >
                Grant access
              </button>
            )}
          {folder.supported && folder.handle && folder.permission === 'granted' && (
            <button
              type="button"
              onClick={() => void folder.test()}
              disabled={folder.busy}
              className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 disabled:opacity-40"
            >
              Test access
            </button>
          )}
          {folder.supported && folder.handle && (
            <button
              type="button"
              onClick={() => void folder.forget()}
              disabled={folder.busy}
              className="text-[10px] text-zinc-500 underline underline-offset-2 hover:text-zinc-300 disabled:opacity-40"
            >
              Forget
            </button>
          )}
        </div>
      </div>

      {!compact && <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass(folder)}`} />
          <span className="min-w-0 break-all text-[11px] text-zinc-300">
            {folder.handle ? folder.handle.name : 'No folder selected'}
          </span>
        </span>
        <span className="text-[10px] text-zinc-500">{connectionLabel(folder)}</span>
        {currentFile && (
          <span className="text-[10px] text-zinc-400">
            Last saved {savedDateTime(currentFile.modified)}
          </span>
        )}
      </div>}
      {!compact && <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
        The browser hides the full path. Pick the folder the game reads; the
        folder name above is what the browser exposes.
      </p>}

      {!folder.supported && (compact ? <details className="order-3 mt-1 text-[11px] text-zinc-400"><summary className="cursor-pointer">Why folder sync is unavailable</summary><BrowserFolderNotice folderLabel={title.toLowerCase()} /></details> : <BrowserFolderNotice folderLabel={title.toLowerCase()} />)}

      {folder.handle &&
        folder.permission === 'granted' &&
        folder.probe !== 'ok' && (!compact || folder.probe === 'read-only' || folder.probe === 'error') && (
          <div className="order-3 mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
            <p>{permissionHint ?? writeHint(folder.platform)}</p>
            {folder.platform !== 'windows' && (
              <button
                type="button"
                onClick={() => void copyText(LINUX_WRITE_COMMAND)}
                className="mt-1 text-[10px] underline underline-offset-2"
              >
                Copy Linux command
              </button>
            )}
          </div>
        )}

      {onFileNameChange && (compact ? <details className="order-3 mt-1 text-[11px] text-zinc-400"><summary className="cursor-pointer">Rename file</summary>{fileNameEditor}</details> : fileNameEditor)}

      <div className={compact ? "order-1 flex flex-wrap gap-2" : "mt-3 flex flex-wrap gap-2"}>
        <button
          type="button"
          onClick={() => onDownload(resolved)}
          disabled={downloadDisabled}
          className="rounded-lg bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-gold-300 disabled:opacity-40"
        >
          {downloadLabel}
        </button>
        {onWrite && (folder.handle || (compact && folder.supported)) && (
          <button
            type="button"
            onClick={() => onWrite(resolved)}
            disabled={folder.busy || writeDisabled || (compact && (!folder.handle || folder.permission !== 'granted'))}
            className="rounded-lg border border-ink-600 px-3 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200 disabled:opacity-40"
          >
            {writeLabel}
          </button>
        )}
        {extraActions}
      </div>

      {children}

      {folder.status && (!compact || folder.handle) && (
        <p
          role="status"
          className={`order-3 mt-2 break-words text-[11px] leading-relaxed ${
            folder.probe === 'error' ? 'text-red-300' : 'text-zinc-400'
          }`}
        >
          {folder.status}
        </p>
      )}
    </div>
  );
}
