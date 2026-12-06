import type { ReactNode } from 'react';
import type { GameId } from '../../core/games/types.ts';
import SiteHeader from '../SiteHeader.tsx';

/** Shared filter chrome; the game supplies its own builder body. */
export default function FilterPageShell({
  game,
  children,
}: {
  game: GameId;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <SiteHeader active="filter" game={game} />
      <div className="mx-auto flex max-w-6xl flex-col px-5 py-8 pb-28 sm:px-8 sm:py-12 lg:pb-12">
        {children}
      </div>
    </div>
  );
}
