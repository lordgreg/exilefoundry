import type { ReactNode, SyntheticEvent } from 'react';
import CollapseChevron from '../CollapseChevron.tsx';

/** Shared collapsible frame and count header for game-specific rule adapters. */
export default function AdvancedRulesShell({
  open,
  onToggle,
  counts,
  description,
  children,
}: {
  open: boolean;
  onToggle: (open: boolean) => void;
  counts: string;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <details
      open={open}
      onToggle={(event: SyntheticEvent<HTMLDetailsElement>) =>
        onToggle(event.currentTarget.open)
      }
      className="min-w-0 rounded-xl border border-ink-700 bg-ink-800/40 p-4 sm:p-5"
    >
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="flex items-center gap-2 text-sm font-medium text-white">
          <CollapseChevron open={open} />
          Advanced rules
        </span>
        <span className="text-xs text-zinc-500">{counts}</span>
      </summary>
      <div className="mt-2 text-xs text-zinc-500">{description}</div>
      {children}
    </details>
  );
}
