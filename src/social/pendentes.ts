import { useEffect, useState } from 'preact/hooks';
import type { ResumoConversa } from './protocol';

/**
 * Contagem social pendente (mensagens não lidas + pedidos de amizade recebidos).
 * Quem consulta o servidor é o SocialWatcher; aqui só guardamos o último valor e avisamos
 * a bolinha da aba Perfil e o atalho "Amigos" do Perfil, sem requisição extra.
 */
export interface PendentesSociais { mensagens: number; pedidos: number }

export const EVENTO_PENDENTES = 'xt:social-pendentes';
let atual: PendentesSociais = { mensagens: 0, pedidos: 0 };

/** Soma das não lidas das conversas abertas (conversa fechada não conta). */
export function contarNaoLidas(conversas: Pick<ResumoConversa, 'naoLidas' | 'fechada'>[]): number {
  return conversas.reduce((s, c) => s + (c.fechada ? 0 : Math.max(0, c.naoLidas | 0)), 0);
}

export const totalPendentes = (p: PendentesSociais): number => p.mensagens + p.pedidos;

export function lerPendentes(): PendentesSociais { return atual; }

export function publicarPendentes(parcial: Partial<PendentesSociais>): void {
  const novo = { ...atual, ...parcial };
  if (novo.mensagens === atual.mensagens && novo.pedidos === atual.pedidos) return;
  atual = novo;
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_PENDENTES));
}

/** Texto curto para o atalho: "2 mensagens · 1 pedido" ou '' se nada. */
export function textoPendentes(p: PendentesSociais): string {
  const partes: string[] = [];
  if (p.mensagens > 0) partes.push(`${p.mensagens} ${p.mensagens === 1 ? 'mensagem' : 'mensagens'}`);
  if (p.pedidos > 0) partes.push(`${p.pedidos} ${p.pedidos === 1 ? 'pedido' : 'pedidos'}`);
  return partes.join(' · ');
}

export function usePendentesSociais(): PendentesSociais {
  const [p, setP] = useState(lerPendentes);
  useEffect(() => {
    const at = () => setP(lerPendentes());
    at();
    window.addEventListener(EVENTO_PENDENTES, at);
    return () => window.removeEventListener(EVENTO_PENDENTES, at);
  }, []);
  return p;
}
