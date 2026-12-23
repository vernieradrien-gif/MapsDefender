import { DEFAULT_SERVERS, type HttpClient, type OsmServers } from './osmClient';

// Liste des serveurs OpenStreetMap publiée avec le site (public/servers.json).
// Nominatim demande que les applis puissent changer de service à tout moment :
// il suffit de modifier ce fichier, sans publier une nouvelle version sur le Play Store.

const isHttps = (value: unknown): value is string => {
  try {
    return typeof value === 'string' && new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

/** Lit la liste ; ce qui manque ou est abîmé garde la valeur fournie avec le jeu. */
export function parseServers(text: string): OsmServers {
  try {
    const raw = JSON.parse(text) as { nominatim?: unknown; overpass?: unknown };
    const overpass = Array.isArray(raw.overpass) ? raw.overpass.filter(isHttps) : [];
    return {
      nominatim: isHttps(raw.nominatim) ? raw.nominatim.replace(/\/+$/, '') : DEFAULT_SERVERS.nominatim,
      overpass: overpass.length > 0 ? overpass : DEFAULT_SERVERS.overpass,
    };
  } catch {
    return DEFAULT_SERVERS;
  }
}

/** Liste en ligne, ou celle du jeu si le site ne répond pas vite. */
export async function fetchServers(http: HttpClient, url: string, timeoutMs = 4000): Promise<OsmServers> {
  try {
    return parseServers(await http.getText(url, { signal: new AbortController().signal, timeoutMs }));
  } catch {
    return DEFAULT_SERVERS;
  }
}
