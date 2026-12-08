import type { BuildPlannerExportState } from './useBuildPlannerExport.ts';
import { BRAVE_FILE_ACCESS_FLAG, browserKind } from '../../../sync/platform.ts';

export function BuildPlannerStats({
  preview,
  className = '',
}: {
  preview: BuildPlannerExportState['preview'];
  className?: string;
}) {
  if (!preview.ok) return null;
  const { counts, coverage, fileName, warnings } = preview.value;
  return (
    <div className={className}>
      <p className="text-[11px] text-zinc-400">
        <span className="text-zinc-200">{coverage.label}</span>
        <span className="mx-1.5 text-ink-500">·</span>
        {counts.passives} passives
        <span className="mx-1.5 text-ink-500">·</span>
        {counts.skills} skill{counts.skills === 1 ? '' : 's'}
        {counts.supports > 0 && (
          <>
            <span className="mx-1.5 text-ink-500">·</span>
            {counts.supports} support{counts.supports === 1 ? '' : 's'}
          </>
        )}
        <span className="mx-1.5 text-ink-500">·</span>
        {counts.items} gear hint{counts.items === 1 ? '' : 's'}
      </p>
      <p className="mt-1 break-all font-mono text-[10px] text-zinc-500">{fileName}</p>
      {warnings.length > 0 && (
        <p className="mt-1 text-[10px] leading-relaxed text-amber-300/80">
          {warnings.length} hint{warnings.length === 1 ? '' : 's'} skipped because the
          pinned official table has no id for {warnings.length === 1 ? 'it' : 'them'}.
        </p>
      )}
    </div>
  );
}

export function BuildPlannerStatus({ status }: { status: string | null }) {
  if (!status) return null;
  return (
    <p role="status" className="mt-2 break-words text-[11px] leading-relaxed text-zinc-400">
      {status}
    </p>
  );
}

export function FolderState({
  folder,
}: {
  folder: BuildPlannerExportState['folder'];
}) {
  if (!folder.handle) return null;
  const probeLabel =
    folder.probe === 'ok'
      ? 'read/write OK'
      : folder.probe === 'read-only'
        ? 'read only'
        : folder.probe === 'error'
          ? 'test failed'
          : folder.permission === 'granted'
            ? 'permission granted'
            : 'permission needed';
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-300">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className={`h-1.5 w-1.5 rounded-full ${
              folder.probe === 'ok'
                ? 'bg-emerald-400'
                : folder.probe === 'error'
                  ? 'bg-red-400'
                  : 'bg-amber-400'
            }`}
          />
          {folder.handle.name}
        </span>
        <span className="text-[10px] text-zinc-500">{probeLabel}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {folder.permission !== 'granted' ? (
          <button
            type="button"
            onClick={() => void folder.grant()}
            disabled={folder.busy}
            className="rounded-lg bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-gold-300 disabled:opacity-40"
          >
            Grant access
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void folder.test()}
            disabled={folder.busy}
            className="rounded border border-ink-600 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-ink-500 disabled:opacity-40"
          >
            Test access
          </button>
        )}
        <button
          type="button"
          onClick={() => void folder.choose()}
          disabled={folder.busy}
          className="rounded border border-ink-600 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-ink-500 disabled:opacity-40"
        >
          Change folder
        </button>
        <button
          type="button"
          onClick={() => void folder.forget()}
          disabled={folder.busy}
          className="text-[10px] text-zinc-500 underline underline-offset-2 hover:text-zinc-300 disabled:opacity-40"
        >
          Forget
        </button>
      </div>
    </div>
  );
}

export function ConnectFolderButton({
  folder,
  label = 'Connect BuildPlanner folder',
}: {
  folder: BuildPlannerExportState['folder'];
  label?: string;
}) {
  if (!folder.supported) return null;
  return (
    <button
      type="button"
      onClick={() => void folder.choose()}
      disabled={folder.busy}
      className="rounded-lg border border-ink-600 px-3 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200 disabled:opacity-40"
    >
      {label}
    </button>
  );
}

export function WriteButton({
  state,
  label = 'Save to BuildPlanner folder',
}: {
  state: BuildPlannerExportState;
  label?: string;
}) {
  const disabled = !state.preview.ok || state.folder.busy;
  return (
    <button
      type="button"
      onClick={() => void state.write()}
      disabled={disabled}
      className="rounded-lg bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-gold-300 disabled:opacity-40"
    >
      {state.changedSinceWrite ? 'Update in folder' : label}
    </button>
  );
}

export function BrowserFolderNotice() {
  const browser = browserKind();
  return (
    <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
      {browser === 'brave' ? (
        <p>
          Brave disables folder writing by default. Open{' '}
          <code className="break-all rounded bg-ink-900 px-1">
            {BRAVE_FILE_ACCESS_FLAG}
          </code>{' '}
          and enable File System Access API, then reload. Download still works.
        </p>
      ) : browser === 'firefox' || browser === 'safari' ? (
        <p>
          This browser cannot write to a folder. Use Chrome, Chromium or Edge
          for folder sync, or download the file and copy it into the BuildPlanner
          folder yourself.
        </p>
      ) : (
        <p>
          Folder writing is unavailable here. Download the file and copy it into
          the BuildPlanner folder, or use Chrome, Chromium or Edge.
        </p>
      )}
    </div>
  );
}
