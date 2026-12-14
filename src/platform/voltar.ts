// Botão voltar do Android: pilha do que está aberto + ordem de prioridade. No navegador nada dispara isto.
import { useEffect, useRef } from 'preact/hooks';

/** Quem ganha o voltar: camada (modal, popup, menu) > guarda (partida/ligação) > tela interna > histórico. */
export const PRIO = { tela: 1, guarda: 2, camada: 3 } as const;

export interface Pergunta {
  titulo: string;
  texto: string;
  /** Roda ao confirmar, antes de sair da tela (ex.: desligar a chamada). */
  aoSair?: () => void;
}
export interface Item { prio: number; fechar?: () => void; pergunta?: Pergunta }

export const JANELA_SAIR_MS = 2000;

const itens: Item[] = [];

export function registrar(item: Item): () => void {
  itens.push(item);
  return () => { const i = itens.indexOf(item); if (i >= 0) itens.splice(i, 1); };
}
export const abertos = (): readonly Item[] => itens;

export interface Situacao {
  teclado: boolean;
  itens: readonly Item[];
  naHome: boolean;
  podeVoltar: boolean;
  /** Quando o aviso "toque de novo" apareceu (0 = nunca). */
  avisadoEm: number;
  agora: number;
}
export type Decisao =
  | { acao: 'teclado' | 'historico' | 'inicio' | 'avisar' | 'sair' }
  | { acao: 'fechar' | 'perguntar'; item: Item };

export function decidirVoltar(s: Situacao): Decisao {
  if (s.teclado) return { acao: 'teclado' };
  // maior prioridade; no empate, o aberto por último
  const topo = s.itens.reduce<Item | undefined>((m, i) => (!m || i.prio >= m.prio ? i : m), undefined);
  if (topo) return { acao: topo.pergunta ? 'perguntar' : 'fechar', item: topo };
  if (s.podeVoltar) return { acao: 'historico' };
  if (!s.naHome) return { acao: 'inicio' };
  return { acao: s.avisadoEm && s.agora - s.avisadoEm <= JANELA_SAIR_MS ? 'sair' : 'avisar' };
}

/** Enquanto `fechar` existir, o voltar chama ele (null/false = nada aberto). */
export function useVoltar(fechar: (() => void) | null | false | undefined, prio: number = PRIO.camada): void {
  const ref = useRef(fechar);
  ref.current = fechar;
  const ativo = !!fechar;
  useEffect(() => (ativo ? registrar({ prio, fechar: () => { if (ref.current) ref.current(); } }) : undefined), [ativo, prio]);
}

/** Enquanto houver pergunta, o voltar confirma com o usuário antes de sair da tela. */
export function useGuardaVoltar(pergunta: Pergunta | null): void {
  const ref = useRef(pergunta);
  ref.current = pergunta;
  const ativo = !!pergunta;
  useEffect(() => (ativo ? registrar({
    prio: PRIO.guarda,
    pergunta: {
      get titulo() { return ref.current?.titulo ?? ''; },
      get texto() { return ref.current?.texto ?? ''; },
      aoSair: () => ref.current?.aoSair?.(),
    },
  }) : undefined), [ativo]);
}
