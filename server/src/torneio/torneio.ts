/**
 * Torneio relâmpago de fim de semana: sábado e domingo, das 16h às 17h (Brasília), partidas curtas online.
 * Quem entrou no torneio ganha 2 pontos por vitória e 1 por empate. Contam no máximo 2 partidas contra o mesmo
 * adversário, e só partidas valendo rating. Os 3 primeiros (com pelo menos 3 partidas) pegam um baú.
 * Tudo aqui é puro (sem storage) para ser testado e usado também pelo app.
 */
import type { Ritmo } from '../online/protocol';
import type { TipoBau } from '../economia/skins';

/** Ritmos que contam: bullet e blitz. */
export const RITMOS_TORNEIO: readonly Ritmo[] = ['1+0', '1+1', '2+1', '3+0', '3+2', '5+0', '5+3'];
export const HORA_INICIO = 16;
export const DURACAO_MS = 3_600_000;
/** Partidas começadas até as 17h ainda contam; o resultado final sai depois desta folga. */
export const FOLGA_MS = 20 * 60_000;
export const MAX_POR_ADVERSARIO = 2;
export const MIN_PARTIDAS_PREMIO = 3;
export const PREMIOS: readonly TipoBau[] = ['real', 'prata', 'madeira'];
export const TOP_TORNEIO = 20;

const BR_OFFSET_MS = 3 * 3600_000;
const DIA_MS = 86_400_000;
const ID_RE = /^\d{4}-\d{2}-\d{2}$/;
export const torneioIdValido = (v: unknown): v is string => typeof v === 'string' && ID_RE.test(v);

export interface Torneio {
  /** Dia do torneio (Brasília), "AAAA-MM-DD". */
  id: string;
  inicio: number;
  fim: number;
  /** Quando o resultado fica final (fim + folga). */
  final: number;
}

export function torneioDoDia(id: string): Torneio {
  const [a, m, d] = id.split('-').map(Number);
  const inicio = Date.UTC(a, m - 1, d, HORA_INICIO) + BR_OFFSET_MS;
  return { id, inicio, fim: inicio + DURACAO_MS, final: inicio + DURACAO_MS + FOLGA_MS };
}

const diaDe = (t: number) => new Date(t - BR_OFFSET_MS).toISOString().slice(0, 10);
const ehFimDeSemana = (id: string) => { const w = new Date(`${id}T12:00:00Z`).getUTCDay(); return w === 0 || w === 6; };

/** O torneio de agora ou o próximo (hoje se ainda não terminou o resultado, senão o próximo sábado/domingo). */
export function torneioAtual(now: number): Torneio {
  for (let k = 0; k < 8; k++) {
    const id = diaDe(now + k * DIA_MS);
    if (!ehFimDeSemana(id)) continue;
    const t = torneioDoDia(id);
    if (now < t.final) return t;
  }
  return torneioDoDia(diaDe(now + 7 * DIA_MS)); // não acontece
}

/** O último torneio que já tem resultado final (para pegar o baú). */
export function torneioAnterior(now: number): Torneio | null {
  for (let k = 0; k < 8; k++) {
    const id = diaDe(now - k * DIA_MS);
    if (!ehFimDeSemana(id)) continue;
    const t = torneioDoDia(id);
    if (now >= t.final) return t;
  }
  return null;
}

export type Fase = 'antes' | 'aberto' | 'apurando' | 'final';
export function faseDo(t: Torneio, now: number): Fase {
  if (now < t.inicio) return 'antes';
  if (now < t.fim) return 'aberto';
  if (now < t.final) return 'apurando';
  return 'final';
}

/** A partida conta para o torneio? (começou dentro da hora, ritmo curto, valendo rating, não abortada). */
export function partidaConta(t: Torneio, criadoEm: number, ritmo: string, valendo: boolean, abortada: boolean): boolean {
  return !abortada && valendo && ehFimDeSemana(t.id) && criadoEm >= t.inicio && criadoEm < t.fim && (RITMOS_TORNEIO as string[]).includes(ritmo);
}

export interface TorneioRec {
  id: string;
  /** Quando entrou. */
  em: number;
  pts: number;
  /** partidas, vitórias, empates contados */
  j: number;
  v: number;
  e: number;
  /** partidas contadas por adversário */
  vs: Record<string, number>;
  /** quando chegou à pontuação atual (desempate: quem chegou antes) */
  ult: number;
  ap?: string;
  av?: string;
  ti?: string;
  pego?: boolean;
}

export const novoRec = (id: string, em: number, perfil: { ap?: string; av?: string; ti?: string }): TorneioRec => ({
  id, em, pts: 0, j: 0, v: 0, e: 0, vs: {}, ult: em, ...perfil,
});

/** Soma uma partida (score 1/0.5/0). Devolve false se não contou (limite contra o mesmo adversário). */
export function somarPartida(r: TorneioRec, opId: string, score: number, em: number): boolean {
  const n = r.vs[opId] ?? 0;
  if (n >= MAX_POR_ADVERSARIO) return false;
  r.vs = { ...r.vs, [opId]: n + 1 };
  r.j++;
  const p = score === 1 ? 2 : score === 0.5 ? 1 : 0;
  if (score === 1) r.v++;
  else if (score === 0.5) r.e++;
  if (p) { r.pts += p; r.ult = em; }
  return true;
}

/** Ordem: mais pontos, mais vitórias, quem chegou antes. */
export function ordenar<T extends TorneioRec>(recs: readonly T[]): T[] {
  return [...recs].sort((a, b) => b.pts - a.pts || b.v - a.v || a.ult - b.ult || (a.id < b.id ? -1 : 1));
}

/** Baú da posição (1 a 3) para quem jogou o mínimo e pontuou. */
export function premioDa(pos: number, r: Pick<TorneioRec, 'j' | 'pts'>): TipoBau | null {
  if (pos < 1 || pos > PREMIOS.length || r.j < MIN_PARTIDAS_PREMIO || r.pts <= 0) return null;
  return PREMIOS[pos - 1];
}

/** Posição de cada um, contando só quem já jogou (quem só entrou fica sem posição). */
export function posicoes<T extends TorneioRec>(recs: readonly T[]): T[] {
  return ordenar(recs.filter((r) => r.j > 0));
}

export interface LinhaTorneio { pos: number; apelido: string; pts: number; j: number; v: number; avatar?: string; id?: string; titulo?: string; eu?: true }
export interface VisaoTorneio {
  torneio: Torneio;
  fase: Fase;
  inscritos: number;
  top: LinhaTorneio[];
  eu: { entrou: boolean; pts: number; j: number; pos: number | null; premio: TipoBau | null; pego: boolean };
}
type Perfil = { apelido: string; avatar?: string; titulo?: string; fotoId?: string };

export function visaoTorneio(t: Torneio, now: number, recs: readonly TorneioRec[], perfis: ReadonlyMap<string, Perfil>, euId: string | null): VisaoTorneio {
  const ord = posicoes(recs);
  const top: LinhaTorneio[] = [];
  for (let k = 0; k < ord.length && top.length < TOP_TORNEIO; k++) {
    const r = ord[k];
    const p = perfis.get(r.id);
    if (!p) continue;
    top.push({
      pos: k + 1, apelido: p.apelido, pts: r.pts, j: r.j, v: r.v,
      ...(p.avatar ? { avatar: p.avatar } : {}), ...(p.fotoId ? { id: p.fotoId } : {}), ...(p.titulo ? { titulo: p.titulo } : {}),
      ...(r.id === euId ? { eu: true as const } : {}),
    });
  }
  const meu = euId ? recs.find((r) => r.id === euId) : undefined;
  const idx = meu ? ord.findIndex((r) => r.id === euId) : -1;
  const pos = idx >= 0 ? idx + 1 : null;
  const fase = faseDo(t, now);
  return {
    torneio: t, fase, inscritos: recs.length, top,
    eu: {
      entrou: !!meu, pts: meu?.pts ?? 0, j: meu?.j ?? 0, pos,
      premio: meu && pos ? premioDa(pos, meu) : null, pego: !!meu?.pego,
    },
  };
}
