import { describe, it, expect, vi } from 'vitest';
import { ApiError } from './api';
import { PENDENTES_KEY, bloqueioCompraMoedas, classificarErro, comprarMoedas, enviarCompra, guardarPendente, lerPendentes, reenviarPendentes, tirarPendente, TEXTO_BLOQUEIO, MSG_IDADE } from './moedas';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const C = { productId: 'moedas_500', purchaseToken: 'token-aaaaaaaaaa' };
const OKPLAY = async () => ({ ok: true as const, compra: C });

describe('bloqueio da compra de moedas', () => {
  it('fora do Android: só no app (mensagem do dono)', () => {
    expect(bloqueioCompraMoedas({ android: false, conta: true, maior13: true })).toBe('web');
    expect(TEXTO_BLOQUEIO.web).toBe('Fragmentos só se compram no app Android. Gold vem de graça nas missões e no baú.');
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
    for (const [st, c] of [[400, 'compra_nao_concluida'], [429, 'muitas_requisicoes'], [502, 'google_indisponivel'], [0, undefined]] as const) expect(classificarErro(new ApiError(st, 'x', c)).destino).toBe('adiar');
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
  it('403 menor de 13 após pagar: mensagem clara e sai da fila', async () => {
    const storage = mem();
    const r = await comprarMoedas('moedas_500', { storage, enviar: async () => { throw new ApiError(403, 'x', 'menor_de_13'); }, comprarNaPlay: OKPLAY });
    expect(r).toMatchObject({ ok: false, message: MSG_IDADE });
    expect(MSG_IDADE).toMatch(/Google devolve o valor em até 3 dias/);
    expect(lerPendentes(storage)).toEqual([]);
  });
  it('403 idade não informada: compra paga continua na fila; reenvia a idade e tenta de novo', async () => {
    const storage = mem();
    const r = await comprarMoedas('moedas_500', { storage, enviar: async () => { throw new ApiError(403, 'x', 'idade_nao_informada'); }, comprarNaPlay: OKPLAY });
    expect(r.ok).toBe(true);
    expect(lerPendentes(storage)).toEqual([C]);
    expect(classificarErro(new ApiError(403, 'x', 'idade_nao_informada')).destino).toBe('adiar');
    // com a idade local: manda ao servidor e a segunda tentativa credita
    let sabe = false;
    const informarIdade = vi.fn(async () => { sabe = true; return true; });
    const enviar = vi.fn(async () => { if (!sabe) throw new ApiError(403, 'x', 'idade_nao_informada'); return { ok: true, creditado: true, moedas: 500, saldo: 500 }; });
    const r2 = await enviarCompra(C, { storage, enviar, informarIdade });
    expect(r2.destino).toBe('creditado');
    expect(informarIdade).toHaveBeenCalledTimes(1);
    expect(enviar).toHaveBeenCalledTimes(2);
    expect(lerPendentes(storage)).toEqual([]);
  });
  it('idade não informada e sem idade local: fica na fila, sem segunda tentativa', async () => {
    const storage = mem();
    guardarPendente(C, storage);
    const enviar = vi.fn(async () => { throw new ApiError(403, 'x', 'idade_nao_informada'); });
    const r = await enviarCompra(C, { storage, enviar, informarIdade: async () => false });
    expect(r).toMatchObject({ destino: 'adiar', codigo: 'idade_nao_informada' });
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(lerPendentes(storage)).toEqual([C]);
  });
  it('creditado:false sem jaCreditado mantém na fila; só creditado/jaCreditado true tiram', async () => {
    const storage = mem();
    guardarPendente(C, storage);
    expect((await enviarCompra(C, { storage, enviar: async () => ({ ok: true, creditado: false, saldo: 1 }) })).destino).toBe('adiar');
    expect(lerPendentes(storage)).toEqual([C]);
    expect((await enviarCompra(C, { storage, enviar: async () => ({ ok: true, creditado: true, saldo: 1 }) })).destino).toBe('creditado');
    expect(lerPendentes(storage)).toEqual([]);
  });
  it('descarte definitivo só com o status certo (409 compra_ja_usada; 400 inválidas)', () => {
    expect(classificarErro(new ApiError(400, 'x', 'compra_ja_usada')).destino).toBe('adiar');
    expect(classificarErro(new ApiError(409, 'x', 'compra_invalida')).destino).toBe('adiar');
    expect(classificarErro(new ApiError(409, 'x', 'compra_ja_usada')).destino).toBe('descartado');
  });
  it('trava por token: envio concorrente do mesmo token não chama o servidor duas vezes nem remove', async () => {
    const storage = mem();
    guardarPendente(C, storage);
    let solta!: () => void;
    const enviar = vi.fn(() => new Promise<{ ok: boolean; creditado: boolean; saldo: number }>((res) => { solta = () => res({ ok: true, creditado: true, saldo: 5 }); }));
    const p1 = enviarCompra(C, { storage, enviar });
    const r2 = await enviarCompra(C, { storage, enviar: async () => { throw new ApiError(409, 'x', 'compra_ja_usada'); } });
    expect(r2.destino).toBe('adiar');
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(lerPendentes(storage)).toEqual([C]); // o 2º envio não removeu nada
    solta();
    expect((await p1).destino).toBe('creditado');
    expect(lerPendentes(storage)).toEqual([]);
  });
});

describe('fila por conta e sem perdas', () => {
  it('reenvio só pega itens da conta logada; os de outra ficam guardados', async () => {
    const storage = mem();
    guardarPendente(C, storage, 'ana');
    guardarPendente({ productId: 'moedas_1200', purchaseToken: 'token-do-beto-1' }, storage, 'beto');
    const enviar = vi.fn(async () => ({ ok: true, creditado: true, moedas: 500, saldo: 9 }));
    const r = await reenviarPendentes({ storage, enviar, conta: 'ana' });
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(r).toMatchObject({ creditadas: 1, restantes: 0 });
    expect(lerPendentes(storage, 'beto').map((x) => x.purchaseToken)).toEqual(['token-do-beto-1']);
    expect(lerPendentes(storage, 'ana')).toEqual([]);
  });
  it('não corta a fila: 250 itens pendentes continuam todos lá', () => {
    const storage = mem();
    for (let i = 0; i < 250; i++) guardarPendente({ productId: 'moedas_500', purchaseToken: `token-numero-${i}` }, storage, 'ana');
    expect(lerPendentes(storage, 'ana')).toHaveLength(250);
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
  it('menor de 13 na reenvio: remove os itens recusados por idade', async () => {
    const storage = mem();
    guardarPendente(C, storage);
    const r = await reenviarPendentes({ storage, enviar: async () => { throw new ApiError(403, 'x', 'menor_de_13'); } });
    expect(r.restantes).toBe(0);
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
