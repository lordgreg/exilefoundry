import { useEffect, useRef, type ReactNode } from 'react';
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
  downloadLabel,
  onDownload,
  downloadDisabled = false,
  writeLabel,
  onWrite,
  writeDisabled = false,
  permissionHint,
  extraActions,
  footerActions,
  statusActionsOnly = false,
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
  downloadLabel: string;
  onDownload: (fileName: string) => void;
  downloadDisabled?: boolean;
  writeLabel?: string;
  onWrite?: (fileName: string) => void;
  writeDisabled?: boolean;
  permissionHint?: string;
  extraActions?: ReactNode;
  footerActions?: ReactNode;
  /** Guide rows write automatically; their status actions handle conflicts. */
  statusActionsOnly?: boolean;
  className?: string;
  compact?: boolean;
  children?: ReactNode;
}) {
  const currentFile = folder.files?.find(
    (file) => file.name.toLowerCase() === fileName.toLowerCase(),
  );
  const connected = folder.supported && folder.handle !== null;
  const optionsRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!compact || !connected) return;
    const dismissOutside = (event: PointerEvent) => {
      const options = optionsRef.current;
      if (options?.open && !options.contains(event.target as Node)) options.open = false;
    };
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [compact, connected]);
  const needsAccess = connected && folder.permission !== 'granted';
  // Choosing or granting a directory already runs a probe. Retry only when
  // access needs attention; an unchanged restored folder can have no probe.
  const failedProbe = folder.probe === 'read-only' || folder.probe === 'error';
  const testNeeded = connected && (needsAccess || failedProbe);
  const prominent = 'rounded-lg bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-gold-300 disabled:opacity-40';
  const secondary = 'rounded-lg border border-ink-600 px-3 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200 disabled:opacity-40';

  const compactSecondary = 'inline-flex items-center gap-1.5 rounded border border-ink-600 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200 disabled:opacity-40';

  const download = (primary: boolean) => (
    <button type="button" onClick={() => onDownload(fileName)} disabled={downloadDisabled}
      className={compact ? compactSecondary : primary ? prominent : secondary}>
      {downloadLabel}
    </button>
  );
  const save = !statusActionsOnly && onWrite && (folder.handle || (compact && folder.supported)) && (
    <button type="button" onClick={() => onWrite(fileName)}
      disabled={folder.busy || writeDisabled || (compact && (!folder.handle || folder.permission !== 'granted'))}
      className={secondary}>
      {writeLabel}
    </button>
  );

  if (compact) return (
    <div className={`min-w-0 ${className}`}>
      <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
        <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass(folder)}`} />
        <span>{title}: <span className="break-all text-zinc-300">{folder.handle?.name ?? (folder.supported ? 'Not connected' : 'Download only')}</span></span>
        {connected && <span className="text-[10px] text-zinc-500">· {connectionLabel(folder)}</span>}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {folder.supported && !folder.handle && (
          <button type="button" onClick={() => void folder.choose()} disabled={folder.busy} className={prominent}>
            Choose folder
          </button>
        )}
        {needsAccess && (
          <button type="button" onClick={() => void folder.grant()} disabled={folder.busy} className={prominent}>
            Grant access
          </button>
        )}
        {save}
        <div className="ml-auto flex max-w-full shrink-0 items-center justify-end gap-2">
          {download(false)}
          {connected && (
            <details ref={optionsRef} className="relative shrink-0"
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector('summary')?.focus();
                }
              }}>
              <summary aria-label={`${title} options`}
                className="ml-auto w-fit cursor-pointer list-none rounded border border-ink-600 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 [&::-webkit-details-marker]:hidden">
                Options <span aria-hidden>▾</span>
              </summary>
              <div className="absolute right-0 top-full z-30 mt-1 flex w-max min-w-[10rem] max-w-[calc(100vw-2.5rem)] flex-col gap-1 rounded-lg border border-ink-600 bg-ink-900 p-1.5 text-xs shadow-xl
                [&_button]:break-words [&_button]:text-left [&_button]:whitespace-normal"
                onClick={(event) => {
                  if (!(event.target instanceof Element) || !event.target.closest('button:not(:disabled)')) return;
                  const disclosure = event.currentTarget.closest('details');
                  if (disclosure) {
                    disclosure.open = false;
                    disclosure.querySelector('summary')?.focus();
                  }
                }}>
                <button type="button" onClick={() => void folder.choose()} disabled={folder.busy}
                  className="rounded px-2 py-1.5 text-zinc-200 hover:bg-ink-800 disabled:opacity-40">Change folder</button>
                {testNeeded && (
                  <button type="button" onClick={() => void folder.test()} disabled={folder.busy}
                    className="rounded px-2 py-1.5 text-zinc-200 hover:bg-ink-800 disabled:opacity-40">Test access</button>
                )}
                <button type="button" onClick={() => void folder.forget()} disabled={folder.busy}
                  className="rounded px-2 py-1.5 text-zinc-300 hover:bg-ink-800 disabled:opacity-40">Forget</button>
                {extraActions}
              </div>
            </details>
          )}
        </div>
      </div>
      {!folder.supported && (
        <details className="mt-1 text-[11px] text-zinc-400">
          <summary className="cursor-pointer">Why folder sync is unavailable</summary>
          <BrowserFolderNotice folderLabel={title.toLowerCase()} />
        </details>
      )}
      {connected && folder.permission === 'granted' && (folder.probe === 'read-only' || folder.probe === 'error') && (
        <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
          <p>{permissionHint ?? writeHint(folder.platform)}</p>
          {folder.platform !== 'windows' && (
            <button type="button" onClick={() => void copyText(LINUX_WRITE_COMMAND)}
              className="mt-1 text-[10px] underline underline-offset-2">Copy Linux command</button>
          )}
        </div>
      )}
      {folder.status && folder.handle && (needsAccess || failedProbe) && (
        <p role="status" className={`mt-2 break-words text-[11px] leading-relaxed ${folder.probe === 'error' ? 'text-red-300' : 'text-zinc-400'}`}>
          {folder.status}
        </p>
      )}
      {footerActions && <div className="mt-2 flex flex-wrap items-center gap-2">{footerActions}</div>}
      {children}
    </div>
  );

  return (
    <div className={className}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-400">{title}</h3>
          <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
            {platformLabel(folder.platform)} · {browserLabel()} ·{' '}
            {folder.supported ? 'folder writing available' : 'download only'}
          </p>
        </div>
        <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2 pr-1">
          {folder.supported && (
            <button type="button" onClick={() => void folder.choose()} disabled={folder.busy}
              className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 disabled:opacity-40">
              {folder.handle ? 'Change folder' : 'Choose folder'}
            </button>
          )}
          {needsAccess && (
            <button type="button" onClick={() => void folder.grant()} disabled={folder.busy}
              className="rounded border border-gold-400/50 px-2 py-1 text-[11px] text-gold-300 disabled:opacity-40">
              Grant access
            </button>
          )}
          {testNeeded && (
            <button type="button" onClick={() => void folder.test()} disabled={folder.busy}
              className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 disabled:opacity-40">
              Test access
            </button>
          )}
          {connected && (
            <button type="button" onClick={() => void folder.forget()} disabled={folder.busy}
              className="text-[10px] text-zinc-500 underline underline-offset-2 hover:text-zinc-300 disabled:opacity-40">
              Forget
            </button>
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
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
      </div>
      <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
        The browser hides the full path. Pick the folder the game reads; the
        folder name above is what the browser exposes.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
        <span className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">
          Current file
        </span>
        <code className="min-w-0 break-all font-mono text-zinc-300">{fileName}</code>
        {connected && folder.permission === 'granted' && (
          <span className={currentFile
            ? 'rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-300'
            : 'rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300'}
          >
            {currentFile ? 'in folder' : 'not in folder'}
          </span>
        )}
      </div>
      {!folder.supported && <BrowserFolderNotice folderLabel={title.toLowerCase()} />}
      {folder.handle && folder.permission === 'granted' && failedProbe && (
        <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
          <p>{permissionHint ?? writeHint(folder.platform)}</p>
          {folder.platform !== 'windows' && (
            <button type="button" onClick={() => void copyText(LINUX_WRITE_COMMAND)}
              className="mt-1 text-[10px] underline underline-offset-2">Copy Linux command</button>
          )}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {download(true)}
        {save}
        {extraActions}
      </div>
      {footerActions && <div className="mt-2 flex flex-wrap items-center gap-2">{footerActions}</div>}
      {children}
      {folder.status && (
        <p role="status" className={`mt-2 break-words text-[11px] leading-relaxed ${folder.probe === 'error' ? 'text-red-300' : 'text-zinc-400'}`}>
          {folder.status}
        </p>
      )}
    </div>
  );
}
