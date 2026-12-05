import type { ReactNode } from 'react';
import { PageHeading } from './PageHeading.tsx';

export function FilterPageHeader({
  game,
  version,
  beta = false,
  dirty,
  onReset,
  title = 'Filter',
  description,
}: {
  game: 'poe1' | 'poe2';
  version: string;
  beta?: boolean;
  dirty: boolean;
  onReset: () => void;
  title?: ReactNode;
  description: ReactNode;
}) {
  return (
    <header>
      <PageHeading
        eyebrow={
          <>
            {game === 'poe1' ? 'Path of Exile 1' : 'Path of Exile 2'}{' '}
            <span className="text-zinc-600">/</span>{' '}
            <span className="text-zinc-500">v{version}</span>
            {beta && (
              <>
                {' '}
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-amber-300">
                  beta
                </span>
              </>
            )}
            {dirty && (
              <>
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-amber-300">
                  unsaved changes
                </span>
                <button
                  type="button"
                  onClick={onReset}
                  title="Discard edits and go back to the last saved state"
                  className="rounded border border-amber-500/40 px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-amber-200 transition-colors hover:border-amber-400 hover:text-amber-100"
                >
                  Reset
                </button>
              </>
            )}
          </>
        }
        title={title}
        description={description}
      />
    </header>
  );
}
