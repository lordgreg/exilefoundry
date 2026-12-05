import type { BuildPipelineInfo, CheckpointMeasurement } from '../../core/builds/types.ts';
import { stepRangeLabel } from '../../core/builds/stepView.ts';
import type { StepViewStep } from '../../core/builds/stepView.ts';
import CollapsibleSection from './CollapsibleSection.tsx';

function n(value: number): string {
  return value.toLocaleString('en-US');
}

function dps(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

/** Snapshot measurements for a playable step, without pass/fail thresholds. */
export default function MeasurementsReport({
  measurement,
  pipeline,
  current,
  measuredStep,
}: {
  measurement: CheckpointMeasurement;
  pipeline: BuildPipelineInfo | undefined;
  current: StepViewStep | undefined;
  measuredStep: StepViewStep | undefined;
}) {
  const rows = [
    ['Damage', dps(measurement.metrics.dps)],
    ['Life', n(measurement.metrics.life)],
    ['Energy shield', n(measurement.metrics.energyShield)],
    ['Effective hit pool', n(measurement.metrics.ehp)],
    ['Physical max hit', n(measurement.metrics.maxHit)],
    ['Elemental resistances', measurement.metrics.resists.map((value) => `${value}%`).join(' / ')],
    ['Chaos resistance', `${measurement.metrics.chaosResist}%`],
    ['Unreserved mana', n(measurement.metrics.manaUnreserved ?? 0)],
    ['Passive points', n(measurement.metrics.nodes)],
    ['Jewel sockets', n(measurement.metrics.sockets ?? 0)],
    ['Ascendancy nodes', n(measurement.metrics.ascendancy)],
  ];
  return (
    <CollapsibleSection
      id="measurements"
      title="Measured setup"
      storageKey="build-measurements-open"
      summary={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-500">
          <span>Damage <span className="text-zinc-200">{dps(measurement.metrics.dps)}</span></span>
          <span>Life <span className="text-zinc-200">{n(measurement.metrics.life)}</span></span>
          <span>Ascendancy <span className="text-zinc-200">{n(measurement.metrics.ascendancy)}</span></span>
        </span>
      }
    >
      <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
        Measured with PoB {pipeline?.pobRef ?? 'unknown'} and tree {pipeline?.treeVersion ?? 'unknown'}.
        The snapshot describes this setup; it is not a performance requirement.
        {current && !current.measured && measuredStep && (
          <span className="ml-1">
            This step has no separate measurement; showing {stepRangeLabel(measuredStep)}.
          </span>
        )}
      </p>
      <details className="mt-2">
        <summary className="cursor-pointer text-[10px] uppercase tracking-[0.14em] text-zinc-600 hover:text-zinc-400">
          Measurement details
        </summary>
        <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">
          PoB uses the snapshot&apos;s enemy level and pinned enemy-evasion data. Listed flasks are active.
        </p>
      </details>
      <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-ink-700 bg-ink-950/30 p-3 text-xs sm:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[10px] uppercase tracking-wide text-zinc-600">{label}</dt>
            <dd className="mt-0.5 text-zinc-200">{value}</dd>
          </div>
        ))}
      </dl>
    </CollapsibleSection>
  );
}
