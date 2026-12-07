// Fila de celebrações: só uma aparece por vez (ex.: nível e conquista juntos → em sequência).
import { useEffect, useState } from 'preact/hooks';

export interface PedidoFx { id: number; prioridade: number }
export interface FilaFx { ativa: PedidoFx | null; espera: PedidoFx[] }
export const FILA_VAZIA: FilaFx = { ativa: null, espera: [] };

/** Pede a vez: se ninguém está na tela, entra já; senão espera (maior prioridade primeiro, depois ordem de chegada). */
export function pedirVez(f: FilaFx, p: PedidoFx): FilaFx {
  if (f.ativa?.id === p.id || f.espera.some((x) => x.id === p.id)) return f;
  if (!f.ativa) return { ativa: p, espera: f.espera };
  const i = f.espera.findIndex((x) => x.prioridade < p.prioridade);
  const espera = [...f.espera];
  espera.splice(i < 0 ? espera.length : i, 0, p);
  return { ativa: f.ativa, espera };
}

/** Libera a vez (terminou ou desistiu de esperar); o próximo da espera entra. */
export function liberarVez(f: FilaFx, id: number): FilaFx {
  if (f.ativa?.id === id) return { ativa: f.espera[0] ?? null, espera: f.espera.slice(1) };
  if (!f.espera.some((x) => x.id === id)) return f;
  return { ativa: f.ativa, espera: f.espera.filter((x) => x.id !== id) };
}

export const ehVez = (f: FilaFx, id: number): boolean => f.ativa?.id === id;

/** Prioridades: o que é da partida (VS, resultado) passa na frente; conquistas (toast) esperam. */
export const PRIORIDADE = { partida: 3, grande: 2, toast: 1 } as const;

// ---- estado global (uma fila para o app todo)
let fila: FilaFx = FILA_VAZIA;
const ouvintes = new Set<() => void>();
let seq = 0;
function trocar(nova: FilaFx): void {
  if (nova === fila) return;
  fila = nova;
  ouvintes.forEach((o) => o());
}

/** true quando é a vez deste componente aparecer. Pede ao montar e libera ao desmontar. */
export function useVezFx(prioridade: number = PRIORIDADE.grande): boolean {
  const [id] = useState(() => ++seq);
  const [vez, setVez] = useState(false);
  useEffect(() => {
    const ouvir = () => setVez(ehVez(fila, id));
    ouvintes.add(ouvir);
    trocar(pedirVez(fila, { id, prioridade }));
    ouvir();
    return () => { ouvintes.delete(ouvir); trocar(liberarVez(fila, id)); };
  }, []);
  return vez;
}
