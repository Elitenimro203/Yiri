import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import * as authApi from '../api/auth';
import { getToken, setToken, clearToken, oublierJeton, ApiError, definirUtilisateurCourant, prechargerPourHorsLigne } from '../api/client';
import { annulerSurLeTelephone } from '../natif/alarmes';

interface AuthContextValue {
  utilisateur: authApi.Utilisateur | null;
  /** true tant qu'on vérifie un token existant au chargement — évite un flash de la page de login */
  chargement: boolean;
  /** true quand la session a expiré : la page de connexion le dit, rien n'est perdu */
  sessionExpiree: boolean;
  connecter: (email: string, motDePasse: string) => Promise<void>;
  connecterGoogle: (credential: string) => Promise<void>;
  deconnecter: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [utilisateur, setUtilisateur] = useState<authApi.Utilisateur | null>(null);
  const [chargement, setChargement] = useState(true);
  const [sessionExpiree, setSessionExpiree] = useState(false);

  // Une fois la personne connue : on envoie ce qui attend, on garde les écrans
  // principaux sur le téléphone, et on prolonge la session si besoin.
  const installer = useCallback((me: authApi.Utilisateur) => {
    setUtilisateur(me);
    setSessionExpiree(false);
    definirUtilisateurCourant(me.id_utilisateur);
    void authApi.renouvelerSiBesoin();
    prechargerPourHorsLigne();
  }, []);

  const deconnecter = useCallback(() => {
    clearToken();
    definirUtilisateurCourant(null);
    void annulerSurLeTelephone();
    setUtilisateur(null);
  }, []);

  // Jeton refusé par le serveur : retour à la connexion, sans rien effacer.
  // Les notes en attente partent dès que tu t'es reconnecté.
  useEffect(() => {
    const expiree = () => {
      if (!getToken()) return;
      oublierJeton();
      definirUtilisateurCourant(null);
      setSessionExpiree(true);
      setUtilisateur(null);
    };
    window.addEventListener('yiri:session-expiree', expiree);
    return () => window.removeEventListener('yiri:session-expiree', expiree);
  }, []);

  // Au montage : si un token existe déjà (session précédente), on vérifie qu'il
  // est toujours valide via /auth/me plutôt que de faire confiance à sa seule
  // présence — un token peut avoir expiré (observé concrètement pendant les
  // tests backend : 60 minutes de validité par défaut).
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setChargement(false);
      return;
    }
    authApi
      .getMe()
      .then(installer)
      // Seul un vrai refus du serveur déconnecte (l'événement de session
      // expirée s'en charge). Sans réseau, on garde la session : la copie
      // locale prend le relais.
      .catch((e) => { if (e instanceof ApiError && e.status === 401) oublierJeton(); })
      .finally(() => setChargement(false));
  }, [installer]);

  const connecter = useCallback(async (email: string, motDePasse: string) => {
    const { access_token } = await authApi.login(email, motDePasse);
    setToken(access_token);
    const me = await authApi.getMe();
    installer(me);
  }, [installer]);

  const connecterGoogle = useCallback(async (credential: string) => {
    const { access_token } = await authApi.loginGoogle(credential);
    setToken(access_token);
    const me = await authApi.getMe();
    installer(me);
  }, [installer]);

  return (
    <AuthContext.Provider value={{ utilisateur, chargement, sessionExpiree, connecter, connecterGoogle, deconnecter }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé à l\'intérieur de <AuthProvider>');
  return ctx;
}

export { ApiError };
