/**
 * Fair Play: o professor só ajuda em páginas seguras. Na dúvida, bloqueia.
 * Nunca lê cookies/senha; olha só a URL e sinais opcionais da página.
 */

export interface PageSignals {
  /** A página mostra a partida como encerrada (resultado visível). */
  gameOver?: boolean;
  /** A página tem relógio rodando / partida em andamento. */
  inProgress?: boolean;
}

const HOSTS = new Set(['chess.com', 'www.chess.com']);
const NAME = /^[A-Za-z0-9_-]{2,40}$/;

export function isAssistanceAllowed(url: string, pageSignals?: PageSignals): boolean {
  if (typeof url !== 'string' || url.length === 0 || url.length > 2048) return false;
  if (pageSignals?.inProgress === true) return false;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:' || !HOSTS.has(u.hostname.toLowerCase())) return false;
  if (u.username || u.password || u.port) return false;
  const rawPath = u.pathname;
  if (/%2f|%5c|\\|\/\/|%00/i.test(rawPath)) return false;
  let path: string;
  try {
    path = decodeURIComponent(rawPath).toLowerCase();
  } catch {
    return false;
  }
  if (path.length > 1) path = path.replace(/\/+$/, '');
  const seg = path.split('/').filter(Boolean);

  // Home
  if (seg.length === 0 || (seg.length === 1 && seg[0] === 'home')) return true;

  switch (seg[0]) {
    case 'analysis':
      // Só análise de partida já jogada (live/daily + id numérico).
      return seg.length >= 4 && seg[1] === 'game' && (seg[2] === 'live' || seg[2] === 'daily') && /^\d+$/.test(seg[3]);
    case 'game':
      // Só com sinal explícito de partida encerrada.
      return seg.length === 3 && (seg[1] === 'live' || seg[1] === 'daily') && /^\d+$/.test(seg[2]) &&
        pageSignals?.gameOver === true;
    case 'lessons':
      return seg.length <= 4 && seg.slice(1).every((s) => NAME.test(s));
    case 'puzzles':
      return seg.length === 1 || (seg.length === 2 && (seg[1] === 'problem' || seg[1] === 'daily'));
    case 'settings':
      return seg.length <= 2 && seg.slice(1).every((s) => NAME.test(s));
    case 'member':
      return seg.length === 2 && NAME.test(seg[1]);
    case 'games':
      return seg[1] === 'archive' && seg.length <= 3;
    default:
      return false;
  }
}
