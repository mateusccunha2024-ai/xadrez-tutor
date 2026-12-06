// Partida de prática de abertura: o bot segue a linha da lição enquanto o aluno também seguir; depois, o motor. Lógica pura.
import type { Licao } from '../../content/escola';
import { ideiasDaAbertura } from '../../content/escola';

export const ehAbertura = (l: Licao): boolean => l.trilha === 'aberturas-brancas' || l.trilha === 'aberturas-pretas';
export const temIdeias = (l: Licao): boolean => ehAbertura(l) && !!ideiasDaAbertura(l.id);

/** Quantos lances (plies) do começo da lista `sans` batem com a linha. */
export function prefixoComum(linha: string[], sans: string[]): number {
  let i = 0;
  while (i < sans.length && i < linha.length && sans[i] === linha[i]) i++;
  return i;
}

/**
 * Próximo lance do livro para o bot: só se TODO o histórico segue a linha e ainda há lance dela.
 * Retorna null quando saiu da linha ou ela acabou (aí entra o motor).
 */
export function lanceDoLivroLinha(linha: string[], sans: string[]): string | null {
  if (sans.length >= linha.length) return null;
  return prefixoComum(linha, sans) === sans.length ? linha[sans.length] : null;
}

/** Texto de status para o aluno: dentro do livro, saiu dele ou terminou a linha. */
export function estadoDaLinha(linha: string[], sans: string[]): 'livro' | 'fim-da-linha' | 'fora' {
  const n = prefixoComum(linha, sans);
  if (n < sans.length) return 'fora';
  return sans.length >= linha.length ? 'fim-da-linha' : 'livro';
}
