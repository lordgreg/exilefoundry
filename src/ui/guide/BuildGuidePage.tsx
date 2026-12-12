import { Suspense, lazy } from 'react';
import type { GameId } from '../../core/games/types.ts';
import PageLoading from '../PageLoading.tsx';
import { reloadOnStaleChunk } from '../reload-on-stale-chunk.ts';

// The entry only guards this module; the nested game chunks need their own
// recovery because a deploy can remove the guide body after the route loaded.
const BuildPagePoe1 = lazy(() =>
  import('../poe1/BuildPagePoe1.tsx').catch(reloadOnStaleChunk),
);
const BuildPagePoe2 = lazy(() =>
  import('../poe2/BuildPagePoe2.tsx').catch(reloadOnStaleChunk),
);

/** One guide route; the game selects the guide body, not a second page. */
export default function BuildGuidePage({ game = 'poe1' }: { game?: GameId }) {
  return (
    <Suspense fallback={<PageLoading label="Loading build guide…" />}>
      {game === 'poe2' ? <BuildPagePoe2 /> : <BuildPagePoe1 />}
    </Suspense>
  );
}
