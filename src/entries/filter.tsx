import './stale-chunk.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import FilterApp from '../ui/filter/FilterApp.tsx';
import DevBanner from '../ui/DevBanner.tsx';
import '../index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <FilterApp />
  </StrictMode>,
);
