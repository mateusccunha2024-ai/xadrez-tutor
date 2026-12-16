// Coleção desbloqueável: tabuleiros (boards.ts), conjuntos de peças e prêmios por vitória.
import { BOARDS, boardCss, getBoard } from './boards';

import { SKINS } from '../../server/src/economia/skins';
export interface PieceSetDef { id: string; nome: string; autor: string; licenca: string }
/** `cburnett` é o conjunto padrão do chessground (já embutido); os demais ficam em public/pieces/<id>/. */
export const PIECE_SETS: PieceSetDef[] = [
  { id: 'cburnett', nome: 'Clássico', autor: 'Colin M.L. Burnett', licenca: 'GPLv2+' },
  { id: 'chessnut', nome: 'Castanha', autor: 'Alexis Luengas', licenca: 'Apache 2.0' },
  { id: 'rhosgfx', nome: 'Gráfico', autor: 'RhosGFX', licenca: 'CC0 1.0' },
  { id: 'fantasy', nome: 'Fantasia', autor: 'Maurizio Monge', licenca: 'MIT' },
  { id: 'lume', nome: 'Lume', autor: 'Metchess', licenca: 'Original' },
  { id: 'cristal', nome: 'Cristal', autor: 'Metchess', licenca: 'Original' },
  { id: 'merida', nome: 'Mérida', autor: 'Armando Hernandez Marroquin', licenca: 'GPLv2+' },
  { id: 'spatial', nome: 'Espacial', autor: 'Maurizio Monge', licenca: 'MIT' },
  { id: 'celtic', nome: 'Celta', autor: 'Maurizio Monge', licenca: 'MIT' },
  { id: 'shapes', nome: 'Formas', autor: 'flugsio', licenca: 'CC BY-SA 4.0' },
  { id: 'kiwen-suwi', nome: 'Kiwen', autor: 'neverRare', licenca: 'CC BY 4.0' },
  { id: 'firi', nome: 'Firi', autor: 'James Faure', licenca: 'CC BY 4.0' },
  { id: 'totoy', nome: 'Totoy', autor: 'Kosal Sen', licenca: 'CC BY 4.0' },
  { id: 'papercut', nome: 'Recorte', autor: 'Nikolay Anzarov', licenca: 'CC BY 4.0' },
  { id: 'mpchess', nome: 'MP', autor: 'Maxime Chupin', licenca: 'GPLv3+' },
  { id: 'rubi', nome: 'Rubi', autor: 'Metchess', licenca: 'Original' },
  { id: 'ouro', nome: 'Ouro', autor: 'Metchess', licenca: 'Original' },
  { id: 'neon', nome: 'Néon', autor: 'Metchess', licenca: 'Original' },
  { id: 'pixel', nome: 'Pixel', autor: 'Metchess', licenca: 'Original' },
  { id: 'contorno', nome: 'Contorno', autor: 'Metchess', licenca: 'Original' },
  { id: 'plano', nome: 'Plano', autor: 'Metchess', licenca: 'Original' },
  { id: 'geada', nome: 'Geada', autor: 'Metchess', licenca: 'Original' },
  { id: 'brilho', nome: 'Brilho 3D', autor: 'Metchess', licenca: 'Original' },
  { id: 'bronze', nome: 'Ouro velho', autor: 'Metchess', licenca: 'Original' },
  { id: 'entalhe', nome: 'Entalhe', autor: 'Metchess', licenca: 'Original' },
  // render 3D próprio (scripts/arte/pecas3d.py, docs/ARTE.md)
  { id: 'cine-marfim', nome: 'Marfim e Ébano 3D', autor: 'Metchess', licenca: 'Original' },
  { id: 'cine-metal', nome: 'Prata e Ouro 3D', autor: 'Metchess', licenca: 'Original' },
  // conjuntos dos baús (scripts/baus-pecas.mjs)
  ...SKINS.filter((s) => s.tipo === 'pecas').map((s) => ({ id: s.ref, nome: s.nome, autor: 'Metchess', licenca: 'Original' })),
];
export const DEFAULT_PIECES = 'cburnett';
export const isPieceSetId = (v: unknown): v is string => typeof v === 'string' && PIECE_SETS.some((p) => p.id === v);

export type SomLance = 'madeira' | 'off';
export const SONS_LANCE: { id: SomLance; nome: string }[] = [{ id: 'madeira', nome: 'Madeira' }, { id: 'off', nome: 'Desligado' }];
/** Estilos antigos (clássico, suave) viram madeira. */
export const somLanceDe = (v: unknown): SomLance => (v === 'off' ? 'off' : 'madeira');

/* ---------- prêmios ---------- */
export type Prize = { kind: 'board' | 'pieces'; id: string };
export interface Reward { id: string; prize: Prize; /** Texto de como ganhar. */ como: string; ok: (s: WinStats) => boolean }
export interface WinStats { keys: Set<string>; total: number }
export interface GameLite { result: number; opponentRating: number; rated?: boolean; opponentKey?: string }

/** Chave do adversário: `sf1`..`sf5` (Stockfish) ou `maia1100`/`maia1500`/`maia1900` (bot humano). */
const SF_BY_RATING: Record<number, string[]> = { 500: ['sf1'], 800: ['sf2'], 1100: ['sf3', 'maia1100'], 1300: ['sf4'], 1500: ['sf5', 'maia1500'], 1900: ['maia1900'] };

export function winStats(games: GameLite[]): WinStats {
  const keys = new Set<string>();
  let total = 0;
  for (const g of games) {
    if (g.result !== 1 || !(g.opponentRating > 0) || g.rated === false) continue;
    total++;
    if (g.opponentKey) keys.add(g.opponentKey);
    else for (const k of SF_BY_RATING[g.opponentRating] ?? []) keys.add(k); // partidas antigas, sem chave
  }
  return { keys, total };
}

const win = (key: string) => (s: WinStats) => s.keys.has(key);
const wins = (n: number) => (s: WinStats) => s.total >= n;

export const REWARDS: Reward[] = [
  { id: 'sf1', prize: { kind: 'board', id: 'marmore' }, como: 'Vença o Computador nível 1', ok: win('sf1') },
  { id: 'sf2', prize: { kind: 'board', id: 'papel' }, como: 'Vença o Computador nível 2', ok: win('sf2') },
  { id: 'sf3', prize: { kind: 'board', id: 'floresta' }, como: 'Vença o Computador nível 3', ok: win('sf3') },
  { id: 'sf4', prize: { kind: 'board', id: 'oceano' }, como: 'Vença o Computador nível 4', ok: win('sf4') },
  { id: 'sf5', prize: { kind: 'board', id: 'neon' }, como: 'Vença o Computador nível 5', ok: win('sf5') },
  { id: 'maia1100', prize: { kind: 'board', id: 'areia' }, como: 'Vença o Bot humano 1100', ok: win('maia1100') },
  { id: 'maia1500', prize: { kind: 'board', id: 'ardosia' }, como: 'Vença o Bot humano 1500', ok: win('maia1500') },
  { id: 'maia1900', prize: { kind: 'board', id: 'contraste' }, como: 'Vença o Bot humano 1900', ok: win('maia1900') },
  { id: 'vit10', prize: { kind: 'board', id: 'granito' }, como: 'Some 10 vitórias contra bots', ok: wins(10) },
  { id: 'vit20', prize: { kind: 'board', id: 'couro' }, como: 'Some 20 vitórias contra bots', ok: wins(20) },
  { id: 'vit40', prize: { kind: 'board', id: 'pedra-sabao' }, como: 'Some 40 vitórias contra bots', ok: wins(40) },
  { id: 'vit5', prize: { kind: 'pieces', id: 'chessnut' }, como: 'Some 5 vitórias contra bots', ok: wins(5) },
  { id: 'vit15', prize: { kind: 'pieces', id: 'rhosgfx' }, como: 'Some 15 vitórias contra bots', ok: wins(15) },
  { id: 'vit30', prize: { kind: 'pieces', id: 'fantasy' }, como: 'Some 30 vitórias contra bots', ok: wins(30) },
  { id: 'vit50', prize: { kind: 'pieces', id: 'kiwen-suwi' }, como: 'Some 50 vitórias contra bots', ok: wins(50) },
  { id: 'vit75', prize: { kind: 'pieces', id: 'papercut' }, como: 'Some 75 vitórias contra bots', ok: wins(75) },
  { id: 'vit100', prize: { kind: 'pieces', id: 'mpchess' }, como: 'Some 100 vitórias contra bots', ok: wins(100) },
];

/** Liberados desde o começo. */
export const FREE_BOARDS = ['tema', 'classica', 'torneio', 'gelo', 'noite', 'madeira', 'bordo', 'linho', 'noite-profunda', 'limao', 'relva', 'uva', 'chiclete', 'mel', 'anil'];
export const FREE_PIECES = ['cburnett', 'lume', 'cristal', 'merida', 'shapes', 'rubi', 'ouro', 'neon', 'pixel', 'contorno', 'plano', 'geada', 'cine-marfim', 'cine-metal'];

/** Ids de prêmio (`board:marmore`, `pieces:fantasy`) conquistados pelas partidas. */
export function earnedPrizes(games: GameLite[]): string[] {
  const s = winStats(games);
  return REWARDS.filter((r) => r.ok(s)).map((r) => `${r.prize.kind}:${r.prize.id}`);
}
/** Tabuleiros e peças que também se compram na Loja (atalho para quem não ganhou pela vitória). Id no servidor: `tab-<id>` / `pecas-<id>`. */
export const LOJA_TABULEIROS = ['marmore', 'oceano', 'areia', 'neon', 'nogueira', 'marmore-verde', 'vidro-azul', 'metal', 'tangerina', 'rubro-negro', 'mogno', 'listrado'];
export const LOJA_PECAS = ['chessnut', 'rhosgfx', 'fantasy', 'spatial', 'celtic', 'firi', 'totoy', 'brilho', 'bronze', 'entalhe'];
export const itemTabuleiro = (id: string): string => `tab-${id}`;
export const itemPecas = (id: string): string => `pecas-${id}`;

/** `inventario` = itens comprados (vem do servidor); soma-se ao que é grátis ou ganho por mérito. */
export function unlockedBoards(earned: string[], inventario: readonly string[] = []): string[] {
  return BOARDS.filter((b) => FREE_BOARDS.includes(b.id) || earned.includes(`board:${b.id}`) || ((LOJA_TABULEIROS.includes(b.id) || b.id.startsWith('bx-')) && inventario.includes(itemTabuleiro(b.id)))).map((b) => b.id);
}
export function unlockedPieces(earned: string[], inventario: readonly string[] = []): string[] {
  return PIECE_SETS.filter((p) => FREE_PIECES.includes(p.id) || earned.includes(`pieces:${p.id}`) || ((LOJA_PECAS.includes(p.id) || p.id.startsWith('bx-')) && inventario.includes(itemPecas(p.id)))).map((p) => p.id);
}
/** Prêmios ganhos que o aluno ainda não viu (`vistos` guarda ids de recompensa já anunciados). */
export function newRewards(games: GameLite[], vistos: string[]): Reward[] {
  const s = winStats(games);
  return REWARDS.filter((r) => r.ok(s) && !vistos.includes(r.id));
}
export function prizeName(p: Prize): string {
  return p.kind === 'board' ? (BOARDS.find((b) => b.id === p.id)?.nome ?? p.id) : (PIECE_SETS.find((x) => x.id === p.id)?.nome ?? p.id);
}

/* ---------- aplicação na página ---------- */
const PIECE_FILES: [string, string][] = [['pawn', 'P'], ['knight', 'N'], ['bishop', 'B'], ['rook', 'R'], ['queen', 'Q'], ['king', 'K']];

export function piecesCss(id: string, base = './'): string {
  if (id === DEFAULT_PIECES || !isPieceSetId(id)) return '';
  let css = '';
  for (const [name, letter] of PIECE_FILES)
    for (const [color, c] of [['white', 'w'], ['black', 'b']]) css += `.cg-wrap piece.${name}.${color}{background-image:url("${base}pieces/${id}/${c}${letter}.svg")}`;
  return css;
}

export function applyCollection(opts: { tabuleiro: string; pecas: string }, doc: Document = document): void {
  const root = doc.documentElement;
  const css = boardCss(opts.tabuleiro);
  // lendários: brilho lento sobre o tabuleiro (boardfx.css)
  root.toggleAttribute('data-lendario', SKINS.some((s) => s.r === 'lendario' && (s.id === itemTabuleiro(opts.tabuleiro) || s.id === itemPecas(opts.pecas))));
  if (css) root.style.setProperty('--board-image', css); // "tema" mantém o que applyTheme definiu
  // cores das coordenadas: oposta da casa (claro sobre casa escura e vice-versa)
  if (css) { const b = getBoard(opts.tabuleiro); root.style.setProperty('--coord-light', b.light); root.style.setProperty('--coord-dark', b.dark); }
  else { root.style.removeProperty('--coord-light'); root.style.removeProperty('--coord-dark'); }
  let el = doc.getElementById('xt-pieces') as HTMLStyleElement | null;
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  const rules = piecesCss(opts.pecas, base);
  if (!rules) { el?.remove(); return; }
  if (!el) { el = doc.createElement('style'); el.id = 'xt-pieces'; doc.head.appendChild(el); }
  el.textContent = rules;
}
