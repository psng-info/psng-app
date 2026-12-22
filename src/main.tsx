import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from '@/app/App';
import { fixDesktopSite } from '@/app/desktopSite';
import { Providers } from '@/app/providers';
import { initAppearance } from '@/app/theme';
import '@/ui/tokens.css';

initAppearance();
fixDesktopSite();

const root = document.getElementById('root');
if (!root) throw new Error('Wurzelelement #root fehlt');

createRoot(root).render(
  <StrictMode>
    <Providers>
      <App />
    </Providers>
  </StrictMode>,
);

// Neue Version: beim Start und immer, wenn die App wieder sichtbar wird, nach einem Update fragen.
// Ist eines da, übernimmt der neue Service Worker und die Seite lädt neu (registerType autoUpdate).
// Kein Intervall im Vordergrund, damit nie mitten im Tippen neu geladen wird.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void registration.update();
    });
  },
});
