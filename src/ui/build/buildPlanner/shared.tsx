import type { BuildPlannerExportState } from './useBuildPlannerExport.ts';

export function BuildPlannerStats({
  preview,
  className = '',
}: {
  preview: BuildPlannerExportState['preview'];
  className?: string;
}) {
  if (!preview.ok) return null;
  const { counts, coverage, warnings } = preview.value;
  return (
    <div className={className}>
      <p className="text-[11px] text-zinc-400">
        <span className="text-zinc-200">{coverage.label}</span>
        <span className="mx-1.5 text-ink-500">·</span>
        {counts.passives} passives
        <span className="mx-1.5 text-ink-500">·</span>
        {counts.skills} skill{counts.skills === 1 ? '' : 's'}
        {counts.supports > 0 && (
          <>
            <span className="mx-1.5 text-ink-500">·</span>
            {counts.supports} support{counts.supports === 1 ? '' : 's'}
          </>
        )}
        <span className="mx-1.5 text-ink-500">·</span>
        {counts.items} gear hint{counts.items === 1 ? '' : 's'}
      </p>
      {warnings.length > 0 && (
        <p className="mt-1 text-[10px] leading-relaxed text-amber-300/80">
          {warnings.length} hint{warnings.length === 1 ? '' : 's'} skipped because the
          pinned official table has no id for {warnings.length === 1 ? 'it' : 'them'}.
        </p>
      )}
    </div>
  );
}

export function BuildPlannerStatus({ status }: { status: string | null }) {
  if (!status) return null;
  return (
    <p role="status" className="mt-2 break-words text-[11px] leading-relaxed text-zinc-400">
      {status}
    </p>
  );
}
