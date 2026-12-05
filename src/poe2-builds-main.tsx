import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Poe2GuidesPage from './ui/poe2/Poe2GuidesPage.tsx';
import DevBanner from './ui/DevBanner.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <Poe2GuidesPage />
  </StrictMode>,
);
