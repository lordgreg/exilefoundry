import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import { poe2QuickStart } from './quick-start.ts';

/**
 * The guide-top answer to "what do I press, when does the build come online,
 * and where does the tree start". Every value comes from the authored step
 * data; a guide without a `switchWhen` step has no quick start.
 */
export default function QuickStartPoe2({
  guide,
  onSelect,
}: {
  guide: Poe2Guide;
  onSelect: (stepId: string) => void;
}) {
  const quickStart = poe2QuickStart(guide);
  if (!quickStart) return null;

  const openStep = (stepId: string, scrollTo: 'guide' | 'tree') => {
    onSelect(stepId);
    requestAnimationFrame(() => {
      document.getElementById(scrollTo)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  return (
    <section
      aria-labelledby="quick-start-title"
      className="mt-5 rounded-xl border border-gold-400/25 bg-ink-900/40 p-4 sm:p-5"
    >
      <p
        id="quick-start-title"
        className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-300"
      >
        Quick start
      </p>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <dl className="grid gap-4 sm:grid-cols-3 sm:gap-6">
          <div>
            <dt className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              Play now
            </dt>
            <dd className="mt-1 text-sm font-semibold text-white">
              {quickStart.now.skill}{' '}
              <span className="font-normal text-zinc-400">Lv {quickStart.now.level}</span>
            </dd>
            {quickStart.now.label && (
              <dd className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                {quickStart.now.label}
              </dd>
            )}
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              Main skill online
            </dt>
            <dd className="mt-1 text-sm font-semibold text-white">
              {quickStart.online.skill}{' '}
              <span className="font-normal text-zinc-400">
                Lv {quickStart.online.level}
              </span>
            </dd>
            {quickStart.online.previousMain && (
              <dd className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                Replaces {quickStart.online.previousMain}
              </dd>
            )}
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              Start tree
            </dt>
            <dd className="mt-1">
              <button
                type="button"
                onClick={() => openStep(quickStart.tree.stepId, 'tree')}
                className="text-sm font-semibold text-white underline decoration-gold-400/50 underline-offset-4 transition-colors hover:text-gold-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
              >
                Lv {quickStart.tree.level} · {quickStart.tree.points} points
              </button>
            </dd>
            <dd className="mt-0.5 text-[11px] leading-snug text-zinc-400">
              first passive checkpoint
            </dd>
          </div>
        </dl>
        <button
          type="button"
          onClick={() => openStep(quickStart.now.stepId, 'guide')}
          className="inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-gold-400/40 bg-gold-400/[0.05] px-3 py-2 text-xs font-medium text-gold-200 transition-colors hover:border-gold-400/70 hover:bg-gold-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 sm:w-auto"
        >
          Start leveling <span aria-hidden="true" className="ml-1">↓</span>
        </button>
      </div>
    </section>
  );
}
