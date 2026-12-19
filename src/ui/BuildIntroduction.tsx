import type { Build } from '../core/builds/types.ts';
import type { GuideSectionId } from '../core/builds/guide.ts';
import { endgameRatingFor } from '../core/builds/ratings.ts';
import { RATING_METHODOLOGY_URL } from './rating-view.ts';
import { tradeoffClass } from './build/tradeoff.ts';
import RatingsLedger from './build/RatingsLedger.tsx';
import GameplayVideoCard from './build/GameplayVideoCard.tsx';

const PLAY_NOTE_LABEL: Record<Exclude<GuideSectionId, 'summary'>, string> = {
  leveling: 'Leveling',
  maps: 'Maps',
  bossing: 'Bossing',
};

function overviewPreview(text: string): { preview: string; rest: string } {
  let sentenceEnds = 0;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (!'.!?'.includes(character ?? '')) continue;
    if (index > 0 && /\d/.test(text[index - 1] ?? '') && /\d/.test(text[index + 1] ?? '')) {
      continue;
    }
    if (index + 1 < text.length && !/\s/.test(text[index + 1] ?? '')) continue;
    sentenceEnds += 1;
    if (sentenceEnds === 2) {
      return {
        preview: text.slice(0, index + 1).trim(),
        rest: text.slice(index + 1).trim(),
      };
    }
  }
  return { preview: text, rest: '' };
}

function sentences(text: string): string[] {
  const result: string[] = [];
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (!'.!?'.includes(text[index] ?? '')) continue;
    if (index > 0 && /\d/.test(text[index - 1] ?? '') && /\d/.test(text[index + 1] ?? '')) {
      continue;
    }
    if (index + 1 < text.length && !/\s/.test(text[index + 1] ?? '')) continue;
    const sentence = text.slice(start, index + 1).trim();
    if (sentence) result.push(sentence);
    start = index + 1;
  }
  const remainder = text.slice(start).trim();
  if (remainder) result.push(remainder);
  return result;
}

function scrollToSection(
  event: { preventDefault: () => void },
  sectionId: string,
  scroll: (id: string) => void = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
) {
  event.preventDefault();
  scroll(sectionId);
}

function PlayNotes({ guide }: { guide: NonNullable<Build['guide']> }) {
  const sections = (['leveling', 'maps', 'bossing'] as const).filter((id) =>
    guide[id].text.trim(),
  );
  if (sections.length === 0) return null;

  return (
    <details id="play-notes" className="group rounded-lg border border-ink-700 bg-ink-900/30">
      <summary className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-zinc-300 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-gold-400">
        More play notes
        <span className="ml-2 text-[10px] text-zinc-400 group-open:hidden">
          show leveling, mapping and bossing tips
        </span>
      </summary>
      <div className="grid gap-2 border-t border-ink-700 p-3 md:grid-cols-3">
        {sections.map((id) => (
          <section key={id} aria-labelledby={`play-note-${id}`}>
            <h4
              id={`play-note-${id}`}
              className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400"
            >
              {PLAY_NOTE_LABEL[id]}
            </h4>
            <div className="mt-1 space-y-1.5 text-xs leading-relaxed text-zinc-400">
              {guide[id].text
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
            </div>
          </section>
        ))}
      </div>
    </details>
  );
}

export default function BuildIntroduction({
  build,
  notice,
  artSrc,
  showProgressionLink = true,
}: {
  build: Pick<Build, 'summary' | 'pros' | 'cons' | 'guide' | 'ratings' | 'gameplayVideos'>;
  notice?: string;
  artSrc?: string;
  showProgressionLink?: boolean;
}) {
  const overview = overviewPreview(build.summary);
  const summarySentences = new Set(
    sentences(build.summary).map((sentence) => sentence.toLowerCase()),
  );
  const guideSummary = build.guide
    ? sentences(build.guide.summary.text)
        .filter((sentence) => !summarySentences.has(sentence.toLowerCase()))
        .join(' ')
    : '';
  const endgame = build.ratings ? endgameRatingFor(build.ratings) : undefined;
  return (
    <section
      id="introduction"
      aria-labelledby="introduction-title"
      className="flex flex-col gap-4 scroll-mt-24"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="introduction-title"
          className="text-lg font-semibold tracking-tight text-white"
        >
          Introduction
        </h2>
        {showProgressionLink && (
          <a
            href="#guide"
            onClick={(event) => scrollToSection(event, 'guide')}
            className="inline-flex min-h-10 items-center rounded-lg border border-gold-400/40 bg-gold-400/[0.05] px-3 py-2 text-xs font-medium text-gold-200 transition-colors hover:border-gold-400/70 hover:bg-gold-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          >
            Jump to progression guide <span aria-hidden="true" className="ml-1">↓</span>
          </a>
        )}
      </div>

      {notice && (
        <p
          role="note"
          className="rounded-lg border border-amber-500/30 bg-amber-500/[0.06] p-3 text-xs leading-relaxed text-amber-200"
        >
          {notice}
        </p>
      )}

      {build.gameplayVideos && build.gameplayVideos.length > 0 && (
        <GameplayVideoCard videos={build.gameplayVideos} artSrc={artSrc} />
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <section
          aria-labelledby="pros"
          className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.04] p-3"
        >
          <h3
            id="pros"
            className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300"
          >
            Pros
          </h3>
          <ul className="mt-1.5 space-y-1 text-xs leading-snug">
            {build.pros.map((entry) => (
              <li key={entry.text} className={tradeoffClass('pro', entry.weight)}>
                <span aria-hidden="true" className="mr-1.5">+</span>
                {entry.text}
              </li>
            ))}
          </ul>
        </section>
        <section
          aria-labelledby="cons"
          className="rounded-lg border border-rose-500/25 bg-rose-500/[0.04] p-3"
        >
          <h3
            id="cons"
            className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-300"
          >
            Cons
          </h3>
          <ul className="mt-1.5 space-y-1 text-xs leading-snug">
            {build.cons.map((entry) => (
              <li key={entry.text} className={tradeoffClass('con', entry.weight)}>
                <span aria-hidden="true" className="mr-1.5">−</span>
                {entry.text}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="-mt-2 text-[10px] text-zinc-400">
        Stronger colour means a bigger factor in the guide’s trade-offs.
      </p>

      <section
        aria-labelledby="overview"
        className="rounded-lg border border-ink-700 bg-ink-900/30 p-3"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3
            id="overview"
            className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400"
          >
            Overview
          </h3>
          <a
            href={RATING_METHODOLOGY_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="text-[11px] text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          >
            How ratings work <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
        <div
          className={`mt-1.5 grid items-start gap-4 ${
            build.ratings ? 'md:grid-cols-[minmax(0,1fr)_15rem]' : ''
          }`}
        >
          <div>
            <p className="max-w-3xl text-sm leading-relaxed text-zinc-300">
              {overview.preview}
            </p>
            {overview.rest && (
              <p className="mt-2 max-w-3xl text-xs leading-relaxed text-zinc-400">
                {overview.rest}
              </p>
            )}
            {guideSummary && (
              <p className="mt-2 max-w-3xl text-xs leading-relaxed text-zinc-400">
                {guideSummary}
              </p>
            )}
          </div>
          {build.ratings && (
            <RatingsLedger ratings={build.ratings} endgame={endgame} />
          )}
        </div>
      </section>

      {build.guide && (
        <>
          <p className="-mt-2 text-[10px] text-zinc-400">
            Step goals below carry the required swaps and gear checks; these phase notes add context.
          </p>
          <PlayNotes guide={build.guide} />
        </>
      )}
    </section>
  );
}
