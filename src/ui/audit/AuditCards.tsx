import type { CSSProperties, ReactNode } from 'react';

export function AuditCardGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 border-t border-ink-700 p-3 sm:grid-cols-2 lg:grid-cols-4">
      {children}
    </div>
  );
}

export function AuditOutcomeCard({
  label,
  outcome,
  title,
  className,
  selected = false,
  style,
  onClick,
}: {
  label: string;
  outcome: string;
  title: string;
  className: string;
  selected?: boolean;
  style?: CSSProperties;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={selected}
      className={`min-h-16 min-w-0 rounded-lg p-2 text-left text-xs text-zinc-200 ${className} ${
        outcome === 'hidden' ? 'opacity-30' : ''
      } ${
        selected ? 'ring-2 ring-gold-400' : ''
      }`}
    >
      <span
        className="block break-words rounded border px-1.5 py-1 font-medium"
        style={style}
      >
        {label}
      </span>
      <span className="mt-1 block break-words text-[10px] text-zinc-400">
        {outcome}
      </span>
    </button>
  );
}
