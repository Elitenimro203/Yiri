import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './tokens.css';
import { reveillerServeur } from './api/client';
import { estAppliAndroid } from './natif/alarmes';

reveillerServeur();

// Le service worker (notifications et démarrage rapide) s'installe dès la
// première visite, pas seulement quand on active les notifications.
// Dans l'appli Android, pas de service worker : les signes viennent du téléphone.
if ('serviceWorker' in navigator && import.meta.env.PROD && !estAppliAndroid()) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
