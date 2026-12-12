// Início (nova ordem): lógica pura dos cartões. Sem DOM e sem rede.
import { NIVEIS } from '../../content/escola';
import { licaoConcluida, nivelLiberado, type MetodoEstado } from '../train/escolaMetodoDados';
import type { Missoes } from '../../online/economia';

/** Separa "Boa tarde, Ana! 3 dias seguidos..." em saudação e frase curta do Clever Hans. */
export function partesSaudacao(texto: string): { oi: string; frase: string } {
  const i = texto.indexOf('! ');
  if (i < 0) return { oi: texto, frase: '' };
  return { oi: texto.slice(0, i), frase: texto.slice(i + 2).trim() };
}

export interface CasaMini { escura: boolean; peca: string | null }

/** 64 casas do FEN para o tabuleiro pequeno (ordem de leitura na tela). `peca` = "wK", "bP"... */
export function casasDoFen(fen: string, lado: 'white' | 'black' = 'white'): CasaMini[] {
  const linhas = (fen.split(' ')[0] ?? '').split('/');
  const grade: (string | null)[][] = [];
  for (let r = 0; r < 8; r++) {
    const linha: (string | null)[] = [];
    for (const ch of linhas[r] ?? '') {
      if (/[1-8]/.test(ch)) for (let k = 0; k < Number(ch); k++) linha.push(null);
      else if (/[prnbqkPRNBQK]/.test(ch)) linha.push((ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase());
    }
    while (linha.length < 8) linha.push(null);
    grade.push(linha.slice(0, 8));
  }
  const out: CasaMini[] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const r = lado === 'white' ? y : 7 - y;
    const f = lado === 'white' ? x : 7 - x;
    out.push({ escura: (r + f) % 2 === 1, peca: grade[r][f] });
  }
  return out;
}

export interface AulaAtual { nivel: number; nomeNivel: string; id: string; titulo: string; feitas: number; total: number; posicao: number }

/** Próxima lição da Escola com o progresso do nível dela. null = tudo concluído (ou nada liberado). */
export function aulaAtual(e: MetodoEstado): AulaAtual | null {
  for (const n of NIVEIS) {
    if (!nivelLiberado(e, n.n)) break;
    const i = n.licoes.findIndex((l) => !licaoConcluida(e, l.id));
    if (i < 0) continue;
    const feitas = n.licoes.filter((l) => licaoConcluida(e, l.id)).length;
    return { nivel: n.n, nomeNivel: n.nome, id: n.licoes[i].id, titulo: n.licoes[i].titulo, feitas, total: n.licoes.length, posicao: i + 1 };
  }
  return null;
}

/** Missões do dia: quantas estão completas (resgatadas ou prontas para resgatar). */
export function resumoMissoes(m: Missoes | null | undefined): { feitas: number; total: number; resgatar: number } {
  const d = m?.diarias ?? [];
  const completa = (x: (typeof d)[number]) => !!x.resgatada || Math.max(0, x.progresso ?? 0) >= x.meta;
  return { feitas: d.filter(completa).length, total: d.length, resgatar: d.filter((x) => completa(x) && !x.resgatada).length };
}
