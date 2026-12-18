// Sons curtos sintetizados (WebAudio), sem arquivos de áudio. Respeitam a configuração "Som".
// A parte genérica (tocarNotas) também serve aos sons da Escola (screens/train/escolaFx.ts).
import { getSettings } from '../../platform/settings';

export interface Nota { freq: number; inicio: number; dur: number; tipo: OscillatorType; vol: number }
export type SomFx = 'conquista' | 'nivel' | 'bau' | 'combo' | 'vs' | 'vitoria' | 'promocao' | 'brilhante' | 'mate';

const n = (freq: number, inicio: number, dur: number, tipo: OscillatorType = 'sine', vol = 0.12): Nota => ({ freq, inicio, dur, tipo, vol });

/** Notas de cada som das celebrações (segundos). De 2 a 5 notas, volume baixo, tudo em menos de 1 s. */
export function notasFx(som: SomFx): Nota[] {
  switch (som) {
    case 'conquista': return [n(784, 0, 0.08), n(988, 0.08, 0.08), n(1319, 0.16, 0.22)];
    case 'nivel': return [523, 659, 784, 1047, 1319].map((f, i) => n(f, i * 0.08, i === 4 ? 0.3 : 0.1, 'triangle', 0.11));
    case 'bau': return [n(196, 0, 0.12, 'triangle', 0.1), n(262, 0.12, 0.12, 'triangle', 0.1), n(1047, 0.28, 0.12), n(1568, 0.38, 0.26, 'sine', 0.09)];
    case 'combo': return [n(880, 0, 0.07), n(1175, 0.07, 0.07), n(1568, 0.14, 0.18)];
    case 'vs': return [n(196, 0, 0.12, 'triangle', 0.12), n(392, 0.14, 0.22, 'triangle', 0.12)];
    case 'vitoria': return [n(659, 0, 0.1), n(784, 0.1, 0.1), n(988, 0.2, 0.1), n(1319, 0.3, 0.32)];
    case 'brilhante': return [n(1047, 0, 0.09, 'triangle', 0.1), n(1568, 0.09, 0.09, 'triangle', 0.1), n(2093, 0.18, 0.1), n(2637, 0.28, 0.4, 'sine', 0.08)];
    case 'mate': return [n(392, 0, 0.1, 'triangle', 0.12), n(523, 0.1, 0.1, 'triangle', 0.12), n(784, 0.2, 0.34, 'triangle', 0.11)];
    case 'promocao': return [587, 740, 880, 1175, 1480].map((f, i) => n(f, i * 0.09, i === 4 ? 0.34 : 0.11, 'sine', 0.11));
  }
}

type Ctor = typeof AudioContext;
let ctx: AudioContext | null = null;

/** Toca uma sequência de notas se "Som" estiver ligado. Nunca lança. */
export function tocarNotas(notas: readonly Nota[]): void {
  try {
    if (!getSettings().get().som) return;
    const g0 = globalThis as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
    const C: Ctor | undefined = g0.AudioContext ?? g0.webkitAudioContext;
    if (!C) return;
    ctx ??= new C();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    for (const x of notas) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = x.tipo; o.frequency.value = x.freq;
      g.gain.setValueAtTime(0.0001, t0 + x.inicio);
      g.gain.exponentialRampToValueAtTime(x.vol, t0 + x.inicio + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + x.inicio + x.dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0 + x.inicio); o.stop(t0 + x.inicio + x.dur + 0.02);
    }
  } catch { /* sem áudio: segue em silêncio */ }
}

/** Toca o som de uma celebração. */
export const tocarFx = (som: SomFx): void => tocarNotas(notasFx(som));
