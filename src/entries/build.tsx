import './stale-chunk.ts';
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import DevBanner from '../ui/DevBanner.tsx';
import ErrorBoundary from '../ui/ErrorBoundary.tsx';
import PageLoading from '../ui/PageLoading.tsx';
import { reloadOnStaleChunk } from '../ui/reload-on-stale-chunk.ts';
import { parseBuildGuidePath } from '../core/build-urls.ts';
import { pageGame } from '../ui/site-header-navigation.ts';
import '../index.css';

const BuildPage = lazy(() =>
  import('../ui/guide/BuildGuidePage.tsx').catch(reloadOnStaleChunk),
);

const route = parseBuildGuidePath(window.location.pathname);
const game = route?.game ?? pageGame(window.location.search);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <ErrorBoundary>
      <Suspense fallback={<PageLoading label="Loading build guide…" />}>
        <BuildPage game={game} />
      </Suspense>
    </ErrorBoundary>
  </StrictMode>,
);
