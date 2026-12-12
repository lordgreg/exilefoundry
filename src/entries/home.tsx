import './stale-chunk.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import LandingPage from '../ui/LandingPage.tsx';
import DevBanner from '../ui/DevBanner.tsx';
import '../index.css';
import '../ui/landing.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="home-frame">
      <DevBanner />
      <LandingPage />
    </div>
  </StrictMode>,
);
