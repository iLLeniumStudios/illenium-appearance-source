import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import Nui, { EventListener } from './Nui';

if (import.meta.env.DEV) {
  // Dev server outside the game: the shared mock answers NUI callbacks and opens the menu once the UI reports ready.
  // Imported dynamically so the mock and its captured data stay out of the production bundle.
  const { installMockNui } = await import('@illenium-appearance/contract/mock');
  installMockNui({ autoDisplay: true });
  window.Nui = Nui;
}

const container = document.getElementById('root') as HTMLElement;
const root = createRoot(container);

root.render(
  <React.StrictMode>
    <App />
    <EventListener />
  </React.StrictMode>,
);
