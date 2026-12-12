import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { FairPlayError, partidaOnlineAtiva, setPartidaOnline } from './fairplay';
import { apelidoValido, bloquear, destinos, formatarRelogio, lerBloqueados, lerHistorico, minhaCor, pgnParaUci, relogioAgora, resultadoPara, salvarRegistro, MAX_HIST, type Registro } from './state';
import type { Estado, LanceMsg } from './protocol';
import { diasDoRitmo, ehDiaria, grupoDoRitmo, parseRitmo, poolDoRitmo, RITMO_GRUPOS, RITMO_PADRAO, RITMOS, rotuloRitmo } from './protocol';
import { aplicarLanceMsg, aplicarUci, ehMate, jogarOtimista, otimistaVazio, qualidadeRtt, receberServidor } from './state';
import { abrirJogo, backoffMs, WS_SUBSTITUIDO } from './api';
import { vi } from 'vitest';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const est = (o: Partial<Estado> = {}): Estado => ({ t: 'estado', fen: new Chess().fen(), pgn: '', brancas: 'ana', pretas: 'beto', relogio: { b: 60000, p: 60000 }, vez: 'b', ...o });

describe('online/state', () => {
  it('ehMate reconhece o motivo que o servidor manda (xeque-mate)', () => {
    expect(ehMate('xeque-mate')).toBe(true);
    expect(ehMate('xeque_mate')).toBe(true);
    expect(ehMate('tempo')).toBe(false);
  });

  it('formata relógio', () => { expect(formatarRelogio(65000)).toBe('1:05'); expect(formatarRelogio(-5)).toBe('0:00'); expect(formatarRelogio(59001)).toBe('1:00'); });
  it('só o lado da vez desconta', () => {
    expect(relogioAgora(est(), 1000, 3000)).toEqual({ b: 58000, p: 60000 });
    expect(relogioAgora(est({ vez: 'p' }), 1000, 3000)).toEqual({ b: 60000, p: 58000 });
    expect(relogioAgora(est({ fim: { resultado: '1-0', motivo: 'tempo' } }), 0, 9999)).toEqual({ b: 60000, p: 60000 });
  });
  it('cor e resultado', () => {
    expect(minhaCor(est(), 'beto')).toBe('p');
    expect(minhaCor(est(), 'zé')).toBeNull();
    expect(resultadoPara('1-0', 'b')).toBe(1); expect(resultadoPara('1-0', 'p')).toBe(0); expect(resultadoPara('1/2-1/2', 'p')).toBe(0.5);
  });
  it('destinos e pgn', () => {
    expect(destinos(new Chess().fen()).get('e2')).toEqual(['e3', 'e4']);
    const c = new Chess(); c.move('e4'); c.move('e5');
    expect(pgnParaUci(c.pgn())).toEqual(['e2e4', 'e7e5']);
  });
  it('histórico limitado e bloqueios sem duplicar', () => {
    const s = mem();
    for (let i = 0; i < MAX_HIST + 5; i++) salvarRegistro({ id: String(i), em: i, ritmo: '5+0', adversario: 'x', cor: 'b', resultado: 1, motivo: 'tempo', valendo: true, pgn: '' } as Registro, s);
    const h = lerHistorico(s);
    expect(h).toHaveLength(MAX_HIST); expect(h[0].id).toBe(String(MAX_HIST + 4));
    bloquear('x', s); bloquear('x', s);
    expect(lerBloqueados(s)).toEqual(['x']);
  });
  it('apelido', () => { expect(apelidoValido('Ana_1')).toBe(true); expect(apelidoValido('a')).toBe(false); expect(apelidoValido('a b c')).toBe(false); });
});

describe('fair play', () => {
  it('flag liga e desliga', () => {
    expect(partidaOnlineAtiva()).toBe(false);
    setPartidaOnline(true); expect(partidaOnlineAtiva()).toBe(true);
    setPartidaOnline(false); expect(partidaOnlineAtiva()).toBe(false);
    expect(new FairPlayError().message).toMatch(/Motor desligado/);
  });
});

describe('K3: ritmos', () => {
  it('lista completa, grupos cobrem todos e o padrão continua 5+0', () => {
    expect(RITMOS).toHaveLength(15);
    expect(RITMO_GRUPOS.flatMap((g) => g.ritmos).sort()).toEqual([...RITMOS].sort());
    expect(RITMO_GRUPOS.map((g) => g.nome)).toEqual(['Bullet', 'Blitz', 'Rápida', 'Clássica', 'Diária']);
    expect(RITMO_PADRAO).toBe('5+0');
    for (const antigo of ['1+0', '3+2', '5+0', '10+0', '15+10', '30+0']) expect(RITMOS).toContain(antigo);
  });
  it('parse, grupo, pool e rótulo', () => {
    expect(parseRitmo('3+2')).toEqual({ baseMin: 3, incSeg: 2 });
    expect(parseRitmo('30+20')).toEqual({ baseMin: 30, incSeg: 20 });
    expect(parseRitmo('2d')).toBeNull();
    expect(diasDoRitmo('3d')).toBe(3); expect(diasDoRitmo('5+0')).toBe(0);
    expect(ehDiaria('1d')).toBe(true); expect(ehDiaria('10+0')).toBe(false);
    expect(grupoDoRitmo('1+1')).toBe('bullet'); expect(grupoDoRitmo('5+3')).toBe('blitz'); expect(grupoDoRitmo('30+20')).toBe('classica');
    expect(poolDoRitmo('30+0')).toBe('rapida'); expect(poolDoRitmo('2d')).toBe('diaria');
    expect(rotuloRitmo('1d')).toBe('1 dia'); expect(rotuloRitmo('2d')).toBe('2 dias'); expect(rotuloRitmo('5+3')).toBe('5+3');
  });
  it('relógio longo (diária) e atraso do RTT', () => {
    expect(formatarRelogio(2 * 86_400_000 + 3 * 3_600_000)).toBe('2d 3h');
    expect(formatarRelogio(5 * 3_600_000 + 7 * 60_000)).toBe('5h 07m');
    expect(relogioAgora(est(), 1000, 3000, 100)).toEqual({ b: 57900, p: 60000 });
  });
});

describe('K3: lance otimista e lance compacto', () => {
  const lance = (uci: string, ply: number, vez: 'b' | 'p'): LanceMsg => ({ t: 'lance', uci, ply, vez, relogio: { b: 50000, p: 59000 }, ts: 1 });
  it('aplica um lance UCI e recusa ilegal', () => {
    const n = aplicarUci(est({ ply: 0 }), 'e2e4')!;
    expect(n.vez).toBe('p'); expect(n.ply).toBe(1); expect(n.pgn).toContain('e4');
    expect(aplicarUci(est(), 'e2e5')).toBeNull();
  });
  it('lance compacto em sequência atualiza; fora de ordem pede sync', () => {
    const e0 = est({ ply: 0 });
    const e1 = aplicarLanceMsg(e0, lance('e2e4', 1, 'p'))!;
    expect(e1.relogio).toEqual({ b: 50000, p: 59000 }); expect(e1.ply).toBe(1);
    expect(aplicarLanceMsg(e1, lance('d2d4', 3, 'p'))).toBeNull();
  });
  it('otimista: mostra na hora, confirma com o lance do servidor', () => {
    let o = receberServidor(otimistaVazio(), est({ ply: 0 })).o;
    o = jogarOtimista(o, 'e2e4');
    expect(o.pendente).toBe('e2e4'); expect(o.exibido!.vez).toBe('p'); expect(o.confirmado!.vez).toBe('b');
    const r = receberServidor(o, lance('e2e4', 1, 'p'));
    expect(r.rollback).toBe(false); expect(r.o.pendente).toBeNull(); expect(r.o.exibido!.ply).toBe(1);
  });
  it('otimista: erro do servidor desfaz o lance', () => {
    let o = receberServidor(otimistaVazio(), est({ ply: 0 })).o;
    o = jogarOtimista(o, 'e2e4');
    const r = receberServidor(o, { t: 'erro', msg: 'lance_ilegal' });
    expect(r.rollback).toBe(true); expect(r.o.pendente).toBeNull();
    expect(r.o.exibido!.fen).toBe(new Chess().fen());
  });
  it('lance ilegal não vira otimista; lance sem estado base pede sync', () => {
    const o = receberServidor(otimistaVazio(), est({ ply: 0 })).o;
    expect(jogarOtimista(o, 'e2e5')).toBe(o);
    expect(receberServidor(otimistaVazio(), lance('e2e4', 1, 'p')).sync).toBe(true);
  });
  it('sinal e backoff de reconexão', () => {
    expect(qualidadeRtt(null)).toBe(0); expect(qualidadeRtt(50)).toBe(3); expect(qualidadeRtt(200)).toBe(2); expect(qualidadeRtt(900)).toBe(1);
    expect([0, 1, 2, 3, 4, 5, 9].map(backoffMs)).toEqual([250, 500, 1000, 2000, 4000, 4000, 4000]);
  });
});

describe('abrirJogo: socket substituído', () => {
  class WsFalso {
    static abertos: WsFalso[] = [];
    readyState = 0;
    onopen: (() => void) | null = null;
    onmessage: ((e: { data: string }) => void) | null = null;
    onclose: ((e: { code: number }) => void) | null = null;
    constructor(public url: string) { WsFalso.abertos.push(this); }
    send() { /* nada */ }
    close() { this.readyState = 3; }
  }
  it('fechado com 4000 (partida aberta em outro aparelho): avisa e não reconecta', () => {
    vi.useFakeTimers();
    try {
      WsFalso.abertos = [];
      const estados: string[] = [];
      abrirJogo('j1', 'tok', { onMsg: () => {}, onEstado: (e) => estados.push(e) }, WsFalso as unknown as typeof WebSocket);
      expect(WsFalso.abertos).toHaveLength(1);
      WsFalso.abertos[0].onclose?.({ code: WS_SUBSTITUIDO });
      vi.advanceTimersByTime(60_000);
      expect(estados).toEqual(['substituido']);
      expect(WsFalso.abertos).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });
  it('queda comum continua reconectando', () => {
    vi.useFakeTimers();
    try {
      WsFalso.abertos = [];
      const estados: string[] = [];
      const c = abrirJogo('j1', 'tok', { onMsg: () => {}, onEstado: (e) => estados.push(e) }, WsFalso as unknown as typeof WebSocket);
      WsFalso.abertos[0].onclose?.({ code: 1006 });
      vi.advanceTimersByTime(1000);
      expect(estados[0]).toBe('reconectando');
      expect(WsFalso.abertos).toHaveLength(2);
      c.fechar();
    } finally { vi.useRealTimers(); }
  });
});
