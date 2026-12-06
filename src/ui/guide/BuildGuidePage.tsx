import type { GameId } from '../../core/games/types.ts';
import BuildPagePoe1 from '../poe1/BuildPagePoe1.tsx';
import BuildPagePoe2 from '../poe2/BuildPagePoe2.tsx';

/** One guide route; the game selects the guide body, not a second page. */
export default function BuildGuidePage({ game = 'poe1' }: { game?: GameId }) {
  return game === 'poe2' ? <BuildPagePoe2 /> : <BuildPagePoe1 />;
}
