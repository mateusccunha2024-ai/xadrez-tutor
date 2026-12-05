// Sons de lance gerados com WebAudio (sem arquivos). Três estilos + desligado.
import type { SomLance } from '../ui/collection';

export type MoveSound = 'move' | 'capture' | 'check';

function pieceCount(fen: string): number {
  let n = 0;
  for (const ch of fen.split(' ')[0]) if (/[a-zA-Z]/.test(ch)) n++;
  return n;
}

/** Qual som tocar ao ir de `prev` para `fen` (null = nenhum). */
export function soundFor(prev: string | null, fen: string, check: boolean): MoveSound | null {
  if (!prev || prev.split(' ')[0] === fen.split(' ')[0]) return null;
  if (check) return 'check';
  return pieceCount(fen) < pieceCount(prev) ? 'capture' : 'move';
}

interface Tone { f: number; d: number; t?: OscillatorType; g: number; at?: number; slide?: number }
const PRESETS: Record<Exclude<SomLance, 'off'>, Record<MoveSound, Tone[]>> = {
  classico: {
    move: [{ f: 520, d: 0.07, t: 'square', g: 0.07 }],
    capture: [{ f: 330, d: 0.09, t: 'square', g: 0.09 }, { f: 220, d: 0.1, t: 'square', g: 0.08, at: 0.05 }],
    check: [{ f: 660, d: 0.08, t: 'square', g: 0.08 }, { f: 880, d: 0.14, t: 'square', g: 0.08, at: 0.08 }],
  },
  madeira: {
    move: [{ f: 190, d: 0.07, t: 'triangle', g: 0.2, slide: 90 }],
    capture: [{ f: 160, d: 0.1, t: 'triangle', g: 0.26, slide: 70 }, { f: 300, d: 0.05, t: 'sawtooth', g: 0.05 }],
    check: [{ f: 190, d: 0.07, t: 'triangle', g: 0.2, slide: 90 }, { f: 420, d: 0.12, t: 'triangle', g: 0.12, at: 0.07 }],
  },
  suave: {
    move: [{ f: 440, d: 0.16, t: 'sine', g: 0.1 }],
    capture: [{ f: 349, d: 0.2, t: 'sine', g: 0.13 }, { f: 262, d: 0.22, t: 'sine', g: 0.1, at: 0.04 }],
    check: [{ f: 523, d: 0.16, t: 'sine', g: 0.1 }, { f: 659, d: 0.24, t: 'sine', g: 0.1, at: 0.1 }],
  },
};

let ctx: AudioContext | null = null;

/** Toca o som (silencioso se o som geral ou o estilo estiver desligado, ou sem WebAudio). */
export function playMoveSound(kind: MoveSound, style: SomLance, somLigado = true): void {
  if (!somLigado || style === 'off') return;
  try {
    const AC = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    for (const n of PRESETS[style][kind]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const s = t0 + (n.at ?? 0);
      o.type = n.t ?? 'sine';
      o.frequency.setValueAtTime(n.f, s);
      if (n.slide) o.frequency.exponentialRampToValueAtTime(n.slide, s + n.d);
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(n.g, s + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, s + n.d);
      o.connect(g).connect(ctx.destination);
      o.start(s);
      o.stop(s + n.d + 0.02);
    }
  } catch { /* sem áudio: segue sem som */ }
}
