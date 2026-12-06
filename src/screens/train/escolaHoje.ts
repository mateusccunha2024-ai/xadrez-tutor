// Cartão "Hoje" da Escola: uma tarefa clara por vez. Lógica pura.
import { NIVEIS } from '../../content/escola';
import { feitosHoje, META_DIA, nivelAtual, revisoesDeHoje, PROVA_MIN, type MetodoEstado } from './escolaMetodo';

export type AcaoHoje = 'revisao' | 'prova' | 'exercicios' | 'ok';
export interface TarefaHoje { acao: AcaoHoje; texto: string; botao: string; nivel?: number }

/** A prova do nível atual está disponível: todas as lições feitas e prova ainda não aprovada. */
export function provaDisponivel(e: MetodoEstado): number | null {
  const n = NIVEIS.find((x) => x.n === nivelAtual(e));
  if (!n) return null;
  const feitas = n.licoes.every((l) => e.licoes[l.id] !== undefined);
  const passou = (e.provas[String(n.n)] ?? 0) >= PROVA_MIN * 100;
  return feitas && !passou ? n.n : null;
}

export function tarefaHoje(e: MetodoEstado, now: number): TarefaHoje {
  const rev = revisoesDeHoje(e, now);
  if (rev > 0) return { acao: 'revisao', texto: `${rev} ${rev === 1 ? 'revisão pendente' : 'revisões pendentes'}`, botao: 'Revisar agora' };
  const prova = provaDisponivel(e);
  if (prova !== null) return { acao: 'prova', texto: `Faça a prova do nível ${prova}`, botao: 'Fazer a prova', nivel: prova };
  const falta = META_DIA - feitosHoje(e, now);
  if (falta > 0) return { acao: 'exercicios', texto: `Faltam ${falta} ${falta === 1 ? 'exercício' : 'exercícios'} para fechar o dia`, botao: 'Continuar' };
  return { acao: 'ok', texto: 'Dia fechado. Volte amanhã para manter a sequência.', botao: 'Treinar mais' };
}

/** Níveis concluídos que o aluno ainda não viu no mapa (para animar o nó uma vez). */
export const novosConcluidos = (feitos: number[], vistos: number[]): number[] => feitos.filter((n) => !vistos.includes(n));

export const MAPA_VISTO_KEY = 'xt.escola.mapaVisto';
export function lerVistos(raw: string | null): number[] {
  try { const a = JSON.parse(raw ?? '[]') as unknown; return Array.isArray(a) ? a.filter((x): x is number => typeof x === 'number') : []; } catch { return []; }
}
