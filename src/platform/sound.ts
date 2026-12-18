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

// ---- Sons de baú, moedas e loja (originais, sintetizados em WebAudio; nenhum arquivo de áudio) ----
// Seguem o "Som" geral das Configurações. Volumes baixos: festejam sem assustar.
type Raridade = 'comum' | 'raro' | 'epico' | 'mitico' | 'lendario';
const NIVEL_RARIDADE: Record<Raridade, number> = { comum: 0, raro: 1, epico: 2, mitico: 3, lendario: 4 };

/** Ruído curto e filtrado (sopro/brilho). */
function sopro(c: AudioContext, t: number, dur: number, f0: number, f1: number, vol: number): void {
  const n = c.createBufferSource();
  const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  n.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass'; f.Q.value = 0.9;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(c.destination);
  n.start(t); n.stop(t + dur + 0.02);
}
/** Nota com timbre de sino (fundamental + parcial alto que some antes). */
function sino(c: AudioContext, t: number, f: number, dur: number, vol: number): void {
  nota(c, t, f, f, dur, vol);
  nota(c, t, f * 2.76, f * 2.76, dur * 0.35, vol * 0.25);
}

/** Toque no baú fechado: batida de madeira (mais forte a cada toque). */
export function somBauToque(forca = 1): void {
  tocarChat((c, t) => batida(c, t, Math.min(1, 0.55 + 0.15 * forca), 0.8));
}

/** Tampa abrindo e o brilho do item. Quanto mais rara, mais notas sobem e mais longo o brilho. */
export function somBauAbre(r: Raridade): void {
  tocarChat((c, t) => {
    const n = NIVEL_RARIDADE[r] ?? 0;
    batida(c, t, 1, 0.7);
    sopro(c, t + 0.02, 0.35, 600, 3200, 0.12);
    // arpejo maior subindo: dó-mi-sol-dó-mi, uma nota a mais por raridade
    const escala = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    const qtd = 2 + n;
    for (let i = 0; i < qtd; i++) sino(c, t + 0.18 + i * 0.085, escala[i], 0.5 + n * 0.08, 0.16);
    if (n >= 2) sopro(c, t + 0.18 + qtd * 0.085, 0.6 + n * 0.15, 2500, 7000, 0.05 + n * 0.015); // brilho final
    if (n >= 4) sino(c, t + 0.3 + qtd * 0.085, 2093, 1.1, 0.12); // lendário: um sino alto que fica no ar
  });
}

/** Moedas entrando: tilintar curto (mais moedas, mais toques, até 6). */
export function somMoedas(qtd = 3): void {
  tocarChat((c, t) => {
    const n = Math.max(1, Math.min(6, qtd));
    for (let i = 0; i < n; i++) {
      const f = 1760 + ((i * 263) % 520);
      sino(c, t + i * 0.06, f, 0.16, 0.09);
    }
  });
}

/** Uma moeda caindo no saldo: um tique só, que sobe de tom a cada moeda da mesma chuva. */
export function somMoedaCai(i = 0): void {
  tocarChat((c, t) => sino(c, t, 1568 + Math.min(i, 10) * 70, 0.12, 0.07));
}

/** Degrau da Trilha acendendo: sino que sobe um tom a cada degrau (i = 0, 1, 2...). */
export function somDegrauAcende(i = 0): void { tocarChat((c, t) => { sino(c, t, 880 * Math.pow(2, Math.min(i, 12) / 12), 0.22, 0.08); sino(c, t + 0.06, 1760 * Math.pow(2, Math.min(i, 12) / 12), 0.18, 0.04); }); }

/** Compra feita na loja ou na vitrine: dois toques que sobem. */
export function somCompra(): void {
  tocarChat((c, t) => { sino(c, t, 880, 0.22, 0.14); sino(c, t + 0.09, 1318.5, 0.35, 0.14); });
}
