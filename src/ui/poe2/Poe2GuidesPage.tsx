import { useEffect, useState } from 'react';
import GuidePageShell from '../guide/GuidePageShell.tsx';
import CataloguePage from '../catalogue/CataloguePage.tsx';
import { PageHeading } from '../PageHeading.tsx';
import BuildIntroduction from '../BuildIntroduction.tsx';
import StepPicker from '../build/StepPicker.tsx';
import StepPlanPanel from '../StepPlanPanel.tsx';
import InventoryPanel from '../InventoryPanel.tsx';
import Poe2Tree from './Poe2Tree.tsx';
import Poe2AscendancyPanel from './Poe2AscendancyPanel.tsx';
import type { BuildGuide } from '../../core/builds/guide.ts';
import type { SkillGroup, StepPlan } from '../../core/builds/types.ts';
import {
  STEP_ROOT_LABELS,
  resolveStepId,
  type StepViewRoot,
} from '../../core/builds/stepView.ts';
import {
  getPoe2Guide,
  POE2_GUIDES,
  type Poe2Guide,
  type Poe2GuideStep,
} from '../../compiled-data/poe2Guides.ts';

const ROOT_IDS = ['leveling', 'maps', 'endgame'] as const;
const SECTION_IDS = ['introduction', 'guide', 'tree', 'gear', 'ascendancy', 'changelog'] as const;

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

function gemLabel(gem: SkillGroup['gems'][number]): string {
  if (typeof gem === 'string') return gem;
  return gem.maxLevel ? `${gem.name} (max level ${gem.maxLevel})` : gem.name;
}

function ascendancyLabel(node: string): string {
  return node
    .split('-')
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ''}${part.slice(1)}`)
    .join(' ');
}

function GemsTable({ groups }: { groups: SkillGroup[] }) {
  return (
    <section aria-labelledby="gems">
      <h3
        id="gems"
        className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
      >
        Gems at this step
      </h3>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm text-zinc-300">
          <thead>
            <tr className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
              <th className="py-1 pr-4 font-normal">Gear slot</th>
              <th className="py-1 font-normal">Gems, main first</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr key={group.slot} className="border-t border-ink-700 align-top">
                <td className="py-2 pr-4 whitespace-nowrap text-zinc-400">{group.slot}</td>
                <td className="py-2">
                  {group.gems.map((gem, index) => {
                    const label = gemLabel(gem);
                    return (
                      <span key={`${label}-${index}`}>
                        {index > 0 && <span className="text-zinc-600"> · </span>}
                        {label}
                      </span>
                    );
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function GuidePage({ guide, stepId }: { guide: Poe2Guide; stepId: string | null }) {
  const roots = toStepRoots(guide);
  const step = resolveStepId(roots, stepId);
  const orderedSteps = allSteps(guide);
  const stepData = orderedSteps.find((entry) => entry.id === step);
  const stepIndex = orderedSteps.findIndex((entry) => entry.id === step);
  const plan = planFor(stepData);
  const [activeSection, setActiveSection] = useState<string>(SECTION_IDS[0]);
  const selectedTree = guide.tree.checkpoints?.[step] ??
    orderedSteps
      .slice(0, Math.max(stepIndex + 1, 0))
      .reverse()
      .map((entry) => guide.tree.checkpoints?.[entry.id])
      .find(Boolean) ??
    [];
  const selectedAscendancy = guide.tree.ascendancyAllocations?.[step] ?? [];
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

  useEffect(() => {
    let frame = 0;
    const update = () => {
      let current: string = SECTION_IDS[0];
      for (const id of SECTION_IDS) {
        const element = document.getElementById(id);
        if (!element) continue;
        if (element.getBoundingClientRect().top <= 120) current = id;
        else break;
      }
      setActiveSection((previous) => (previous === current ? previous : current));
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [guide.id]);

  const selectStep = (next: string) => {
    window.location.hash = guideAnchorHash(guide.id, next);
  };

  const introduction = {
    summary: guide.summary,
    pros: guide.pros ?? [],
    cons: guide.cons ?? [],
    guide: guide.guide as unknown as BuildGuide,
  };

  const contents = [
    ['introduction', 'Introduction', false],
    ['guide', 'Guide', false],
    ['tree', 'Passive Tree', true],
    ['gear', 'Gear', true],
    ['ascendancy', 'Ascendancy', true],
    ['changelog', 'Changelog', false],
  ] as const;

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <div className="lg:grid lg:grid-cols-[1fr_13rem] lg:gap-8">
        <div className="flex flex-col gap-10">
          <header>
            <PageHeading
              eyebrow={`${guide.className} / ${guide.ascendancy}`}
              title={guide.name}
            />
            {guide.ratings && (
              <p className="mt-2 text-[11px] text-zinc-500">
                tankiness {guide.ratings.tankiness}/10 · single target{' '}
                {guide.ratings.singleTarget ?? '—'}/10 · clear {guide.ratings.clear ?? '—'}/10
                · cost {guide.ratings.cost}/10
              </p>
            )}
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
              {guide.summary}
            </p>
          </header>

          <BuildIntroduction build={introduction} />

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
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">
                Pick a root step, then a sub-step. Everything below follows that choice:
                tree, gems, gear and the UNMEASURED step notes.
              </p>
            </div>

            <StepPicker roots={roots} step={step} onSelect={selectStep} />

            {stepData && (
              <div className="rounded-lg border border-ink-700 bg-ink-900/40 p-3">
                <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">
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
                  className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
                >
                  This step
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">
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
                  className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500"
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
              <GemsTable groups={stepData.gems} />
            )}
          </section>

          <section id="tree" aria-labelledby="tree-title">
            <h2
              id="tree-title"
              className="text-lg font-semibold tracking-tight text-white"
            >
              Passive Tree
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">
              Pinned 0.5.0 tree geometry with this step&apos;s normal allocations
              highlighted. The full node and respec notes are in the Maps play notes
              below; this is a reading aid, not a measured PoB2 tree.
            </p>
            <div className="mt-3">
              <Poe2Tree allocated={selectedTree} label={guide.name} />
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
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">
              Inventory authored from the cited Maxroll planner. Item modifiers are
              source targets, not measured PoB2 gear.
            </p>
            <div className="mt-3">
              {selectedGear.length > 0 ? (
                <InventoryPanel
                  gear={selectedGear}
                  note="authored gear"
                  showFlasks={false}
                  slotLabels={{ 'Weapon 2': 'Offhand' }}
                />
              ) : (
                <p className="rounded-lg border border-ink-700 bg-ink-900/30 p-3 text-xs text-zinc-500">
                  No authored inventory for this step yet.
                </p>
              )}
            </div>
            {selectedCharms.length > 0 && (
              <div className="mt-3 border-t border-ink-700 pt-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
                  Charms
                </h3>
                <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                  {selectedCharms.map((charm) => (
                    <li
                      key={charm.slot}
                      className="rounded border border-ink-700 bg-ink-900/40 p-2"
                    >
                      <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-600">
                        {charm.slot}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-200">{charm.base}</p>
                      {charm.mods.length > 0 && (
                        <p className="mt-0.5 text-[10px] leading-snug text-zinc-500">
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
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">
              {guide.ascendancy} · one major notable per two-point award. The graph
              highlights the points allocated at this step.
            </p>
            <div className="mt-3">
              <Poe2AscendancyPanel
                ascendancyName={guide.ascendancy}
                selectedNodeIds={selectedAscendancy}
              />
            </div>
            <ol className="mt-3 space-y-1 text-sm text-zinc-300">
              {guide.ascendancyOrder.map((entry) => (
                <li key={`${entry.lab}-${entry.node}`}>
                  Lab {entry.lab} — {ascendancyLabel(entry.node)}
                </li>
              ))}
            </ol>
          </section>

          {guide.changelog && guide.changelog.length > 0 && (
            <section id="changelog" aria-labelledby="changelog-title">
              <h2
                id="changelog-title"
                className="text-lg font-semibold tracking-tight text-white"
              >
                Changelog
              </h2>
              <div className="mt-3 space-y-3">
                {guide.changelog.map((entry) => (
                  <section key={`${entry.date}-${entry.season}`}>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                      {entry.season} · {entry.date}
                    </p>
                    <ul className="mt-1 space-y-1 text-sm leading-relaxed text-zinc-300">
                      {entry.notes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </section>
          )}

          <p className="mt-8 border-t border-ink-700 pt-4 text-[11px] leading-relaxed text-zinc-600">
            Pinned game 0.5.0 / PoB2 v0.23.1. Every step is UNMEASURED; schema
            validation is not proof, and the PoE 2 verifier is paused.
          </p>
        </div>

        <aside className="order-first mb-6 lg:order-none lg:mb-0">
          <nav
            aria-label="Contents"
            className="lg:sticky lg:top-20 lg:mt-2 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto text-xs text-zinc-500"
          >
            <div className="mb-5">
              <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-zinc-600">
                Your step
              </p>
              <StepPicker
                roots={roots}
                step={step}
                onSelect={selectStep}
                variant="menu"
              />
            </div>
            <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-zinc-600">
              Contents
            </p>
            <ul className="flex flex-wrap gap-x-3 gap-y-1 lg:flex-col lg:gap-y-2">
              {contents.map(([anchor, label, nested]) => (
                <li key={anchor} className={nested ? 'lg:pl-3' : ''}>
                  <a
                    href={`#${anchor}`}
                    aria-current={activeSection === anchor ? 'location' : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      document
                        .getElementById(anchor)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={
                      activeSection === anchor
                        ? 'text-white underline-offset-2'
                        : 'underline-offset-2 hover:text-zinc-300 hover:underline'
                    }
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </div>
    </main>
  );
}

/** The shared catalogue page renders this list for `game=poe2`. */
export function Poe2Catalogue() {
  return (
    <CataloguePage
      game="poe2"
      title="Builds"
      description="Path of Exile 2 build guides. The guide is unmeasured until the pinned PoE 2 verifier is restored."
      countLabel={`${POE2_GUIDES.length} builds`}
      note={
        <p className="mt-5 rounded border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-200">
          This PoE 2 guide is unmeasured and is not a verified build yet.
        </p>
      }
      entries={POE2_GUIDES.map((guide) => ({
        classLine: `${guide.className} / ${guide.ascendancy}`,
        name: guide.name,
        href: `./build.html?game=poe2#build=${encodeURIComponent(guide.id)}`,
        subtitle: guide.mainSkill,
        summary: guide.summary,
      }))}
    />
  );
}

export default function Poe2GuidesPage() {
  const [route, setRoute] = useState(() => parsePoe2GuideHash(window.location.hash));
  const selected = (route.buildId ? getPoe2Guide(route.buildId) : undefined) ?? POE2_GUIDES[0]!;

  useEffect(() => {
    const update = () => setRoute(parsePoe2GuideHash(window.location.hash));
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  useEffect(() => {
    document.title = `${selected.name} · ExileFoundry`;
  }, [selected]);

  return (
    <GuidePageShell game="poe2">
      <GuidePage key={selected.id} guide={selected} stepId={route.stepId} />
    </GuidePageShell>
  );
}
