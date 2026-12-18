// Forja no app: quantas cópias podem ir para a forja e qual baú desenhar na animação do item forjado.
// A regra de verdade (sorteio, tirar e dar cópias) é do servidor: server/src/economia/forja.ts.
import { COPIAS_FORJA, raridadeAcima } from '../../../server/src/economia/forja';
import type { RaridadeSkin, TipoBau } from '../../../server/src/economia/skins';

export { COPIAS_FORJA, raridadeAcima };

/** Cópias que podem ir para a forja: as extras, mais a da coleção se ela não estiver presa nem em uso. */
export const forjaveis = (extras: number, preso: boolean, uso: boolean) => Math.max(0, extras) + (preso || uso ? 0 : 1);

/** Dá para forjar: tem cópias suficientes e não é Lendário. */
export const podeForjar = (r: RaridadeSkin, extras: number, preso: boolean, uso: boolean) =>
  raridadeAcima(r) !== null && forjaveis(extras, preso, uso) >= COPIAS_FORJA;

/** Baú desenhado na cena do item forjado, pela raridade que saiu. */
export const BAU_FORJA: Record<RaridadeSkin, TipoBau> = { comum: 'madeira', raro: 'prata', epico: 'real', mitico: 'mestre', lendario: 'mestre' };
