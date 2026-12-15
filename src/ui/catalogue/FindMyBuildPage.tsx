import { useEffect, useRef, useState } from 'react';
import type { GameId } from '../../core/games/types.ts';
import { wizardGuides } from './find-my-build-data.ts';
import { usePageMeta } from '../seo/meta.ts';
import { buildsPageHref } from '../site-header-navigation.ts';
import { PageHeading } from '../PageHeading.tsx';
import SiteHeader from '../SiteHeader.tsx';
import SkipLink from '../SkipLink.tsx';
import {
  PLAYSTYLES, availablePlaystyles, availablePreferences, rankCandidates,
  surpriseCandidate, wizardCandidates, recommendationHref, type Candidate, type Playstyle,
} from './find-my-build.ts';

type Answers =
  | { stage: 'playstyle' }
  | { stage: 'preference'; playstyle: Playstyle }
  | { stage: 'result'; playstyle: Playstyle; preference?: string }
  | { stage: 'surprise'; pick: Candidate };

const CHOICE = 'rounded-lg border border-ink-600 bg-ink-950/50 px-4 py-3 text-left text-sm text-zinc-100 hover:border-gold-400/60 hover:bg-gold-400/5';
const SECONDARY = 'px-2 py-2 text-sm text-zinc-300 underline underline-offset-4 hover:text-white';
const PRIMARY = 'inline-flex min-h-10 items-center rounded-lg bg-gold-400 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-gold-300';

function Recommendation({ pick, preference, alternative = false }: {
  pick: Candidate;
  preference?: string;
  alternative?: boolean;
}) {
  const { guide } = pick;
  const Heading = alternative ? 'h4' : 'h3';
  return (
    <>
      {preference && !pick.preferences.includes(preference) && (
        <p className="mb-4 rounded-lg border border-amber-400/40 bg-amber-400/5 p-3 text-sm text-amber-100">
          This alternative matches your playstyle, but not your selected preference.
        </p>
      )}
      <article className="overflow-hidden rounded-xl border border-ink-700 bg-ink-900/50">
        <img
          alt=""
          src={`./builds/${guide.id}.webp`}
          className="h-36 w-full object-cover object-top sm:h-52"
        />
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-gold-300">{guide.className} · {guide.ascendancy} · {guide.mainSkill}</p>
          <Heading className="mt-1 text-2xl font-semibold text-white">{guide.name}</Heading>
          <dl className="mt-4 grid gap-3 text-sm text-zinc-300 sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-white">Playstyle</dt>
              <dd className="mt-1">{guide.summary}</dd>
            </div>
            {guide.tradeoff && (
              <div>
                <dt className="font-semibold text-white">Trade-off</dt>
                <dd className="mt-1">{guide.tradeoff}</dd>
              </div>
            )}
          </dl>
          <a
            className={`${PRIMARY} mt-5`}
            href={recommendationHref(pick)}
          >
            Start leveling<span className="sr-only"> {guide.name}</span>
          </a>
        </div>
      </article>
    </>
  );
}

export default function FindMyBuildPage({ game }: { game: GameId }) {
  const candidates = wizardCandidates(wizardGuides(game));
  const gameName = game === 'poe1' ? 'Path of Exile 1' : 'Path of Exile 2';
  usePageMeta({
    title: `Find a ${gameName} Build | ExileFoundry`,
    description: `Find a ${gameName} build that fits your playstyle and start at its first leveling checkpoint.`,
    canonicalPath: `/find-my-build.html?game=${game}`,
  });
  const [answers, setAnswers] = useState<Answers>({ stage: 'playstyle' });
  const stageHeading = useRef<HTMLHeadingElement>(null);
  const previousStage = useRef(answers.stage);
  useEffect(() => {
    if (previousStage.current !== answers.stage) stageHeading.current?.focus();
    previousStage.current = answers.stage;
  }, [answers.stage]);
  const surprise = () => {
    const previous = answers.stage === 'surprise' ? answers.pick.guide.id : undefined;
    const pick = surpriseCandidate(candidates, previous);
    if (pick) setAnswers({ stage: 'surprise', pick });
  };
  const ranked = answers.stage === 'result'
    ? rankCandidates(candidates, answers.playstyle, answers.preference)
    : [];
  const pick = answers.stage === 'surprise' ? answers.pick : ranked[0];
  const preference = answers.stage === 'result' ? answers.preference : undefined;

  return (
    <>
      <SkipLink />
      <SiteHeader game={game} active="find-my-build" />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        <a
          href={buildsPageHref(game)}
          className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-300 underline underline-offset-4 hover:text-white"
        >
          <span aria-hidden="true">←</span> Back to builds
        </a>
        <PageHeading
          eyebrow={gameName}
          title="Find my build"
          description="Pick how you like to play. Find a matching guide and a clear place to start."
        />
        <div className="mt-6 rounded-xl border border-ink-700 bg-ink-900/40 p-4 sm:p-6">
          {answers.stage === 'playstyle' && (
            <section aria-labelledby="playstyle-heading">
              <h2 id="playstyle-heading" tabIndex={-1} ref={stageHeading} className="text-xl font-semibold text-white">How do you want to play?</h2>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {availablePlaystyles(candidates).map(playstyle => (
                  <button type="button" className={CHOICE} key={playstyle} onClick={() => setAnswers({ stage: 'preference', playstyle })}>
                    <span className="block font-semibold">{PLAYSTYLES[playstyle].label}</span>
                    <span className="block text-xs text-zinc-400">{PLAYSTYLES[playstyle].description}</span>
                  </button>
                ))}
                <button type="button" className={CHOICE} onClick={surprise} disabled={!candidates.length}>
                  <span className="block font-semibold text-gold-300">Surprise me</span>
                  <span className="block text-xs text-zinc-400">Skip straight to a build</span>
                </button>
              </div>
            </section>
          )}
          {answers.stage === 'preference' && (
            <section aria-labelledby="preference-heading">
              <button type="button" className={SECONDARY} onClick={() => setAnswers({ stage: 'playstyle' })}>Back</button>
              <h2 id="preference-heading" tabIndex={-1} ref={stageHeading} className="mt-2 text-xl font-semibold text-white">Anything you want to lean into?</h2>
              <p className="mt-1 text-sm text-zinc-400">{PLAYSTYLES[answers.playstyle].label} · Optional</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {availablePreferences(candidates, answers.playstyle).map(preference => (
                  <button type="button" className={CHOICE} key={preference} onClick={() => setAnswers({ ...answers, stage: 'result', preference })}>
                    {preference}
                  </button>
                ))}
                <button type="button" className={CHOICE} onClick={() => setAnswers({ ...answers, stage: 'result' })}>No preference</button>
              </div>
            </section>
          )}
          {!candidates.length && <p role="status" className="mt-4 text-sm text-zinc-300">No guides with leveling checkpoints are available yet.</p>}
          {pick && (
            <section aria-labelledby="result-heading">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 id="result-heading" tabIndex={-1} ref={stageHeading} className="text-xl font-semibold text-white">Your recommendation</h2>
                <button type="button" className={SECONDARY} onClick={() => setAnswers({ stage: 'playstyle' })}>Change answers</button>
              </div>
              <Recommendation pick={pick} preference={preference} />
              {ranked.length > 1 && (
                <section aria-labelledby="alternatives-heading" className="mt-6 space-y-3">
                  <h3 id="alternatives-heading" className="text-lg font-semibold text-white">Other matching builds ({ranked.length - 1})</h3>
                  {ranked.slice(1).map(alternative => (
                    <Recommendation key={alternative.guide.id} pick={alternative} preference={preference} alternative />
                  ))}
                </section>
              )}
              {answers.stage === 'surprise' && <button type="button" className={`${SECONDARY} mt-2`} onClick={surprise}>Pick another</button>}
            </section>
          )}
        </div>
      </main>
    </>
  );
}
