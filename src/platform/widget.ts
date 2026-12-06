// Widget do puzzle do dia (android/.../PuzzleWidget.java): o app grava a posição e o toque no widget abre o puzzle.
import { registerPlugin } from '@capacitor/core';
import { sistemaDisponivel } from './sistema';

interface WidgetNativo {
  salvarPuzzleDoDia(o: { fen: string; titulo: string; rota: string }): Promise<void>;
  addListener(ev: 'abrirRota', cb: (d: { rota?: string }) => void): Promise<unknown>;
}
const Widget = registerPlugin<WidgetNativo>('Sistema');

/** Só aceita rotas internas do hash (o extra do Intent vem de fora do JS). */
export function rotaSegura(r: unknown): string | null {
  return typeof r === 'string' && /^#\/[A-Za-z0-9/_\-?=&%.]*$/.test(r) && r.length <= 200 ? r : null;
}

export function rotaDoPuzzle(id: string): string {
  return `#/train?aba=puzzles&id=${encodeURIComponent(id)}&desafio=1`;
}

/** Grava o puzzle do dia para o widget (idempotente). */
export async function atualizarWidgetPuzzle(p: { id: string; fen: string }): Promise<void> {
  if (!sistemaDisponivel()) return;
  try { await Widget.salvarPuzzleDoDia({ fen: p.fen, titulo: 'Puzzle do dia', rota: rotaDoPuzzle(p.id) }); } catch { /* sem widget */ }
}

/** Toque no widget → abre a rota. */
export async function ouvirAberturaWidget(irPara: (rota: string) => void): Promise<void> {
  if (!sistemaDisponivel()) return;
  try {
    await Widget.addListener('abrirRota', (d) => { const r = rotaSegura(d?.rota); if (r) irPara(r); });
  } catch { /* sem toque */ }
}
