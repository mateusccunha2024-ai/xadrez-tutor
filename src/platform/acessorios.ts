// L3: acessórios do Clever Hans desbloqueados por conquistas. Lógica pura + escolha guardada em localStorage.
export type Slot = 'cabeca' | 'rosto' | 'pescoco' | 'cabelo' | 'roupa';
export const SLOTS: readonly Slot[] = ['cabeca', 'rosto', 'pescoco', 'cabelo', 'roupa'];

export interface Acessorio { id: string; nome: string; slot: Slot; medalha: string; dica: string }

export const ACESSORIOS: readonly Acessorio[] = [
  { id: 'fita', nome: 'Fita de treino', slot: 'cabeca', medalha: 'seq-3', dica: 'Estude 3 dias seguidos.' },
  { id: 'cartola', nome: 'Cartola', slot: 'cabeca', medalha: 'puz-10', dica: 'Resolva 10 puzzles.' },
  { id: 'capelo', nome: 'Capelo', slot: 'cabeca', medalha: 'lic-todas', dica: 'Conclua todas as lições.' },
  { id: 'coroa', nome: 'Coroa', slot: 'cabeca', medalha: 'puz-500', dica: 'Resolva 500 puzzles.' },
  { id: 'oculos-sol', nome: 'Óculos escuros', slot: 'rosto', medalha: 'prec-90', dica: 'Termine uma partida com 90% de precisão.' },
  { id: 'cachecol', nome: 'Cachecol', slot: 'pescoco', medalha: 'seq-7', dica: 'Estude 7 dias seguidos.' },
  { id: 'borboleta', nome: 'Gravata-borboleta', slot: 'pescoco', medalha: 'jog-10', dica: 'Jogue 10 partidas.' },
  { id: 'faixa', nome: 'Faixa de campeão', slot: 'pescoco', medalha: 'vit-1', dica: 'Vença o computador pela primeira vez.' },
  { id: 'boina', nome: 'Boina de enxadrista', slot: 'cabeca', medalha: 'lic-5', dica: 'Conclua 5 lições.' },
  { id: 'mago', nome: 'Chapéu de mago', slot: 'cabeca', medalha: 'puz-100', dica: 'Resolva 100 puzzles.' },
  { id: 'gravata-xadrez', nome: 'Gravata de tabuleiro', slot: 'pescoco', medalha: 'jog-1', dica: 'Jogue sua primeira partida.' },
  { id: 'medalha', nome: 'Medalha de ouro', slot: 'pescoco', medalha: 'seq-30', dica: 'Estude 30 dias seguidos.' },
];

/** Roupas/acessórios vendidos na Loja (comprados com moedas; id do item no servidor = `acc-<id>`). Separados dos de conquista. */
export interface AcessorioLoja { id: string; nome: string; slot: Slot; preco: number }
export const ACESSORIOS_LOJA: readonly AcessorioLoja[] = [
  { id: 'gorro', nome: 'Gorro', slot: 'cabeca', preco: 250 },
  { id: 'monoculo', nome: 'Monóculo', slot: 'rosto', preco: 200 },
  { id: 'capa', nome: 'Capa', slot: 'pescoco', preco: 350 },
  { id: 'fone', nome: 'Fone de ouvido', slot: 'cabeca', preco: 300 },
  { id: 'laco', nome: 'Bandana', slot: 'cabeca', preco: 150 },
  // cabelos (sem nenhum = topete castanho)
  { id: 'cabelo-raspado', nome: 'Cabelo raspado', slot: 'cabelo', preco: 150 },
  { id: 'cabelo-cacheado', nome: 'Cabelo cacheado', slot: 'cabelo', preco: 200 },
  { id: 'cabelo-coque', nome: 'Coque', slot: 'cabelo', preco: 200 },
  { id: 'cabelo-moicano', nome: 'Moicano vermelho', slot: 'cabelo', preco: 250 },
  { id: 'cabelo-longo', nome: 'Cabelo longo', slot: 'cabelo', preco: 250 },
  { id: 'cabelo-grisalho', nome: 'Grisalho elegante', slot: 'cabelo', preco: 300 },
  // roupas (sem nenhuma = jaqueta de couro preta)
  { id: 'roupa-esporte', nome: 'Agasalho esportivo', slot: 'roupa', preco: 200 },
  { id: 'roupa-moletom', nome: 'Moletom azul', slot: 'roupa', preco: 250 },
  { id: 'roupa-jeans', nome: 'Jaqueta jeans', slot: 'roupa', preco: 250 },
  { id: 'roupa-xadrez', nome: 'Camisa de tabuleiro', slot: 'roupa', preco: 300 },
  { id: 'roupa-colete', nome: 'Colete social', slot: 'roupa', preco: 300 },
  { id: 'roupa-terno', nome: 'Terno e gravata', slot: 'roupa', preco: 350 },
];
export const itemAcessorioLoja = (id: string): string => `acc-${id}`;

export type Equipados = Partial<Record<Slot, string>>;

export const acessorioPorId = (id: string): { id: string; nome: string; slot: Slot } | undefined => ACESSORIOS.find((a) => a.id === id) ?? ACESSORIOS_LOJA.find((a) => a.id === id);
/** Ids de loja que o inventário do servidor libera. */
export const liberadosPorInventario = (inventario: readonly string[]): string[] => ACESSORIOS_LOJA.filter((a) => inventario.includes(itemAcessorioLoja(a.id))).map((a) => a.id);

/** IDs liberados, dado o conjunto de medalhas ganhas. */
export function desbloqueados(medalhasGanhas: readonly string[]): string[] {
  return ACESSORIOS.filter((a) => medalhasGanhas.includes(a.medalha)).map((a) => a.id);
}

/** Equipa (ou desequipa, se já estava) um acessório; recusa o que ainda não foi desbloqueado. */
export function alternar(atual: Equipados, id: string, liberados: readonly string[]): Equipados {
  const a = acessorioPorId(id);
  if (!a || !liberados.includes(id)) return atual;
  const prox = { ...atual };
  if (prox[a.slot] === id) delete prox[a.slot]; else prox[a.slot] = id;
  return prox;
}

/** Remove da escolha o que não está (mais) liberado ou não existe. */
export function sanear(e: unknown, liberados: readonly string[]): Equipados {
  const out: Equipados = {};
  if (!e || typeof e !== 'object') return out;
  for (const slot of SLOTS) {
    const id = (e as Record<string, unknown>)[slot];
    const a = typeof id === 'string' ? acessorioPorId(id) : undefined;
    if (a && a.slot === slot && liberados.includes(a.id)) out[slot] = a.id;
  }
  return out;
}

interface Armazem { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const ACESSORIOS_KEY = 'xt.mascote.acessorios';
/** Lê a escolha (sem checar desbloqueio aqui: só ids conhecidos no slot certo). */
export function lerEquipados(s: Armazem | null): Equipados {
  if (!s) return {};
  try { return sanear(JSON.parse(s.getItem(ACESSORIOS_KEY) ?? '{}'), [...ACESSORIOS, ...ACESSORIOS_LOJA].map((a) => a.id)); } catch { return {}; }
}
export function gravarEquipados(s: Armazem | null, e: Equipados): void {
  try { s?.setItem(ACESSORIOS_KEY, JSON.stringify(e)); } catch { /* sem armazenamento */ }
}
