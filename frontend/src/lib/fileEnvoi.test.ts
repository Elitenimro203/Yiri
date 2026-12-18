import { describe, expect, it } from 'vitest';
import {
  appliquerEnAttente,
  estPassagere,
  idRenvoye,
  peutAttendre,
  remplacerIdProvisoire,
  reponseProvisoire,
  type EnvoiEnAttente,
} from './fileEnvoi';

const quand = new Date(2026, 11, 16, 22, 41).getTime();
const note: EnvoiEnAttente = {
  id: 'a', path: '/observations', method: 'POST', quand, idProvisoire: -7,
  body: { contenu: 'Point du soir', id_axe: 3 },
};

describe('file d’envoi', () => {
  it('les notes, avancées et blocs peuvent attendre, pas la connexion', () => {
    expect(peutAttendre('/observations')).toBe(true);
    expect(peutAttendre('/actions/12')).toBe(true);
    expect(peutAttendre('/notifications/34')).toBe(true);
    expect(peutAttendre('/programmes/2/bilans/5')).toBe(true);
    expect(peutAttendre('/axes/3/suivi/2/4')).toBe(true);
    expect(peutAttendre('/auth/login')).toBe(false);
    expect(peutAttendre('/constructions')).toBe(false);
  });

  it('une note en attente reçoit un identifiant provisoire', () => {
    expect(reponseProvisoire(note)).toMatchObject({ id_observation: -7, contenu: 'Point du soir', provisoire: true });
  });

  it('la note en attente apparaît déjà dans la liste gardée sur le téléphone', () => {
    const liste = [{ id_observation: 1, contenu: 'Matin', id_axe: 3 }];
    const vue = appliquerEnAttente('/observations?axe_id=3', liste, [note]) as { id_observation: number }[];
    expect(vue.map((o) => o.id_observation)).toEqual([1, -7]);
    expect(appliquerEnAttente('/observations?axe_id=9', liste, [note])).toHaveLength(1);
  });

  it('modifications et suppressions en attente sont appliquées', () => {
    const blocs = [{ id_notification: 34, actif: false }, { id_notification: 35, actif: true }];
    const file: EnvoiEnAttente[] = [
      { id: 'b', path: '/notifications/34', method: 'PATCH', body: { actif: true }, quand },
      { id: 'c', path: '/notifications/35', method: 'DELETE', quand },
    ];
    expect(appliquerEnAttente('/notifications', blocs, file)).toEqual([{ id_notification: 34, actif: true }]);
  });

  it('après l’envoi, les suites visent le vrai identifiant', () => {
    expect(idRenvoye('/observations', { id_observation: 51 })).toBe(51);
    const suite: EnvoiEnAttente = { id: 'd', path: '/observations/-7', method: 'PATCH', body: {}, quand };
    expect(remplacerIdProvisoire([suite], -7, 51)[0].path).toBe('/observations/51');
  });

  it('on réessaie sans réseau, serveur endormi ou session expirée, pas sur un vrai refus', () => {
    expect(estPassagere(null)).toBe(true);
    expect(estPassagere(401)).toBe(true);
    expect(estPassagere(503)).toBe(true);
    expect(estPassagere(422)).toBe(false);
  });

  it('ce que tu acceptes de faire peut attendre, et se voit dans la liste de sa Construction', () => {
    expect(peutAttendre('/axes/3/engagements')).toBe(true);
    expect(peutAttendre('/engagements/5')).toBe(true);
    const ajout: EnvoiEnAttente = {
      id: 'e', path: '/axes/3/engagements', method: 'POST', quand, idProvisoire: -9,
      body: { description: 'Lire 10 pages', date_debut: '2026-12-18' },
    };
    expect(reponseProvisoire(ajout)).toMatchObject({ id_engagement: -9, id_axe: 3, provisoire: true });
    const pause: EnvoiEnAttente = { id: 'p', path: '/engagements/1', method: 'PATCH', quand, body: { actif: false } };
    const liste = [{ id_engagement: 1, id_axe: 3, description: 'Courir', actif: true }];
    const vue = appliquerEnAttente('/axes/3/engagements', liste, [ajout, pause]) as { id_engagement: number; actif?: boolean }[];
    expect(vue.map((x) => x.id_engagement)).toEqual([1, -9]);
    expect(vue[0].actif).toBe(false);
  });
});
