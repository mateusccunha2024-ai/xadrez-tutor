// Contas puras da abertura de baús (um ou vários): ordem de revelar, tempo de cada item e o resumo final.
import { RARIDADES_SKIN, type RaridadeSkin } from '../../../server/src/economia/skins';

/** `copia`: o repetido ficou guardado como cópia extra na Coleção (em vez de virar moedas). */
export interface Resultado { item: string; raridade: RaridadeSkin; repetido: boolean; moedas: number; garantido?: boolean; copia?: boolean }

const nivel = (r: RaridadeSkin) => RARIDADES_SKIN.indexOf(r);

/** A melhor raridade do lote (dá a cor do brilho antes de abrir). */
export function melhorRaridade(l: readonly Resultado[]): RaridadeSkin {
  return l.reduce<RaridadeSkin>((m, x) => (nivel(x.raridade) > nivel(m) ? x.raridade : m), 'comum');
}

/** Ordem de revelar: do mais comum ao mais raro, para o melhor item vir por último. Empate mantém a ordem do sorteio. */
export function ordemRevelar(l: readonly Resultado[]): Resultado[] {
  return l.map((x, i) => ({ x, i })).sort((a, b) => nivel(a.x.raridade) - nivel(b.x.raridade) || a.i - b.i).map((p) => p.x);
}

/** Quanto tempo cada item fica na tela antes do próximo (ms). Lotes grandes andam mais rápido nos itens comuns. */
export function tempoItem(r: RaridadeSkin, total: number): number {
  const n = nivel(r);
  if (n >= 3) return 1600;
  if (n === 2) return 1200;
  return total > 10 ? 380 : total > 3 ? 650 : 900;
}

/** Tempo da carga (o baú tremendo e brilhando) antes de estourar: um pouco mais quando vem coisa rara. */
export const tempoCarga = (melhor: RaridadeSkin) => 900 + nivel(melhor) * 120;

export interface ResumoLote { total: number; novos: number; copias: number; moedas: number; porRaridade: Partial<Record<RaridadeSkin, number>> }

export function resumirLote(l: readonly Resultado[]): ResumoLote {
  const porRaridade: Partial<Record<RaridadeSkin, number>> = {};
  let novos = 0; let copias = 0; let moedas = 0;
  for (const x of l) {
    porRaridade[x.raridade] = (porRaridade[x.raridade] ?? 0) + 1;
    if (!x.repetido) novos++;
    else if (x.copia) copias++;
    moedas += x.moedas || 0;
  }
  return { total: l.length, novos, copias, moedas, porRaridade };
}

/** Frase curta do resumo ("10 baús: 4 itens novos, 5 cópias e 60 moedas"). */
export function textoResumo(r: ResumoLote): string {
  const partes: string[] = [];
  if (r.novos) partes.push(`${r.novos} ${r.novos === 1 ? 'item novo' : 'itens novos'}`);
  if (r.copias) partes.push(`${r.copias} ${r.copias === 1 ? 'cópia extra' : 'cópias extras'}`);
  if (r.moedas) partes.push(`${r.moedas.toLocaleString('pt-BR')} moedas`);
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}` : partes[0] ?? 'nada novo';
  return `${r.total} ${r.total === 1 ? 'baú' : 'baús'}: ${lista}.`;
}

/** Botões de quantidade para um estoque de `n` baús: 1 sempre; 3 e 10 quando dá; Todos quando passa de 1 e não repete outro botão. */
export function opcoesAbrir(n: number): { qtd: number; rotulo: string }[] {
  if (n < 1) return [];
  const out = [{ qtd: 1, rotulo: 'Abrir 1' }];
  if (n >= 3) out.push({ qtd: 3, rotulo: 'Abrir 3' });
  if (n >= 10) out.push({ qtd: 10, rotulo: 'Abrir 10' });
  if (n > 1 && n !== 3 && n !== 10) out.push({ qtd: n, rotulo: `Abrir todos (${n})` });
  return out;
}
