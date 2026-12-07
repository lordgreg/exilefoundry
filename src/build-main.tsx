import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import DevBanner from './ui/DevBanner.tsx';
import { pageGame } from './ui/siteHeaderNavigation.ts';
import './index.css';

const BuildPage = lazy(() => import('./ui/guide/BuildGuidePage.tsx'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <Suspense fallback={<main className="min-h-dvh bg-ink-950" aria-busy="true" />}>
      <BuildPage game={pageGame(window.location.search)} />
    </Suspense>
  </StrictMode>,
);
