import { describe, expect, it } from 'vitest';
import { agruparBolhas, barrasOnda, gestoGravacao, iniciais, nivelMic, rotuloSeparador, SEPARADOR_MS } from './state';
import { adiarAviso, deveAvisarNotificacao, lerSoneca, mapearPermissao, SONECA_MS } from '../platform/push';

const T = new Date(2026, 5, 10, 14, 0).getTime();
const m = (id: number, de: string, em: number, tipo: 'texto' | 'sistema' = 'texto') => ({ id, de, em, tipo } as const);

describe('agrupamento de balões', () => {
  it('agrupa seguidos do mesmo autor', () => {
    const r = agruparBolhas([m(1, 'a', T), m(2, 'a', T + 1000), m(3, 'a', T + 2000), m(4, 'b', T + 3000)], T);
    expect(r.map((x) => x.pos)).toEqual(['topo', 'meio', 'fim', 'solo']);
  });
  it('quebra o grupo por pausa maior que 5 min e por mensagem de sistema', () => {
    expect(agruparBolhas([m(1, 'a', T), m(2, 'a', T + 6 * 60_000)], T).map((x) => x.pos)).toEqual(['solo', 'solo']);
    expect(agruparBolhas([m(1, 'a', T), m(2, '', T + 1000, 'sistema'), m(3, 'a', T + 2000)], T).map((x) => x.pos)).toEqual(['solo', 'solo', 'solo']);
  });
  it('carimbo de tempo na primeira e após pausas longas', () => {
    const r = agruparBolhas([m(1, 'a', T), m(2, 'a', T + 1000), m(3, 'a', T + SEPARADOR_MS + 5000)], T);
    expect(r.map((x) => !!x.separador)).toEqual([true, false, true]);
  });
  it('rótulos Hoje / Ontem / data', () => {
    expect(rotuloSeparador(T, T)).toBe('Hoje 14:00');
    expect(rotuloSeparador(T - 86_400_000, T)).toBe('Ontem 14:00');
    expect(rotuloSeparador(T - 5 * 86_400_000, T)).toBe('05/06 14:00');
  });
});

describe('auxiliares do chat', () => {
  it('iniciais e onda estável', () => {
    expect(iniciais('Maria Silva')).toBe('MS');
    expect(iniciais('#ABC234')).toBe('A');
    expect(barrasOnda(7)).toEqual(barrasOnda(7));
    expect(barrasOnda(7, 10)).toHaveLength(10);
    expect(Math.min(...barrasOnda(3))).toBeGreaterThanOrEqual(0.2);
  });
  it('nível do microfone e gestos', () => {
    expect(nivelMic([128, 128])).toBe(0);
    expect(nivelMic([128, 255])).toBe(1);
    expect(gestoGravacao(-100, 0)).toBe('cancelar');
    expect(gestoGravacao(0, -80)).toBe('travar');
    expect(gestoGravacao(-10, -10)).toBe('normal');
  });
});

describe('estado das notificações', () => {
  it('mapeia permissões', () => {
    expect(mapearPermissao('granted')).toBe('sim');
    expect(mapearPermissao('denied')).toBe('nao');
    expect(mapearPermissao('prompt')).toBe('perguntar');
    expect(mapearPermissao('default')).toBe('perguntar');
    expect(mapearPermissao(undefined)).toBe('perguntar');
  });
  it('só avisa se desligadas, suportadas e fora da soneca de 24 h', () => {
    expect(deveAvisarNotificacao('sim', 0, 1000)).toBe(false);
    expect(deveAvisarNotificacao('perguntar', 0, 1000)).toBe(true);
    expect(deveAvisarNotificacao('nao', 5000, 1000)).toBe(false);
    expect(deveAvisarNotificacao('nao', 5000, 5000)).toBe(true);
    expect(deveAvisarNotificacao('nao', 0, 1000, false)).toBe(false);
  });
  it('"Agora não" adia 24 h', () => {
    const mem = new Map<string, string>();
    adiarAviso(1000, { setItem: (k, v) => void mem.set(k, v) });
    expect(lerSoneca({ getItem: (k) => mem.get(k) ?? null })).toBe(1000 + SONECA_MS);
  });
});
