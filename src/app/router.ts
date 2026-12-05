import { useEffect, useState } from 'preact/hooks';

export interface Location { path: string; query: Record<string, string> }

/** '#/play?x=1' → { path: '/play', query: { x: '1' } }. Lógica pura. */
export function parseHash(hash: string): Location {
  let h = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!h.startsWith('/')) h = '/' + h;
  const [rawPath, qs = ''] = h.split('?');
  let path = rawPath.replace(/\/{2,}/g, '/');
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  const query: Record<string, string> = {};
  for (const part of qs.split('&')) {
    if (!part) continue;
    const [k, v = ''] = part.split('=');
    try { query[decodeURIComponent(k)] = decodeURIComponent(v); } catch { query[k] = v; }
  }
  return { path, query };
}

export interface RouteLike { path: string }

/** Acha a rota pelo caminho exato; cai na primeira (início) se não existir. */
export function matchRoute<T extends RouteLike>(routes: T[], path: string): T {
  return routes.find((r) => r.path === path) ?? routes[0];
}

export function useLocation(): Location {
  const [loc, setLoc] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => setLoc(parseHash(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return loc;
}
