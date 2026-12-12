import { describe, expect, it } from 'vitest';
import { atrasoBot, BOT_ESPERA, lerNivelEspera, NIVEL_MAX, NIVEL_MIN, nivelNoRelogio, passoNivel, proximoNivel, salvarNivelEspera } from './espera';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };

describe('bot de espera', () => {
  it('sempre se apresenta como bot', () => {
    expect(BOT_ESPERA.selo).toBe('Bot');
    expect(BOT_ESPERA.nome).toMatch(/robô/i);
  });

  it('nível começa no rating online e fica guardado por conta', () => {
    const s = mem();
    expect(lerNivelEspera('a', 1320, s)).toEqual({ nivel: 1320, partidas: 0 });
    salvarNivelEspera('a', { nivel: 1400, partidas: 3 }, s);
    expect(lerNivelEspera('a', 1320, s)).toEqual({ nivel: 1400, partidas: 3 });
    expect(lerNivelEspera('b', 900, s)).toEqual({ nivel: 900, partidas: 0 }); // outra conta, outro nível
    s.setItem('xt.botEspera.c', 'lixo');
    expect(lerNivelEspera('c', 5000, s).nivel).toBe(NIVEL_MAX);
  });

  it('jogador vence: bot sobe; perde: desce; empate: igual; com limites', () => {
    const n = { nivel: 1500, partidas: 0 };
    expect(proximoNivel(n, 1)).toEqual({ nivel: 1600, partidas: 1 });
    expect(proximoNivel(n, 0)).toEqual({ nivel: 1400, partidas: 1 });
    expect(proximoNivel(n, 0.5)).toEqual({ nivel: 1500, partidas: 1 });
    expect(proximoNivel({ nivel: NIVEL_MIN, partidas: 0 }, 0).nivel).toBe(NIVEL_MIN);
    expect(proximoNivel({ nivel: NIVEL_MAX, partidas: 0 }, 1).nivel).toBe(NIVEL_MAX);
  });

  it('o passo encolhe e o nível converge quando o jogador alterna vitórias e derrotas', () => {
    expect([0, 1, 2, 3].map(passoNivel)).toEqual([100, 80, 64, 51]);
    expect(passoNivel(50)).toBe(25);
    let n = { nivel: 1500, partidas: 0 };
    const vistos: number[] = [];
    for (let i = 0; i < 20; i++) { n = proximoNivel(n, i % 2 === 0 ? 1 : 0); vistos.push(n.nivel); }
    const ult = vistos.slice(-4);
    expect(Math.max(...ult) - Math.min(...ult)).toBeLessThanOrEqual(25);
  });

  it('pouco tempo no relógio: joga um pouco mais fraco', () => {
    expect(nivelNoRelogio(1500, 60_000)).toBe(1500);
    expect(nivelNoRelogio(1500, 5_000)).toBe(1350);
  });

  it('atraso: rápido na abertura e em lance forçado, mais em posição complicada, dentro do relógio', () => {
    const meio = () => 0.5;
    const base = { restanteMs: 180_000, incMs: 0, legais: 30, emXeque: false, ply: 20, nivel: 1500 };
    const complicado = atrasoBot({ ...base, legais: 45 }, meio);
    const simples = atrasoBot({ ...base, legais: 12 }, meio);
    expect(complicado).toBeGreaterThan(simples);
    expect(atrasoBot({ ...base, ply: 2 }, meio)).toBeLessThan(atrasoBot(base, meio));
    expect(atrasoBot({ ...base, legais: 1 }, meio)).toBeLessThan(simples);
    for (let i = 0; i < 200; i++) {
      const r = Math.random;
      const t = atrasoBot({ ...base, legais: 1 + Math.floor(r() * 50), ply: Math.floor(r() * 80), restanteMs: 2_000 + r() * 600_000 }, r);
      expect(t).toBeGreaterThanOrEqual(400);
      expect(t).toBeLessThanOrEqual(20_000);
    }
    expect(atrasoBot({ ...base, restanteMs: 5_000 }, () => 0.99)).toBeLessThanOrEqual(1_200);
  });
});
