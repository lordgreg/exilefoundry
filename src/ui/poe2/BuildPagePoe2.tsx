import { useEffect, useState } from 'react';
import GuidePageShell from '../guide/GuidePageShell.tsx';
import { PageHeading } from '../PageHeading.tsx';
import BuildIntroduction from '../BuildIntroduction.tsx';
import StepPicker from '../build/StepPicker.tsx';
import type { GuideSection } from '../build/GuideSectionNav.tsx';
import GuidePageLayout from '../guide/GuidePageLayout.tsx';
import StepPlanPanel from '../StepPlanPanel.tsx';
import InventoryPanel from '../InventoryPanel.tsx';
import BuildChips from '../build/BuildChips.tsx';
import BuildChangelog from '../build/BuildChangelog.tsx';
import FeedbackPanel from '../FeedbackPanel.tsx';
import PobCode from '../build/PobCode.tsx';
import PassiveTreePoe2 from './PassiveTreePoe2.tsx';
import GemsPoe2 from './GemsPoe2.tsx';
import AscendancyPanelPoe2 from './AscendancyPanelPoe2.tsx';
import type { BuildGuide } from '../../core/builds/guide.ts';
import type { StepPlan } from '../../core/builds/types.ts';
import {
  STEP_ROOT_LABELS,
  currentStep,
  resolveStepId,
  stepRangeLabel,
  type StepViewRoot,
} from '../../core/builds/stepView.ts';
import {
  getPoe2Guide,
  POE2_GUIDES,
  type Poe2Guide,
  type Poe2GuideStep,
} from '../../compiled-data/poe2Guides.ts';
import { guideChips, titleCase } from './guideChips.ts';
import { allocatedAscendancyAwards } from './poe2Ascendancy.ts';
import { usePoe2AscendancyIds } from './poe2TreeGeometry.ts';
import { poe2TrialMilestone } from './poe2Trials.ts';
import type { Poe2Phase, Poe2Strictness } from './candidateState.ts';
import { JsonLd } from '../seo/JsonLd.tsx';
import { truncateDescription, usePageMeta } from '../seo/meta.ts';
import { breadcrumbNode, buildArticleNode } from '../../core/seo.ts';
import { SITE_ORIGIN } from '../../core/site.ts';

const ROOT_IDS = ['leveling', 'maps', 'endgame'] as const;
const SECTIONS: readonly GuideSection[] = [
  { id: 'introduction', label: 'Introduction' },
  { id: 'guide', label: 'Guide' },
  { id: 'tree', label: 'Passive Tree', nested: true },
  { id: 'gear', label: 'Gear', nested: true },
  { id: 'gems', label: 'Gems', nested: true },
  { id: 'ascendancy', label: 'Ascendancy', nested: true },
  { id: 'pob', label: 'Path of Building' },
  { id: 'filter', label: 'Filter' },
  { id: 'changelog', label: 'Changelog' },
];

/** The guide maps onto the builder's phase and strictness ids, not labels. */
const FILTER_LINKS: readonly {
  label: string;
  phase: Poe2Phase;
  strictness: Poe2Strictness;
}[] = [
  { label: 'Campaign · Soft', phase: 'campaign', strictness: 'soft' },
  { label: 'Maps · Strict', phase: 'maps', strictness: 'strict' },
  { label: 'Endgame · Strict', phase: 'endgame', strictness: 'strict' },
  { label: 'Endgame · Uber', phase: 'endgame', strictness: 'uber' },
];

function filterHref(
  buildId: string,
  phase: Poe2Phase,
  strictness: Poe2Strictness,
): string {
  return `./filter.html?game=poe2#mode=build&build=${encodeURIComponent(buildId)}&phase=${phase}&strictness=${strictness}`;
}

export function parsePoe2GuideHash(hash: string): {
  buildId: string | null;
  stepId: string | null;
} {
  const parts = hash.replace(/^#/, '').split('&').filter(Boolean);
  const buildPart = parts.find((part) => part.startsWith('build='));
  const stepPart = parts.find((part) => part.startsWith('step='));
  const decode = (value: string | undefined) => {
    if (!value) return null;
    try {
      return decodeURIComponent(value);
    } catch {
      return null;
    }
  };
  return {
    buildId: decode(buildPart?.slice('build='.length)),
    stepId: decode(stepPart?.slice('step='.length)),
  };
}

export function guideAnchorHash(buildId: string, stepId?: string): string {
  return `#build=${encodeURIComponent(buildId)}${stepId ? `&step=${encodeURIComponent(stepId)}` : ''}`;
}

function allSteps(guide: Poe2Guide): Poe2GuideStep[] {
  return ROOT_IDS.flatMap((rootId) => guide.steps[rootId]?.sub ?? []);
}

/**
 * Project the authored roots into the same step view the PoE 1 page uses.
 * The published PoE 1 compiler computes `from`; PoE 2 authors JSON directly,
 * so the page derives the same inclusive window here.
 */
function toStepRoots(guide: Poe2Guide): StepViewRoot[] {
  let previousLevel: number | undefined;
  let previousRootLevel: number | undefined;
  const roots: StepViewRoot[] = [];
  for (const rootId of ROOT_IDS) {
    const root = guide.steps[rootId];
    if (!root || root.sub.length === 0) continue;
    let previous = previousLevel;
    const steps = root.sub.map((entry, index) => {
      const from =
        index === 0
          ? rootId === 'leveling'
            ? 1
            : (previousRootLevel ?? 0) + 1
          : (previous ?? 0) + 1;
      previous = entry.level;
      return {
        id: entry.id,
        root: rootId,
        level: entry.level,
        // The authored label is the player-facing milestone; `main` is the
        // skill and repeats across Maps and Endgame.
        ...((entry.label ?? entry.main) ? { milestone: entry.label ?? entry.main } : {}),
        from,
        measured: false,
        ...(entry.watch ? { watch: entry.watch } : {}),
        ...(entry.reason ? { reason: entry.reason } : {}),
      };
    });
    previousLevel = previous;
    previousRootLevel = root.sub[root.sub.length - 1]?.level ?? previousRootLevel;
    roots.push({ id: rootId, label: STEP_ROOT_LABELS[rootId], steps });
  }
  return roots;
}

function planFor(step: Poe2GuideStep | undefined): StepPlan | undefined {
  if (!step) return undefined;
  const goals = step.goals ?? [];
  const lookFor = step.lookFor ?? [];
  if (goals.length === 0 && lookFor.length === 0) return undefined;
  return {
    goals,
    lookFor,
    ...(step.crafting?.length ? { crafting: step.crafting } : {}),
  };
}

function GuideKeyArt({ guide }: { guide: Poe2Guide }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <figure className="relative mb-4 overflow-hidden rounded-xl border border-ink-700 bg-ink-900/50">
      <img
        src={`./builds/${guide.id}.webp`}
        alt={`${guide.name} key art`}
        width={1400}
        height={788}
        className="h-48 w-full object-cover object-center sm:h-64"
        loading="eager"
        fetchPriority="high"
        onError={() => setFailed(true)}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink-950/80 via-ink-950/20 to-transparent" />
      <figcaption className="absolute bottom-3 left-4 text-[10px] uppercase tracking-[0.18em] text-zinc-400">
        {guide.mainSkill} · generated key art
      </figcaption>
    </figure>
  );
}

function GuidePage({ guide, stepId }: { guide: Poe2Guide; stepId: string | null }) {
  const roots = toStepRoots(guide);
  const step = resolveStepId(roots, stepId);
  const orderedSteps = allSteps(guide);
  const stepData = orderedSteps.find((entry) => entry.id === step);
  const stepIndex = orderedSteps.findIndex((entry) => entry.id === step);
  const plan = planFor(stepData);
  const chips = guideChips(guide);
  const selectedTree = guide.tree.checkpoints?.[step] ??
    orderedSteps
      .slice(0, Math.max(stepIndex + 1, 0))
      .reverse()
      .map((entry) => guide.tree.checkpoints?.[entry.id])
      .find(Boolean) ??
    [];
  const checkpointStep = guide.tree.checkpoints?.[step]
    ? step
    : orderedSteps
      .slice(0, Math.max(stepIndex + 1, 0))
      .reverse()
      .find((entry) => guide.tree.checkpoints?.[entry.id])?.id;
  const previousCheckpoint = checkpointStep
    ? orderedSteps
      .slice(0, orderedSteps.findIndex((entry) => entry.id === checkpointStep))
      .reverse()
      .map((entry) => guide.tree.checkpoints?.[entry.id])
      .find(Boolean)
    : undefined;
  const currentStepView = currentStep(roots, step);
  const treeLabel = currentStepView ? stepRangeLabel(currentStepView) : guide.name;
  const selectedAscendancy = guide.tree.ascendancyAllocations?.[step] ?? [];
  const ascendancySlugIds = usePoe2AscendancyIds(guide.ascendancy);
  const visibleAscendancyOrder = allocatedAscendancyAwards(
    guide.ascendancyOrder,
    ascendancySlugIds,
    selectedAscendancy,
  );
  const selectedGear = guide.gear?.[step] ??
    orderedSteps
      .slice(0, Math.max(stepIndex + 1, 0))
      .reverse()
      .map((entry) => guide.gear?.[entry.id])
      .find(Boolean) ??
    [];
  const selectedCharms = guide.charms?.[step] ??
    orderedSteps
      .slice(0, Math.max(stepIndex + 1, 0))
      .reverse()
      .map((entry) => guide.charms?.[entry.id])
      .find(Boolean) ??
    [];

  const selectStep = (next: string) => {
    window.location.hash = guideAnchorHash(guide.id, next);
  };

  const introduction = {
    summary: guide.summary,
    pros: guide.pros ?? [],
    cons: guide.cons ?? [],
    guide: guide.guide as unknown as BuildGuide,
  };

  return (
    <GuidePageLayout
      sections={SECTIONS}
      roots={roots}
      step={step}
      onSelect={selectStep}
      header={
        <header>
          <GuideKeyArt guide={guide} />
          <PageHeading
            eyebrow={`${guide.className} / ${guide.ascendancy}`}
            title={guide.name}
          />
          {chips.length > 0 && <BuildChips chips={chips} />}
          {guide.ratings && (
            <p className="mt-2 text-[11px] text-zinc-400">
              tankiness {guide.ratings.tankiness}/10 · single target{' '}
              {guide.ratings.singleTarget ?? '—'}/10 · clear {guide.ratings.clear ?? '—'}/10
              · cost {guide.ratings.cost}/10
            </p>
          )}
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
            {guide.summary}
          </p>
        </header>
      }
    >

      <BuildIntroduction build={introduction} />
      <FeedbackPanel buildId={guide.id} />

      <section
        id="guide"
        aria-labelledby="guide-title"
        className="flex scroll-mt-24 flex-col gap-6"
      >
        <div>
          <h2
            id="guide-title"
            className="text-lg font-semibold tracking-tight text-white"
          >
            Guide
          </h2>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
            Pick a root step, then a sub-step. Everything below follows that choice:
            tree, gems and gear. On smaller screens the Steps bar at the bottom
            opens the same menu.
          </p>
        </div>

        <div className="hidden lg:block">
          <StepPicker roots={roots} step={step} onSelect={selectStep} />
        </div>

        {stepData && (
          <div className="rounded-lg border border-ink-700 bg-ink-900/40 p-3">
            <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">
              Lv {stepData.level} — {stepData.label ?? stepData.id}
            </p>
            {stepData.main && (
              <p className="mt-1 text-sm font-semibold text-white">{stepData.main}</p>
            )}
            {stepData.summary && (
              <p className="mt-1 text-sm leading-relaxed text-zinc-300">
                {stepData.summary}
              </p>
            )}
          </div>
        )}

        {plan && (
          <section aria-labelledby="step-plan">
            <h3
              id="step-plan"
              className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
            >
              This step
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
              What to prioritise at this step, the modifiers worth paying for on
              each slot, and the crafting recipes that are actually available now.
            </p>
            <div className="mt-2">
              <StepPlanPanel plan={plan} step={step} />
            </div>
          </section>
        )}

        {stepData?.watch && (
          <section aria-labelledby="changes">
            <h3
              id="changes"
              className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
            >
              What changes here
            </h3>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-zinc-300">
              {stepData.watch}
            </p>
          </section>
        )}

        {stepData?.reason && (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-200">
            {stepData.reason}
          </p>
        )}

        {stepData?.gems && stepData.gems.length > 0 && (
          <GemsPoe2 groups={stepData.gems} level={stepData.level} />
        )}
      </section>

      <section id="tree" aria-labelledby="tree-title">
        <h2
          id="tree-title"
          className="text-lg font-semibold tracking-tight text-white"
        >
          Passive Tree
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
          Pinned 0.5.0 tree geometry with this step&apos;s normal allocations
          highlighted. The tree follows the selected step; the full node and
          respec notes are in the Maps play notes below.
        </p>
        <div className="mt-3">
          <PassiveTreePoe2
            allocated={selectedTree}
            previousAllocated={previousCheckpoint}
            label={treeLabel}
          />
        </div>
        <ul className="mt-3 flex flex-wrap gap-2">
          {guide.tree.targets.map((target) => (
            <li
              key={target}
              className="rounded border border-ink-700 bg-ink-900/40 px-2 py-1 text-xs text-zinc-300"
            >
              {target}
            </li>
          ))}
        </ul>
      </section>

      <section id="gear" aria-labelledby="gear-title">
        <h2
          id="gear-title"
          className="text-lg font-semibold tracking-tight text-white"
        >
          Gear
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
          Inventory authored from the cited Maxroll planner. Item modifiers are
          authored source targets.
        </p>
        <div className="mt-3">
          {selectedGear.length > 0 ? (
            <InventoryPanel
              gear={selectedGear}
              note="authored gear"
              showFlasks={false}
              slotLabels={{ 'Weapon 2': 'Offhand' }}
              game="poe2"
            />
          ) : (
            <p className="rounded-lg border border-ink-700 bg-ink-900/30 p-3 text-xs text-zinc-400">
              No authored inventory for this step yet.
            </p>
          )}
        </div>
        {selectedCharms.length > 0 && (
          <div className="mt-3 border-t border-ink-700 pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
              Charms
            </h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-3">
              {selectedCharms.map((charm) => (
                <li
                  key={charm.slot}
                  className="rounded border border-ink-700 bg-ink-900/40 p-2"
                >
                  <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">
                    {charm.slot}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-200">{charm.base}</p>
                  {charm.mods.length > 0 && (
                    <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">
                      {charm.mods.join(' · ')}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section id="ascendancy" aria-labelledby="ascendancy-title">
        <h2
          id="ascendancy-title"
          className="text-lg font-semibold tracking-tight text-white"
        >
          Ascendancy
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
          {guide.ascendancy} · ascendancy points come from trials. Each two-point
          award can come from either trial; the campaign introduces the Trial of
          the Sekhemas and then the Trial of Chaos, and either trial grants
          points 5–8. The graph highlights the points allocated at this step.
        </p>
        <div className="mt-3">
          <AscendancyPanelPoe2
            ascendancyName={guide.ascendancy}
            selectedNodeIds={selectedAscendancy}
          />
        </div>
        {ascendancySlugIds === undefined ? null : visibleAscendancyOrder.length === 0 ? (
          <p className="mt-3 text-xs text-zinc-400">
            No ascendancy points are allocated at this step.
          </p>
        ) : (
          <ol className="mt-3 space-y-2 text-sm text-zinc-300">
            {visibleAscendancyOrder.map((entry) => {
              const milestone = poe2TrialMilestone(entry.award);
              return (
                <li
                  key={`${entry.award}-${entry.node}`}
                  className="rounded-lg border border-ink-700 bg-ink-900/40 px-3 py-2"
                >
                  <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">
                    {milestone
                      ? `${milestone.points} · ${milestone.trial} · ${milestone.when}`
                      : `Award ${entry.award}`}
                  </p>
                  {milestone && (
                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                      {milestone.requirement}
                    </p>
                  )}
                  <p className="mt-1 text-sm font-medium text-white">
                    {titleCase(entry.node)}
                  </p>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {guide.pob ? (
        <PobCode buildId={guide.id} pob={guide.pob} game="poe2" />
      ) : (
        <section aria-labelledby="pob">
          <h3
            id="pob"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
          >
            Path of Building
          </h3>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
            No PoB2 export is published for this guide yet.
          </p>
        </section>
      )}

      <section id="filter" aria-labelledby="filter-title">
        <h2
          id="filter-title"
          className="text-lg font-semibold tracking-tight text-white"
        >
          Filter
        </h2>
        <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
          The filter is generated from this guide&apos;s build data, not from a
          family tag: the bases, gems and phases are the ones shown above. Pick
          the phase that matches where you are.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {FILTER_LINKS.map((entry) => (
            <a
              key={entry.label}
              href={filterHref(guide.id, entry.phase, entry.strictness)}
              className="rounded-lg border border-ink-700 bg-ink-900/40 px-3 py-2 text-xs text-zinc-300 transition-colors hover:border-gold-400/60 hover:text-gold-200"
            >
              {entry.label}
              <span className="mt-0.5 block text-[10px] text-zinc-400">
                open in the filter builder
              </span>
            </a>
          ))}
        </div>
      </section>

      {guide.changelog && guide.changelog.length > 0 && (
        <BuildChangelog changelog={guide.changelog} />
      )}

      <p className="mt-8 border-t border-ink-700 pt-4 text-[11px] leading-relaxed text-zinc-400">
        Pinned game 0.5.0 / PoB2 v0.23.1. Schema validation is not proof of
        correctness.
      </p>
    </GuidePageLayout>
  );
}

export default function BuildPagePoe2() {
  const [route, setRoute] = useState(() => parsePoe2GuideHash(window.location.hash));
  const selected = (route.buildId ? getPoe2Guide(route.buildId) : undefined) ?? POE2_GUIDES[0]!;

  useEffect(() => {
    const update = () => setRoute(parsePoe2GuideHash(window.location.hash));
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  usePageMeta({
    title: `${selected.name} Build Guide | ExileFoundry`,
    description: truncateDescription(selected.summary),
    canonicalPath: '/build.html?game=poe2',
    sharePath: `/build.html?game=poe2#build=${encodeURIComponent(selected.id)}`,
    ogType: 'article',
    ogImage: `${SITE_ORIGIN}/builds/${selected.id}.webp`,
    ogImageAlt: `${selected.name} key art`,
    ogImageWidth: 1400,
    ogImageHeight: 788,
  });

  return (
    <GuidePageShell game="poe2">
      <JsonLd
        data={buildArticleNode({
          id: selected.id,
          name: selected.name,
          summary: selected.summary,
          game: 'poe2',
          className: selected.className,
          ascendancy: selected.ascendancy,
          mainSkill: selected.mainSkill,
        })}
      />
      <JsonLd
        data={breadcrumbNode([
          { name: 'Home', path: '/' },
          { name: 'Path of Exile 2 builds', path: '/builds.html?game=poe2' },
          {
            name: selected.name,
            path: `/build.html?game=poe2#build=${encodeURIComponent(selected.id)}`,
          },
        ])}
      />
      <GuidePage key={selected.id} guide={selected} stepId={route.stepId} />
    </GuidePageShell>
  );
}
