import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import DevBanner from './ui/DevBanner.tsx';
import { pageGame } from './ui/siteHeaderNavigation.ts';
import './index.css';

const Poe1BuildsPage = lazy(() => import('./ui/BuildsPage.tsx'));
const Poe2GuidesPage = lazy(() => import('./ui/poe2/Poe2GuidesPage.tsx'));

const Page =
  pageGame(window.location.search) === 'poe2' ? Poe2GuidesPage : Poe1BuildsPage;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <Suspense fallback={<main className="min-h-dvh bg-ink-950" aria-busy="true" />}>
      <Page />
    </Suspense>
  </StrictMode>,
);
