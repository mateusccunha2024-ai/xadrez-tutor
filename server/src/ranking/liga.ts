/**
 * Ligas semanais (aversão à perda + prova social + fluxo): grupos de até 30 pessoas da mesma divisão.
 * Fim da semana: os 7 primeiros sobem, os 5 últimos descem. Saídas gentis: Peão não cai, quem não jogou não cai,
 * grupo pequeno (< 10) não rebaixa ninguém, e o escudo (1 por mês, ganho pontuando em 3 dias da semana) segura uma queda.
 */
import type { Entrada } from './pontos';

export const DIVISOES = ['Peão', 'Cavalo', 'Bispo', 'Torre', 'Dama', 'Rei'] as const;
export const TAM_GRUPO = 30;
export const SOBEM = 7;
export const DESCEM = 5;
export const MIN_PARA_DESCER = 10;
export const DIAS_PARA_ESCUDO = 3;
export const MAX_ESCUDOS = 2;
export const TOP_BAU = 3;

/** Pontos de liga da semana: estudo pesa, vitória vale 5, cada partida 1, cada dia em que estudou/jogou +5. */
export function pontosLiga(s: Entrada['s'] | undefined): number {
  if (!s) return 0;
  return Math.max(0, (s.escola ?? 0) + 5 * (s.bots ?? 0) + 5 * (s.online ?? 0) + (s.partidas ?? 0) + 5 * (s.presenca ?? 0));
}

export type Movimento = 'subiu' | 'caiu' | 'ficou' | 'escudo';
export interface LigaRec {
  div: number;
  melhor: number;
  escudos: number;
  /** Mês (AAAA-MM) do último escudo ganho. */
  escudoMes?: string;
  /** Última semana já fechada para esta conta. */
  fechada?: string;
  ultimo?: { semana: string; pos: number; total: number; mov: Movimento; de: number; para: number; pontos: number; bau: boolean; bauPego?: boolean };
}
export const ligaNova = (): LigaRec => ({ div: 0, melhor: 0, escudos: 0 });

/** Fecha a semana de uma pessoa: posição final no grupo → sobe/desce/fica (com escudo). Pura. */
export function fecharSemana(l: LigaRec, semana: string, pos: number, total: number, pontos: number, diasPontuou: number): LigaRec {
  const out: LigaRec = { ...l };
  const mes = semana.slice(0, 7);
  if (diasPontuou >= DIAS_PARA_ESCUDO && out.escudoMes !== mes) { out.escudos = Math.min(MAX_ESCUDOS, out.escudos + 1); out.escudoMes = mes; }
  const de = l.div;
  let mov: Movimento = 'ficou';
  if (pontos > 0 && pos <= SOBEM && de < DIVISOES.length - 1) { out.div = de + 1; mov = 'subiu'; }
  else if (pontos > 0 && de > 0 && total >= MIN_PARA_DESCER && pos > total - DESCEM) {
    if (out.escudos > 0) { out.escudos--; mov = 'escudo'; } else { out.div = de - 1; mov = 'caiu'; }
  }
  out.melhor = Math.max(out.melhor, out.div);
  out.fechada = semana;
  out.ultimo = { semana, pos, total, mov, de, para: out.div, pontos, bau: pontos > 0 && pos <= TOP_BAU };
  return out;
}

/** Posição de `id` entre membros com pontos (empate = mesma posição; quem tem 0 fica no fim). */
export function posicaoNoGrupo(pontos: Map<string, number>, id: string): { pos: number; total: number } {
  const l = [...pontos.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const i = l.findIndex(([k]) => k === id);
  let pos = i + 1;
  while (pos > 1 && l[pos - 2][1] === l[i][1]) pos--;
  return { pos, total: l.length };
}
