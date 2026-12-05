import { describe, expect, it } from 'vitest';
import { Engine, type WorkerLike } from './engine';

class FakeWorker implements WorkerLike {
  sent: string[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  terminated = false;
  autoGo = true;
  postMessage(msg: string) {
    this.sent.push(msg);
    if (msg === 'uci') this.emit('id name Fake', 'uciok');
    else if (msg === 'isready') this.emit('readyok');
    else if (msg.startsWith('go') && this.autoGo) {
      this.emit('info depth 5 score cp 40 pv e2e4 e7e5', 'info depth 8 score cp 55 pv d2d4', 'bestmove d2d4 ponder d7d5');
    } else if (msg === 'stop') this.emit('bestmove e2e4');
  }
  emit(...lines: string[]) {
    queueMicrotask(() => lines.forEach((l) => this.onmessage?.({ data: l })));
  }
  terminate() {
    this.terminated = true;
  }
}

async function make() {
  const w = new FakeWorker();
  const e = new Engine('x.js', () => w);
  await e.init();
  return { w, e };
}

describe('Engine', () => {
  it('init faz handshake UCI', async () => {
    const { w } = await make();
    expect(w.sent).toEqual(['uci', 'isready']);
  });
  it('analyze devolve último score e define skill só quando muda', async () => {
    const { w, e } = await make();
    const r = await e.analyze('fen1', { depth: 10, skill: 5 });
    expect(r).toEqual({ bestMove: 'd2d4', scoreCp: 55, mate: null, pv: ['d2d4'] });
    await e.analyze('fen2', { movetimeMs: 100, skill: 5 });
    await e.analyze('fen3', { depth: 3, skill: 8 });
    expect(w.sent.filter((s) => s.startsWith('setoption'))).toEqual([
      'setoption name Skill Level value 5',
      'setoption name Skill Level value 8',
    ]);
    expect(w.sent).toContain('position fen fen1');
    expect(w.sent).toContain('go depth 10');
    expect(w.sent).toContain('go movetime 100');
  });
  it('skill volta ao padrão 20 quando não informado', async () => {
    const { w, e } = await make();
    await e.analyze('a', { depth: 3, skill: 5 });
    await e.analyze('b', { depth: 3 });
    await e.analyze('c', { depth: 3 });
    expect(w.sent.filter((s) => s.startsWith('setoption'))).toEqual([
      'setoption name Skill Level value 5',
      'setoption name Skill Level value 20',
    ]);
  });
  it('segunda análise manda stop; a primeira resolve parcial e a segunda roda', async () => {
    const { w, e } = await make();
    w.autoGo = false;
    const p1 = e.analyze('a', { depth: 20 });
    const p2 = e.analyze('b', { depth: 5 });
    expect(w.sent).toContain('stop');
    const r1 = await p1;
    expect(r1.bestMove).toBe('e2e4');
    w.autoGo = true;
    // dispara o go da segunda manualmente (já enviado com autoGo=false): emite resultado
    w.emit('info depth 5 score mate 2 pv h5f7', 'bestmove h5f7');
    const r2 = await p2;
    expect(r2).toMatchObject({ bestMove: 'h5f7', mate: 2, scoreCp: null });
  });
  it('destroy termina o worker e rejeita pendentes', async () => {
    const { w, e } = await make();
    w.autoGo = false;
    const p = e.analyze('a', { depth: 5 });
    e.destroy();
    await expect(p).rejects.toThrow();
    expect(w.terminated).toBe(true);
    await expect(e.analyze('a')).rejects.toThrow();
  });

  it('rejeita init quando o worker falha ao carregar', async () => {
    const silent: WorkerLike = { onmessage: null, onerror: null, postMessage() {}, terminate() {} };
    const e = new Engine('x', () => silent);
    const p = e.init();
    silent.onerror?.(new Error('404'));
    await expect(p).rejects.toThrow('Falha no motor');
    await expect(e.analyze('a')).rejects.toThrow();
  });
});

describe('Engine MultiPV', () => {
  it('pede MultiPV e devolve as linhas candidatas em ordem', async () => {
    const sent: string[] = [];
    let w: { onmessage: ((e: { data: unknown }) => void) | null } | null = null;
    const factory = () => {
      const worker = {
        onmessage: null as ((e: { data: unknown }) => void) | null,
        terminate() {},
        postMessage(m: string) {
          sent.push(m);
          const say = (l: string) => queueMicrotask(() => worker.onmessage?.({ data: l }));
          if (m === 'uci') say('uciok');
          else if (m === 'isready') say('readyok');
          else if (m.startsWith('go')) {
            say('info depth 8 multipv 1 score cp 30 pv e2e4 e7e5');
            say('info depth 8 multipv 2 score cp 10 pv d2d4 d7d5');
            say('bestmove e2e4');
          }
        },
      };
      w = worker;
      return worker;
    };
    const e = new Engine('x', factory as never);
    await e.init();
    const r = await e.analyze('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { depth: 8, multiPv: 2 });
    expect(sent).toContain('setoption name MultiPV value 2');
    expect(r.scoreCp).toBe(30);
    expect(r.lines?.map((l) => l.uci)).toEqual(['e2e4', 'd2d4']);
    expect(w).not.toBeNull();
  });
});
