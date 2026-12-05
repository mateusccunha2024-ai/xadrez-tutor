import { describe, expect, it } from 'vitest';
import { allowedMoves, parseCoachRequest, sanitizeModelOutput } from '../src/validate';
import { START } from './helpers';

const base = {
  contexto: 'partida-terminada',
  gameRef: { fonte: 'local', id: 'g1' },
  fen: START,
  lancesRecentes: [],
  fatos: [
    { tipo: 'melhor-lance', texto: 'e4 controla o centro', lance: 'e2e4', pv: ['e2e4', 'e7e5', 'g1f3'] },
    { tipo: 'ideia', texto: 'Desenvolver o cavalo', lance: 'g1f3' },
    { tipo: 'ilegal', texto: 'lance impossível', lance: 'e2e5' },
  ],
};
const req = () => {
  const p = parseCoachRequest(base);
  if (!p.ok) throw new Error('parse');
  return p.req;
};

describe('validação de lances', () => {
  it('só permite lances legais que estão nos fatos/pv', () => {
    expect([...allowedMoves(req()).keys()].sort()).toEqual(['e2e4', 'g1f3']);
  });

  it('remove setas/lances ilegais ou fora dos fatos', () => {
    const out = sanitizeModelOutput(
      JSON.stringify({
        fala: 'Que tal controlar o centro?',
        pergunta: 'Qual peão ajuda?',
        setas: [{ de: 'e2', para: 'e4' }, { de: 'd2', para: 'd4' }, { de: 'e2', para: 'e5' }, { de: 'z9', para: 'a1' }],
        lancesCitados: ['e2e4', 'd2d4', 'e7e5', 'e2e5', 7],
      }),
      req(),
    )!;
    expect(out.setas).toEqual([{ de: 'e2', para: 'e4' }]);
    expect(out.lancesCitados).toEqual(['e2e4']);
    expect(out.pergunta).toBe('Qual peão ajuda?');
  });

  it('aceita JSON em bloco de código', () => {
    const out = sanitizeModelOutput('```json\n{"fala":"Olá","setas":[],"lancesCitados":[]}\n```', req());
    expect(out?.fala).toBe('Olá');
  });

  it('texto que não é JSON => null (fallback), nunca texto bruto', () => {
    expect(sanitizeModelOutput('Jogue e4 e ganhe!', req())).toBeNull();
    expect(sanitizeModelOutput('{"semFala":1}', req())).toBeNull();
  });

  it('fala com lance em notação inventado => null', () => {
    expect(sanitizeModelOutput('{"fala":"Jogue Qh5 agora","setas":[],"lancesCitados":[]}', req())).toBeNull();
    expect(sanitizeModelOutput('{"fala":"Nf3 desenvolve o cavalo","setas":[],"lancesCitados":[]}', req())).not.toBeNull();
  });

  it('rejeita FEN inválida e campos fora do padrão', () => {
    expect(parseCoachRequest({ ...base, fen: 'lixo' })).toMatchObject({ ok: false, erro: 'fen_invalida' });
    const p = parseCoachRequest({ ...base, fatos: [{ tipo: 'x', texto: 'ok\u0000‮', lance: 'xx', pv: ['e2e4', 'bad'] }] });
    expect(p.ok && p.req.fatos[0]).toMatchObject({ texto: 'ok', pv: ['e2e4'] });
  });
});
