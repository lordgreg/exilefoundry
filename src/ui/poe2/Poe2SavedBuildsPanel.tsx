import type { Poe2SavedBuild } from './savedBuilds.ts';
import { SaveBuildFields } from '../save/SaveBuildFields.tsx';

export function Poe2SavedBuildsPanel({
  name,
  onNameChange,
  onSave,
  fileName,
  busy = false,
}: {
  name: string;
  onNameChange: (value: string) => void;
  onSave: () => void;
  fileName: string;
  busy?: boolean;
}) {
  return (
    <>
      <SaveBuildFields
        name={name}
        placeholder="Filter name (auto)"
        onNameChange={onNameChange}
        onSave={onSave}
        busy={busy}
        buttonLabel="Save build"
        description="Saves this selection and its My rules in PoE 2 storage."
        fileName={fileName}
      />
    </>
  );
}

export function Poe2SavedBuildList({
  builds,
  onLoad,
  onDelete,
}: {
  builds: readonly Poe2SavedBuild[];
  onLoad: (build: Poe2SavedBuild) => void;
  onDelete: (build: Poe2SavedBuild) => void;
}) {
  return (
      <details className="mt-3 border-t border-ink-700 pt-3">
        <summary className="cursor-pointer text-[11px] text-zinc-400">
          Restore a saved build ({builds.length})
        </summary>
      {builds.length === 0 ? (
        <p className="mt-2 text-xs text-zinc-600">No saved PoE 2 configurations.</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {builds.map((build) => (
            <li
              key={build.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-ink-700 bg-ink-900/40 px-2 py-1.5"
            >
              <div className="min-w-0">
                <p className="truncate text-xs text-zinc-200">{build.name}</p>
                <p className="text-[10px] text-zinc-600">
                  {build.updatedAt ?? build.createdAt}
                  {build.problem ? ` - ${build.problem}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => onLoad(build)}
                  disabled={build.state === null}
                  className="rounded border border-ink-600 px-2 py-1 text-[10px] text-zinc-300 transition-colors hover:border-ink-500 disabled:opacity-40"
                >
                  Load
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(build)}
                  className="rounded border border-ink-600 px-2 py-1 text-[10px] text-zinc-400 transition-colors hover:border-ink-500"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      </details>
  );
}
