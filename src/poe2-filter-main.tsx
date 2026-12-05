import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Poe2FilterPage from './ui/poe2/Poe2FilterPage.tsx';
import DevBanner from './ui/DevBanner.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <Poe2FilterPage />
  </StrictMode>,
);
