// Oferta relâmpago: textos e regras pequenas, puras para testar.
import type { OfertaRelampagoSrv } from '../../online/economia';

/** Desconto em % (arredondado) entre o preço cheio e o da oferta. */
export const descontoPct = (o: Pick<OfertaRelampagoSrv, 'preco' | 'precoCheio'>) =>
  o.precoCheio > 0 ? Math.round((1 - o.preco / o.precoCheio) * 100) : 0;

/** A oferta ainda vale em `agora`? */
export const relampagoAtiva = (o: Pick<OfertaRelampagoSrv, 'fimEm'> | null | undefined, agora: number) =>
  !!o && Date.parse(o.fimEm) > agora;

/** "até 14:00", na hora do aparelho. Sem contagem regressiva correndo (o jogo tem público jovem). */
export function textoAte(iso: string): string {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? `até ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : '';
}
