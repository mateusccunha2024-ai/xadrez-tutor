import { describe, expect, it } from 'vitest';
import { avaliarTilt, eventoDePartida, gravarEvento, lerEventos, lerSilencio, MIN, silenciar, type EventoTilt } from './tilt';

const T = 1_000_000_000_000;
const ev = (min: number, k: EventoTilt['k']): EventoTilt => ({ t: T + min * MIN, k });
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('tilt', () => {
  it('3 derrotas seguidas em 90 min sugerem pausa', () => {
    const r = avaliarTilt([ev(0, 'derrota'), ev(20, 'derrota'), ev(40, 'derrota')], { agora: T + 45 * MIN });
    expect(r?.tipo).toBe('pausa');
  });
  it('uma vitória no meio zera a sequência', () => {
    expect(avaliarTilt([ev(0, 'derrota'), ev(10, 'vitoria'), ev(20, 'derrota'), ev(30, 'derrota')], { agora: T + 35 * MIN })).toBeNull();
  });
  it('derrotas fora da janela não contam', () => {
    expect(avaliarTilt([ev(0, 'derrota'), ev(20, 'derrota'), ev(40, 'derrota')], { agora: T + 300 * MIN })).toBeNull();
  });
  it('5 erros seguidos em 20 min sugerem treino leve; um acerto interrompe', () => {
    const erros = [0, 2, 4, 6, 8].map((m) => ev(m, 'erro'));
    expect(avaliarTilt(erros, { agora: T + 10 * MIN })?.tipo).toBe('treino-leve');
    expect(avaliarTilt([...erros.slice(0, 3), ev(5, 'acerto'), ev(6, 'erro'), ev(7, 'erro')], { agora: T + 10 * MIN })).toBeNull();
  });
  it('nunca durante partida online e respeita o silêncio', () => {
    const d = [ev(0, 'derrota'), ev(5, 'derrota'), ev(10, 'derrota')];
    expect(avaliarTilt(d, { agora: T + 11 * MIN, emPartidaOnline: true })).toBeNull();
    expect(avaliarTilt(d, { agora: T + 11 * MIN, silenciadoAte: T + 60 * MIN })).toBeNull();
    expect(avaliarTilt(d, { agora: T + 61 * MIN, silenciadoAte: T + 60 * MIN })?.tipo).toBe('pausa');
  });
  it('armazenamento e resultado de partida', () => {
    const s = mem();
    gravarEvento(s, eventoDePartida(T, 0));
    gravarEvento(s, eventoDePartida(T + 1, 1));
    expect(lerEventos(s).map((e) => e.k)).toEqual(['derrota', 'vitoria']);
    expect(lerSilencio(s)).toBeUndefined();
    silenciar(s, T);
    expect(lerSilencio(s)).toBeGreaterThan(T);
    s.setItem('xt.tilt.eventos', 'lixo');
    expect(lerEventos(s)).toEqual([]);
  });
});
