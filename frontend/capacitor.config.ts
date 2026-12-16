import type { CapacitorConfig } from '@capacitor/cli';

// Yiri en appli Android : les fichiers de l'interface sont DANS l'appli
// (elle s'ouvre même sans réseau) ; seule l'API vit sur le serveur.
const config: CapacitorConfig = {
  appId: 'ci.yiri.app',
  appName: 'Yiri',
  webDir: 'dist',
  android: {
    // Les appels à l'API passent par le réseau natif d'Android (pas de CORS).
    allowMixedContent: false,
  },
  plugins: {
    CapacitorHttp: { enabled: true },
  },
};

export default config;
