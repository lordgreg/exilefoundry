import type { ReactNode } from 'react';
import type { GameId } from '../../core/games/types.ts';
import SiteHeader from '../SiteHeader.tsx';
import SkipLink from '../SkipLink.tsx';
import SiteFooter from '../SiteFooter.tsx';

/** Shared guide chrome; the guide body supplies the game-specific sections. */
export default function GuidePageShell({
  game,
  children,
}: {
  game: GameId;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <SkipLink />
      <SiteHeader active="build" game={game} />
      {children}
      <SiteFooter />
    </div>
  );
}
