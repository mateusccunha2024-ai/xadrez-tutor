// Catálogo da Loja no app (lógica pura). O PREÇO e o que está à venda vêm do servidor; aqui só ligamos cada id de item
// ao que ele é no app (tema, tabuleiro, peças, roupa do Clever Hans, título). Sem conta usamos o preço de referência local.
import { THEMES, type Theme } from '../../ui/themes';
import { BOARDS } from '../../ui/boards';
import { LOJA_PECAS, LOJA_TABULEIROS, PIECE_SETS, itemPecas, itemTabuleiro, unlockedBoards, unlockedPieces } from '../../ui/collection';
import { ACESSORIOS_LOJA, itemAcessorioLoja, liberadosPorInventario } from '../../platform/acessorios';
import { TITULOS_LOJA } from '../../progress/titulos';
import { temaLiberado } from '../../online/posse';
import type { ItemLojaSrv } from '../../online/economia';

export type Secao = 'temas' | 'tabuleiros' | 'pecas' | 'acessorios' | 'titulos';
export const SECOES: { id: Secao; nome: string }[] = [
  { id: 'temas', nome: 'Temas do app' },
  { id: 'tabuleiros', nome: 'Tabuleiros' },
  { id: 'pecas', nome: 'Peças' },
  { id: 'acessorios', nome: 'Roupas do Clever Hans' },
  { id: 'titulos', nome: 'Títulos' },
];

export interface ItemApp {
  /** Id do item no servidor (inventário). */
  id: string;
  secao: Secao;
  /** Id do tema/tabuleiro/peças/acessório/título dentro do app. */
  ref: string;
  nome: string;
  /** Preço de referência (usado só sem conta; com conta vale o do servidor). */
  precoLocal: number;
}

const PRECO_TAB: Record<string, number> = { marmore: 500, oceano: 400, areia: 400, neon: 600, nogueira: 450, 'marmore-verde': 500, 'vidro-azul': 500, metal: 450, tangerina: 300, 'rubro-negro': 400, mogno: 450, listrado: 400 };
const PRECO_PECAS: Record<string, number> = { chessnut: 400, rhosgfx: 400, fantasy: 500, spatial: 400, celtic: 400, firi: 500, totoy: 500, brilho: 500, bronze: 500, entalhe: 400 };

export function catalogoLocal(): ItemApp[] {
  const temas = THEMES.filter((t): t is Theme & { preco: number } => t.acesso === 'loja' && (t.preco ?? 0) > 0)
    .map((t): ItemApp => ({ id: `tema-${t.id}`, secao: 'temas', ref: t.id, nome: t.nome, precoLocal: t.preco }));
  const tabs = LOJA_TABULEIROS.map((id): ItemApp => ({ id: itemTabuleiro(id), secao: 'tabuleiros', ref: id, nome: BOARDS.find((b) => b.id === id)?.nome ?? id, precoLocal: PRECO_TAB[id] ?? 400 }));
  const pecas = LOJA_PECAS.map((id): ItemApp => ({ id: itemPecas(id), secao: 'pecas', ref: id, nome: PIECE_SETS.find((p) => p.id === id)?.nome ?? id, precoLocal: PRECO_PECAS[id] ?? 400 }));
  const acc = ACESSORIOS_LOJA.map((a): ItemApp => ({ id: itemAcessorioLoja(a.id), secao: 'acessorios', ref: a.id, nome: a.nome, precoLocal: a.preco }));
  const tit = TITULOS_LOJA.map((t): ItemApp => ({ id: t.id, secao: 'titulos', ref: t.id, nome: t.nome, precoLocal: t.preco }));
  return [...temas, ...tabs, ...pecas, ...acc, ...tit];
}

export interface ItemVenda extends ItemApp { preco: number }

/**
 * Junta o catálogo do app com o do servidor. Com `srv`: vale o preço do servidor e só aparece o que está à venda
 * (ou o que a pessoa já tem). Sem `srv` (sem conta/offline): preço de referência local.
 */
export function montarVitrine(local: ItemApp[], srv: ItemLojaSrv[] | null, inventario: readonly string[]): ItemVenda[] {
  if (!srv) return local.map((i) => ({ ...i, preco: i.precoLocal }));
  const porId = new Map(srv.map((s) => [s.id, s]));
  return local.flatMap((i): ItemVenda[] => {
    const s = porId.get(i.id);
    if (s) return [{ ...i, preco: s.preco }];
    return inventario.includes(i.id) ? [{ ...i, preco: i.precoLocal }] : [];
  });
}

export interface ContextoPosse { inventario: readonly string[]; /** Prêmios ganhos por mérito (`board:x`, `pieces:y`). */ earned: readonly string[] }

/** O item já é do jogador? (comprado, ou liberado por mérito/grátis.) */
export function possuido(i: ItemApp, c: ContextoPosse): boolean {
  const inv = c.inventario;
  switch (i.secao) {
    case 'temas': return temaLiberado(i.ref, inv);
    case 'tabuleiros': return unlockedBoards([...c.earned], inv).includes(i.ref);
    case 'pecas': return unlockedPieces([...c.earned], inv).includes(i.ref);
    case 'acessorios': return liberadosPorInventario(inv).includes(i.ref);
    case 'titulos': return inv.includes(i.id);
  }
}

export type EstadoItem = { t: 'possuido' } | { t: 'sem-conta' } | { t: 'sem-saldo'; faltam: number } | { t: 'comprar' };
/** Botão do cartão: Equipar (já tem) / Comprar / "Faltam N moedas" / "Entre na conta para comprar". */
export function estadoItem(o: { possuido: boolean; logado: boolean; saldo: number | null; preco: number }): EstadoItem {
  if (o.possuido) return { t: 'possuido' };
  if (!o.logado) return { t: 'sem-conta' };
  const saldo = o.saldo ?? 0;
  return saldo >= o.preco ? { t: 'comprar' } : { t: 'sem-saldo', faltam: o.preco - saldo };
}

/** Texto do aviso de compra para o leitor de tela e para a tela. */
export function textoCompra(nome: string, preco: number, jaTinha: boolean): string {
  return jaTinha ? `${nome} já era seu. Nada foi cobrado.` : `Comprado: ${nome} por ${preco} moedas. Já pode equipar!`;
}
