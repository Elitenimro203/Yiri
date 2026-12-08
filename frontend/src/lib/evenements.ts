import { useEffect, useRef } from 'react';

// La feuille « Noter » est accessible depuis toutes les pages. Quand elle
// enregistre une trace, la page ouverte doit se mettre à jour : un simple
// événement navigateur suffit, sans état global.
const TRACE_AJOUTEE = 'yiri:trace-ajoutee';

export function signalerTraceAjoutee(): void {
  window.dispatchEvent(new Event(TRACE_AJOUTEE));
}

export function useTraceAjoutee(rappel: () => void): void {
  const ref = useRef(rappel);
  ref.current = rappel;
  useEffect(() => {
    const ecouteur = () => ref.current();
    window.addEventListener(TRACE_AJOUTEE, ecouteur);
    return () => window.removeEventListener(TRACE_AJOUTEE, ecouteur);
  }, []);
}

// Ouvrir la feuille « Noter » depuis n'importe quelle page (ex. le bouton
// « Noter » du premier jour), sans remonter d'état jusqu'à la navigation.
const OUVRIR_NOTER = 'yiri:ouvrir-noter';

// Charte : un seul chemin pour noter. Depuis une Construction, la même
// feuille s'ouvre, déjà réglée sur elle.
export function ouvrirNoter(idConstruction: number | null = null): void {
  window.dispatchEvent(new CustomEvent(OUVRIR_NOTER, { detail: { idConstruction } }));
}

export function useOuvrirNoter(rappel: (idConstruction: number | null) => void): void {
  const ref = useRef(rappel);
  ref.current = rappel;
  useEffect(() => {
    const ecouteur = (e: Event) => ref.current((e as CustomEvent<{ idConstruction: number | null } | null>).detail?.idConstruction ?? null);
    window.addEventListener(OUVRIR_NOTER, ecouteur);
    return () => window.removeEventListener(OUVRIR_NOTER, ecouteur);
  }, []);
}
