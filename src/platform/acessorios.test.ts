import { describe, expect, it } from 'vitest';
import { MEDALS } from './achievements';
import { ACESSORIOS, alternar, desbloqueados, gravarEquipados, lerEquipados, sanear } from './acessorios';

describe('acessórios do mascote', () => {
  it('cada acessório aponta para uma medalha que existe', () => {
    for (const a of ACESSORIOS) expect(MEDALS.some((m) => m.id === a.medalha)).toBe(true);
    expect(new Set(ACESSORIOS.map((a) => a.id)).size).toBe(ACESSORIOS.length);
  });
  it('desbloqueia por medalha', () => {
    expect(desbloqueados([])).toEqual([]);
    expect(desbloqueados(['puz-10', 'seq-7'])).toEqual(['cartola', 'cachecol']);
  });
  it('equipa, troca no mesmo slot e desequipa; recusa bloqueado', () => {
    const lib = ['cartola', 'coroa', 'cachecol'];
    let e = alternar({}, 'cartola', lib);
    expect(e).toEqual({ cabeca: 'cartola' });
    e = alternar(e, 'coroa', lib);
    expect(e).toEqual({ cabeca: 'coroa' });
    e = alternar(e, 'cachecol', lib);
    expect(e).toEqual({ cabeca: 'coroa', pescoco: 'cachecol' });
    expect(alternar(e, 'coroa', lib)).toEqual({ pescoco: 'cachecol' });
    expect(alternar(e, 'capelo', lib)).toEqual(e);
    expect(alternar(e, 'nada', lib)).toEqual(e);
  });
  it('sanear descarta lixo e slot errado; armazenamento', () => {
    expect(sanear({ cabeca: 'cachecol', rosto: 'oculos-sol', x: 1 }, ['cachecol', 'oculos-sol'])).toEqual({ rosto: 'oculos-sol' });
    expect(sanear(null, [])).toEqual({});
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    gravarEquipados(s, { cabeca: 'coroa' });
    expect(lerEquipados(s)).toEqual({ cabeca: 'coroa' });
    s.setItem('xt.mascote.acessorios', '{lixo');
    expect(lerEquipados(s)).toEqual({});
  });
});
