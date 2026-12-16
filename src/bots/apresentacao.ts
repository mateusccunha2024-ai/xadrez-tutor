// Como os bots aparecem para quem escolhe: nível, força em barrinhas, categoria, estilo e busca/filtros.
// Lógica pura (sem DOM) para dar para testar. Os ratings são ESTIMATIVAS até a validação em partidas reais.
import type { Estilo } from './personalities';

export type NivelBot = 'iniciante' | 'intermediario' | 'avancado' | 'mestre';
export type CategoriaBot = 'personalidades' | 'liga' | 'stockfish' | 'maia';

export const NIVEIS: readonly { id: NivelBot; nome: string; min: number; max: number }[] = [
  { id: 'iniciante', nome: 'Iniciante', min: 0, max: 899 },
  { id: 'intermediario', nome: 'Intermediário', min: 900, max: 1499 },
  { id: 'avancado', nome: 'Avançado', min: 1500, max: 2199 },
  { id: 'mestre', nome: 'Mestre', min: 2200, max: Infinity },
];

export function nivelDoRating(rating: number): NivelBot {
  return NIVEIS.find((n) => rating >= n.min && rating <= n.max)?.id ?? 'mestre';
}
export const nomeDoNivel = (n: NivelBot): string => NIVEIS.find((x) => x.id === n)!.nome;

export const CATEGORIAS: readonly { id: CategoriaBot; nome: string; desc: string }[] = [
  { id: 'personalidades', nome: 'Personalidades', desc: 'Seis personagens com jeito próprio de jogar.' },
  { id: 'liga', nome: 'Liga', desc: '100 adversários em sequência: vença um para liberar o próximo.' },
  { id: 'stockfish', nome: 'Stockfish', desc: 'O motor de xadrez em 8 níveis de dificuldade.' },
  { id: 'maia', nome: 'Maia', desc: 'Bots humanos: erram e acertam como jogadores de verdade.' },
];
export const nomeDaCategoria = (c: CategoriaBot): string => CATEGORIAS.find((x) => x.id === c)!.nome;

/** Força em 1–5 barrinhas (só para comparar de relance). */
export function forcaEmBarras(rating: number): 1 | 2 | 3 | 4 | 5 {
  return rating < 600 ? 1 : rating < 1100 ? 2 : rating < 1700 ? 3 : rating < 2400 ? 4 : 5;
}

export const ROTULO_ESTILO: Record<Estilo, string> = {
  distraido: 'Distraído', defensivo: 'Defensivo', agressivo: 'Agressivo', posicional: 'Estratégico', tatico: 'Tático', classico: 'Preciso',
};
export const TRACOS_ESTILO: Record<Estilo, readonly string[]> = {
  distraido: ['Esquece peças', 'Gosta de capturar'],
  defensivo: ['Troca peças', 'Protege o que tem'],
  agressivo: ['Ataca primeiro', 'Xeques e capturas'],
  posicional: ['Peões e espaço', 'Joga com calma'],
  tatico: ['Calcula fundo', 'Procura táticas'],
  classico: ['Poucos erros', 'Lance preciso'],
};
export const TRACOS_MAIA: readonly string[] = ['Joga como gente', 'Erra como gente'];
export const TRACOS_STOCKFISH: readonly string[] = ['Motor de xadrez', 'Calcula por força bruta'];

export interface ItemFiltravel { nome: string; rating: number; categoria: CategoriaBot }
export interface FiltroBots { busca: string; nivel: NivelBot | null; categoria: CategoriaBot | null }

const semAcento = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Busca por nome (sem acento e sem diferenciar maiúsculas) ou por rating:
 * "1500" acha ratings que começam com 1500 (1500–1509…), "1200-1600" acha a faixa.
 */
export function combinaComBusca(item: ItemFiltravel, busca: string): boolean {
  const q = semAcento(busca);
  if (!q) return true;
  const faixa = /^(\d{2,4})\s*[-–]\s*(\d{2,4})$/.exec(q);
  if (faixa) { const a = Number(faixa[1]); const b = Number(faixa[2]); return item.rating >= Math.min(a, b) && item.rating <= Math.max(a, b); }
  if (/^\d+$/.test(q)) return String(item.rating).startsWith(q);
  return semAcento(item.nome).includes(q) || semAcento(nomeDaCategoria(item.categoria)).includes(q);
}

export function filtrarBots<T extends ItemFiltravel>(lista: readonly T[], f: FiltroBots): T[] {
  return lista.filter((b) => (!f.nivel || nivelDoRating(b.rating) === f.nivel) && (!f.categoria || b.categoria === f.categoria) && combinaComBusca(b, f.busca));
}
