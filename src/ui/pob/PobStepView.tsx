import type { PobBuild, PobStep } from '../../core/pob/types.ts';
import InventoryPanel from '../InventoryPanel.tsx';
import GemsPoe1 from '../poe1/GemsPoe1.tsx';
import PassiveTreePoe1 from '../poe1/PassiveTreePoe1.tsx';
import GemsPoe2 from '../poe2/GemsPoe2.tsx';
import PassiveTreePoe2 from '../poe2/PassiveTreePoe2.tsx';
import {
  useOfficialPoe1TreeBackgrounds,
  useOfficialTreeArtwork,
} from '../assets/official-tree-artwork.ts';
import {
  getPobStepStats,
  isEmptyPobStep,
  pobCharms,
  pobFlasks,
  pobGearItems,
  pobUniqueNames,
  pobWeaponSkills,
  poe1GemGroups,
  poe1GemInfo,
  poe1TreeView,
  poe2SkillGroups,
  stepShortLabel,
  type PobGeometry,
} from './pob-view-data.ts';

function EmptyStep({ children }: { children: string }) {
  return (
    <p className="rounded-lg border border-ink-700 bg-ink-900/30 p-4 text-xs leading-relaxed text-zinc-400">
      {children}
    </p>
  );
}

function Poe1Tree({ step, geometry }: { step: PobStep; geometry: PobGeometry | null }) {
  const treeArt = useOfficialTreeArtwork('poe1-passive');
  const treeBackgrounds = useOfficialPoe1TreeBackgrounds();
  if (geometry?.game !== 'poe1') {
    return (
      <p role="alert" className="rounded-lg border border-ink-700 bg-ink-950 p-4 text-xs text-zinc-400">
        Passive tree preview unavailable. The imported allocation has {step.treeNodes.length} nodes.
      </p>
    );
  }
  return (
    <PassiveTreePoe1
      key={step.id}
      tree={poe1TreeView(step, geometry.data)}
      label={step.title}
      treeArt={treeArt}
      treeBackgrounds={treeBackgrounds}
      snapshot
    />
  );
}

function Poe2Tree({ build, step, geometry }: { build: PobBuild; step: PobStep; geometry: PobGeometry | null }) {
  if (geometry?.game !== 'poe2') {
    return (
      <p role="alert" className="rounded-lg border border-ink-700 bg-ink-950 p-4 text-xs text-zinc-400">
        Passive tree preview unavailable. The imported allocation has {step.treeNodes.length} nodes.
      </p>
    );
  }
  return (
    <PassiveTreePoe2
      key={step.id}
      allocated={step.treeNodes}
      label={step.title}
      className={build.className}
      snapshot
    />
  );
}

function GemsSection({ build, step }: { build: PobBuild; step: PobStep }) {
  if (step.skills.length === 0) {
    return <EmptyStep>No gems are socketed in this PoB loadout.</EmptyStep>;
  }
  if (build.game === 'poe1') {
    const showQuality = step.skills.some((link) => link.gems.some((gem) => gem.quality > 0));
    return (
      <div className="pob-gems-embed">
        <GemsPoe1
          groups={poe1GemGroups(step)}
          level={step.level}
          showQuality={showQuality}
          gemInfo={poe1GemInfo(step)}
          gear={pobGearItems(step)}
          mainSkill={step.mainSkill}
        />
      </div>
    );
  }
  return (
    <div className="pob-gems-embed">
      <GemsPoe2 groups={poe2SkillGroups(step)} level={step.level} />
    </div>
  );
}

function GearSection({ build, step }: { build: PobBuild; step: PobStep }) {
  const hasGear =
    step.gear.length > 0 ||
    step.jewels.length > 0 ||
    step.flasks.length > 0 ||
    step.charms.length > 0;
  if (!hasGear) return <EmptyStep>No equipment or flasks are equipped in this PoB loadout.</EmptyStep>;
  return (
    <div className="max-w-2xl">
      <InventoryPanel
        gear={pobGearItems(step)}
        flasks={pobFlasks(step)}
        charms={pobCharms(step)}
        uniqueNames={pobUniqueNames(step)}
        note={`${stepShortLabel(step)} · PoB import`}
        annotation="Imported from Path of Building"
        weaponSkills={pobWeaponSkills(step)}
        game={build.game}
      />
    </div>
  );
}

export default function PobStepView({
  build,
  step,
  geometry,
}: {
  build: PobBuild;
  step: PobStep;
  geometry: PobGeometry | null;
}) {
  const stats = getPobStepStats(step, geometry);
  const empty = isEmptyPobStep(step);
  return (
    <>
      <section id="pob-tree" aria-labelledby="pob-tree-title" className="scroll-mt-36">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="pob-tree-title" className="text-lg font-semibold tracking-tight text-white">Passive tree</h2>
          <span className="text-[11px] text-zinc-500">
            {step.title} · {stats.notables.length} notables · {stats.jewels} jewels
          </span>
        </div>
        <div className="pob-sheet-tree mt-3">
          {empty || step.treeNodes.length === 0 ? (
            <EmptyStep>No passive points are allocated in this PoB loadout.</EmptyStep>
          ) : build.game === 'poe1' ? (
            <Poe1Tree step={step} geometry={geometry} />
          ) : (
            <Poe2Tree build={build} step={step} geometry={geometry} />
          )}
        </div>
      </section>

      <section id="pob-gems" aria-labelledby="pob-gems-title" className="scroll-mt-36">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="pob-gems-title" className="text-lg font-semibold tracking-tight text-white">Gems</h2>
          <span className="text-[11px] text-zinc-500">
            {step.title} · {stats.gems} gems · {step.skills.length} groups
          </span>
        </div>
        <div className="mt-2">
          <GemsSection build={build} step={step} />
        </div>
      </section>

      <section id="pob-gear" aria-labelledby="pob-gear-title" className="scroll-mt-36">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="pob-gear-title" className="text-lg font-semibold tracking-tight text-white">Gear</h2>
          <span className="text-[11px] text-zinc-500">
            {step.title} · hover a slot for modifiers
          </span>
        </div>
        <div className="mt-3">
          <GearSection build={build} step={step} />
        </div>
      </section>
    </>
  );
}
