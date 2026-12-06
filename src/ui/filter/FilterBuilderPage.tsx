import type { GameId } from '../../core/games/types.ts';
import Wizard from '../Wizard.tsx';
import Poe2FilterCandidate from '../poe2/Poe2FilterCandidate.tsx';

/** One filter route; the game selects the filter engine, not a second page. */
export default function FilterBuilderPage({ game = 'poe1' }: { game?: GameId }) {
  return game === 'poe2' ? <Poe2FilterCandidate /> : <Wizard />;
}
