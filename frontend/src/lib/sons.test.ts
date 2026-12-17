import { describe, expect, it } from 'vitest';
import { effet, reconnaitre, titreDans } from './sons';

describe('reconnaitre', () => {
  it('une playlist Boomplay s’enchaîne seule', () => {
    const r = reconnaitre('https://www.boomplay.com/playlists/123456?from=copylink')!;
    expect(r).toEqual({ service: 'Boomplay', genre: 'playlist', enchaine: true });
    expect(effet(r)).toBe('s’enchaîne seule');
  });
  it('un morceau Boomplay s’arrête après lui', () => {
    expect(reconnaitre('https://www.boomplay.com/songs/98765')).toEqual({ service: 'Boomplay', genre: 'morceau', enchaine: false });
    expect(reconnaitre('https://www.boomplay.com/share/music/98765?srList=x')!.genre).toBe('morceau');
  });
  it('YouTube : une liste ou une vidéo seule', () => {
    expect(reconnaitre('https://www.youtube.com/watch?v=abc&list=PL123')!.genre).toBe('playlist');
    expect(reconnaitre('https://youtu.be/abc')!.genre).toBe('morceau');
    expect(reconnaitre('https://music.youtube.com/playlist?list=PL9')!.service).toBe('YouTube Music');
  });
  it('Spotify, Apple Music, et un site inconnu', () => {
    expect(reconnaitre('https://open.spotify.com/album/1')!.genre).toBe('album');
    expect(reconnaitre('https://music.apple.com/fr/album/x/1?i=2')!.genre).toBe('morceau');
    expect(reconnaitre('https://exemple.ci/radio')).toEqual({ service: 'exemple.ci', genre: 'inconnu', enchaine: true });
    expect(reconnaitre('pas un lien')).toBeNull();
  });
});

describe('titreDans', () => {
  it('garde le titre que le partage met avant le lien', () => {
    expect(titreDans('Écoute Ma nature de Mink’s sur Boomplay https://www.boomplay.com/songs/1')).toBe('Ma nature de Mink’s');
    expect(titreDans('Listen to Gospel du matin on Boomplay: https://www.boomplay.com/playlists/2')).toBe('Gospel du matin');
    expect(titreDans('https://youtu.be/abc')).toBe('');
  });
});
