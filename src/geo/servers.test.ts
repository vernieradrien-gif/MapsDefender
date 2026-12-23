import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SERVERS } from './osmClient';
import { fetchServers, parseServers } from './servers';

describe('liste des serveurs OpenStreetMap', () => {
  it('le fichier publié est identique à la liste du jeu', () => {
    expect(parseServers(readFileSync('public/servers.json', 'utf8'))).toEqual(DEFAULT_SERVERS);
  });

  it('accepte une autre liste, seulement en https', () => {
    const text = JSON.stringify({ nominatim: 'https://geo.example/', overpass: ['http://a.example', 'https://b.example/api', 5] });
    expect(parseServers(text)).toEqual({ nominatim: 'https://geo.example', overpass: ['https://b.example/api'] });
  });

  it('un fichier abîmé ou absent garde la liste du jeu', async () => {
    expect(parseServers('<html>')).toEqual(DEFAULT_SERVERS);
    expect(parseServers('null')).toEqual(DEFAULT_SERVERS);
    expect(parseServers('{"overpass":[]}')).toEqual(DEFAULT_SERVERS);
    const http = { getText: () => Promise.reject(new Error('404')), postForm: () => Promise.reject(new Error()) };
    expect(await fetchServers(http, 'https://x.example/servers.json')).toEqual(DEFAULT_SERVERS);
  });
});
