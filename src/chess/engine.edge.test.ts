import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine, type WorkerLike } from './engine';

class W implements WorkerLike {
  sent: string[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  terminated = false;
  silent = false; // não responde ao handshake
  manualGo = true; // não responde a "go"
  postMessage(msg: string) {
    this.sent.push(msg);
    if (this.silent) return;
    if (msg === 'uci') this.emit('uciok');
    else if (msg === 'isready') this.emit('readyok');
    else if (msg === 'stop') this.emit('bestmove e2e4');
  }
  emit(...lines: unknown[]) { queueMicrotask(() => lines.forEach((l) => this.onmessage?.({ data: l }))); }
  terminate() { this.terminated = true; }
}
const flush = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => vi.useRealTimers());

describe('Engine casos de borda', () => {
  it('analyze antes de init rejeita', async () => {
    const e = new Engine('x', () => new W());
    await expect(e.analyze('fen')).rejects.toThrow(/não iniciado/);
  });
  it('init depois de destroy rejeita; analyze também', async () => {
    const w = new W();
    const e = new Engine('x', () => w);
    await e.init();
    e.destroy();
    expect(w.terminated).toBe(true);
    await expect(e.init()).rejects.toThrow(/destruído/);
    await expect(e.analyze('fen')).rejects.toThrow();
  });
  it('init estoura o tempo se o motor não responde', async () => {
    vi.useFakeTimers();
    const w = new W(); w.silent = true;
    const e = new Engine('x', () => w);
    const p = expect(e.init()).rejects.toThrow(/demorou/);
    await vi.advanceTimersByTimeAsync(120_000);
    await p;
  });
  it('erro do worker rejeita job em andamento e fila, e desliga o worker', async () => {
    const w = new W();
    const e = new Engine('x', () => w);
    await e.init();
    const a = e.analyze('f1', { depth: 1 });
    const b = e.analyze('f2', { depth: 1 });
    const ra = expect(a).rejects.toThrow(/motor/);
    const rb = expect(b).rejects.toThrow(/motor/);
    w.onerror!(new Error('x'));
    await ra; await rb;
    expect(w.terminated).toBe(true);
    await expect(e.analyze('f3')).rejects.toThrow();
  });
  it('erro do worker durante init rejeita init', async () => {
    const w = new W(); w.silent = true;
    const e = new Engine('x', () => w);
    const p = expect(e.init()).rejects.toThrow(/motor/);
    w.onerror!({});
    await p;
  });
  it('go padrão é depth 12; mensagens como string pura e linhas vazias são aceitas', async () => {
    const w = new W();
    const e = new Engine('x', () => w);
    await e.init();
    const p = e.analyze('f');
    await flush();
    expect(w.sent).toContain('go depth 12');
    w.onmessage!({ data: '' });
    w.onmessage!({ data: undefined });
    w.onmessage!({ data: 'info depth 3 score mate -2 pv e2e4' });
    w.onmessage!({ data: 'info depth 4 score cp 10 lowerbound pv e2e4' }); // ignorada
    w.onmessage!({ data: 'bestmove g1f3' });
    expect(await p).toEqual({ bestMove: 'g1f3', scoreCp: null, mate: -2, pv: ['e2e4'] });
  });
  it('info sem job ativo é ignorada; bestmove sem job também não quebra', async () => {
    const w = new W();
    const e = new Engine('x', () => w);
    await e.init();
    w.onmessage!({ data: 'info depth 3 score cp 30 pv e2e4' });
    w.onmessage!({ data: 'bestmove e2e4' });
    const p = e.analyze('f', { depth: 1 });
    await flush();
    w.onmessage!({ data: 'bestmove d2d4' });
    expect((await p).scoreCp).toBeNull(); // não herda info antiga
  });
  it('bestmove (none) (mate/afogamento) resolve com bestMove null', async () => {
    const w = new W();
    const e = new Engine('x', () => w);
    await e.init();
    const p = e.analyze('f', { depth: 1 });
    await flush();
    w.onmessage!({ data: 'info depth 1 score mate 0' });
    w.onmessage!({ data: 'bestmove (none)' });
    expect(await p).toEqual({ bestMove: null, scoreCp: null, mate: 0, pv: [] });
  });
  it('nova análise durante outra envia stop e executa em ordem', async () => {
    const w = new W();
    const e = new Engine('x', () => w);
    await e.init();
    const a = e.analyze('f1', { depth: 5 });
    await flush();
    const b = e.analyze('f2', { depth: 5 });
    await flush();
    expect(w.sent).toContain('stop');
    expect((await a).bestMove).toBe('e2e4');
    await flush();
    w.onmessage!({ data: 'bestmove a2a3' });
    expect((await b).bestMove).toBe('a2a3');
  });
});
