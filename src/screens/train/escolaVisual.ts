// Lições de cálculo ("visualize"): posições depois de cada lance e conferência da resposta. Lógica pura.
import { Chess } from 'chess.js';
import type { Exercicio, LicaoCalculo } from '../../content/escola';
import { conferirLanceTexto } from './escolaMetodoDados';

const INICIAL = new Chess().fen();

export interface PassoCalculo { san: string; from: string; to: string; fen: string }

/** FEN inicial + cada lance. Lança se algum lance for ilegal. */
export function passosDoCalculo(l: LicaoCalculo): { inicio: string; passos: PassoCalculo[] } {
  const inicio = l.fen ?? INICIAL;
  const g = new Chess(inicio);
  const passos = l.lances.map((san) => { const m = g.move(san); return { san: m.san, from: m.from, to: m.to, fen: g.fen() }; });
  return { inicio, passos };
}

export const fenFinalCalculo = (l: LicaoCalculo): string => { const { inicio, passos } = passosDoCalculo(l); return passos.length ? passos[passos.length - 1].fen : inicio; };

/** Lista de lances numerada, no estilo "1. e4 e5 2. Nf3". */
export function listaDeLances(l: LicaoCalculo): string {
  const { inicio, passos } = passosDoCalculo(l);
  let ply = new Chess(inicio).turn() === 'w' ? 0 : 1;
  const out: string[] = [];
  passos.forEach((p, i) => {
    if (ply % 2 === 0) out.push(`${Math.floor(ply / 2) + 1}.`);
    else if (i === 0) out.push(`${Math.floor(ply / 2) + 1}...`);
    out.push(p.san); ply++;
  });
  return out.join(' ');
}

/** Confere a resposta digitada: casa (b3) ou lance (Qxf7#, letras em português valem). */
export function conferirCalculo(l: LicaoCalculo, texto: string): boolean {
  const t = texto.trim();
  if (!t) return false;
  if (l.tipo === 'casa') return t.toLowerCase() === l.resposta.toLowerCase();
  return conferirLanceTexto(fenFinalCalculo(l), t, l.resposta);
}

/** A lição de cálculo como exercício, para entrar nas estatísticas de "Cálculo" do radar. */
export const calculoComoExercicio = (l: LicaoCalculo): Exercicio => ({ id: `calc-${l.id}`, fen: l.fen ?? INICIAL, solucao: [l.resposta], tema: 'visualizacao', area: 'calculo' });
