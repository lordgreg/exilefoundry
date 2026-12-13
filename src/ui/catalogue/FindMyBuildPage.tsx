import { useEffect, useRef, useState } from 'react';
import { POE2_GUIDES } from '../../compiled-data/poe2-guides.ts';
import { PageHeading } from '../PageHeading.tsx';
import SiteHeader from '../SiteHeader.tsx';
import SkipLink from '../SkipLink.tsx';

const PLAYSTYLES = {
  melee: { label: 'Melee', description: 'Get close and hit hard', preferences: ['Two-handed', 'Weapon and shield', 'Dual wield'] },
  spells: { label: 'Spellcasting', description: 'Cast spells to control the fight', preferences: ['Lightning', 'Plants and storms'] },
  ranged: { label: 'Ranged attacks', description: 'Fight from a distance', preferences: ['Cold', 'Lightning'] },
  minions: { label: 'Minions', description: 'Let summons do the damage', preferences: ['Skeletons', 'Djinn'] },
  dot: { label: 'Damage over time', description: 'Apply damage that keeps ticking', preferences: ['Poison', 'Chaos debuffs'] },
} as const;

type Playstyle = keyof typeof PLAYSTYLES;

interface Pick {
  id: string;
  playstyle: Playstyle;
  preference: string;
  reason: string;
}

const PICKS: readonly Pick[] = [
  { id: 'boneshatter-titan', playstyle: 'melee', preference: 'Two-handed', reason: 'Take a two-handed mace into melee and use Boneshatter to clear a primed pack in one swing.' },
  { id: 'shield-wall-warbringer', playstyle: 'melee', preference: 'Weapon and shield', reason: 'Make your shield part of the attack: plant a wall, then shatter it with a slam or warcry.' },
  { id: 'arc-stormweaver', playstyle: 'spells', preference: 'Lightning', reason: 'Chain lightning through packs with Arc, and set up tougher targets with Orb of Storms.' },
  { id: 'entangle-oracle', playstyle: 'spells', preference: 'Plants and storms', reason: 'Control a wide area with vines, then cast Thunderstorm to power them up.' },
  { id: 'ice-shot-deadeye-poe2', playstyle: 'ranged', preference: 'Cold', reason: 'Shoot from range and freeze packs before they can close the gap.' },
  { id: 'lightning-spear-amazon', playstyle: 'ranged', preference: 'Lightning', reason: 'Throw Lightning Spear from range and use Explosive Spear as part of the boss setup.' },
  { id: 'minion-army-infernalist', playstyle: 'minions', preference: 'Skeletons', reason: 'Use a skeleton army to fight for you while you invest in defence.' },
  { id: 'djinn-minion-disciple-of-varashta', playstyle: 'minions', preference: 'Djinn', reason: 'Command Kelari for heavy hits while your other minions clear packs.' },
  { id: 'poisonburst-arrow-pathfinder', playstyle: 'dot', preference: 'Poison', reason: 'Apply poison with a bow from the first pack and keep it ticking with repeated shots.' },
  { id: 'essence-drain-lich', playstyle: 'dot', preference: 'Chaos debuffs', reason: 'Apply Essence Drain and let Contagion carry the chaos damage over time through the pack.' },
];

type Answers =
  | { stage: 'playstyle' }
  | { stage: 'preference'; playstyle: Playstyle }
  | { stage: 'result'; playstyle: Playstyle; preference?: string }
  | { stage: 'surprise'; pick: Pick };

const CHOICE = 'rounded-lg border border-ink-600 bg-ink-950/50 px-4 py-3 text-left text-sm text-zinc-100 hover:border-gold-400/60 hover:bg-gold-400/5';
const SECONDARY = 'px-2 py-2 text-sm text-zinc-300 underline underline-offset-4 hover:text-white';
const PRIMARY = 'inline-flex min-h-10 items-center rounded-lg bg-gold-400 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-gold-300';
const PLAYSTYLE_IDS = Object.keys(PLAYSTYLES) as Playstyle[];

function Recommendation({ pick, preference }: {
  pick: Pick;
  preference?: string;
}) {
  const guide = POE2_GUIDES.find(entry => entry.id === pick.id);
  const firstStep = guide?.steps.leveling?.sub[0];
  if (!guide || !firstStep) {
    return <p role="status" className="text-sm text-zinc-300">This guide isn’t available in the local catalogue.</p>;
  }
  return (
    <>
      {preference && preference !== pick.preference && (
        <p className="mb-4 rounded-lg border border-amber-400/40 bg-amber-400/5 p-3 text-sm text-amber-100">
          No {preference.toLowerCase()} guide in this demo. The closest match stays with {PLAYSTYLES[pick.playstyle].label.toLowerCase()} and uses {pick.preference.toLowerCase()} instead.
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
          <h3 className="mt-1 text-2xl font-semibold text-white">{guide.name}</h3>
          <dl className="mt-4 grid gap-3 text-sm text-zinc-300 sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-white">Why it fits</dt>
              <dd className="mt-1">{pick.reason}</dd>
            </div>
            {guide.cons?.[0] && (
              <div>
                <dt className="font-semibold text-white">Trade-off</dt>
                <dd className="mt-1">{guide.cons[0].text}</dd>
              </div>
            )}
          </dl>
          <a
            className={`${PRIMARY} mt-5`}
            href={`./build.html?game=poe2#build=${encodeURIComponent(guide.id)}&step=${encodeURIComponent(firstStep.id)}`}
          >
            Start leveling
          </a>
        </div>
      </article>
    </>
  );
}

export default function FindMyBuildPage() {
  const [answers, setAnswers] = useState<Answers>({ stage: 'playstyle' });
  const stageHeading = useRef<HTMLHeadingElement>(null);
  const previousStage = useRef(answers.stage);
  useEffect(() => {
    if (previousStage.current !== answers.stage) stageHeading.current?.focus();
    previousStage.current = answers.stage;
  }, [answers.stage]);
  const surprise = () => {
    const previous = answers.stage === 'surprise' ? answers.pick.id : undefined;
    const options = PICKS.filter(pick => pick.id !== previous);
    setAnswers({ stage: 'surprise', pick: options[Math.floor(Math.random() * options.length)]! });
  };
  const pick = answers.stage === 'result'
    ? PICKS.find(entry => entry.playstyle === answers.playstyle && entry.preference === answers.preference)
      ?? PICKS.find(entry => entry.playstyle === answers.playstyle)
    : answers.stage === 'surprise' ? answers.pick : undefined;

  const preference = answers.stage === 'result' ? answers.preference : undefined;

  return (
    <>
      <SkipLink />
      <SiteHeader game="poe2" active="builds" />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        <a
          href="./builds.html?game=poe2"
          className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-300 underline underline-offset-4 hover:text-white"
        >
          <span aria-hidden="true">←</span> Back to builds
        </a>
        <PageHeading
          eyebrow="Path of Exile 2"
          title="Find my build"
          description="Pick how you like to play. Get one guide and a clear place to start."
        />
        <div className="mt-6 rounded-xl border border-ink-700 bg-ink-900/40 p-4 sm:p-6">
          {answers.stage === 'playstyle' && (
            <section aria-labelledby="playstyle-heading">
              <h2 id="playstyle-heading" tabIndex={-1} ref={stageHeading} className="text-xl font-semibold text-white">How do you want to play?</h2>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {PLAYSTYLE_IDS.map(playstyle => (
                  <button type="button" className={CHOICE} key={playstyle} onClick={() => setAnswers({ stage: 'preference', playstyle })}>
                    <span className="block font-semibold">{PLAYSTYLES[playstyle].label}</span>
                    <span className="block text-xs text-zinc-400">{PLAYSTYLES[playstyle].description}</span>
                  </button>
                ))}
                <button type="button" className={CHOICE} onClick={surprise}>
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
                {PLAYSTYLES[answers.playstyle].preferences.map(preference => (
                  <button type="button" className={CHOICE} key={preference} onClick={() => setAnswers({ ...answers, stage: 'result', preference })}>
                    {preference}
                  </button>
                ))}
                <button type="button" className={CHOICE} onClick={() => setAnswers({ ...answers, stage: 'result' })}>No preference</button>
              </div>
            </section>
          )}
          {pick && (
            <section aria-labelledby="result-heading">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 id="result-heading" tabIndex={-1} ref={stageHeading} className="text-xl font-semibold text-white">Your recommendation</h2>
                <button type="button" className={SECONDARY} onClick={() => setAnswers({ stage: 'playstyle' })}>Change answers</button>
              </div>
              <Recommendation pick={pick} preference={preference} />
              {answers.stage === 'surprise' && <button type="button" className={`${SECONDARY} mt-2`} onClick={surprise}>Pick another</button>}
            </section>
          )}
        </div>
      </main>
    </>
  );
}
