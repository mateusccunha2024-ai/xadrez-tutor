/**
 * Fair Play: o professor só ajuda em páginas seguras. Na dúvida, bloqueia.
 * Nunca lê cookies/senha; olha só a URL e sinais opcionais da página.
 */

export interface PageSignals {
  /**
   * O app confirmou pela API pública do chess.com (arquivo do mês) que ESTE id de partida já terminou.
   * Só `true` libera /game/... e /analysis/game/... (o que a página "mostra" não conta).
   */
  verifiedFinished?: boolean;
  /** Relógio rodando / partida em andamento. Em páginas de partida precisa vir explicitamente `false`. */
  inProgress?: boolean;
}

const HOSTS = new Set(['chess.com', 'www.chess.com']);
const NAME = /^[A-Za-z0-9_-]{2,40}$/;

export function isAssistanceAllowed(url: string, pageSignals?: PageSignals): boolean {
  if (typeof url !== 'string' || url.length === 0 || url.length > 2048) return false;
  if (pageSignals?.inProgress === true) return false;
  // Páginas de partida: sem confirmação explícita (terminada E não em andamento), bloqueia.
  const gameConfirmed = pageSignals?.verifiedFinished === true && pageSignals.inProgress === false;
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
      // Análise de partida (live/daily + id numérico) só com partida confirmada como terminada.
      return seg.length >= 4 && seg[1] === 'game' && (seg[2] === 'live' || seg[2] === 'daily') && /^\d+$/.test(seg[3]) &&
        gameConfirmed;
    case 'game':
      return seg.length === 3 && (seg[1] === 'live' || seg[1] === 'daily') && /^\d+$/.test(seg[2]) && gameConfirmed;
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
