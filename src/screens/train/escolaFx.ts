// Efeitos da Escola: sons curtos sintetizados (WebAudio), modo foco e checagem de animações. Sem arquivos de áudio.
import { getSettings } from '../../platform/settings';

export type SomEscola = 'acerto' | 'erro' | 'conclusao';
export interface Nota { freq: number; inicio: number; dur: number; tipo: OscillatorType; vol: number }

/** Notas de cada som (segundos). Acerto: duas notas subindo. Erro: duas notas descendo, suaves. Conclusão: arpejo. */
export function notasDoSom(som: SomEscola): Nota[] {
  if (som === 'acerto') return [{ freq: 660, inicio: 0, dur: 0.09, tipo: 'sine', vol: 0.18 }, { freq: 880, inicio: 0.09, dur: 0.16, tipo: 'sine', vol: 0.18 }];
  if (som === 'erro') return [{ freq: 300, inicio: 0, dur: 0.12, tipo: 'triangle', vol: 0.16 }, { freq: 210, inicio: 0.1, dur: 0.2, tipo: 'triangle', vol: 0.16 }];
  return [523, 659, 784, 1047].map((freq, i) => ({ freq, inicio: i * 0.09, dur: i === 3 ? 0.3 : 0.12, tipo: 'sine' as const, vol: 0.16 }));
}

type Ctor = typeof AudioContext;
let ctx: AudioContext | null = null;

/** Toca o som se "Som" estiver ligado nas configurações. Nunca lança. */
export function tocarSom(som: SomEscola): void {
  try {
    if (!getSettings().get().som) return;
    const C: Ctor | undefined = (globalThis as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor }).AudioContext ?? (globalThis as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
    if (!C) return;
    ctx ??= new C();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    for (const n of notasDoSom(som)) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = n.tipo; o.frequency.value = n.freq;
      g.gain.setValueAtTime(0.0001, t0 + n.inicio);
      g.gain.exponentialRampToValueAtTime(n.vol, t0 + n.inicio + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.inicio + n.dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0 + n.inicio); o.stop(t0 + n.inicio + n.dur + 0.02);
    }
  } catch { /* sem áudio: segue em silêncio */ }
}

/** Animações permitidas? (não com html.sem-animacao nem prefers-reduced-motion) */
export function animacoesLigadas(): boolean {
  try {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('sem-animacao')) return false;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  } catch { /* assume ligadas */ }
  return true;
}

/** Modo foco (tablet): esconde as abas e a barra inferior; só tabuleiro e professor. */
export function definirFoco(on: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('foco', on);
}
export const focoLigado = (): boolean => typeof document !== 'undefined' && document.documentElement.classList.contains('foco');
