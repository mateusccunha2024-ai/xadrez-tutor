import { describe, expect, it } from 'vitest';
import { contarNaoLidas, lerPendentes, publicarPendentes, textoPendentes, totalPendentes } from './pendentes';

describe('pendentes sociais', () => {
  it('soma não lidas e ignora conversa fechada', () => {
    expect(contarNaoLidas([{ naoLidas: 2, fechada: false }, { naoLidas: 3, fechada: true }, { naoLidas: 1, fechada: false }])).toBe(3);
    expect(contarNaoLidas([])).toBe(0);
  });
  it('texto curto no singular e plural', () => {
    expect(textoPendentes({ mensagens: 0, pedidos: 0 })).toBe('');
    expect(textoPendentes({ mensagens: 1, pedidos: 0 })).toBe('1 mensagem');
    expect(textoPendentes({ mensagens: 2, pedidos: 1 })).toBe('2 mensagens · 1 pedido');
  });
  it('publicar mescla e mantém o último valor', () => {
    publicarPendentes({ mensagens: 4 });
    publicarPendentes({ pedidos: 2 });
    expect(lerPendentes()).toEqual({ mensagens: 4, pedidos: 2 });
    expect(totalPendentes(lerPendentes())).toBe(6);
    publicarPendentes({ mensagens: 0, pedidos: 0 });
  });
});
