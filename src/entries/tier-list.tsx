import './stale-chunk.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DevBanner from '../ui/DevBanner.tsx';
import ErrorBoundary from '../ui/ErrorBoundary.tsx';
import TierListPage from '../ui/tier-list/TierListPage.tsx';
import { pageGame } from '../ui/site-header-navigation.ts';
import '../index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <ErrorBoundary>
      <TierListPage game={pageGame(window.location.search)} />
    </ErrorBoundary>
  </StrictMode>,
);
