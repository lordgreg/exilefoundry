import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import DevBanner from './ui/DevBanner.tsx';
import ErrorBoundary from './ui/ErrorBoundary.tsx';
import PageLoading from './ui/PageLoading.tsx';
import { pageGame } from './ui/siteHeaderNavigation.ts';
import './index.css';

const BuildPage = lazy(() => import('./ui/guide/BuildGuidePage.tsx'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <ErrorBoundary>
      <Suspense fallback={<PageLoading label="Loading build guide…" />}>
        <BuildPage game={pageGame(window.location.search)} />
      </Suspense>
    </ErrorBoundary>
  </StrictMode>,
);
