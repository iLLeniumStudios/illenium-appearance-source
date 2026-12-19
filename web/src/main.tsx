import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@illume/styles.css';
import './styles/app.css';
import { App } from './App';

if (import.meta.env.DEV) {
  // Dev server outside the game: the shared mock answers NUI callbacks and opens the menu once the UI reports ready.
  // Imported dynamically so the mock and its captured data stay out of the production bundle.
  const { installMockNui, mockOptionsFromUrl } = await import('@illenium-appearance/contract/mock');
  installMockNui({ autoDisplay: true, ...mockOptionsFromUrl(window.location.search) });
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
