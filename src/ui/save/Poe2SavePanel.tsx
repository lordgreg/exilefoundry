import { useState } from 'react';
import type { ReactNode } from 'react';
import { SITE_NAME } from '../../core/site.ts';
import {
  BRAVE_FILE_ACCESS_FLAG,
  browserKind,
  poe2FilterPathHint,
} from '../../sync/platform.ts';
import {
  ensurePermission,
  parseFilterHeader,
  readFilterText,
  type FilterFileInfo,
} from '../../sync/fileSystem.ts';
import {
  foreignPoe2Target,
  poe2OwnedFiles,
  poe2CleanupCandidates,
  poe2PermissionHint,
  validatePoe2ArtifactOwnership,
  type ValidatedPoe2Artifact,
} from '../../sync/poe2File.ts';
import { copyText, downloadFilter } from '../download.ts';
import type { Poe2FiltersFolder } from './usePoe2FiltersFolder.ts';
import { SaveBuildPanelShell } from './SaveBuildPanelShell.tsx';
import {
  encodePoe2CandidateHash,
  type Poe2CatalogueIds,
  type Poe2CandidateState,
} from '../poe2/candidateState.ts';
import { parsePoe2FilterMetadata } from '../poe2/filterMetadata.ts';

export interface Poe2SavePanelProps {
  /** Produced by the PoE 2 compiler once it has validated the artifact. */
  artifact: ValidatedPoe2Artifact | null;
  dirty?: boolean;
  /** Explains why no validated artifact exists yet. */
  unavailableNote?: string;
  /** Called after a successful folder write. */
  onWritten?: () => void;
  folder: Poe2FiltersFolder;
  catalogueIds: Poe2CatalogueIds;
  onLoadFile?: (
    file: FilterFileInfo,
    state: Poe2CandidateState,
    rules: readonly Record<string, unknown>[],
  ) => void | boolean;
  children?: ReactNode;
}

export function downloadValidatedPoe2Artifact(
  artifact: ValidatedPoe2Artifact,
): { ok: boolean; message: string } {
  const checked = validatePoe2ArtifactOwnership({
    compiled: artifact.compiled,
    game: artifact.game,
    fileName: artifact.fileName,
    text: artifact.text,
    appVersion: artifact.appVersion,
    presetVersion: artifact.presetVersion,
    formatVersion: artifact.formatVersion,
  });
  if (!checked.ok) {
    return {
      ok: false,
      message: `Refused to download ${artifact.fileName}: file validation failed (${checked.reason}).`,
    };
  }
  downloadFilter(checked.artifact.fileName, checked.artifact.text);
  return { ok: true, message: `Downloaded ${checked.artifact.fileName}.` };
}

/**
 * PoE 2 file controls. Download and write accept only a validated artifact;
 * the folder is restored from PoE 2's own storage key, and the browser never
 * claims to know that the chosen folder is the game's own directory.
 */
export default function Poe2SavePanel({
  artifact,
  dirty = false,
  unavailableNote,
  onWritten,
  folder,
  catalogueIds,
  onLoadFile,
  children,
}: Poe2SavePanelProps) {
  const [status, setStatus] = useState<string | null>(null);
  const browser = browserKind();
  const conflict = artifact
    ? foreignPoe2Target(folder.files, artifact.fileName)
    : null;
  const cleanup = poe2CleanupCandidates(folder.files, artifact?.fileName);

  const connection = !folder.supported
    ? 'download only'
    : !folder.handle
      ? 'no folder connected'
      : folder.permission !== 'granted'
        ? `${folder.handle.name} - permission needed`
        : folder.probe === 'read-only'
          ? `${folder.handle.name} - read only`
          : folder.probe === 'error'
            ? `${folder.handle.name} - access failed`
            : folder.probe === 'ok'
              ? `${folder.handle.name} - read/write`
              : folder.handle.name;

  const write = async () => {
    if (!artifact) return;
    const result = await folder.write(artifact);
    setStatus(result.message);
    if (result.ok) onWritten?.();
  };

  const remove = async (name: string) => {
    if (
      !window.confirm(
        `Remove ${name} and its ${SITE_NAME} .bak copy? PoE 1 filters and files ${SITE_NAME} did not write are not touched.`,
      )
    ) {
      return;
    }
    await folder.remove([name]);
  };

  const loadFile = async (file: FilterFileInfo) => {
    if (!folder.handle || !onLoadFile || !poe2OwnedFiles([file]).length) return;
    try {
      const permission = await ensurePermission(folder.handle, false);
      if (permission !== 'granted') {
        setStatus(`Grant read access to restore ${file.name}.`);
        return;
      }
      const text = await readFilterText(folder.handle, file.name);
      if (!text) {
        setStatus(`${file.name} is no longer in this folder. Test access to refresh the list.`);
        return;
      }
      const header = parseFilterHeader(text);
      if (
        header.game !== 'poe2' ||
        header.ambiguous ||
        header.selection !== file.selection
      ) {
        setStatus(`Refused to restore ${file.name}: its PoE 2 ownership or selection header is invalid.`);
        return;
      }
      const metadata = parsePoe2FilterMetadata(text, catalogueIds);
      if (
        !metadata ||
        encodePoe2CandidateHash(metadata.state).slice(1) !== header.selection
      ) {
        setStatus(`${file.name} is an older filter without validated restore metadata. Import its v2 share code instead.`);
        return;
      }
      if (onLoadFile(file, metadata.state, metadata.rules) === false) {
        setStatus(`Restore of ${file.name} was cancelled.`);
        return;
      }
      setStatus(`Restored ${file.name} into the PoE 2 candidate builder.`);
    } catch {
      setStatus(`Could not read ${file.name}. Check folder permission and try again.`);
    }
  };

  return (
    <SaveBuildPanelShell dirty={dirty}>

      {children}

      <div className="mt-4 border-t border-ink-700 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-600">
            Filters folder
          </h3>
          <span className="rounded-full border border-ink-600 px-2 py-0.5 text-[10px] text-zinc-600">
            {connection}
          </span>
        </div>
      <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
        The folder Path of Exile 2 reads for{' '}
        <code className="rounded bg-ink-900 px-1 text-zinc-300">.filter</code>{' '}
        files. The browser learns only the folder name, not its full path, so
        use the game&apos;s Open Folder button to confirm the real location.
      </p>
      <p className="mt-1 break-words text-[11px] leading-relaxed text-zinc-500">
        {poe2FilterPathHint(folder.platform)}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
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
              {folder.permission === 'denied'
                ? 'Retry permission'
                : 'Grant access'}
            </button>
          )}
        {folder.supported && folder.handle && (
          <>
            <button
              type="button"
              onClick={() => void folder.test()}
              disabled={folder.busy}
              className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 disabled:opacity-40"
            >
              Test access
            </button>
            <button
              type="button"
              onClick={() => void folder.forget()}
              disabled={folder.busy}
              className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-500 disabled:opacity-40"
            >
              Forget
            </button>
          </>
        )}
      </div>

      {!folder.supported && (
        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
          <p>
            Folder writing needs Chrome, Chromium or Edge. You can still
            download the <code className="rounded bg-ink-900 px-1">.filter</code>{' '}
            file and copy it into the game&apos;s folder.
          </p>
          {browser === 'brave' && (
            <div className="mt-1 flex flex-wrap gap-3">
              <p>
                Brave needs{' '}
                <code className="break-all rounded bg-ink-900 px-1">
                  {BRAVE_FILE_ACCESS_FLAG}
                </code>{' '}
                enabled, then a reload.
              </p>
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
                Reload
              </button>
            </div>
          )}
        </div>
      )}

      {folder.handle &&
        folder.permission === 'granted' &&
        folder.probe !== null &&
        folder.probe !== 'ok' && (
          <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
            {poe2PermissionHint(folder.platform)}
          </p>
        )}

      <div className="mt-4 border-t border-ink-700 pt-3">
        {artifact ? (
          <>
            <p className="text-[11px] text-zinc-500">
              Generated file:{' '}
              <span className="break-all text-zinc-300">
                {artifact.fileName}
              </span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void write()}
                disabled={!folder.handle || folder.busy}
                className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 disabled:opacity-40"
              >
                {folder.busy ? 'Writing…' : 'Write to folder'}
              </button>
            </div>
            {conflict && (
              <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
                {conflict.name} already exists and was not written by {SITE_NAME}{' '}
                for Path of Exile 2. It will not be overwritten. Rename or move
                it first.
              </p>
            )}
          </>
        ) : (
          <p className="text-[11px] leading-relaxed text-zinc-500">
            {unavailableNote ??
              'No validated Path of Exile 2 filter is available yet. Download and folder writing stay disabled until the compiler validates one.'}
          </p>
        )}
      </div>

      {folder.handle && (
        <div className="mt-4 border-t border-ink-700 pt-3">
          <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-600">
            Restore a filter from this folder
          </h3>
          {folder.files.filter((file) => file.game === 'poe2').length === 0 ? (
            <p className="mt-1 text-[11px] text-zinc-500">No PoE 2 filters found.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {folder.files.filter((file) => file.game === 'poe2').map((file) => {
                const owned = poe2OwnedFiles([file]).length > 0;
                return (
                  <li
                    key={`restore:${file.name}`}
                    className="flex flex-wrap items-center gap-2 rounded border border-ink-700 bg-ink-900/50 px-2 py-1.5 text-[11px]"
                  >
                    <span className="min-w-0 flex-1 truncate text-zinc-300">{file.name}</span>
                    {owned && file.selection ? (
                      <button
                        type="button"
                        onClick={() => void loadFile(file)}
                        disabled={folder.busy}
                        className="rounded border border-ink-600 px-2 py-0.5 text-zinc-300 disabled:opacity-40"
                      >
                        Restore
                      </button>
                    ) : (
                      <span className="text-zinc-600">
                        {owned ? 'no restore metadata' : 'not written by ExileFoundry'}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-600">
            PoE 2 filters in this folder
          </h3>
          {cleanup.length === 0 ? (
            <p className="mt-1 text-[11px] text-zinc-500">
              No other PoE 2 filters written by {SITE_NAME}.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {cleanup.map((file) => (
                <li
                  key={file.name}
                  className="flex flex-wrap items-center gap-2 rounded border border-ink-700 bg-ink-900/50 px-2 py-1.5 text-xs"
                >
                  <span className="min-w-0 flex-1 truncate text-zinc-300">
                    {file.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => void remove(file.name)}
                    disabled={folder.busy}
                    className="rounded border border-ink-600 px-2 py-0.5 text-red-300 disabled:opacity-40"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-[10px] text-zinc-600">
            Only files {SITE_NAME} wrote for Path of Exile 2 are listed. PoE 1
            filters and foreign files are left alone.
          </p>
        </div>
      )}

      </div>
      {folder.status && (
        <p className="mt-3 text-xs text-zinc-400">{folder.status}</p>
      )}
      {status && <p className="mt-1 text-xs text-zinc-400">{status}</p>}
    </SaveBuildPanelShell>
  );
}
