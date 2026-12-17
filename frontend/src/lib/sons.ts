// Reconnaître un lien de musique : quel service, et surtout si la musique
// s'enchaîne seule (playlist, album) ou s'arrête après un morceau.

export type Genre = 'playlist' | 'album' | 'morceau' | 'artiste' | 'inconnu';

export interface SonReconnu {
  service: string; // « Boomplay », « YouTube »…, ou le nom du site
  genre: Genre;
  /** La musique continue sans toi : playlist, album ou page d'artiste. */
  enchaine: boolean;
}

const SERVICES: [RegExp, string][] = [
  [/boomplay/, 'Boomplay'],
  [/music\.youtube\.com/, 'YouTube Music'],
  [/youtube\.com|youtu\.be/, 'YouTube'],
  [/spotify/, 'Spotify'],
  [/deezer|dzr\.page\.link/, 'Deezer'],
  [/audiomack/, 'Audiomack'],
  [/music\.apple\.com/, 'Apple Music'],
  [/soundcloud/, 'SoundCloud'],
];

function genreDe(service: string, url: URL): Genre {
  const p = url.pathname.toLowerCase();
  const q = url.searchParams;
  if (service.startsWith('YouTube')) {
    if (q.get('list')) return 'playlist';
    if (p.startsWith('/@') || p.startsWith('/channel')) return 'artiste';
    return p.includes('watch') || url.hostname.includes('youtu.be') || p.startsWith('/shorts') ? 'morceau' : 'inconnu';
  }
  if (service === 'Apple Music' && q.get('i')) return 'morceau';
  if (service === 'SoundCloud') return p.includes('/sets/') ? 'playlist' : p.split('/').filter(Boolean).length >= 2 ? 'morceau' : 'artiste';
  if (/\/(playlists?|sets|share\/playlist|mix)\b/.test(p)) return 'playlist';
  if (/\/(albums?|share\/album)\b/.test(p)) return 'album';
  if (/\/(songs?|tracks?|share\/music|share\/song)\b/.test(p)) return 'morceau';
  if (/\/(artists?|share\/artist)\b/.test(p)) return 'artiste';
  return 'inconnu';
}

export function reconnaitre(lien: string): SonReconnu | null {
  let url: URL;
  try {
    url = new URL(lien.trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  const hote = url.hostname.toLowerCase();
  const service = SERVICES.find(([motif]) => motif.test(hote))?.[1] ?? hote.replace(/^www\./, '');
  const genre = genreDe(service, url);
  return { service, genre, enchaine: genre !== 'morceau' };
}

export const NOM_GENRE: Record<Genre, string> = {
  playlist: 'Playlist',
  album: 'Album',
  morceau: 'Morceau seul',
  artiste: 'Artiste',
  inconnu: 'Lien',
};

/** Ce que ça donne quand tu lances : la phrase courte sous le lien. */
export function effet(r: SonReconnu): string {
  if (r.genre === 'morceau') return 's’arrête après ce morceau';
  if (r.genre === 'inconnu') return 's’ouvre dans ' + r.service;
  return 's’enchaîne seule';
}

/**
 * Le titre que le partage met souvent avant le lien (« Écoute Ma nature
 * de Mink's sur Boomplay https://… ») : on garde « Ma nature de Mink's ».
 */
export function titreDans(texte: string): string {
  const sans = texte
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^\s*(écoute|ecoute|listen to|check out|découvre|decouvre|i'?m listening to|j'écoute)\s+/i, '')
    .replace(/\s+(sur|on|via)\s+(boomplay|youtube( music)?|spotify|deezer|audiomack|apple music|soundcloud)\b.*$/i, '')
    .replace(/[\s\-–—:|,.!]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return sans.slice(0, 80);
}
