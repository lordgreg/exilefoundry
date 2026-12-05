import { useCallback, useEffect, useState } from 'react';
import {
  tryDecodePoe2BuildCode,
  type Inflate,
  type Poe2DecodedBuild,
  type Poe2DecodedGem,
} from '../../core/poe2/pob-code.ts';
import Poe2TreeThumbnail, { Poe2AscendancyPanel } from './Poe2TreeThumbnail.tsx';
import { ascendancyAllocationView } from './ascendancyAllocationView.ts';
import { useOfficialTreeArtwork } from '../assets/officialTreeArtwork.ts';
import Poe2GuideInventory from './Poe2GuideInventory.tsx';
import Tooltip from '../Tooltip.tsx';
import { copyText } from '../download.ts';
import type {
  Poe2BuildArtifact,
  Poe2CheckpointEvidence,
  Poe2Presentation,
} from '../../poe2/builds/catalogue.ts';
import CollapsibleSection from '../build/CollapsibleSection.tsx';
import { gemAttribute, gemColourHex } from './gemColours.ts';

const sectionHeading = 'text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500';
const panelClass = 'rounded-lg border border-ink-700 bg-ink-900/40 p-4';

/** Pinned PoB2 caps, shown as budgets only; no point is granted by the display. */
const POE2_ASCENDANCY_POINT_CAP = 8;
const POE2_WEAPON_SET_POINT_CAP = 24;

const dps = (value: number) =>
  value >= 1_000_000
    ? `${(value / 1_000_000).toFixed(2)}M`
    : value >= 1_000
      ? `${(value / 1_000).toFixed(1)}k`
      : String(value);

/**
 * Labels and formatters for the measurement keys PoB2 records. The list is an
 * allowlist, not a translation layer: a value is only shown when the selected
 * checkpoint's validated report contains it. Unknown numeric keys are still
 * rendered with a neutral label so no validated measurement is discarded.
 */
const measurementDefinitions = [
  ['hitDps', 'Hit DPS', dps],
  ['ehp', 'Effective hit pool', (value: number) => String(Math.round(value))],
  ['physicalMaxHit', 'Physical max hit', (value: number) => String(Math.round(value))],
  ['life', 'Maximum life', (value: number) => String(Math.round(value))],
  ['energyShield', 'Energy shield', (value: number) => String(Math.round(value))],
  ['manaRegen', 'Mana regeneration', (value: number) => value.toFixed(1)],
  ['manaSpendRate', 'Mana spend rate', (value: number) => value.toFixed(1)],
  ['manaUnreserved', 'Unreserved mana', (value: number) => String(Math.round(value))],
  ['manaCost', 'Mana cost', (value: number) => value.toFixed(1)],
  ['fireResist', 'Fire resistance', (value: number) => `${Math.round(value)}%`],
  ['coldResist', 'Cold resistance', (value: number) => `${Math.round(value)}%`],
  ['lightningResist', 'Lightning resistance', (value: number) => `${Math.round(value)}%`],
  ['chaosResist', 'Chaos resistance', (value: number) => `${Math.round(value)}%`],
  ['strength', 'Strength', (value: number) => String(Math.round(value))],
  ['dexterity', 'Dexterity', (value: number) => String(Math.round(value))],
  ['intelligence', 'Intelligence', (value: number) => String(Math.round(value))],
  ['spirit', 'Spirit', (value: number) => String(Math.round(value))],
  ['unreservedSpirit', 'Unreserved spirit', (value: number) => String(Math.round(value))],
  ['speed', 'Speed', (value: number) => value.toFixed(2)],
] as const;

const measurementFormatters = new Map<string, (value: number) => string>(
  measurementDefinitions.map(([key, , format]) => [key, format]),
);

function metricLabel(key: string): string {
  const defined = measurementDefinitions.find(([candidate]) => candidate === key);
  if (defined) return defined[1];
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (character) => character.toUpperCase());
}

function formatMetric(key: string, value: number): string {
  const format = measurementFormatters.get(key);
  return format ? format(value) : String(Math.round(value * 100) / 100);
}

type Transition = NonNullable<Poe2BuildArtifact['transitions']>[number];

interface Poe2StagePanelProps {
  step: {
    id: string;
    trigger: string;
    description: string;
    notes?: string;
    placeholder?: boolean;
    pobCode?: string;
    gates?: readonly { metric: string; category: string; minimum: number }[];
  };
  presentationStep?: NonNullable<Poe2Presentation['steps']>[string];
  transition?: Transition;
  progression?: readonly { id: string; trigger: string; kind?: 'campaign' | 'endgame' }[];
  checkpoint: Poe2CheckpointEvidence | undefined;
  previousNodes?: readonly number[];
  requirements?: Poe2BuildArtifact['requirements'];
  ascendancy?: string | null;
  ascendancyOrder?: readonly string[];
  /** Shared Window 1/Window 2 contract; parsed as unknown to avoid duplicating its type. */
  ascendancyAllocation?: unknown;
  inflate?: Inflate;
  comparing?: boolean;
  onToggleComparison?: () => void;
  comparison?: Poe2TreeComparisonProps;
  stageLabels?: ReadonlyMap<string, string>;
  anchorId?: string | null;
}

/** Copy the exact PoB2 code for this checkpoint, styled like the PoE 1 section. */
function Poe2PobCode({ code }: { code?: string }) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  if (!code) {
    return <p className="text-sm text-zinc-500">No PoB2 code is attached to this checkpoint.</p>;
  }
  return (
    <div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={async () => setCopied((await copyText(code)) ? 'ok' : 'fail')}
          className="rounded border border-ink-600 bg-ink-800/60 px-3 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200"
        >
          {copied === 'ok' ? 'Copied' : copied === 'fail' ? 'Copy failed' : 'Copy PoB2 code'}
        </button>
        <span className="text-[10px] text-zinc-600">{(code.length / 1024).toFixed(1)} KB</span>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] text-zinc-500 hover:text-zinc-300">
          show the code
        </summary>
        <textarea
          readOnly
          value={code}
          rows={4}
          spellCheck={false}
          aria-label="PoB2 build code"
          className="mt-2 w-full resize-y rounded border border-ink-700 bg-ink-950/60 p-2 font-mono text-[10px] leading-snug text-zinc-400"
        />
      </details>
    </div>
  );
}

interface GemGroup {
  id: number;
  main?: Poe2DecodedGem;
  supports: Poe2DecodedGem[];
}

/** One decoded gem with a hover/focus tooltip limited to decoded facts. */
function GemEntry({ gem, emphasis = false }: { gem: Poe2DecodedGem; emphasis?: boolean }) {
  const role = gem.role === 'main' ? 'Main skill' : 'Support';
  const attribute = gemAttribute(gem.gemId);
  return (
    <Tooltip
      asChild
      preferredSide="above"
      className="w-72 p-2.5"
      content={
        <>
          <strong className="block" style={{ color: gemColourHex(gem.gemId) }}>{gem.name}</strong>
          <span className="block text-zinc-400">
            {role} · Level {gem.level} · Quality {gem.quality}%
          </span>
          {attribute && (
            <span className="block capitalize text-zinc-500">{attribute} gem · pinned PoB2 metadata</span>
          )}
          <span className="block text-zinc-500">Enabled in this checkpoint&apos;s PoB2 code.</span>
          {!attribute && (
            <span className="mt-1 block text-[10px] text-zinc-600">
              No verified colour metadata for this gem; neutral styling is used.
            </span>
          )}
        </>
      }
    >
      <span
        tabIndex={0}
        className="inline-flex flex-col rounded border border-transparent outline-none transition-colors hover:border-ink-600 focus-visible:ring-2 focus-visible:ring-gold-400/70"
      >
        <span
          className={emphasis ? 'text-sm font-semibold' : 'text-sm'}
          style={{ color: gemColourHex(gem.gemId) }}
        >
          {gem.name}
        </span>
        <span className="mt-0.5 text-[11px] text-zinc-500">
          {role} · L{gem.level}
          {gem.quality > 0 && ` · Q${gem.quality}%`}
        </span>
      </span>
    </Tooltip>
  );
}

/** PoE 1-style gem table, adapted to PoE 2 skill groups. */
function SkillsPanel({
  skills,
  level,
}: {
  skills: Poe2DecodedBuild['skills'];
  level: number;
}) {
  const enabledSkills = skills.filter((skill) => skill.enabled);
  if (enabledSkills.length === 0) return null;
  const groups = new Map<number, GemGroup>();
  for (const gem of enabledSkills) {
    const group = groups.get(gem.group) ?? { id: gem.group, supports: [] };
    if (gem.role === 'main' && !group.main) group.main = gem;
    else group.supports.push(gem);
    groups.set(gem.group, group);
  }
  const orderedGroups = [...groups.values()].sort((a, b) => a.id - b.id);
  return (
    <section id="gems" aria-labelledby="gems-heading" className="scroll-mt-[15rem] lg:scroll-mt-24">
      <h3 id="gems-heading" className={sectionHeading}>Gems at level {level}</h3>
      <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
        Decoded from this checkpoint&apos;s PoB2 code. Main skills come first; supports stay in the
        group that contains them. Colour follows the pinned gem attribute metadata, with neutral
        styling when a gem has no recorded colour.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm text-zinc-300">
          <thead>
            <tr className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
              <th className="py-1 pr-4 font-normal">Skill group</th>
              <th className="py-1 font-normal">Gems, main first</th>
            </tr>
          </thead>
          <tbody>
            {orderedGroups.map((group) => (
              <tr key={group.id} className="border-t border-ink-700 align-top" data-gem-group={group.id}>
                <td className="py-2 pr-4 whitespace-nowrap text-zinc-400">
                  Group {group.id}
                </td>
                <td className="py-2">
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                    {group.main ? (
                      <GemEntry gem={group.main} emphasis />
                    ) : (
                      <span className="text-[11px] text-zinc-600">No enabled main gem decoded.</span>
                    )}
                    {group.supports.map((gem, index) => (
                      <span key={`${gem.name}-${index}`} className="text-zinc-600">
                        <GemEntry gem={gem} />
                      </span>
                    ))}
                    {group.supports.length === 0 && (
                      <span className="text-[11px] text-zinc-600">No enabled supports.</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * The selected checkpoint's measurements in the same "measured / gate" shape
 * the PoE 1 gate report uses. Targets come only from `gateChecks`, so a draft
 * with no calibrated gates shows the measured values without inventing a pass.
 */
function Poe2MeasuredValues({ checkpoint }: { checkpoint: Poe2CheckpointEvidence | undefined }) {
  const measurements = checkpoint?.measurements ?? {};
  const gateChecks = checkpoint?.gateChecks ?? [];
  const gateByMetric = new Map(gateChecks.map((gate) => [gate.metric, gate]));
  const entries: { key: string; label: string; value: number }[] =
    measurementDefinitions.flatMap(([key, label]) => {
      const value = measurements[key];
      return Number.isFinite(value) ? [{ key, label, value: value! }] : [];
    });
  for (const key of Object.keys(measurements).sort()) {
    if (entries.some((entry) => entry.key === key)) continue;
    const value = measurements[key];
    if (!Number.isFinite(value)) continue;
    entries.push({ key, label: metricLabel(key), value: value! });
  }
  if (entries.length === 0) {
    return (
      <CollapsibleSection id="gates" title="Gate report" storageKey="poe2-build-gate-open">
        <p className="mt-3 text-xs text-zinc-500">No measured values are recorded for this checkpoint yet.</p>
      </CollapsibleSection>
    );
  }
  const failures = gateChecks.filter((gate) => !gate.passed).length;
  const gateState = gateChecks.length === 0 ? 'not-evaluated' : failures === 0 ? 'pass' : 'fail';
  return (
    <CollapsibleSection
      id="gates"
      title="Gate report"
      storageKey="poe2-build-gate-open"
      summary={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-500">
          <span className={gateState === 'pass'
            ? 'rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 uppercase tracking-wide text-emerald-300'
            : gateState === 'fail'
              ? 'rounded border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5 uppercase tracking-wide text-rose-300'
              : 'rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 uppercase tracking-wide text-amber-300'}>
            {gateState === 'pass' ? 'pass' : gateState === 'fail' ? 'fail' : 'not evaluated'}
          </span>
          <span>Hit DPS <span className="text-zinc-200">{measurements.hitDps === undefined ? '—' : formatMetric('hitDps', measurements.hitDps)}</span></span>
          <span>Life <span className="text-zinc-200">{measurements.life === undefined ? '—' : formatMetric('life', measurements.life)}</span></span>
        </span>
      }
    >
      <div data-testid="poe2-measured-values" data-gate-state={gateState}>
      <p className="mt-1 text-xs text-zinc-500">
        From the selected checkpoint&apos;s validated report; not authored.
      </p>
      {gateState === 'not-evaluated' && (
        <p role="status" className="mt-2 rounded border border-amber-700/40 bg-amber-900/20 p-2 text-[11px] leading-snug text-amber-200">
          Gate evaluation: not recorded for this checkpoint. These values are measured, but a
          draft or uncalibrated checkpoint is not gate-evaluated — this is not a gate failure.
        </p>
      )}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[10px] uppercase tracking-[0.14em] text-zinc-600">
              <th className="py-1.5 pr-3 font-normal">Metric</th>
              <th className="py-1.5 pr-3 font-normal">Measured</th>
              <th className="py-1.5 font-normal">Gate</th>
            </tr>
          </thead>
          <tbody>
            {entries.map(({ key, label, value }) => {
              const gate = gateByMetric.get(key);
              return (
                <tr key={key} className="border-t border-ink-800/80" data-metric={key}>
                  <td className="py-1 pr-3 text-zinc-500">{label}</td>
                  <td className="py-1 pr-3 text-zinc-200">{formatMetric(key, value)}</td>
                  <td className={gate && !gate.passed ? 'py-1 text-rose-300' : 'py-1 text-zinc-500'}>
                    {gate ? `>= ${formatMetric(key, gate.minimum)}` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      </div>
    </CollapsibleSection>
  );
}

interface Poe2PobCodeDiagnosticsProps {
  step: { id: string; pobCode?: string; notes?: string; description?: string };
  checkpoint: Poe2CheckpointEvidence | undefined;
  build?: Poe2BuildArtifact;
}

/**
 * Expandable developer evidence for the selected stage. It is opt-in
 * (`VITE_POE2_DIAGNOSTICS=1`) so the normal guide reading flow carries no
 * internal node IDs or hashes.
 */
export function Poe2PobCodeDiagnostics({ step, checkpoint, build }: Poe2PobCodeDiagnosticsProps) {
  const hasDiagnostics = Boolean(step.pobCode) || Boolean(step.notes) ||
    Boolean(step.description) || Boolean(build) ||
    Boolean(checkpoint?.codeSha256) || Boolean(checkpoint?.inputSha256) ||
    Boolean(checkpoint?.measurements);
  if (!hasDiagnostics) return null;
  return (
    <details className="rounded-lg border border-ink-700 bg-ink-900/20 p-4">
      <summary className="cursor-pointer text-[11px] text-zinc-600 hover:text-zinc-400">Developer diagnostics</summary>
      <div className="mt-3 space-y-2">
        {build && (
          <div className="rounded border border-ink-800 p-2 text-[10px] text-zinc-500">
            <p className="uppercase tracking-wide text-zinc-600">Build provenance</p>
            <p className="mt-1 break-all font-mono">Seed SHA-256: {build.evidence.seedSha256}</p>
            <p>PoE 2 {build.gameVersion} · PoB2 {build.evidence.pobVersion} · {build.evidence.status}</p>
            <p className="break-all font-mono">Patch: {build.evidence.patchHash}</p>
          </div>
        )}
        {(step.description || step.notes) && (
          <div className="rounded border border-ink-800 p-2 text-[10px] leading-relaxed text-zinc-500">
            <p className="uppercase tracking-wide text-zinc-600">Checkpoint notes</p>
            <p className="mt-1 whitespace-pre-wrap">{step.description}</p>
            {step.notes && <p className="mt-1 whitespace-pre-wrap">{step.notes}</p>}
          </div>
        )}
        {step.pobCode && (
          <div className="rounded border border-ink-700 bg-ink-950 p-2">
            <dt className="text-[10px] uppercase tracking-wide text-zinc-500">PoB2 build code</dt>
            <textarea readOnly value={step.pobCode}
              className="mt-1 w-full break-all font-mono text-[10px] text-zinc-300 bg-ink-950 p-2" />
          </div>
        )}
        {checkpoint && (
          <>
            {(checkpoint.codeSha256 || checkpoint.inputSha256) && (
              <div className="rounded border border-ink-800 p-2">
                <p className="text-[10px] uppercase tracking-wide text-zinc-600">Checkpoint provenance</p>
                <dl className="mt-1 grid gap-1 text-[10px] text-zinc-500">
                  {checkpoint.codeSha256 && (
                    <div><dt>PoB2 code SHA-256</dt><dd className="break-all font-mono">{checkpoint.codeSha256}</dd></div>
                  )}
                  {checkpoint.inputSha256 && (
                    <div><dt>Measurement input SHA-256</dt><dd className="break-all font-mono">{checkpoint.inputSha256}</dd></div>
                  )}
                </dl>
              </div>
            )}
            {checkpoint.allocatedNodeIds && checkpoint.allocatedNodeIds.length > 0 && (
              <div className="rounded border border-ink-700 bg-ink-950 p-2">
                <dt className="text-[10px] uppercase tracking-wide text-zinc-500">Allocated node IDs</dt>
                <p className="mt-1 break-all font-mono text-[10px] text-zinc-300">
                  {checkpoint.allocatedNodeIds.join(', ')}
                </p>
              </div>
            )}
            {checkpoint.weaponSetAssignments && checkpoint.weaponSetAssignments.length > 0 && (
              <div className="mt-2 rounded border border-ink-700 bg-ink-950 p-2">
                <dt className="text-[10px] uppercase tracking-wide text-zinc-500">Weapon set assignments</dt>
                {checkpoint.weaponSetAssignments.map((assignment) => (
                  <div key={assignment.weaponSet} className="mt-0.5 text-sm text-zinc-200">
                    Set {assignment.weaponSet}: {assignment.nodeIds.map(String).join(', ') || 'none'}
                  </div>
                ))}
              </div>
            )}
            {checkpoint.measurements && (
              <div className="rounded border border-ink-700 bg-ink-950 p-2">
                <dt className="text-[10px] uppercase tracking-wide text-zinc-500">All report measurements (raw precision)</dt>
                <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  {Object.entries(checkpoint.measurements).map(([name, value]) => (
                    <div key={name}>
                      <dt className="text-zinc-500">{name}</dt>
                      <dd className="break-all font-mono text-zinc-300">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </>
        )}
      </div>
    </details>
  );
}

interface Poe2TreeComparisonProps {
  checkpoints: readonly Poe2CheckpointEvidence[];
  firstId: string;
  secondId: string;
  onChange: (next: { first: string; second: string }) => void;
  onTreeSettled?: () => void;
  labels?: ReadonlyMap<string, string>;
}

/** Independent passive-tree comparison selectors for any two measured stages. */
export function Poe2TreeComparison({
  checkpoints,
  firstId,
  secondId,
  onChange,
  onTreeSettled,
  labels,
}: Poe2TreeComparisonProps) {
  const treeArt = useOfficialTreeArtwork('poe2-passive');
  const comparable = checkpoints.filter((checkpoint) =>
    Array.isArray(checkpoint.allocatedNodeIds) && checkpoint.allocatedNodeIds!.length > 0,
  );
  const first = comparable.find((checkpoint) => checkpoint.id === firstId);
  const second = comparable.find((checkpoint) => checkpoint.id === secondId);
  const labelFor = (id: string) => labels?.get(id) ?? id;
  return (
    <div>
      {comparable.length >= 2 ? (
        <>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-zinc-400">
              First tree stage
              <select
                value={firstId}
                onChange={(event) => onChange({ first: event.target.value, second: secondId })}
                aria-label="First tree stage"
                className="mt-1 block w-full rounded border border-ink-600 bg-ink-950 px-2 py-1.5 text-sm text-zinc-200"
              >
                {comparable.map((checkpoint) => (
                  <option key={checkpoint.id} value={checkpoint.id}>
                    {labelFor(checkpoint.id)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-zinc-400">
              Second tree stage
              <select
                value={secondId}
                onChange={(event) => onChange({ first: firstId, second: event.target.value })}
                aria-label="Second tree stage"
                className="mt-1 block w-full rounded border border-ink-600 bg-ink-950 px-2 py-1.5 text-sm text-zinc-200"
              >
                {comparable.map((checkpoint) => (
                  <option key={checkpoint.id} value={checkpoint.id}>
                    {labelFor(checkpoint.id)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {first && second && (
            <div className="mt-4">
              <Poe2TreeThumbnail
                nodes={second.allocatedNodeIds!.map(String)}
                previousNodes={first.allocatedNodeIds!.map(String)}
                weaponSetAssignments={second.weaponSetAssignments}
                label={`${labelFor(first.id)} to ${labelFor(second.id)} passive tree comparison`}
                onSettled={onTreeSettled}
                treeArt={treeArt}
              />
            </div>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-zinc-400">
          A comparison needs at least two measured checkpoints with recorded allocation IDs.
        </p>
      )}
    </div>
  );
}

type Poe2EvidenceState =
  | 'missing-report'
  | 'missing-evidence'
  | 'missing-code'
  | 'code-mismatch'
  | 'ready';

const EVIDENCE_MESSAGES: Record<Exclude<Poe2EvidenceState, 'ready'>, string> = {
  'missing-report': 'The matching checkpoint report is missing.',
  'missing-evidence': 'The matching checkpoint report is missing measurements, passive allocation, or code-hash evidence.',
  'missing-code': 'No matching PoB2 build code is attached to this stage.',
  'code-mismatch': 'The checkpoint report and progression stage contain different PoB2 codes.',
};

function evidenceStateFor(
  step: Poe2StagePanelProps['step'],
  checkpoint: Poe2CheckpointEvidence | undefined,
): Poe2EvidenceState {
  if (!checkpoint) return 'missing-report';
  if (!checkpoint.measurements || !Array.isArray(checkpoint.allocatedNodeIds) ||
      !checkpoint.codeSha256) return 'missing-evidence';
  if (!step.pobCode) return 'missing-code';
  if (checkpoint.pobCode !== step.pobCode) return 'code-mismatch';
  return 'ready';
}

/** Ordinary/ascendancy/weapon-set counters, kept separate from allocations. */
function PointCounters({
  checkpoint,
  level,
}: {
  checkpoint: Poe2CheckpointEvidence | undefined;
  level: number;
}) {
  const counts = checkpoint?.pointAccounting?.counts;
  if (!counts) return null;
  const counters = [
    { label: 'Ordinary', allocated: counts.ordinary, budget: level - 1 },
    { label: 'Ascendancy', allocated: counts.ascendancy, budget: POE2_ASCENDANCY_POINT_CAP },
    { label: 'Weapon set 1', allocated: counts.weaponSet1, budget: POE2_WEAPON_SET_POINT_CAP },
    { label: 'Weapon set 2', allocated: counts.weaponSet2, budget: POE2_WEAPON_SET_POINT_CAP },
  ];
  return (
    <div className="mt-2 rounded border border-ink-700 bg-ink-900/40 px-3 py-2">
      <dl aria-label="Passive point counters" className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        {counters.map((counter) => (
          <div key={counter.label}>
            <dt className="text-[10px] uppercase tracking-wide text-zinc-500">{counter.label}</dt>
            <dd className="text-zinc-200">
              {counter.allocated ?? '—'} / {counter.budget}
              <span className="ml-1 text-[10px] text-zinc-600">allocated / budget</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">
        Ordinary points are one per character level after level 1. Weapon-set points come from
        campaign quest rewards; this guide spends none. Ascendancy points come only from trial
        award sets.
      </p>
    </div>
  );
}

function ThisStep({
  step,
  presentationStep,
  transition,
  decoded,
}: {
  step: Poe2StagePanelProps['step'];
  presentationStep?: Poe2StagePanelProps['presentationStep'];
  transition?: Transition;
  decoded: Poe2DecodedBuild | null;
}) {
  const goal = presentationStep?.goal ?? step.description;
  const changes = presentationStep?.changes ??
    transition?.actions.flatMap((action) => action.changes) ?? [];
  const unverified = transition?.actions.some(
    (action) => action.availability?.classification === 'D',
  );
  return (
    <div
      id="this-step"
      className="scroll-mt-[15rem] lg:scroll-mt-24"
      data-transition-id={transition?.id}
    >
      <h3 id="stage-content-heading" className={sectionHeading}>This step</h3>
      <p className="mt-1 text-xs leading-relaxed text-zinc-300">{goal}</p>
      {decoded && (
        <p className="mt-1 text-[11px] text-zinc-500">
          Level {decoded.level} · {decoded.className}
          {decoded.ascendClassName && decoded.ascendClassName !== 'None' && ` · ${decoded.ascendClassName}`}
        </p>
      )}
      {changes.length > 0 && (
        <div className="mt-3">
          <h4 className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">What changes</h4>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-relaxed text-zinc-400">
            {changes.map((change) => <li key={change}>{change}</li>)}
          </ul>
        </div>
      )}
      {presentationStep?.trial && (
        <p className="mt-2 rounded border border-ink-700 bg-ink-900/40 px-2 py-1.5 text-[11px] leading-relaxed text-zinc-400">
          <span className="font-medium text-zinc-300">Ascension trial:</span> {presentationStep.trial}
        </p>
      )}
      {unverified && (
        <p role="status" className="mt-2 text-[11px] leading-relaxed text-amber-200/80">
          Availability of the gems, items or trial points in this step is unverified for PoE 2
          0.5.0. Use only what the client has granted.
        </p>
      )}
    </div>
  );
}

/**
 * Renders the selected stage's decoded character, skills, equipment and measured
 * values and the PoB2 code copy. Developer diagnostics render below Changelog.
 * Fails closed: when the code or evidence cannot be verified, code-derived
 * content is hidden and the exact measured code is only offered when the
 * checkpoint matches it.
 */
export function Poe2StagePanel({
  step, presentationStep, transition, progression = [step], checkpoint, requirements,
  ascendancy, ascendancyOrder, ascendancyAllocation, inflate, previousNodes, comparing, onToggleComparison,
  comparison, stageLabels, anchorId,
}: Poe2StagePanelProps) {
  const treeArt = useOfficialTreeArtwork('poe2-passive');
  const evidenceState = evidenceStateFor(step, checkpoint);
  const evidenceMessage = evidenceState === 'ready' ? null : EVIDENCE_MESSAGES[evidenceState];
  const codesMatch = evidenceState === 'ready';
  const [decoded, setDecoded] = useState<Poe2DecodedBuild | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const [loading, setLoading] = useState(codesMatch);

  useEffect(() => {
    if (!codesMatch) {
      setDecoded(null);
      setDecodeError(null);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setDecoded(null);
    setDecodeError(null);
    void tryDecodePoe2BuildCode(step.pobCode!, inflate).then((result) => {
      if (!active) return;
      setLoading(false);
      if (result.ok) setDecoded(result.build);
      else setDecodeError(result.reason);
    });
    return () => { active = false; };
  }, [step.pobCode, checkpoint, inflate, codesMatch]);

  const [treeSettled, setTreeSettled] = useState(false);
  const markTreeSettled = useCallback(() => setTreeSettled(true), []);
  const stageId = `step-${step.id}`;
  // The tree is driven by the selected checkpoint report, not by the transient
  // decoded state. That keeps the same tree component mounted while a step's
  // code decodes, so its zoom and pan survive the switch (as in PoE 1).
  const treeNodes = evidenceState === 'ready' ? checkpoint?.allocatedNodeIds : undefined;
  const allocationView = ascendancyAllocationView({
    contract: ascendancyAllocation,
    ascendancy,
    checkpointId: checkpoint?.id,
    fallbackOrder: ascendancyOrder,
    fallbackNodeIds: checkpoint?.allocatedNodeIds,
  });
  const treeLevel = checkpoint?.pointAccounting?.observedLevel ?? decoded?.level;
  const showComparison = Boolean(comparing && comparison);
  const hasTree = showComparison || Boolean(treeNodes?.length);
  useEffect(() => {
    if (loading || !anchorId || !['tree', 'gear', 'gems', 'pob'].includes(anchorId)) return;
    const target = document.getElementById(anchorId);
    if (target && hasTree && !treeSettled && anchorId !== 'tree') return;
    (target ?? document.getElementById(stageId))?.scrollIntoView?.({ behavior: 'smooth' });
  }, [decoded, loading, anchorId, stageId, hasTree, treeSettled]);

  return (
    <section id={stageId} aria-labelledby="stage-content-heading" className="flex scroll-mt-[15rem] lg:scroll-mt-24 flex-col gap-6">
      <ThisStep step={step} presentationStep={presentationStep} transition={transition} decoded={decoded} />

      {step.placeholder ? (
        <p role="status" className="rounded border border-ink-800 bg-ink-950/20 p-3 text-xs text-zinc-500">
          Placeholder step · guide instructions and checkpoint measurements have not been authored.
        </p>
      ) : loading ? (
        <p className="text-sm text-zinc-400">Decoding this checkpoint's PoB2 build code…</p>
      ) : evidenceMessage ? (
        <div className="rounded border border-amber-700/50 bg-amber-900/20 p-3 text-sm text-amber-100">
          <p>{evidenceMessage}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-amber-200/80">
            Code-derived sections are hidden and no measured code is offered for this stage.
          </p>
        </div>
      ) : decodeError ? (
        <div className="rounded border border-rose-700/50 bg-rose-900/20 p-3 text-sm text-rose-200">
          Could not validate this checkpoint’s PoB2 build code: {decodeError}.
          <span className="mt-1 block text-[11px] leading-relaxed text-rose-200/80">
            All stage evidence is withheld until this code validates. The exact recorded code
            remains available below; checkpoint hashes are in developer diagnostics.
          </span>
        </div>
      ) : !decoded ? (
        <p className="text-sm text-zinc-500">No PoB2 build code is attached to this checkpoint.</p>
      ) : null}

      {step.placeholder ? (
        <div className={panelClass}>
          <section aria-labelledby={`look-${step.id}`}>
            <h4 id={`look-${step.id}`} className="text-[10px] uppercase tracking-[0.16em] text-gold-200">
              Attributes to look for
            </h4>
            <p className="mt-1.5 text-xs text-zinc-500">
              TBD — no verified attribute requirements are recorded for this step.
            </p>
          </section>
        </div>
      ) : decoded && requirements && (
        <div className={panelClass}>
          <AttributesToLookFor
            requirements={requirements}
            skills={decoded.skills}
            stepId={step.id}
            progression={progression}
            measurements={checkpoint?.measurements ?? {}}
          />
        </div>
      )}

      {(decoded || step.placeholder) && <Poe2MeasuredValues checkpoint={checkpoint} />}

      {(((evidenceState === 'ready' && (hasTree || onToggleComparison)) ||
        (showComparison && comparison))) && (
        <section id="tree" aria-labelledby="tree-heading" className="scroll-mt-[15rem] lg:scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="tree-heading" className={sectionHeading}>
              {showComparison ? 'Passive Tree Comparison' :
                treeLevel ? `Passive Tree at level ${treeLevel}` : 'Passive Tree'}
            </h3>
            {onToggleComparison && (
              <button type="button" onClick={onToggleComparison} aria-pressed={showComparison}
                className="rounded-md border border-ink-700 px-2.5 py-1.5 text-[11px] text-zinc-300 hover:border-gold-400/50">
                Compare passive tree stages
              </button>
            )}
          </div>
          {treeLevel && <PointCounters checkpoint={checkpoint} level={treeLevel} />}
          {showComparison && comparison ? (
            <div className="mt-3">
              <Poe2TreeComparison {...comparison} labels={stageLabels} onTreeSettled={markTreeSettled} />
            </div>
          ) : treeNodes?.length ? (
            <div className="mt-3">
              <Poe2TreeThumbnail
                nodes={treeNodes.map(String)}
                previousNodes={previousNodes?.map(String)}
                weaponSetAssignments={checkpoint?.weaponSetAssignments}
                label={`${stageLabels?.get(step.id) ?? step.id} passive tree`}
                onSettled={markTreeSettled}
                treeArt={treeArt}
              />
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-zinc-500">No passive allocation is available for this step.</p>
          )}
        </section>
      )}

      {decoded && (
        <>
          {(presentationStep?.gearPriorities?.length ||
            decoded.slots.some(({ itemId }) => decoded.items.some(({ id }) => id === itemId))) && (
            <section id="gear" aria-labelledby="gear-heading" className="scroll-mt-[15rem] lg:scroll-mt-24">
              <h3 id="gear-heading" className={sectionHeading}>Gear at level {decoded.level}</h3>
              {presentationStep?.gearPriorities?.length ? (
                <div className="mt-2 rounded border border-ink-700 bg-ink-900/40 px-3 py-2">
                  <h4 className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                    What to look for on each slot
                  </h4>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs leading-relaxed text-zinc-400">
                    {presentationStep.gearPriorities.map((priority) => (
                      <li key={priority}>{priority}</li>
                    ))}
                  </ul>
                  <p className="mt-1 text-[10px] text-zinc-600">
                    Priorities are player guidance, not measured requirements or a shopping list.
                  </p>
                </div>
              ) : null}
              {decoded.slots.some(({ itemId }) => decoded.items.some(({ id }) => id === itemId)) ? (
                <>
                  <p className="mt-2 text-[11px] text-zinc-500">
                    Modeled gear from this checkpoint’s PoB2 code. Inspect each slot for its modifiers.
                  </p>
                  <div className="mt-3"><Poe2GuideInventory build={decoded} /></div>
                </>
              ) : (
                <p className="mt-2 text-[11px] text-zinc-500">
                  No equipment is modeled for this saved state. Use any item you can equip.
                </p>
              )}
            </section>
          )}
          <SkillsPanel skills={decoded.skills} level={decoded.level} />
          {ascendancy && (
            <section id="ascendancy" aria-labelledby="ascendancy-heading" className="scroll-mt-[15rem] lg:scroll-mt-24">
              <h3 id="ascendancy-heading" className={sectionHeading}>Ascendancy</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                Pinned Chronomancer topology. Numbered nodes follow the authored spending order;
                only the nodes recorded for this checkpoint are highlighted.
              </p>
              <div className="mt-3">
                <Poe2AscendancyPanel
                  ascendancy={ascendancy}
                  checkpointId={checkpoint?.id}
                  selectedNodeIds={allocationView.allocatedNodeIds}
                  order={allocationView.order}
                  awardAvailability={allocationView.awardAvailability}
                  pointCap={POE2_ASCENDANCY_POINT_CAP}
                />
              </div>
            </section>
          )}
        </>
      )}

      <section id="pob" aria-labelledby="pob-heading" className="space-y-3 scroll-mt-[15rem] lg:scroll-mt-24">
        <h3 id="pob-heading" className={sectionHeading}>Path of Building</h3>
        {codesMatch ? (
          <>
            <p className="text-[11px] leading-relaxed text-zinc-500">
              {decoded
                ? 'Copy the exact PoB2 code measured for this checkpoint, then import it into Path of Building 2. The values above are what the pinned verifier measured from this code.'
                : 'This checkpoint’s code could not be decoded, so all code-derived fields are withheld above. The exact recorded code remains available here; hashes are in developer diagnostics below. No measured values are implied.'}
            </p>
            <Poe2PobCode code={step.pobCode} />
            <p className="text-[10px] leading-relaxed text-zinc-600">
              A public “Open build” paste for this draft is not published yet, so no external link
              is shown. Creating one is outside this local review.
            </p>
          </>
        ) : (
          <p role="status" className="rounded border border-ink-700 bg-ink-950/40 p-3 text-[11px] leading-relaxed text-zinc-400">
            {evidenceState === 'code-mismatch'
              ? 'This stage’s authored PoB2 code does not match the checkpoint report code. It is not offered for import because it is not the measured code.'
              : evidenceState === 'missing-report'
                ? 'The matching checkpoint report is missing, so the authored PoB2 code cannot be confirmed as the measured code and is not offered for import.'
                : evidenceState === 'missing-evidence'
                  ? 'The checkpoint report is missing measurements or passive allocation evidence, so its code is not offered as a measured code.'
                  : 'No PoB2 code is attached to this stage.'}
          </p>
        )}
      </section>
    </section>
  );
}

/**
 * Authored attribute/resource requirements that apply to the selected stage.
 * A requirement whose stage cannot be resolved is never shown as verified.
 */
function AttributesToLookFor({
  requirements,
  skills,
  stepId,
  progression,
  measurements,
}: {
  requirements: Poe2BuildArtifact['requirements'];
  skills: readonly { name: string; level: number; enabled: boolean; role: 'main' | 'support' }[];
  stepId: string;
  progression: readonly { id: string; trigger: string }[];
  measurements: Readonly<Record<string, number>>;
}) {
  const normalize = (value: string) => value.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
  const applicability = (appliesTo: string) => {
    const match = /^(.+?)\s+level\s*[:#]?\s*(\d+)\b/i.exec(appliesTo.trim().replace(/\s+/g, ' '));
    if (!match) {
      const value = appliesTo.toLowerCase().replace(/[-_]/g, ' ');
      const current = value.includes(stepId.toLowerCase().replace(/[-_]/g, ' '));
      const anotherStage = progression.some((candidate) => candidate.id !== stepId &&
        candidate.id.toLowerCase().split(/[-_]/).some((word) =>
          word.length > 2 && new RegExp(`(^|[^a-z0-9])${word}([^a-z0-9]|$)`).test(value),
        ));
      return { matches: current, relevant: current || !anotherStage };
    }
    const gemName = match[1].replace(/[\s(),;:\-\[\]]+$/, '').trim();
    const context = appliesTo.slice(match[0].length).toLowerCase().replace(/[-_]/g, ' ');
    const targetLevel = /\blevel\s+(\d+)\b/i.exec(context)?.[1];
    const idWords = progression.map((candidate) => ({
      candidate,
      words: candidate.id.toLowerCase().split(/[-_]/)
        .filter((word) => word.length > 2 && word !== 'level' && !/^\d+$/.test(word)),
    }));
    const identifiesStage = idWords.filter(({ candidate, words }) => {
      const hasContextWord = (word: string) =>
        new RegExp(`(^|[^a-z0-9])${word}([^a-z0-9]|$)`).test(context);
      const normalizedId = candidate.id.toLowerCase().replace(/[-_]/g, ' ');
      return context.includes(normalizedId) || words.some(hasContextWord);
    }).map(({ candidate }) => candidate);
    const levelMatches = targetLevel === undefined ? [] : progression.filter((candidate) =>
      /\blevel\s+(\d+)\b/i.exec(candidate.trigger)?.[1] === targetLevel,
    );
    const stageCandidates = (identifiesStage.length > 0 ? identifiesStage : levelMatches)
      .filter((candidate) => {
        const triggerLevel = /\blevel\s+(\d+)\b/i.exec(candidate.trigger)?.[1];
        return !targetLevel || !triggerLevel || triggerLevel === targetLevel;
      });
    const stageContextAmbiguous = (identifiesStage.length > 0 || targetLevel !== undefined) &&
      stageCandidates.length !== 1;
    const targetStep = stageCandidates.length === 1 ? stageCandidates[0] : undefined;
    const relevant = !targetStep || targetStep.id === stepId;
    const expected = normalize(gemName);
    return {
      relevant,
      matches: relevant && !stageContextAmbiguous && skills.some((skill) =>
        skill.enabled && normalize(skill.name) === expected && skill.level === Number(match[2]),
      ),
    };
  };
  const attributeResults = requirements.attributes.map((requirement) => ({
    requirement,
    ...applicability(requirement.appliesTo),
  }));
  const resourceResults = requirements.resources.map((requirement) => ({
    requirement,
    ...applicability(requirement.appliesTo),
  }));
  const attributes = attributeResults.filter(({ matches }) => matches).map(({ requirement }) => requirement);
  const resources = resourceResults.filter(({ matches }) => matches).map(({ requirement }) => requirement);
  const unresolvedCount = [...attributeResults, ...resourceResults]
    .filter(({ relevant, matches }) => relevant && !matches).length;
  const headingId = `look-${stepId}`;
  if (attributes.length === 0 && resources.length === 0 && unresolvedCount === 0) return null;
  return (
    <section aria-labelledby={headingId}>
      <h4 id={headingId} className="text-[10px] uppercase tracking-[0.16em] text-gold-200">
        Attributes to look for
      </h4>
      <p className="mt-1.5 text-xs text-zinc-500">
        Matched to the active gem levels in this checkpoint's PoB2 code.
      </p>
      {unresolvedCount > 0 && (
        <p role="status" className="mt-2 rounded border border-amber-700/50 bg-amber-900/20 p-2 text-xs text-amber-200">
          {unresolvedCount} authored requirement{unresolvedCount === 1 ? ' does' : 's do'} not match this checkpoint's PoB2 code and are not presented as verified.
        </p>
      )}
      <dl className="mt-2 grid gap-2">
        {attributes.map((requirement, index) => {
          const actual = measurements[requirement.attribute.toLowerCase()];
          return (
            <div key={`${requirement.attribute}-${index}`} className="rounded border border-ink-700 p-2">
              <dt className="text-xs capitalize text-zinc-500">{requirement.attribute} · {requirement.appliesTo}</dt>
              <dd className="text-sm text-zinc-200">
                {requirement.amount} required{Number.isFinite(actual) ? ` · ${actual} measured` : ''}
              </dd>
              {requirement.notes && (
                <p className="mt-1 text-[11px] leading-snug text-zinc-400">{requirement.notes}</p>
              )}
            </div>
          );
        })}
        {resources.map((requirement, index) => {
          const actual = measurements[requirement.resource.toLowerCase()];
          return (
            <div key={`resource-${index}`} className="rounded border border-ink-700 p-2">
              <dt className="text-xs text-zinc-500">{requirement.resource} · {requirement.appliesTo}</dt>
              <dd className="text-sm text-zinc-200">
                {requirement.amount} required{Number.isFinite(actual) ? ` · ${actual} measured` : ''}
              </dd>
              {requirement.notes && (
                <p className="mt-1 text-[11px] leading-snug text-zinc-400">{requirement.notes}</p>
              )}
            </div>
          );
        })}
      </dl>
    </section>
  );
}
