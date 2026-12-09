import './staleChunk.ts';
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import DevBanner from '../ui/DevBanner.tsx';
import ErrorBoundary from '../ui/ErrorBoundary.tsx';
import PageLoading from '../ui/PageLoading.tsx';
import { reloadOnStaleChunk } from '../ui/reloadOnStaleChunk.ts';
import { pageGame } from '../ui/siteHeaderNavigation.ts';
import '../index.css';

const BuildsPage = lazy(() => import('../ui/BuildsPage.tsx').catch(reloadOnStaleChunk));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <ErrorBoundary>
      <Suspense fallback={<PageLoading label="Loading build catalogue…" />}>
        <BuildsPage game={pageGame(window.location.search)} />
      </Suspense>
    </ErrorBoundary>
  </StrictMode>,
);
