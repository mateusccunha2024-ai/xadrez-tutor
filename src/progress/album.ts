/**
 * Álbum de cartas e baú de estudo (Fases P5 e P6). Lógica PURA; o KV e o sorteio são injetados.
 *
 * - Cartas de abertura: cada lição de abertura, gambito ou armadilha concluída vira uma carta (raridade pelo nível).
 * - Cartas de mestre: curiosidades do xadrez. O baú de estudo abre 1 vez por dia, só depois de fechar a aula de hoje,
 *   e dá uma carta que ainda falta. Sem dinheiro, sem compra, sem moedas: só coleção. As chances ficam à mostra.
 */
export type Raridade = 'comum' | 'rara' | 'epica';
export const RARIDADE_NOME: Record<Raridade, string> = { comum: 'Comum', rara: 'Rara', epica: 'Épica' };
/** Chances do baú (soma 100), mostradas na tela. */
export const CHANCES: Record<Raridade, number> = { comum: 70, rara: 25, epica: 5 };

export interface CartaMestre { id: string; raridade: Raridade; titulo: string; texto: string }
export interface CartaAbertura { id: string; licaoId: string; titulo: string; raridade: Raridade; trilha: string }

export const ALBUM_KEY = 'xt.album';
export interface AlbumEstado { mestre: string[]; ultimoBau: string }
interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function lerAlbum(s: KV): AlbumEstado {
  try {
    const o = JSON.parse(s.getItem(ALBUM_KEY) ?? 'null') as Partial<AlbumEstado> | null;
    if (o && Array.isArray(o.mestre)) return { mestre: o.mestre.filter((x): x is string => typeof x === 'string'), ultimoBau: typeof o.ultimoBau === 'string' ? o.ultimoBau : '' };
  } catch { /* corrompido */ }
  return { mestre: [], ultimoBau: '' };
}
const gravarAlbum = (s: KV, e: AlbumEstado): void => { try { s.setItem(ALBUM_KEY, JSON.stringify(e)); } catch { /* sem armazenamento */ } };

const TRILHAS_CARTA = ['aberturas-brancas', 'aberturas-pretas', 'gambitos', 'armadilhas'];
const RAR_NIVEL: Record<string, Raridade> = { iniciante: 'comum', intermediario: 'rara', avancado: 'epica' };

/** Cartas de abertura a partir das lições da Biblioteca. */
export function cartasDeAbertura(licoes: readonly { id: string; titulo: string; nivel: string; trilha: string }[]): CartaAbertura[] {
  return licoes.filter((l) => TRILHAS_CARTA.includes(l.trilha)).map((l) => ({ id: `ab:${l.id}`, licaoId: l.id, titulo: l.titulo, raridade: RAR_NIVEL[l.nivel] ?? 'comum', trilha: l.trilha }));
}

/** O baú de hoje pode abrir? Só com a aula de hoje fechada e 1 vez por dia. */
export const bauDisponivel = (e: AlbumEstado, dia: string, aulaFechada: boolean): boolean => aulaFechada && e.ultimoBau !== dia;

/**
 * Sorteia a carta do baú entre as que faltam: primeiro a raridade (pelas CHANCES, só entre raridades que ainda têm carta),
 * depois uma carta dessa raridade. `rng` devolve [0, 1). Nulo = coleção completa.
 */
export function sortearCarta(cartas: readonly CartaMestre[], possui: readonly string[], rng: () => number): CartaMestre | null {
  const faltam = cartas.filter((c) => !possui.includes(c.id));
  if (!faltam.length) return null;
  const rars = (Object.keys(CHANCES) as Raridade[]).filter((r) => faltam.some((c) => c.raridade === r));
  const total = rars.reduce((a, r) => a + CHANCES[r], 0);
  let x = rng() * total;
  let rar = rars[rars.length - 1];
  for (const r of rars) { if (x < CHANCES[r]) { rar = r; break; } x -= CHANCES[r]; }
  const pool = faltam.filter((c) => c.raridade === rar);
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

/** Abre o baú: grava a carta e o dia. Devolve a carta (ou null se a coleção já está completa) e o estado novo. */
export function abrirBau(s: KV, cartas: readonly CartaMestre[], dia: string, aulaFechada: boolean, rng: () => number = Math.random): { carta: CartaMestre | null; estado: AlbumEstado } | null {
  const e = lerAlbum(s);
  if (!bauDisponivel(e, dia, aulaFechada)) return null;
  const carta = sortearCarta(cartas, e.mestre, rng);
  const estado = { mestre: carta ? [...e.mestre, carta.id] : e.mestre, ultimoBau: dia };
  gravarAlbum(s, estado);
  return { carta, estado };
}
