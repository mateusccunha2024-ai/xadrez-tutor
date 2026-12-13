import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerSino, limparSino, marcarLidas, registrar } from './sino';
import { anotarConversas } from '../social/popup';
import type { ResumoConversa } from '../social/protocol';

const conv = (p: Partial<ResumoConversa> & { msgId?: number; tipo_?: 'texto' | 'desafio' }): ResumoConversa => ({
  id: 'c1', tipo: 'dm', membros: [], criador: 'a', temporarias: 'off' as ResumoConversa['temporarias'], restrita: false, fechada: false, naoLidas: 1, lidos: {},
  ultima: { id: p.msgId ?? 1, de: 'a', apelido: 'Ana', tipo: p.tipo_ ?? 'texto', texto: 'oi', em: 5, desafio: { codigo: 'XYZ', ritmo: '5+0', valendo: false } },
  ...p,
});

describe('sino', () => {
  const mem = new Map<string, string>();
  beforeEach(() => vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }));
  afterEach(() => { vi.unstubAllGlobals(); mem.clear(); });

  it('um item por id, que volta como novo quando muda', () => {
    registrar({ id: 'a', v: 1, titulo: 't1', corpo: '' });
    marcarLidas();
    registrar({ id: 'a', v: 1, titulo: 't1', corpo: '' });
    expect(lerSino()[0].lida).toBe(true);
    registrar({ id: 'a', v: 2, titulo: 't2', corpo: '' });
    expect(lerSino()).toHaveLength(1);
    expect(lerSino()[0]).toMatchObject({ titulo: 't2', lida: false });
  });
  it('não reaparece depois de limpar', () => {
    registrar({ id: 'a', v: 1, titulo: 't', corpo: '' });
    limparSino();
    registrar({ id: 'a', v: 1, titulo: 't', corpo: '' });
    expect(lerSino()).toHaveLength(0);
  });
  it('mensagem e desafio entram; chat aberto e minhas mensagens não', () => {
    anotarConversas([conv({ naoLidas: 3 })], 'eu');
    expect(lerSino()[0]).toMatchObject({ titulo: '3 mensagens de Ana', corpo: 'oi', rota: '#/amigos?c=c1' });
    anotarConversas([conv({ id: 'c2', tipo_: 'desafio' })], 'eu');
    expect(lerSino()[0].titulo).toBe('Ana te desafiou');
    limparSino();
    anotarConversas([conv({ id: 'c3' })], 'a');
    anotarConversas([conv({ id: 'c4' })], 'eu', 'c4');
    expect(lerSino()).toHaveLength(0);
  });
});
