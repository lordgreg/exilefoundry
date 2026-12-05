import type { ReactNode } from 'react';

export function SaveBuildPanelShell({
  dirty,
  children,
}: {
  dirty: boolean;
  children: ReactNode;
}) {
  return (
    <details
      open
      className="rounded-xl border border-ink-700 bg-ink-800/40 p-4 text-sm"
    >
      <summary className="flex cursor-pointer items-center gap-2 text-zinc-200">
        Save build and filters folder
        {dirty && (
          <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] uppercase tracking-wide text-amber-300">
            unsaved changes
          </span>
        )}
      </summary>
      {children}
    </details>
  );
}
