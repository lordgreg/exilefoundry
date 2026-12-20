import { useEffect, useState } from 'react';
import GuidePageShell from '../guide/GuidePageShell.tsx';
import { PageHeading } from '../PageHeading.tsx';
import BuildIntroduction from '../BuildIntroduction.tsx';
import type { GuideSection } from '../build/GuideSectionNav.tsx';
import GuidePageLayout from '../guide/GuidePageLayout.tsx';
import StepPlanPanel from '../StepPlanPanel.tsx';
import InventoryPanel from '../InventoryPanel.tsx';
import BuildChips from '../build/BuildChips.tsx';
import BuildChangelog from '../build/BuildChangelog.tsx';
import BuildUpdated from '../build/BuildUpdated.tsx';
import FeedbackPanel from '../FeedbackPanel.tsx';
import BuildFilesPanel from '../build/BuildFilesPanel.tsx';
import PassiveTreePoe2 from './PassiveTreePoe2.tsx';
import GemsPoe2 from './GemsPoe2.tsx';
import QuickStart from '../build/QuickStart.tsx';
import SkillSwitch from '../build/SkillSwitch.tsx';
import { poe2QuickStart } from './quick-start.ts';
import AscendancyPanelPoe2 from './AscendancyPanelPoe2.tsx';
import type { BuildGuide } from '../../core/builds/guide.ts';
import type { StepPlan } from '../../core/builds/types.ts';
import {
  STEP_ROOT_LABELS,
  currentStep,
  resolveStepId,
  stepRangeLabel,
  type StepViewRoot,
} from '../../core/builds/step-view.ts';
import {
  getPoe2Guide,
  POE2_GUIDES,
  poe2OrderedSteps,
  poe2StepSnapshot,
  type Poe2Guide,
  type Poe2GuideStep,
} from '../../compiled-data/poe2-guides.ts';
import { guideChips, titleCase } from './guide-chips.ts';
import { poe2CanonicalCheckpoint } from '../../core/poe2/guide-checkpoints.ts';
import { allocatedAscendancyAwards } from './poe2-ascendancy.ts';
import { usePoe2AscendancyIds } from './poe2-tree-geometry.ts';
import { poe2TrialMilestone } from './poe2-trials.ts';
import { JsonLd } from '../seo/JsonLd.tsx';
import { deployedSiteOrigin, truncateDescription, usePageMeta } from '../seo/meta.ts';
import { breadcrumbNode, buildArticleNode } from '../../core/seo.ts';
import {
  BUILD_GUIDE_OG_HEIGHT,
  BUILD_GUIDE_OG_WIDTH,
  buildGuidePath,
  buildGuideSocialImageUrl,
  parseBuildGuidePath,
} from '../../core/build-urls.ts';

const ROOT_IDS = ['leveling', 'maps', 'endgame'] as const;
const SECTIONS: readonly GuideSection[] = [
  { id: 'introduction', label: 'Introduction' },
  { id: 'guide', label: 'Guide' },
  { id: 'gems', label: 'Gems', nested: true },
  { id: 'tree', label: 'Passive Tree', nested: true },
  { id: 'gear', label: 'Gear', nested: true },
  { id: 'ascendancy', label: 'Ascendancy', nested: true },
  { id: 'build-files', label: 'Build & Loot Filter' },
  { id: 'changelog', label: 'Changelog' },
];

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

/*
 * The guide page uses the authored roots for navigation. The tree, gear and
 * charm view comes from `poe2StepSnapshot`, shared with the Build Planner
 * export.
 *//**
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
  if (goals.length === 0 && lookFor.length === 0 && !step.crafting?.length) return undefined;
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
        src={`/builds/${guide.id}.webp`}
        alt={`${guide.name} key art`}
        width={1400}
        height={788}
        className="h-48 w-full object-cover object-top sm:h-72"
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
  const quickStart = poe2QuickStart(guide);
  const orderedSteps = poe2OrderedSteps(guide);
  const stepData = orderedSteps.find((entry) => entry.id === step);
  const stepIndex = orderedSteps.findIndex((entry) => entry.id === step);
  const previousStepData = stepIndex > 0 ? orderedSteps[stepIndex - 1] : undefined;
  const nextStepData = orderedSteps[stepIndex + 1];
  const progressionAllocations = stepIndex >= 0
    ? orderedSteps
        .slice(0, stepIndex + 1)
        .map((entry) => poe2CanonicalCheckpoint(guide, entry.id).tree)
    : [];
  const previousMain = previousStepData?.main;
  const plan = planFor(stepData);
  // Map and endgame checkpoints may still have the old Act 5 cap.
  const postCampaign = stepData?.band === 'maps' || stepData?.band === 'endgame';
  const chips = guideChips(guide);
  const snapshot = poe2StepSnapshot(guide, step);
  const selectedTree = snapshot.tree;
  const canonicalTree = poe2CanonicalCheckpoint(guide, step).tree;
  // The level-1 snapshot previews the next checkpoint. That opening route is
  // the next-step preview, not an allocation the character already owns.
  const openingPreview = canonicalTree.length === 0 && selectedTree.length > 0;
  const displayedAllocated = openingPreview ? canonicalTree : selectedTree;
  const previousCheckpoint = snapshot.previousTree;
  const currentAllocated = new Set(displayedAllocated);
  const futureTree = orderedSteps
    .slice(stepIndex + 1)
    .map((entry) => poe2StepSnapshot(guide, entry.id).tree)
    .find((tree) => tree.some((id) => !currentAllocated.has(id)));
  const nextStepTree = openingPreview ? selectedTree : futureTree;
  const currentStepView = currentStep(roots, step);
  const treeLabel = currentStepView ? stepRangeLabel(currentStepView) : guide.name;
  const selectedAscendancy = snapshot.ascendancy;
  const ascendancySlugIds = usePoe2AscendancyIds(guide.ascendancy);
  const visibleAscendancyOrder = allocatedAscendancyAwards(
    guide.ascendancyOrder,
    ascendancySlugIds,
    selectedAscendancy,
  );
  const selectedGear = snapshot.gear;
  const selectedCharms = snapshot.charms;
  const selectedFlasks = snapshot.flasks;

  const selectStep = (next: string) => {
    window.location.hash = guideAnchorHash(guide.id, next);
  };

  const introduction = {
    summary: guide.summary,
    pros: guide.pros ?? [],
    cons: guide.cons ?? [],
    guide: guide.guide as unknown as BuildGuide,
    ratings: guide.ratings,
    gameplayVideos: guide.gameplayVideos,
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
          <BuildUpdated changelog={guide.changelog} />
          {chips.length > 0 && <BuildChips chips={chips} />}
          {quickStart && <QuickStart quickStart={quickStart} onSelect={selectStep} />}
        </header>
      }
    >

      <BuildIntroduction
        build={introduction}
        notice={guide.notice}
        artSrc={`/builds/${guide.id}.webp`}
        showProgressionLink={!quickStart}
      />
      <FeedbackPanel game="poe2" buildId={guide.id} />

      <section
        id="guide"
        aria-labelledby="guide-title"
        className="flex scroll-mt-24 flex-col gap-6"
      >
        <h2
          id="guide-title"
          className="text-lg font-semibold tracking-tight text-white"
        >
          Guide
        </h2>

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
            <div className="mt-2">
              <StepPlanPanel
                plan={plan}
                step={step}
                game="poe2"
                act={postCampaign ? undefined : stepData?.act}
              />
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

        {stepData?.switchWhen && (
          <SkillSwitch>
            <p className="mt-1 text-sm leading-relaxed text-zinc-200">
              {stepData.switchWhen}
            </p>
            {previousMain && previousMain !== stepData.main && (
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                Previous checkpoint: {previousMain}.
              </p>
            )}
          </SkillSwitch>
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
          Highlighted nodes show the selected checkpoint&apos;s allocations.
        </p>
        <div className="mt-3">
          <PassiveTreePoe2
            allocated={displayedAllocated}
            previousAllocated={previousCheckpoint}
            nextAllocated={nextStepTree}
            progressionAllocations={progressionAllocations}
            targets={guide.tree.targets}
            label={treeLabel}
            className={guide.className}
            onPreviousStep={previousStepData ? () => selectStep(previousStepData.id) : undefined}
            onNextStep={nextStepData ? () => selectStep(nextStepData.id) : undefined}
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
          Inventory authored for this guide. Item modifiers are authored source
          targets; the guide sources record where they come from.
        </p>
        <div className="mt-3">
          {(selectedGear.length > 0 || selectedCharms.length > 0 || selectedFlasks.length > 0) ? (
            <InventoryPanel
              gear={selectedGear}
              note="authored gear"
              flasks={selectedFlasks}
              charms={selectedCharms}
              game="poe2"
              weaponSkills={stepData?.gems?.flatMap(group => {
                const main = group.gems[0];
                return group.weaponSets?.length && main
                  ? [{ name: typeof main === 'string' ? main : main.name, sets: group.weaponSets }]
                  : [];
              })}
            />
          ) : (
            <p className="rounded-lg border border-ink-700 bg-ink-900/30 p-3 text-xs text-zinc-400">
              No authored inventory for this step yet.
            </p>
          )}
        </div>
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

      <BuildFilesPanel
        buildId={guide.id}
        game="poe2"
        poe2Guide={guide}
        recommendedPhase={currentStepView?.root ?? 'leveling'}
      />

      {guide.changelog && guide.changelog.length > 0 && (
        <BuildChangelog changelog={guide.changelog} />
      )}

      <p className="mt-8 border-t border-ink-700 pt-4 text-[11px] leading-relaxed text-zinc-400">
        Passive tree: Grinding Gear Games. Gem and item data: RePoE.
      </p>
    </GuidePageLayout>
  );
}

function readPoe2Route(hash: string): { buildId: string | null; stepId: string | null } {
  const route = parsePoe2GuideHash(hash);
  const pathRoute = parseBuildGuidePath(window.location.pathname);
  return pathRoute?.game === 'poe2' ? { ...route, buildId: pathRoute.id } : route;
}

export default function BuildPagePoe2() {
  const [route, setRoute] = useState(() => readPoe2Route(window.location.hash));
  const selected = (route.buildId ? getPoe2Guide(route.buildId) : undefined) ?? POE2_GUIDES[0]!;

  useEffect(() => {
    const update = () => setRoute(readPoe2Route(window.location.hash));
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  useEffect(() => {
    const canonical = buildGuidePath('poe2', selected.id);
    if (window.location.pathname !== canonical) {
      window.history.replaceState(null, '', `${canonical}${window.location.hash}`);
    }
  }, [selected.id]);

  usePageMeta({
    title: `${selected.name} Build Guide | ExileFoundry`,
    description: truncateDescription(selected.summary),
    canonicalPath: buildGuidePath('poe2', selected.id),
    ogType: 'article',
    ogImage: buildGuideSocialImageUrl(selected.id, deployedSiteOrigin()),
    ogImageAlt: `${selected.name} key art`,
    ogImageWidth: BUILD_GUIDE_OG_WIDTH,
    ogImageHeight: BUILD_GUIDE_OG_HEIGHT,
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
            path: buildGuidePath('poe2', selected.id),
          },
        ])}
      />
      <GuidePage key={selected.id} guide={selected} stepId={route.stepId} />
    </GuidePageShell>
  );
}
