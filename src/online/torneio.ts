/** Torneio relâmpago de fim de semana: cliente da API e textos (as regras vêm do módulo do servidor). */
import { chamar } from './api';
import { BAUS } from '../../server/src/economia/skins';
import type { TipoBau } from '../../server/src/economia/skins';
import type { Fase, VisaoTorneio } from '../../server/src/torneio/torneio';

export type { VisaoTorneio, LinhaTorneio, Fase } from '../../server/src/torneio/torneio';
export { MIN_PARTIDAS_PREMIO, PREMIOS, RITMOS_TORNEIO } from '../../server/src/torneio/torneio';

export interface RespTorneio { atual: VisaoTorneio; anterior: VisaoTorneio | null }

export const torneioApi = {
  ver: (token: string) => chamar<RespTorneio>('GET', '/online/ranking/torneio', undefined, token),
  entrar: (token: string) => chamar<RespTorneio>('POST', '/online/ranking/torneio/entrar', {}, token),
  bau: (token: string) => chamar<{ bau: TipoBau; pos: number; torneio: string }>('POST', '/online/ranking/torneio/bau', {}, token),
};

export const nomeBau = (t: TipoBau): string => BAUS[t]?.nome ?? 'Baú';

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DIA_MS = 86_400_000;
const BR = 3 * 3600_000;

/** "hoje", "amanhã" ou "sábado, 19/12" (fuso de Brasília). */
export function quando(id: string, agora = Date.now()): string {
  const hoje = new Date(agora - BR).toISOString().slice(0, 10);
  const amanha = new Date(agora - BR + DIA_MS).toISOString().slice(0, 10);
  if (id === hoje) return 'hoje';
  if (id === amanha) return 'amanhã';
  const d = new Date(`${id}T12:00:00Z`);
  return `${DIAS[d.getUTCDay()]}, ${id.slice(8, 10)}/${id.slice(5, 7)}`;
}

/** Frase do estado do torneio (sem contagem regressiva: só o horário). */
export function fraseFase(fase: Fase, id: string, agora = Date.now()): string {
  const q = quando(id, agora);
  if (fase === 'antes') return `Próximo torneio: ${q}, das 16h às 17h.`;
  if (fase === 'aberto') return 'O torneio está acontecendo agora, até as 17h.';
  if (fase === 'apurando') return 'A hora acabou. As últimas partidas ainda contam; o resultado sai às 17h20.';
  return `O torneio de ${q} acabou.`;
}

export const textoPontos = (p: number) => (p === 1 ? '1 ponto' : `${p} pontos`);
