import { SITE_NAME, FILTER_PREFIX, LEGACY_FILTER_PREFIXES } from '../core/site.ts';
import { usePersistedOpen } from './usePersistedOpen.ts';
import FolderGuidance from './save/FolderGuidance.tsx';
import {
  POE2_LINUX_FILTER_PATH,
  POE2_WINDOWS_FILTER_PATH,
  poe2FilterPathHint,
  type Platform,
} from '../sync/platform.ts';
import CollapseChevron from './CollapseChevron.tsx';

export function InstallInstructions({
  game,
  platform,
  fileName,
}: {
  game: 'poe1' | 'poe2';
  platform: Platform;
  fileName?: string;
}) {
  const [open, setOpen] = usePersistedOpen(
    game === 'poe1' ? 'install-open' : 'install-open-poe2',
  );
  const gameName = game === 'poe1' ? 'Path of Exile' : 'Path of Exile 2';

  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="rounded-xl border border-ink-700 bg-ink-800/40 p-4 text-sm"
    >
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-2 text-sm font-medium text-white">
          <CollapseChevron open={open} />
          How to install
        </span>
      </summary>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-zinc-400">
        <li>Download the file{fileName ? ` ${fileName}` : ''}.</li>
        <li>Put it in the {gameName} filter folder (paths below).</li>
        <li>
          In game: Options → UI → Item Filter, then pick{' '}
          <span className="text-zinc-300">
            {game === 'poe1' ? SITE_NAME : fileName ?? 'the filter filename'}
          </span>.
        </li>
      </ol>
      {game === 'poe1' ? (
        <>
          <p className="mt-3 text-xs text-zinc-500">
            Online filters synced to your PoE account appear in the same
            dropdown but are separate files. New entries start with{' '}
            <span className="text-zinc-300">{FILTER_PREFIX}</span>, and files
            written by older versions still work under their{' '}
            <span className="text-zinc-300">{LEGACY_FILTER_PREFIXES[0]}</span>{' '}
            name.
          </p>
          <p className="mt-2 text-xs text-zinc-500">
            Seeing items that should be hidden? Check which filter is selected;
            another filter can still be active.
          </p>
          <FolderGuidance platform={platform} />
        </>
      ) : (
        <div className="mt-3 border-t border-ink-700 pt-3">
          <p className="text-[11px] leading-relaxed text-zinc-500">
            The PoE 2 client uses Steam application 2694490. Confirm the
            location with the game&apos;s Open Folder button when available.
          </p>
          <p className="mt-1 break-all text-[11px] leading-relaxed text-zinc-500">
            {poe2FilterPathHint(platform)}
          </p>
          {platform === 'unknown' && (
            <p className="mt-1 break-all text-[11px] leading-relaxed text-zinc-500">
              Windows: {POE2_WINDOWS_FILTER_PATH}
              <br />
              Linux / Proton under a Steam library: {POE2_LINUX_FILTER_PATH}
            </p>
          )}
        </div>
      )}
    </details>
  );
}
