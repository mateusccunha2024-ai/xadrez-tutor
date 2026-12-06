import { describe, expect, it } from 'vitest';
import { podeTextoLivre } from '../src/online/jogos';

/** Contas simuladas: id -> { maior13, amigos }. */
function envCom(c: Record<string, { maior13: boolean | null; amigos: string[] }>) {
  return {
    CONTAS: {
      idFromName: (id: string) => id,
      get: (id: string) => ({ fetch: async () => new Response(JSON.stringify({ maior13: c[id].maior13, amigos: c[id].amigos.map((x) => ({ id: x })) })) }),
    },
  } as never;
}

describe('texto livre na partida (13+) e figurinhas (amigos 13+)', () => {
  it('desconhecidos 13+: texto livre, sem figurinha', async () => {
    const env = envCom({ a: { maior13: true, amigos: [] }, b: { maior13: true, amigos: [] } });
    expect(await podeTextoLivre(env, 'a', 'b')).toEqual({ textoLivre: true, amigos: false });
  });
  it('amigos 13+: texto e figurinhas', async () => {
    const env = envCom({ a: { maior13: true, amigos: ['b'] }, b: { maior13: true, amigos: ['a'] } });
    expect(await podeTextoLivre(env, 'a', 'b')).toEqual({ textoLivre: true, amigos: true });
  });
  it('menor de 13 ou idade desconhecida: só frases, mesmo entre amigos', async () => {
    expect(await podeTextoLivre(envCom({ a: { maior13: false, amigos: ['b'] }, b: { maior13: true, amigos: ['a'] } }), 'a', 'b')).toEqual({ textoLivre: false, amigos: false });
    expect(await podeTextoLivre(envCom({ a: { maior13: null, amigos: [] }, b: { maior13: true, amigos: [] } }), 'a', 'b')).toEqual({ textoLivre: false, amigos: false });
  });
  it('erro ao consultar: só frases', async () => {
    expect(await podeTextoLivre({ CONTAS: { idFromName: () => 'x', get: () => ({ fetch: async () => { throw new Error('x'); } }) } } as never, 'a', 'b')).toEqual({ textoLivre: false, amigos: false });
  });
});
