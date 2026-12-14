import type { GameId } from '../../core/games/types.ts';
import FilterBuilder from '../FilterBuilder.tsx';

/** One filter route; the query selects the default game for a bare hash. */
export default function FilterBuilderPage({ game = 'poe1' }: { game?: GameId }) {
  return <FilterBuilder game={game === 'poe2' ? 'poe2' : 'poe1'} />;
}
