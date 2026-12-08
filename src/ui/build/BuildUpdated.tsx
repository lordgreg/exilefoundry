import type { MouseEvent } from 'react';
import type { BuildChangelogEntry } from '../../core/builds/types.ts';
import { guideUpdate } from '../../core/builds/update.ts';

const ICON_CLASS = 'h-3 w-3 shrink-0';

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className={ICON_CLASS} aria-hidden="true">
      <path d="M3.4 8.6l3 3 6.2-7" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className={ICON_CLASS} aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" />
      <path d="M8 4.6V8l2.4 1.5" />
    </svg>
  );
}

/**
 * Opens the changelog and scrolls to it.
 *
 * The section is a `<details>` whose open flag is React state, so an anchor
 * alone would scroll to a collapsed box. Setting `.open` fires the native
 * toggle event, which the section already syncs into its persisted state, so
 * the user's choice survives the reload too. The hash is deliberately left
 * alone: the guide URL carries the build and step, and replacing it would drop
 * that state.
 */
export function openGuideChangelog(event: MouseEvent<HTMLAnchorElement>): void {
  event.preventDefault();
  const section = document.getElementById('changelog');
  if (!(section instanceof HTMLDetailsElement)) return;
  section.open = true;
  section.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * The guide header's freshness line: when the numbers were verified and when
 * the authored guide last changed, with the changelog one click away.
 *
 * Shared by both games: it renders whatever `guideUpdate()` can prove. PoE 1
 * has a PoB verification stamp, PoE 2 has authored steps only, so a PoE 2
 * guide shows the updated half by itself rather than a verified date nobody
 * measured.
 */
export default function BuildUpdated({
  changelog,
  verifiedAt,
}: {
  changelog?: readonly BuildChangelogEntry[];
  verifiedAt?: string;
}) {
  const update = guideUpdate({ changelog, verifiedAt });
  if (!update) return null;
  const { verified, updated } = update;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-snug text-zinc-400">
      {verified && (
        <span className="inline-flex items-center gap-1 text-emerald-300/90">
          <CheckIcon />
          <span>
            Verified <time dateTime={verified.date}>{verified.label}</time>
          </span>
        </span>
      )}
      {verified && updated && <span aria-hidden="true" className="h-3 w-px shrink-0 bg-ink-600" />}
      {updated && (
        <a
          href="#changelog"
          onClick={openGuideChangelog}
          className="inline-flex items-center gap-1 underline-offset-2 transition-colors hover:text-gold-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
        >
          <ClockIcon />
          <span>
            Updated <time dateTime={updated.date}>{updated.label}</time>
          </span>
          <span aria-hidden="true" className="text-zinc-500">
            /
          </span>
          <span>
            {updated.count} {updated.count === 1 ? 'update' : 'updates'}
          </span>
        </a>
      )}
    </div>
  );
}
