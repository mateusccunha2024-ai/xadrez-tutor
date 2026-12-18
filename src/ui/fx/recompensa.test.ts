import { describe, expect, it } from 'vitest';
import { melhorBau, premiosBasicos, premiosDaTrilha, tempos } from './recompensa';
import { SKINS } from '../../../server/src/economia/skins';

describe('recompensa: prêmios', () => {
  it('Gold e XP só quando vieram', () => {
    expect(premiosBasicos(30, 20).map((p) => p.tipo)).toEqual(['gold', 'xp']);
    expect(premiosBasicos(0, 15).map((p) => p.tipo)).toEqual(['xp']);
    expect(premiosBasicos(0, 0)).toEqual([]);
  });
  it('soma a coleta da Trilha e marca o item repetido', () => {
    const raro = SKINS.find((s) => s.r === 'raro')!;
    const ps = premiosDaTrilha([
      { premio: { tipo: 'gold', qtd: 30 } }, { premio: { tipo: 'gold', qtd: 50 } },
      { premio: { tipo: 'bau', bau: 'madeira' } }, { premio: { tipo: 'bau', bau: 'real' } }, { premio: { tipo: 'bau', bau: 'madeira' } },
      { premio: { tipo: 'item', raridade: 'raro' }, item: raro.id, repetido: true, copia: true },
      { premio: { tipo: 'fragmentos', qtd: 20 } }, { premio: { tipo: 'ficha', qtd: 1 } },
    ]);
    expect(ps.map((p) => [p.tipo, p.qtd ?? null])).toEqual([['gold', 80], ['bau', 2], ['bau', 1], ['item', null], ['ficha', 1], ['fragmentos', 20]]);
    expect(ps[3]).toMatchObject({ texto: raro.nome, nota: 'Repetido: virou cópia extra' });
    expect(melhorBau(ps)).toBe('real');
    expect(melhorBau(premiosBasicos(10))).toBeUndefined();
  });
  it('baú mais forte demora um pouco mais para estourar', () => {
    expect(tempos(4, true).carga).toBeGreaterThan(tempos(0, true).carga);
    expect(tempos(0, false).inicioPremios).toBe(600);
  });
});
