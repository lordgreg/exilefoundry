export default function FilterMobileDownloadBar({
  title,
  phaseLabel,
  strictnessLabel,
  ruleCount,
  busy,
  onDownload,
}: {
  title: string;
  phaseLabel: string;
  strictnessLabel: string;
  ruleCount: number;
  busy: boolean;
  onDownload: () => void;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-700 bg-ink-900/95 px-4 py-3 backdrop-blur lg:hidden">
      <div className="mx-auto flex max-w-6xl items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-zinc-100">{title}</p>
          <p className="truncate text-[11px] text-zinc-500">
            {phaseLabel} - {strictnessLabel} - {ruleCount} rules
          </p>
        </div>
        <button
          type="button"
          onClick={onDownload}
          disabled={busy}
          className="shrink-0 rounded-lg bg-gold-400 px-4 py-2 text-sm font-semibold text-ink-950 disabled:opacity-40"
        >
          Download
        </button>
      </div>
    </div>
  );
}
