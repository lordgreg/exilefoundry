import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import FilterBuilderPage from './ui/filter/FilterBuilderPage.tsx';
import DevBanner from './ui/DevBanner.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <FilterBuilderPage game="poe2" />
  </StrictMode>,
);
