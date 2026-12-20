import './stale-chunk.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DevBanner from '../ui/DevBanner.tsx';
import ErrorBoundary from '../ui/ErrorBoundary.tsx';
import PobSheetPage from '../ui/pob/PobSheetPage.tsx';
import '../index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <ErrorBoundary>
      <PobSheetPage />
    </ErrorBoundary>
  </StrictMode>,
);
