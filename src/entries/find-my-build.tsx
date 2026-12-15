import './stale-chunk.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DevBanner from '../ui/DevBanner.tsx';
import ErrorBoundary from '../ui/ErrorBoundary.tsx';
import FindMyBuildPage from '../ui/catalogue/FindMyBuildPage.tsx';
import { findMyBuildGame } from '../ui/site-header-navigation.ts';
import '../index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <ErrorBoundary><FindMyBuildPage game={findMyBuildGame(window.location.search)} /></ErrorBoundary>
  </StrictMode>,
);
