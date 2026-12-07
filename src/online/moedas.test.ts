import { describe, it, expect, vi } from 'vitest';
import { ApiError } from './api';
import { PENDENTES_KEY, bloqueioCompraMoedas, classificarErro, comprarMoedas, enviarCompra, guardarPendente, lerPendentes, reenviarPendentes, tirarPendente, TEXTO_BLOQUEIO } from './moedas';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const C = { productId: 'moedas_500', purchaseToken: 'token-aaaaaaaaaa' };
const OKPLAY = async () => ({ ok: true as const, compra: C });

describe('bloqueio da compra de moedas', () => {
  it('fora do Android: só no app (mensagem do dono)', () => {
    expect(bloqueioCompraMoedas({ android: false, conta: true, maior13: true })).toBe('web');
    expect(TEXTO_BLOQUEIO.web).toBe('Compra de moedas só no app Android; moedas também vêm das missões e do baú.');
  });
  it('sem conta, idade não informada e menor de 13 bloqueiam; 13+ com conta libera', () => {
    expect(bloqueioCompraMoedas({ android: true, conta: false, maior13: true })).toBe('sem-conta');
    expect(bloqueioCompraMoedas({ android: true, conta: true, maior13: null })).toBe('idade');
    expect(bloqueioCompraMoedas({ android: true, conta: true, maior13: false })).toBe('menor');
    expect(bloqueioCompraMoedas({ android: true, conta: true, maior13: true })).toBeNull();
  });
});

describe('classificarErro', () => {
  it('recusas definitivas saem da fila; o resto fica para depois', () => {
    for (const c of ['compra_invalida', 'produto_invalido', 'compra_de_teste', 'compra_ja_usada']) expect(classificarErro(new ApiError(c === 'compra_ja_usada' ? 409 : 400, 'x', c)).destino).toBe('descartado');
    for (const [st, c] of [[400, 'compra_nao_concluida'], [403, 'menor_de_13'], [403, 'idade_nao_informada'], [429, 'muitas_requisicoes'], [502, 'google_indisponivel'], [0, undefined]] as const) expect(classificarErro(new ApiError(st, 'x', c)).destino).toBe('adiar');
    expect(classificarErro(new Error('rede')).destino).toBe('adiar');
  });
});

describe('fluxo de compra (Play -> fila -> servidor)', () => {
  it('sucesso: grava na fila antes de enviar, credita e limpa a fila', async () => {
    const storage = mem();
    const visto: number[] = [];
    const enviar = vi.fn(async () => { visto.push(lerPendentes(storage).length); return { ok: true, creditado: true, moedas: 500, saldo: 620 }; });
    const r = await comprarMoedas('moedas_500', { storage, enviar, comprarNaPlay: OKPLAY });
    expect(visto).toEqual([1]); // o token já estava salvo quando o servidor foi chamado
    expect(r).toMatchObject({ ok: true, saldo: 620, moedas: 500 });
    expect(lerPendentes(storage)).toEqual([]);
  });
  it('servidor fora do ar: a compra paga continua na fila (não se perde)', async () => {
    const storage = mem();
    const r = await comprarMoedas('moedas_500', { storage, enviar: async () => { throw new ApiError(0, 'Sem conexão'); }, comprarNaPlay: OKPLAY });
    expect(r.ok).toBe(true);
    expect(r.message).toMatch(/reenviamos|chegam/i);
    expect(lerPendentes(storage)).toEqual([C]);
  });
  it('cancelada ou falha na Play: nada vai ao servidor nem à fila', async () => {
    const storage = mem();
    const enviar = vi.fn();
    const r = await comprarMoedas('moedas_500', { storage, enviar, comprarNaPlay: async () => ({ ok: false, cancelada: true, message: 'Compra cancelada.' }) });
    expect(r).toMatchObject({ ok: false, cancelada: true });
    expect(enviar).not.toHaveBeenCalled();
    expect(lerPendentes(storage)).toEqual([]);
  });
  it('já creditada (idempotente) não credita de novo e limpa a fila', async () => {
    const storage = mem();
    const r = await comprarMoedas('moedas_500', { storage, enviar: async () => ({ ok: true, creditado: false, jaCreditado: true, saldo: 700 }), comprarNaPlay: OKPLAY });
    expect(r).toMatchObject({ ok: true, saldo: 700 });
    expect(lerPendentes(storage)).toEqual([]);
  });
  it('servidor recusa de vez: sai da fila e avisa sem prometer moedas', async () => {
    const storage = mem();
    const r = await comprarMoedas('moedas_500', { storage, enviar: async () => { throw new ApiError(400, 'x', 'compra_invalida'); }, comprarNaPlay: OKPLAY });
    expect(r.ok).toBe(false);
    expect(lerPendentes(storage)).toEqual([]);
  });
  it('menor de 13 (403) não perde o token: fica na fila, sem crédito', async () => {
    const storage = mem();
    const r = await enviarCompra(C, { storage, enviar: async () => { throw new ApiError(403, 'x', 'menor_de_13'); } });
    guardarPendente(C, storage);
    expect(r.destino).toBe('adiar');
    expect(lerPendentes(storage)).toEqual([C]);
  });
});

describe('pendentes ao abrir o app', () => {
  it('reenvia a fila, junta o que a Play ainda mostra e credita uma vez', async () => {
    const storage = mem();
    guardarPendente(C, storage);
    const extra = { productId: 'moedas_1200', purchaseToken: 'token-bbbbbbbbbb' };
    const enviar = vi.fn(async (c) => ({ ok: true, creditado: true, moedas: c.productId === 'moedas_500' ? 500 : 1200, saldo: 1700 }));
    const r = await reenviarPendentes({ storage, enviar, daPlay: async () => [C, extra] }); // C repetido não duplica
    expect(enviar).toHaveBeenCalledTimes(2);
    expect(r).toMatchObject({ creditadas: 2, saldo: 1700, restantes: 0 });
  });
  it('rede ainda fora: mantém tudo para a próxima abertura', async () => {
    const storage = mem();
    guardarPendente(C, storage);
    const r = await reenviarPendentes({ storage, enviar: async () => { throw new ApiError(503, 'x'); } });
    expect(r).toMatchObject({ creditadas: 0, restantes: 1 });
  });
  it('menor de 13: para na primeira recusa e mantém a fila', async () => {
    const storage = mem();
    guardarPendente(C, storage);
    guardarPendente({ productId: 'moedas_500', purchaseToken: 'token-cccccccccc' }, storage);
    const enviar = vi.fn(async () => { throw new ApiError(403, 'x', 'menor_de_13'); });
    const r = await reenviarPendentes({ storage, enviar });
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(r.restantes).toBe(2);
  });
  it('fila corrompida vira vazia; tirarPendente só remove o token pedido', () => {
    const s = mem();
    s.setItem(PENDENTES_KEY, '{lixo');
    expect(lerPendentes(s)).toEqual([]);
    guardarPendente(C, s); guardarPendente({ productId: 'moedas_1200', purchaseToken: 'outro-token-12' }, s);
    tirarPendente(C.purchaseToken, s);
    expect(lerPendentes(s).map((x) => x.purchaseToken)).toEqual(['outro-token-12']);
  });
});
