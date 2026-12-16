/** Starts the app. Milestone 0 has one screen, so there is no navigation yet. */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CampScreen } from './screens/camp/CampScreen.tsx';
import './theme.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CampScreen />
  </StrictMode>,
);
