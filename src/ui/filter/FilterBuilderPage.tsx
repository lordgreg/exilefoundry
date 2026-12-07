import type { GameId } from '../../core/games/types.ts';
import Wizard from '../Wizard.tsx';

/** One filter route; the query selects the default game for a bare hash. */
export default function FilterBuilderPage({ game = 'poe1' }: { game?: GameId }) {
  return <Wizard game={game === 'poe2' ? 'poe2' : 'poe1'} />;
}
