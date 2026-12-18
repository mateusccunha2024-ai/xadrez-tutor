// "Vendido no Leilão!": quando um anúncio seu foi comprado desde a última vez que você abriu o Leilão,
// a tela comemora uma vez com o Gold que entrou. Aqui fica só a regra (o que é novo, os prêmios, o texto);
// o Gold já caiu na conta pelo servidor no momento da venda, isto é só o aviso.
import type { MeuAnuncioSrv, RaridadeSkinSrv } from '../../online/economia';
import { NOME_RARIDADE, RARIDADES_SKIN, skinPorId } from '../../../server/src/economia/skins';
import { COR_ITEM, type PremioFx } from '../../ui/fx/recompensa';

export const CHAVE_VENDAS = 'leilao:vendas-vistas';
/** Vendas mais antigas que isso não viram festa (quem volta depois de meses só vê a lista). */
export const JANELA_VENDA_MS = 7 * 24 * 60 * 60 * 1000;
/** Quantos ids guardar no aparelho. */
const MAX_VISTAS = 300;
/** Itens listados um por um na festa; o resto vira "+N itens". */
const MAX_ITENS = 4;

const COR: Record<RaridadeSkinSrv, string> = COR_ITEM;
const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Anúncios vendidos que ainda não foram comemorados, mais recentes primeiro. */
export function vendasNovas(meus: readonly MeuAnuncioSrv[], vistas: ReadonlySet<string>, agora: number): MeuAnuncioSrv[] {
  return meus
    .filter((a) => a.estado === 'vendido' && !vistas.has(a.id) && (a.fimEm === undefined || agora - a.fimEm <= JANELA_VENDA_MS))
    .sort((a, b) => (b.fimEm ?? 0) - (a.fimEm ?? 0));
}

/** Gold total que entrou (o líquido, já sem a taxa). */
export const goldDasVendas = (vs: readonly MeuAnuncioSrv[]) => vs.reduce((t, a) => t + Math.max(0, Math.floor(a.liquido)), 0);

/** A raridade mais alta vendida, para a cor e a força da festa. */
export function melhorRaridade(vs: readonly MeuAnuncioSrv[]): RaridadeSkinSrv {
  let i = 0;
  for (const a of vs) i = Math.max(i, RARIDADES_SKIN.indexOf(a.raridade));
  return RARIDADES_SKIN[i] ?? 'comum';
}

const nomeDe = (a: MeuAnuncioSrv) => skinPorId(a.itemId)?.nome ?? `Item ${NOME_RARIDADE[a.raridade].toLowerCase()}`;

/** Prêmios da festa: o Gold somado e cada item vendido com o preço. */
export function premiosDaVenda(vs: readonly MeuAnuncioSrv[]): PremioFx[] {
  const out: PremioFx[] = [{ tipo: 'gold', qtd: goldDasVendas(vs), texto: 'Gold' }];
  for (const a of vs.slice(0, MAX_ITENS)) out.push({ tipo: 'item', texto: nomeDe(a), cor: COR[a.raridade], nota: `Vendido por ${fmt(a.preco)} Gold` });
  const resto = vs.length - MAX_ITENS;
  if (resto > 0) out.push({ tipo: 'item', texto: `+${resto} ${resto === 1 ? 'item vendido' : 'itens vendidos'}`, cor: COR.comum });
  return out;
}

/** Linha abaixo do título. */
export function detalheDaVenda(vs: readonly MeuAnuncioSrv[]): string {
  if (vs.length === 1) return `Alguém comprou seu ${nomeDe(vs[0])}. O Gold já está na sua conta.`;
  return `${vs.length} anúncios seus foram comprados. O Gold já está na sua conta.`;
}

export function lerVistas(): Set<string> | null {
  try {
    const t = localStorage.getItem(CHAVE_VENDAS);
    if (t === null) return null;
    const v = JSON.parse(t);
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch { return new Set(); }
}

export function marcarVistas(antes: ReadonlySet<string> | null, ids: readonly string[]): void {
  const todos = [...(antes ?? []), ...ids.filter((id) => !antes?.has(id))].slice(-MAX_VISTAS);
  try { localStorage.setItem(CHAVE_VENDAS, JSON.stringify(todos)); } catch { /* sem armazenamento */ }
}
