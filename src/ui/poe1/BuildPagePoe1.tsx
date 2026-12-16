import { useEffect, useMemo, useState } from 'react';
import type { Build } from '../../core/builds/types.ts';
import { notableProgression } from '../../core/builds/notable-progression.ts';
import { publishedBuilds, getBuildEntry, isBuildId } from '../../compiled-data/builds.ts';
import { getPoe1Deprecation } from '../../core/builds/deprecation.ts';
import { levelingPlan } from '../../core/builds/leveling.ts';
import {
  currentStep,
  measuredFallback,
  resolveStepId,
  stepRangeLabel,
  stepView,
} from '../../core/builds/step-view.ts';
import AscendancyPanelPoe1 from './AscendancyPanelPoe1.tsx';
import InventoryPanel from '../InventoryPanel.tsx';
import PantheonPanel from './PantheonPanel.tsx';
import BuildIntroduction from '../BuildIntroduction.tsx';
import GuidePageShell from '../guide/GuidePageShell.tsx';
import PassiveTreePoe1 from './PassiveTreePoe1.tsx';
import GemsPoe1, { GemLink, gemSourceLabel } from './GemsPoe1.tsx';
import {
  useOfficialPoe1TreeBackgrounds,
  useOfficialTreeArtwork,
} from '../assets/official-tree-artwork.ts';
import WickermanPanel, { wickermanPhase } from './WickermanPanel.tsx';
import StepPlanPanel from '../StepPlanPanel.tsx';
import FeedbackPanel from '../FeedbackPanel.tsx';
import BuildChips from '../build/BuildChips.tsx';
import BuildChangelog from '../build/BuildChangelog.tsx';
import BuildUpdated from '../build/BuildUpdated.tsx';
import { ascendancySelectionForStep } from '../build/ascendancy-selection.ts';
import BuildFilesPanel from '../build/BuildFilesPanel.tsx';
import QuickStart from '../build/QuickStart.tsx';
import SkillSwitch from '../build/SkillSwitch.tsx';
import StepPicker from '../build/StepPicker.tsx';
import { poe1QuickStart, poe1SkillSwitch } from './quick-start.ts';
import type { GuideSection } from '../build/GuideSectionNav.tsx';
import GuidePageLayout from '../guide/GuidePageLayout.tsx';
import { checkpointTreeOptions, resolveCheckpointTree } from './tree-progression.ts';
import { buildGuideTitle } from './build-title.ts';
import { PageHeading } from '../PageHeading.tsx';
import { JsonLd } from '../seo/JsonLd.tsx';
import { truncateDescription, usePageMeta } from '../seo/meta.ts';
import { breadcrumbNode, buildArticleNode } from '../../core/seo.ts';
import { SITE_ORIGIN } from '../../core/site.ts';
import PageLoading from '../PageLoading.tsx';
import { reloadOnStaleChunk } from '../reload-on-stale-chunk.ts';

export function buildHeaderEyebrow(build: Pick<Build, 'class' | 'mainSkill'>): string {
  return `${build.class} / ${build.mainSkill}`;
}

/**
 * Lazy glob: the map keys are known up front, but a guide body is fetched only
 * for the build being opened instead of bundling all 25 compiled guides.
 */
const builds = import.meta.glob<{ default: Build }>(
  '../../generated/poe1/builds/*.json',
);

function buildModule(id: string) {
  return builds[`../../generated/poe1/builds/${id}.json`];
}

function hashParam(name: string): string | null {
  return new URLSearchParams(window.location.hash.replace(/^#/, '')).get(name);
}

function currentId(): string {
  const wanted = hashParam('build');
  return wanted && isBuildId(wanted) ? wanted : (publishedBuilds()[0]?.id ?? '');
}

/** Keeps the step in the hash so a refresh lands on the same step, shareably. */
function writeStep(id: string, step: string) {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  params.set('build', id);
  params.set('step', step);
  window.history.replaceState(null, '', `#${params.toString()}`);
}

/**
 * Flask column for a step. The root the step is grouped under is the phase, so a
 * migrated seed with its own step ids needs no table.
 */
function flaskStep(
  step: { root: 'leveling' | 'maps' | 'endgame' } | undefined,
  id: string,
): 'leveling' | 'maps' | 'endgame' {
  if (step) return step.root;
  if (id === 'until-12' || id === 'until-28' || id === 'until-68') return 'leveling';
  if (id === 'pinnacle') return 'endgame';
  return 'maps';
}

const SECTIONS: readonly GuideSection[] = [
  { id: 'introduction', label: 'Introduction' },
  { id: 'guide', label: 'Guide' },
  { id: 'tree', label: 'Passive Tree', nested: true },
  { id: 'gear', label: 'Gear', nested: true },
  { id: 'gems', label: 'Gems', nested: true },
  { id: 'ascendancy', label: 'Ascendancy', nested: true },
  { id: 'pantheon', label: 'Pantheon & Bandits', nested: true },
  { id: 'wickerman', label: 'Wickerman', nested: true },
  { id: 'build-files', label: 'Build & Loot Filter' },
  { id: 'changelog', label: 'Changelog' },
];

/**
 * Guide route: resolve the build id from the hash, then load only that build's
 * compiled JSON. The body mounts once the data arrives, so its hooks never run
 * against a half-resolved guide.
 */
export default function BuildPagePoe1() {
  const [id, setId] = useState(currentId);
  const [build, setBuild] = useState<Build | null>(null);
  const [failed, setFailed] = useState<'missing' | 'stale' | null>(null);

  useEffect(() => {
    const onHash = () => setId(currentId());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const load = buildModule(id);
    setBuild(null);
    setFailed(null);
    if (!load) {
      setFailed('missing');
      return;
    }
    let cancelled = false;
    load()
      .then((module) => {
        if (!cancelled) setBuild(module.default);
      })
      .catch((error) => {
        if (cancelled) return;
        // A deploy replaces the hashed chunk; reload once to pick up the new
        // HTML, then fall through to the authored message if it is still gone.
        return reloadOnStaleChunk(error);
      })
      .catch(() => {
        if (!cancelled) setFailed('stale');
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (failed === 'missing') {
    return (
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="text-zinc-400">
          No build has been compiled yet. Run <code>npm run builds:build:poe1</code>.
        </p>
      </main>
    );
  }

  if (failed === 'stale') {
    return (
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="text-zinc-400">
          This build guide could not be loaded. Reload the page to try again.
        </p>
      </main>
    );
  }

  if (!build) return <PageLoading label="Loading build guide…" />;

  return <BuildGuideBody key={build.id} build={build} />;
}

export function DeprecatedGuideNotice({ buildId }: { buildId: string }) {
  const deprecation = getPoe1Deprecation(buildId);
  if (!deprecation) return null;
  const replacement = deprecation.replacementId ? getBuildEntry(deprecation.replacementId) : undefined;
  return (
    <aside className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-3 text-xs leading-relaxed text-amber-200">
      <h2 className="text-sm font-semibold">Deprecated guide</h2>
      <p className="mt-1">{deprecation.reason}</p>
      <p className="mt-1">Archived on {deprecation.date}. This is no longer an active recommendation; the historical guide, PoB and loot filter remain available below. Low observed adoption does not prove that the build is unplayable.</p>
      <p className="mt-2">
        {replacement && (
          <>
            Suggested alternative: <a className="font-medium underline underline-offset-2" href={`./build.html#build=${replacement.id}`}>{replacement.name}</a>.{' '}
          </>
        )}
        <a className="font-medium underline underline-offset-2" href="./builds.html?game=poe1">Browse active builds</a>.
      </p>
    </aside>
  );
}

function BuildGuideBody({ build }: { build: Build }) {
  const treeArt = useOfficialTreeArtwork('poe1-passive');
  const treeBackgrounds = useOfficialPoe1TreeBackgrounds();
  const [stepOverride, setStepOverride] = useState<string | null>(
    () => hashParam('step'),
  );
  /**
   * Which earlier checkpoint the displayed tree is compared against. Held in
   * memory only: a comparison is a reading aid, not part of the guide URL, and
    * the `context` makes a choice from another build or measurement fall back to the
   * nearest earlier checkpoint instead of comparing the wrong trees.
   */
  const [comparisonChoice, setComparisonChoice] = useState<{
    context: string;
    measurementKey: string;
  } | null>(null);

  useEffect(() => {
    const onHash = () => setStepOverride(hashParam('step'));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const deprecation = getPoe1Deprecation(build.id);
  usePageMeta({
    title: buildGuideTitle(deprecation ? `${build.name} (Deprecated)` : build.name),
    description: truncateDescription(deprecation ? `Deprecated guide: ${build.summary}` : build.summary),
    canonicalPath: '/build.html',
    sharePath: `/build.html#build=${build.id}`,
    ogType: 'article',
    ogImage: `${SITE_ORIGIN}/builds/${build.id}.webp`,
    ogImageAlt: `${build.name} key art`,
    ogImageWidth: 1400,
    ogImageHeight: 788,
  });

  const roots = stepView(build);
  const step = resolveStepId(roots, stepOverride);
  const current = currentStep(roots, step);
  const quickStart = poe1QuickStart(build);
  const skillSwitch = poe1SkillSwitch(build, step);
  const ascendancySelection = ascendancySelectionForStep(build, step);
  const measuredStep = build.measurements?.[step] ? current : measuredFallback(roots, step);
  const measurementKey = measuredStep?.measurementKey ?? step;
  const measurement = build.measurements?.[measurementKey];
  const catalogueEntry = getBuildEntry(build.id);
  const flatSteps = roots.flatMap((root) => root.steps);
  const stepIndex = flatSteps.findIndex((entry) => entry.id === step);
  const previousStep = stepIndex > 0 ? flatSteps[stepIndex - 1] : undefined;
  const nextStep = stepIndex >= 0 ? flatSteps[stepIndex + 1] : undefined;
  const nextMeasured = nextStep
    ? (build.measurements?.[nextStep.id] ? nextStep : measuredFallback(roots, nextStep.id))
    : undefined;
  const nextTree = nextMeasured
    ? build.measurements?.[nextMeasured.measurementKey ?? nextMeasured.id]?.tree
    : undefined;
  const comparisonContext = `${build.id}:${measurementKey}`;
  const comparisonOptions = checkpointTreeOptions(flatSteps, measurementKey, build.measurements);
  const comparisonTree = resolveCheckpointTree(
    comparisonOptions,
    comparisonChoice?.context === comparisonContext
      ? comparisonChoice.measurementKey
      : null,
  );
  const showFlasks = measurement?.flasks ?? build.flasks?.[flaskStep(current, step)];
  const showGemQuality =
    build.gemQualityFrom === 'leveling' ||
    Boolean(measurement?.gems?.some((group) => group.gems.some((gem) => (gem.quality ?? 0) > 0)));
  const leveling = build.leveling
    ? levelingPlan(
        build.leveling,
        Object.entries(build.measurements ?? {}).map(([id, entry]) => ({ id, level: entry.level })),
        (gem) => build.gemInfo?.[gem]?.requiredLevel,
      ).find((entry) => entry.id === step)
    : undefined;
  const showLeveling = Boolean(leveling && !leveling.redundant);
  const showChanges = showLeveling || Boolean(current?.watch);
  const notableProgress = useMemo(
    () => notableProgression(
      flatSteps.slice(0, stepIndex + 1).flatMap((entry) => {
        if (!entry.measured) return [];
        const key = entry.measurementKey ?? entry.id;
        const tree = build.measurements?.[key]?.tree;
        if (!tree) return [];
        return [{
          notables: tree.nodes
            .filter((node) => node.notable)
            .map((node) => ({ id: node.id, name: node.name })),
          route: build.tree?.route?.[key],
        }];
      }),
    ),
    [build, flatSteps, stepIndex],
  );

  const selectStep = (next: string) => {
    setStepOverride(next);
    writeStep(build.id, next);
  };

  return (
    <GuidePageShell game="poe1">
      {!deprecation && <JsonLd
        data={buildArticleNode({
          id: build.id,
          name: build.name,
          summary: build.summary,
          game: 'poe1',
          className: build.class,
          ascendancy: build.ascendancyId,
          mainSkill: build.mainSkill,
          verifiedAt: build.verifiedAt,
        })}
      />}
      <JsonLd
        data={breadcrumbNode([
          { name: 'Home', path: '/' },
          { name: 'Path of Exile 1 builds', path: '/builds.html?game=poe1' },
          { name: build.name, path: `/build.html#build=${build.id}` },
        ])}
      />
      <GuidePageLayout
        sections={SECTIONS}
        roots={roots}
        step={step}
        onSelect={selectStep}
        header={
          <header>
            <figure className="relative mb-4 overflow-hidden rounded-xl border border-ink-700 bg-ink-900/50">
              <img
                src={`./builds/${build.id}.webp`}
                alt={`${build.name} key art`}
                width={1400}
                height={788}
                className="h-48 w-full object-cover object-top sm:h-72"
                loading="eager"
                fetchPriority="high"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink-950/80 via-ink-950/20 to-transparent" />
              <figcaption className="absolute bottom-3 left-4 text-[10px] uppercase tracking-[0.18em] text-zinc-400">
                {build.mainSkill} · generated key art
              </figcaption>
            </figure>
            <PageHeading
              eyebrow={buildHeaderEyebrow(build)}
              title={build.name}
            />
            <BuildUpdated
              changelog={build.changelog}
              verifiedAt={catalogueEntry?.verifiedAt}
            />
            <DeprecatedGuideNotice buildId={build.id} />
            {catalogueEntry?.chips && <BuildChips chips={catalogueEntry.chips} />}
            {quickStart && <QuickStart quickStart={quickStart} onSelect={selectStep} />}
          </header>
        }
      >
        <BuildIntroduction
          build={build}
          notice={build.notice}
          showProgressionLink={!quickStart}
        />
        {!deprecation && <FeedbackPanel game="poe1" buildId={build.id} />}

        {build.stale ? (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2 text-xs leading-relaxed text-rose-200">
            This build is delisted ({build.stale.status}): {build.stale.reason}
          </p>
        ) : (
          build.status !== 'verified' && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-200">
              This guide is still a draft and is not in the catalogue. Its tree, gear
              and gems are shown for local review.
            </p>
          )
        )}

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
            {quickStart && current && (
              <p className="mt-1 text-sm font-medium text-zinc-300">
                {stepRangeLabel(current)}
              </p>
            )}
          </div>

          {!quickStart && (
            <div className="hidden lg:block">
              <StepPicker roots={roots} step={step} onSelect={selectStep} />
            </div>
          )}

          {build.stepPlans?.[step] && (
            <section aria-labelledby="step-plan">
              <h3
                id="step-plan"
                className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
              >
                This step
              </h3>
              <div className="mt-2">
                <StepPlanPanel
                  plan={build.stepPlans[step]}
                  step={step}
                  game="poe1"
                  act={current?.act}
                />
              </div>
            </section>
          )}

          {measurement?.tree && (
            <section aria-labelledby="tree">
              <h3
                id="tree"
                className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
              >
                Passive Tree at level {measurement.level}
              </h3>
              {comparisonOptions.length > 0 && comparisonTree && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                  <label
                    htmlFor="tree-comparison"
                    className="uppercase tracking-[0.14em] text-zinc-400"
                  >
                    Compare with
                  </label>
                  <select
                    id="tree-comparison"
                    value={comparisonTree.measurementKey}
                    onChange={(event) =>
                      setComparisonChoice({
                        context: comparisonContext,
                        measurementKey: event.target.value,
                      })
                    }
                    className="rounded border border-ink-600 bg-ink-900 px-2 py-1 text-xs text-zinc-200 focus:border-gold-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                  >
                    {comparisonOptions.map((option) => (
                      <option key={option.measurementKey} value={option.measurementKey}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <span className="text-zinc-400">earlier step</span>
                </div>
              )}
              <div className="mt-3">
                <PassiveTreePoe1
                  tree={measurement.tree}
                  previousTree={comparisonTree?.tree}
                  nextTree={nextTree}
                  label={measuredStep ? stepRangeLabel(measuredStep) : step}
                  notableProgress={notableProgress}
                  treeArt={treeArt}
                  treeBackgrounds={treeBackgrounds}
                  onPreviousStep={previousStep ? () => selectStep(previousStep.id) : undefined}
                  onNextStep={nextStep ? () => selectStep(nextStep.id) : undefined}
                />
              </div>
            </section>
          )}

          {measurement?.gear && (
            <section aria-labelledby="gear">
              <h3
                id="gear"
                className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
              >
                Gear at level {measurement.level}
              </h3>
              <p className="mt-1 text-[11px] text-zinc-400">
                Budget gear, not hand-picked items: this snapshot uses exactly these. Colours follow item rarity — blue magic, yellow rare. Hover a
                slot for its mods; the five flasks and any socketed jewels are part
                of the same sheet, and endgame armour shows its Eldritch implicits.
              </p>
              <div className="mt-3">
                <InventoryPanel
                  gear={measurement.gear}
                  flasks={showFlasks ?? []}
                  uniques={[...build.uniques.core, ...build.uniques.optional]}
                  checkpointBand={measurementKey === 'pinnacle' ? 'pinnacle' : undefined}
                />
              </div>
            </section>
          )}

          {skillSwitch && (
            <SkillSwitch>
              <p className="mt-1 text-sm leading-relaxed text-zinc-200">
                <strong>{skillSwitch.skill}:</strong> {skillSwitch.detail}
              </p>
            </SkillSwitch>
          )}

          {measurement?.gems && (
            <GemsPoe1
              groups={measurement.gems}
              level={measurement.level}
              showQuality={showGemQuality}
              gemInfo={build.gemInfo}
              gear={measurement.gear}
              mainSkill={build.mainSkill}
            />
          )}

          {showChanges && (
            <section aria-labelledby="changes">
              <h3
                id="changes"
                className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
              >
                {nextStep ? `Until you reach level ${nextStep.level}` : 'What changes here'}
              </h3>
              {current?.watch && (
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-300">
                  {current.watch}
                </p>
              )}
              {current && !current.measured && current.reason && (
                <p className="mt-2 rounded border border-amber-500/30 bg-amber-500/[0.06] px-2 py-1.5 text-[11px] leading-relaxed text-amber-200">
                  No snapshot: {current.reason} The tree, gear and gems above belong to
                  the last step with a snapshot.
                </p>
              )}
              {leveling && (
                <>
                  {leveling.startSkills.length > 0 ? (
                    <div className="mt-3">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">Use</p>
                      <ul className="mt-1 grid gap-1">
                        {leveling.startSkills.map((skill) => {
                          const info = build.gemInfo?.[skill];
                          const source = gemSourceLabel(info);
                          return (
                            <li key={skill} className="text-sm text-zinc-300">
                              <GemLink name={skill} colour={info?.color} />
                              {source && (
                                <span className="text-[11px] text-zinc-400"> — {source}</span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-zinc-300">
                      Nothing is listed for these levels yet — use your class&apos;s
                      starting gem.
                    </p>
                  )}
                  {leveling.until <= 28 &&
                    leveling.startSkills.some(
                      (skill) => build.gemInfo?.[skill]?.source?.kind === 'divine-font',
                    ) && (
                      <p className="mt-2 text-[11px] leading-relaxed text-amber-300">
                        A transfigured gem only comes from the Divine Font at the end of a
                        Labyrinth, or from another player, so it is not a league-start gem
                        at this level.
                      </p>
                    )}
                  {leveling.upgrades.length > 0 && (
                    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                      {leveling.upgrades.map((upgrade) => {
                        const info = build.gemInfo?.[upgrade.gem];
                        const source = gemSourceLabel(info);
                        return (
                          <li
                            key={upgrade.gem}
                            className="rounded-md border border-gold-400/30 bg-gold-400/[0.06] px-3 py-2.5"
                          >
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="rounded bg-gold-400/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-gold-200">
                                {upgrade.kind === 'support'
                                  ? 'Support'
                                  : upgrade.replaces
                                    ? 'Swap'
                                    : 'Add'}
                              </span>
                              <span className="text-[11px] text-zinc-400">
                                {upgrade.atBoundary ? 'At' : 'From'} level{' '}
                                <span className="font-semibold text-zinc-200">{upgrade.fromLevel}</span>
                                {upgrade.untilLevel !== undefined && (
                                  <>
                                    <span className="mx-1 text-zinc-400">·</span>
                                    until level{' '}
                                    <span className="font-semibold text-zinc-200">
                                      {upgrade.untilLevel}
                                    </span>
                                  </>
                                )}
                              </span>
                            </div>
                            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                              {upgrade.replaces && (
                                <>
                                  <GemLink
                                    name={upgrade.replaces}
                                    colour={build.gemInfo?.[upgrade.replaces]?.color}
                                  />
                                  <span aria-hidden className="text-zinc-400">
                                    →
                                  </span>
                                </>
                              )}
                              <GemLink name={upgrade.gem} colour={info?.color} strong />
                            </p>
                            {source && <p className="mt-1 text-[10px] text-zinc-400">{source}</p>}
                            {upgrade.note && (
                              <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                                {upgrade.note}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </section>
          )}

          <section aria-labelledby="ascendancy">
            <h3
              id="ascendancy"
              className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
            >
              Ascendancy
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
              The selected step’s major choices are highlighted. Local official tree data
              also shows its exact allocated path nodes and connections.
            </p>
            <div className="mt-3">
              <AscendancyPanelPoe1
                ascendancyId={build.ascendancyId}
                selected={ascendancySelection.selected}
                selectedNodeIds={ascendancySelection.selectedNodeIds}
              />
            </div>
          </section>

          <section aria-labelledby="pantheon">
            <h3
              id="pantheon"
              className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
            >
              Pantheon &amp; Bandits
            </h3>
            <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
              Three permanent choices, fixed for this build. The full catalogue is
              one click away.
            </p>
            <div className="mt-3">
              <PantheonPanel
                major={build.pantheon.major}
                minor={build.pantheon.minor}
                bandit={build.bandit}
                note={build.pantheon.note}
              />
            </div>
          </section>

          {build.wickerman && (
            <section aria-labelledby="wickerman">
              <h3
                id="wickerman"
                className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400"
              >
                Wickerman
              </h3>
              <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-zinc-400">
                {build.patch ? `${build.patch.split('.').slice(0, 2).join('.')} ` : ''}
                {build.season?.name ?? 'Covens'} league mechanic
              </p>
              <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
                Four Viscera slots give permanent benefits; the recommendation
                follows the selected step.
              </p>
              <div className="mt-3">
                <WickermanPanel wickerman={build.wickerman} phase={wickermanPhase(step)} />
              </div>
            </section>
          )}
        </section>

        <BuildFilesPanel
          buildId={build.id}
          game="poe1"
          poe1Build={build.measurements ? build : undefined}
          recommendedPhase={current?.root ?? 'leveling'}
        />

        {build.changelog && build.changelog.length > 0 && (
          <BuildChangelog changelog={build.changelog} />
        )}

      </GuidePageLayout>
    </GuidePageShell>
  );
}
