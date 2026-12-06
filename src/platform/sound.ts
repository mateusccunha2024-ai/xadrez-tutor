// Som de lance: uma peça de madeira batendo na outra, gerado com WebAudio (sem arquivos).
import type { SomLance } from '../ui/collection';
import { getSettings } from './settings';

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

let ctx: AudioContext | null = null;

let ruido: AudioBuffer | null = null;

/** Uma batida de madeira: estalo curto (ruído filtrado) + corpo grave da peça no tabuleiro. */
function batida(c: AudioContext, s: number, forca: number, tom: number): void {
  if (!ruido) {
    ruido = c.createBuffer(1, Math.floor(c.sampleRate * 0.06), c.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
  }
  const n = c.createBufferSource();
  n.buffer = ruido;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 2400 * tom; bp.Q.value = 1.4;
  const gn = c.createGain();
  gn.gain.setValueAtTime(0.9 * forca, s);
  gn.gain.exponentialRampToValueAtTime(0.0001, s + 0.05);
  n.connect(bp).connect(gn).connect(c.destination);
  n.start(s); n.stop(s + 0.06);
  // corpo: madeira oca (dois parciais que caem rápido)
  for (const [f, g, d] of [[190 * tom, 0.55, 0.09], [520 * tom, 0.22, 0.05]] as const) {
    const o = c.createOscillator();
    const og = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 1.15, s);
    o.frequency.exponentialRampToValueAtTime(f, s + 0.02);
    og.gain.setValueAtTime(0.0001, s);
    og.gain.exponentialRampToValueAtTime(g * forca, s + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, s + d);
    o.connect(og).connect(c.destination);
    o.start(s); o.stop(s + d + 0.02);
  }
}

/** Toca o som (silencioso se o som geral ou o som dos lances estiver desligado, ou sem WebAudio). */
export function playMoveSound(kind: MoveSound, style: SomLance, somLigado = true): void {
  if (!somLigado || style === 'off') return;
  try {
    const AC = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + 0.005;
    if (kind === 'capture') { batida(ctx, t0, 1.0, 0.92); batida(ctx, t0 + 0.035, 0.7, 1.05); }
    else batida(ctx, t0, kind === 'check' ? 1.0 : 0.85, 1);
  } catch { /* sem áudio: segue sem som */ }
}

// ---- Sons do chat (originais, sintetizados) ----
function tocarChat(fn: (c: AudioContext, t0: number) => void): void {
  try {
    if (!getSettings().get().som) return;
    const AC = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    fn(ctx, ctx.currentTime + 0.005);
  } catch { /* sem áudio: segue sem som */ }
}
function nota(c: AudioContext, t: number, f0: number, f1: number, dur: number, vol: number): void {
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
/** Mensagem enviada: "pop" suave subindo. */
export function somEnvio(): void { tocarChat((c, t) => { nota(c, t, 520, 980, 0.12, 0.22); nota(c, t, 1040, 1960, 0.08, 0.05); }); }
/** Mensagem recebida: dois toques de sino gentis. */
export function somRecebido(): void { tocarChat((c, t) => { nota(c, t, 784, 784, 0.22, 0.18); nota(c, t + 0.11, 1175, 1175, 0.3, 0.16); }); }
