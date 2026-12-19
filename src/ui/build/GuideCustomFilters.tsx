import type { FilterFileInfo } from '../../sync/file-system.ts';
import { isOwnedFilterFile, sameFileName } from '../../sync/file-system.ts';
import { StoredFileBadge } from '../filter/FilterSelectionControls.tsx';
import { describeGuideCustomFilter, type GuideCustomFilter } from './custom-filters.ts';

function IconSpark({ className = 'size-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path d="M8 1.5l1.35 4.15L13.5 7 9.35 8.35 8 12.5 6.65 8.35 2.5 7l4.15-1.35L8 1.5z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M12.5 10.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4z" fill="currentColor" />
    </svg>
  );
}

interface Props {
  game: 'poe1' | 'poe2';
  buildName: string;
  filters: readonly GuideCustomFilter[];
  advancedHref: string;
  folder: {
    handle: FileSystemDirectoryHandle | null;
    permission: PermissionState | 'unknown';
    files: readonly FilterFileInfo[];
    busy: boolean;
  };
  onDownload: (filter: GuideCustomFilter) => void;
  onSave: (filter: GuideCustomFilter) => void;
}

export default function GuideCustomFilters({
  game,
  buildName,
  filters,
  advancedHref,
  folder,
  onDownload,
  onSave,
}: Props) {
  if (filters.length === 0) return null;
  const canSave = Boolean(folder.handle) && folder.permission === 'granted' && !folder.busy;
  const isSavedLocally = (filter: GuideCustomFilter) =>
    folder.permission === 'granted' &&
    folder.files.some(
      (file) =>
        sameFileName(file.name, filter.fileName) &&
        isOwnedFilterFile(file, game) &&
        file.selection === filter.selection,
    );
  const countLabel = `${filters.length} ${filters.length === 1 ? 'origin' : 'origins'}`;

  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-gold-400/30 bg-gold-400/[0.04]">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-ink-700/80 px-3 py-2.5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-gold-100">
            <IconSpark /> Custom filters from {buildName}
          </p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-zinc-400">
            {game === 'poe1'
              ? "My rules follow the build; saved builds keep their own phase and strictness."
              : 'Saved builds keep their own phase, strictness and My rules.'}
          </p>
        </div>
        <span className="rounded-full border border-gold-400/40 bg-gold-400/10 px-2 py-0.5 text-[10px] text-gold-200">
          {countLabel}
        </span>
      </div>
      <ul aria-label={`Custom filters from ${buildName}`} className="divide-y divide-ink-700/80">
        {filters.map((filter) => {
          const savedLocally = isSavedLocally(filter);
          return (
            <li key={filter.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 px-3 py-2.5">
              <div className="min-w-0 w-full sm:w-auto sm:flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-medium text-white">{filter.title}</span>
                  <span
                    className={
                      filter.source === 'live'
                        ? 'rounded-full border border-gold-400/50 bg-gold-400/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-gold-200'
                        : 'rounded-full border border-ink-600 bg-ink-800/60 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-zinc-300'
                    }
                  >
                    {filter.source === 'live' ? 'Live' : 'Saved build'}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-400">{describeGuideCustomFilter(filter)}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px]">
                  <span className={`break-all font-mono ${savedLocally ? 'text-gold-200' : 'text-zinc-400'}`}>
                    {filter.fileName}
                  </span>
                  {savedLocally
                    ? <StoredFileBadge status="current">Saved locally</StoredFileBadge>
                    : <span className="rounded-full border border-ink-600 px-1.5 py-0.5 text-zinc-400">Not saved locally</span>}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 sm:ml-auto">
                <a
                  href={filter.href}
                  className="rounded border border-gold-400/50 bg-gold-400/10 px-2 py-1 text-[10px] text-gold-200 hover:bg-gold-400/20"
                >
                  {filter.source === 'live' ? 'Open custom' : 'Open'}
                </a>
                {filter.source === 'live' || savedLocally ? (
                  <button
                    type="button"
                    onClick={() => onDownload(filter)}
                    className="rounded border border-ink-600 px-2 py-1 text-[10px] text-zinc-300 hover:border-ink-500"
                  >
                    Download
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSave(filter)}
                    disabled={!canSave}
                    title={canSave ? undefined : 'Connect a filters folder and grant write access first.'}
                    className="rounded border border-ink-600 px-2 py-1 text-[10px] text-zinc-300 hover:border-ink-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Save to folder
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-700/80 bg-ink-950/40 px-3 py-2 text-[10px]">
        <span className="text-zinc-500">Originated from this guide&apos;s build selection.</span>
        <a href={advancedHref} className="text-gold-300 underline underline-offset-2">
          New custom filter
        </a>
      </div>
    </div>
  );
}
