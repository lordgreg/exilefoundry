import type { GameId } from '../../core/games/types.ts';
import Poe1BuildPage from '../BuildPage.tsx';
import Poe2GuidesPage from '../poe2/Poe2GuidesPage.tsx';

/** One guide route; the game selects the guide body, not a second page. */
export default function BuildGuidePage({ game = 'poe1' }: { game?: GameId }) {
  return game === 'poe2' ? <Poe2GuidesPage /> : <Poe1BuildPage />;
}
