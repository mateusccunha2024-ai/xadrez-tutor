import { describe, expect, it } from 'vitest';
import { darFicha, fichasDe, MAX_FICHAS, type EcoCampos } from '../src/economia/carteira';
import { CHAVE_ECONOMIA, PADRAO, validarEconomia } from '../src/economia/catalogo';
import { SKINS } from '../src/economia/skins';
import {
  creditarEnvio, debitarEnvio, devolverTroca, disponivelEnvio, ENVIO_PADRAO, envioDoCorpo, equilibrada, estornarEnvio, fecharTroca, itensDoCorpo,
  liquidoEnvio, motivoAmizade, pontosDe, receberTroca, reservarTroca, resolverTroca, taxaEnvio, TROCAS_PADRAO, trocasDoCorpo, bloquearTrocas,
} from '../src/economia/trocas';
import { GUARDAR_MS, TRAVA_MS, Trocas } from '../src/economia/trocas-do';
import { handle, jsonRes, MemDO, mkDeps, mkEnvOnline, type MemKV } from './helpers';

const T = Date.UTC(2026, 11, 17, 13);
const H = 3_600_000;
const DIA = 86_400_000;
const COMUNS = SKINS.filter((s) => s.r === 'comum').map((s) => s.id);
const [C1, C2, C3] = COMUNS;
const RARO = SKINS.find((s) => s.r === 'raro')!.id;
const EPICO = SKINS.find((s) => s.r === 'epico')!.id;
const OPC_ENV = { dia: '2026-12-17', semana: '2026-W51', para: 'Bia' };

describe('trocas: regras puras', () => {
  it('pontos e equilíbrio: 3 Comuns valem 1 Raro, 3 Raros valem 1 Épico', () => {
    expect(pontosDe([C1], 3)).toBe(1);
    expect(pontosDe([RARO], 3)).toBe(3);
    expect(pontosDe([EPICO], 3)).toBe(9);
    expect(equilibrada([C1, C2, C3], [RARO], 3)).toBe(true);
    expect(equilibrada([C1, C2], [RARO], 3)).toBe(false);
    expect(equilibrada([RARO, RARO, RARO], [EPICO], 3)).toBe(true);
    expect(itensDoCorpo([C2, C1], 6)).toEqual([C1, C2].sort());
    expect(itensDoCorpo([], 6)).toBeNull();
    expect(itensDoCorpo(['nao-existe'], 6)).toBeNull();
    expect(itensDoCorpo(Array(7).fill(C1), 6)).toBeNull();
    expect(itensDoCorpo('x', 6)).toBeNull();
  });

  it('fichas: tem teto e cada lado gasta uma', () => {
    const c: EcoCampos = { moedas: 0 };
    expect(fichasDe(c)).toBe(0);
    for (let i = 0; i < 30; i++) darFicha(c);
    expect(fichasDe(c)).toBe(MAX_FICHAS);
  });

  it('reservar entrega os itens e 1 ficha; devolver traz tudo de volta; o passo repetido não conta duas vezes', () => {
    const c: EcoCampos = { moedas: 0, inventario: [C1, C2], fichas: 1 };
    expect(reservarTroca(c, 'tr:aaaaaa', [C1], T)).toMatchObject({ ok: true, repetida: false });
    expect(c).toMatchObject({ inventario: [C2], fichas: 0 });
    expect(reservarTroca(c, 'tr:aaaaaa', [C1], T)).toMatchObject({ ok: true, repetida: true });
    expect(reservarTroca(c, 'tr:bbbbbb', [C2], T)).toMatchObject({ ok: false, codigo: 'sem_fichas' });
    expect(devolverTroca(c, 'td:aaaaaa', [C1], T)).toMatchObject({ ok: true, moedas: 0 });
    expect(devolverTroca(c, 'td:aaaaaa', [C1], T)).toMatchObject({ ok: true, repetida: true });
    expect(c).toMatchObject({ fichas: 1 });
    expect([...c.inventario!].sort()).toEqual([C1, C2].sort());
  });

  it('não troca item preso, que não tem ou recebido há pouco', () => {
    const c: EcoCampos = { moedas: 0, inventario: [C1], vinculados: [C1], fichas: 3 };
    expect(reservarTroca(c, 'tr:aaaaaa', [C1], T)).toMatchObject({ ok: false, codigo: 'item_preso' });
    expect(reservarTroca(c, 'tr:bbbbbb', [C2], T)).toMatchObject({ ok: false, codigo: 'nao_tem' });
    expect(c.fichas).toBe(3);
    const d: EcoCampos = { moedas: 0, inventario: [C2], fichas: 3 };
    expect(fecharTroca(d, 'tp:aaaaaa:1', [C2], [RARO], { maxPorItem: 20, esperaH: 72 }, T)).toMatchObject({ ok: true });
    expect(d).toMatchObject({ inventario: [RARO], fichas: 2 });
    expect(reservarTroca(d, 'tr:cccccc', [RARO], T + 71 * H)).toMatchObject({ ok: false, codigo: 'item_em_espera' });
    expect(reservarTroca(d, 'tr:cccccc', [RARO], T + 72 * H + 1)).toMatchObject({ ok: true });
  });

  it('fechar é tudo ou nada: se um item recebido não cabe, nada muda', () => {
    const c: EcoCampos = { moedas: 0, inventario: [C1, RARO], copias: { [RARO]: 1 }, fichas: 1 };
    expect(fecharTroca(c, 'tp:aaaaaa:1', [C1], [RARO], { maxPorItem: 1, esperaH: 72 }, T)).toMatchObject({ ok: false });
    expect(c).toMatchObject({ inventario: [C1, RARO], copias: { [RARO]: 1 }, fichas: 1 });
  });

  it('receber entrega os itens; sem lugar, vira o valor do desmanche', () => {
    const c: EcoCampos = { moedas: 0, inventario: [C1], copias: { [C1]: 99 } };
    expect(receberTroca(c, 'tv:aaaaaa', [C1, C2], 72, T)).toMatchObject({ ok: true, moedas: expect.any(Number) });
    expect(c.inventario).toContain(C2);
    expect(c.moedas).toBeGreaterThan(0);
  });

  it('resolver fecha um passo que não chegou', () => {
    const c: EcoCampos = { moedas: 0, inventario: [C1], fichas: 1 };
    expect(resolverTroca(c, 'tr:aaaaaa', T)).toBe('x');
    expect(reservarTroca(c, 'tr:aaaaaa', [C1], T)).toMatchObject({ ok: false, codigo: 'operacao_encerrada' });
    expect(c.inventario).toEqual([C1]);
  });

  it('amizade: só amigos, e há pelo menos alguns dias', () => {
    const amigos = [{ id: 'b', desde: T - 4 * DIA }, { id: 'c', desde: T - DIA }];
    expect(motivoAmizade(amigos, 'b', 3, T)).toBeNull();
    expect(motivoAmizade(amigos, 'c', 3, T)).toBe('amizade_recente');
    expect(motivoAmizade(amigos, 'x', 3, T)).toBe('nao_amigos');
    expect(motivoAmizade(undefined, 'b', 3, T)).toBe('nao_amigos');
  });

  it('bloqueio do ADM fecha trocas e envio', () => {
    const c: EcoCampos = { moedas: 500, inventario: [C1], fichas: 1 };
    bloquearTrocas(c, true);
    expect(reservarTroca(c, 'tr:aaaaaa', [C1], T)).toMatchObject({ ok: false, codigo: 'trocas_bloqueadas' });
    expect(debitarEnvio(c, 'ed:aaaaaa', 100, ENVIO_PADRAO, OPC_ENV, T)).toMatchObject({ ok: false, codigo: 'envio_bloqueado' });
    expect(creditarEnvio(c, 'ec:aaaaaa', 100, ENVIO_PADRAO, { dia: OPC_ENV.dia, de: 'Ana', msg: 'presente' }, T)).toMatchObject({ ok: false, codigo: 'destino_indisponivel' });
    bloquearTrocas(c, false);
    expect(reservarTroca(c, 'tr:aaaaaa', [C1], T).ok).toBe(true);
  });
});

describe('envio de moedas: regras puras', () => {
  it('taxa: 5% para cima, no mínimo 1; quem recebe ganha o resto', () => {
    expect(taxaEnvio(100, 5)).toBe(5);
    expect(taxaEnvio(10, 5)).toBe(1);
    expect(taxaEnvio(101, 5)).toBe(6);
    expect(taxaEnvio(100, 0)).toBe(0);
    expect(liquidoEnvio(100, 5)).toBe(95);
  });

  it('debitar: só moedas ganhas, mínimo e limites do dia e da semana', () => {
    const c: EcoCampos = { moedas: 3000, moedasPagas: 500 };
    expect(debitarEnvio(c, 'ed:aaaaaa', 9, ENVIO_PADRAO, OPC_ENV, T)).toMatchObject({ ok: false, codigo: 'valor_minimo' });
    expect(debitarEnvio(c, 'ed:aaaaaa', 501, ENVIO_PADRAO, OPC_ENV, T)).toMatchObject({ ok: false, codigo: 'limite_envio_dia' });
    expect(debitarEnvio(c, 'ed:aaaaaa', 500, ENVIO_PADRAO, OPC_ENV, T)).toMatchObject({ ok: true, repetida: false });
    expect(c).toMatchObject({ moedas: 2500, moedasPagas: 500 });
    expect(debitarEnvio(c, 'ed:aaaaaa', 500, ENVIO_PADRAO, OPC_ENV, T)).toMatchObject({ ok: true, repetida: true });
    expect(debitarEnvio(c, 'ed:bbbbbb', 10, ENVIO_PADRAO, OPC_ENV, T)).toMatchObject({ ok: false, codigo: 'limite_envio_dia' });
    // outro dia da mesma semana: o limite da semana segue contando
    for (const [i, dia] of ['2026-12-18', '2026-12-19', '2026-12-20'].entries()) {
      expect(debitarEnvio(c, `ed:dia00${i}`, 500, ENVIO_PADRAO, { ...OPC_ENV, dia }, T).ok).toBe(true);
    }
    expect(debitarEnvio(c, 'ed:cccccc', 10, ENVIO_PADRAO, { ...OPC_ENV, dia: '2026-12-21' }, T)).toMatchObject({ ok: false, codigo: 'limite_envio_semana' });
    const pagas: EcoCampos = { moedas: 300, moedasPagas: 300 };
    expect(debitarEnvio(pagas, 'ed:dddddd', 100, ENVIO_PADRAO, OPC_ENV, T)).toMatchObject({ ok: false, codigo: 'so_moedas_ganhas' });
    expect(debitarEnvio({ moedas: 5 }, 'ed:eeeeee', 100, ENVIO_PADRAO, OPC_ENV, T)).toMatchObject({ ok: false, codigo: 'saldo_insuficiente' });
    expect(debitarEnvio({ moedas: 500 }, 'ed:ffffff', Number.NaN, ENVIO_PADRAO, OPC_ENV, T)).toMatchObject({ ok: false, codigo: 'quantia_invalida' });
    expect(debitarEnvio({ moedas: 500 }, 'ed:gggggg', 10.5, ENVIO_PADRAO, OPC_ENV, T)).toMatchObject({ ok: false, codigo: 'quantia_invalida' });
  });

  it('creditar: limite de recebimento por dia e moedas recebidas ficam travadas um tempo', () => {
    const c: EcoCampos = { moedas: 0 };
    const o = { dia: OPC_ENV.dia, de: 'Ana', msg: 'presente' as const };
    expect(creditarEnvio(c, 'ec:aaaaaa', 950, ENVIO_PADRAO, o, T)).toMatchObject({ ok: true });
    expect(c.moedas).toBe(950);
    expect(disponivelEnvio(c, T)).toBe(0);
    expect(debitarEnvio(c, 'ed:aaaaaa', 100, ENVIO_PADRAO, OPC_ENV, T)).toMatchObject({ ok: false, codigo: 'moedas_travadas' });
    expect(disponivelEnvio(c, T + 24 * H + 1)).toBe(950);
    expect(creditarEnvio(c, 'ec:bbbbbb', 51, ENVIO_PADRAO, o, T)).toMatchObject({ ok: false, codigo: 'limite_recebimento' });
    expect(creditarEnvio(c, 'ec:bbbbbb', 51, ENVIO_PADRAO, { ...o, dia: '2026-12-18' }, T).ok).toBe(true);
  });

  it('estornar devolve as moedas e libera o limite do dia', () => {
    const c: EcoCampos = { moedas: 500 };
    expect(debitarEnvio(c, 'ed:aaaaaa', 500, ENVIO_PADRAO, OPC_ENV, T).ok).toBe(true);
    expect(estornarEnvio(c, 'ee:aaaaaa', 500, OPC_ENV, T)).toMatchObject({ ok: true });
    expect(estornarEnvio(c, 'ee:aaaaaa', 500, OPC_ENV, T)).toMatchObject({ ok: true, repetida: true });
    expect(c.moedas).toBe(500);
    expect(debitarEnvio(c, 'ed:bbbbbb', 500, ENVIO_PADRAO, OPC_ENV, T).ok).toBe(true);
  });

  it('configuração: padrão válido, ADM pode mudar e valores estranhos são recusados', () => {
    expect(PADRAO.trocas).toEqual(TROCAS_PADRAO);
    expect(PADRAO.envio).toEqual(ENVIO_PADRAO);
    expect(trocasDoCorpo(TROCAS_PADRAO)).toEqual(TROCAS_PADRAO);
    expect(envioDoCorpo(ENVIO_PADRAO)).toEqual(ENVIO_PADRAO);
    expect(trocasDoCorpo({ ...TROCAS_PADRAO, proporcao: 1 }).ativa).toBe(false);
    expect(envioDoCorpo({ ...ENVIO_PADRAO, taxaPct: 90 }).ativa).toBe(false);
    expect(envioDoCorpo(null).ativa).toBe(false);
    const r = validarEconomia({ envio: { ...ENVIO_PADRAO, taxaPct: 10 }, trocas: { ...TROCAS_PADRAO, ativa: false } });
    expect(r.ok && r.economia.envio.taxaPct).toBe(10);
    expect(r.ok && r.economia.trocas.ativa).toBe(false);
    expect(validarEconomia({ envio: { ...ENVIO_PADRAO, minimo: -1 } }).ok).toBe(false);
    expect(validarEconomia({ trocas: { ...TROCAS_PADRAO, maxItens: 50 } }).ok).toBe(false);
  });
});

// ---------------------------------------------------------------- rotas e Durable Object

async function setup() {
  const m = mkEnvOnline({ ONLINE_IP_PER_MINUTE: '10000', IP_PER_MINUTE: '1000', IP_FREE_DAILY: '1000' });
  m.t.now = T;
  const trocas = new MemDO((s) => new Trocas(s, m.env));
  m.env.TROCAS = trocas;
  const { deps } = mkDeps(() => jsonRes({}, 500), () => m.t.now);
  let n = 0;
  const req = async (metodo: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': `10.9.2.${++n % 250}` };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await handle(new Request(`https://api.test${path}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) }), m.env, deps);
    return { status: r.status, j: (await r.json().catch(() => null)) as any };
  };
  const rec = (id: string) => m.contas.estado(id).store.get('c') as any;
  const soc = (id: string) => m.contas.estado(id).store.get('soc') as any;
  type C = { id: string; token: string; apelido: string };
  /** Conta que já pode trocar e enviar, com moedas ganhas, itens e fichas. */
  const conta = async (apelido: string, o: { moedas?: number; inventario?: string[]; fichas?: number; maior13?: boolean } = {}): Promise<C> => {
    const c = (await req('POST', '/online/conta', { apelido })).j as { id: string; token: string };
    await req('POST', '/online/social/idade', { maior13: o.maior13 ?? true }, c.token);
    Object.assign(rec(c.id), { xp: 5000, partidas: 5, criadoEm: T - 30 * DIA, moedas: o.moedas ?? 0, inventario: o.inventario ?? [], fichas: o.fichas ?? 2, email: `${apelido.toLowerCase()}@exemplo.com` });
    return { ...c, apelido };
  };
  /** Amizade dos dois lados, com `dias` de idade. */
  const amigos = (a: C, b: C, dias = 5) => {
    soc(a.id).amigos.push({ id: b.id, apelido: b.apelido, desde: T - dias * DIA });
    soc(b.id).amigos.push({ id: a.id, apelido: a.apelido, desde: T - dias * DIA });
  };
  const alarme = async () => trocas.obj<Trocas>('global').alarm();
  let k = 0;
  const idEnvio = () => `envio${String(++k).padStart(8, '0')}`;
  return { ...m, req, rec, soc, conta, amigos, alarme, trocas, idEnvio };
}

describe('trocas: rotas', () => {
  it('propor, ver e aceitar: os itens mudam de dono de uma vez e cada lado gasta 1 ficha', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_T', { inventario: [C1, C2, C3] });
    const bia = await s.conta('Bia_T', { inventario: [RARO] });
    s.amigos(ana, bia);
    const v = (await s.req('GET', '/online/trocas', undefined, ana.token)).j;
    expect(v).toMatchObject({ aberto: true, podeUsar: true, fichas: 2, regras: { proporcao: 3 }, amigos: [{ id: bia.id, apelido: 'Bia_T' }] });
    const amg = (await s.req('GET', `/online/trocas/amigo?id=${bia.id}`, undefined, ana.token)).j;
    expect(amg).toMatchObject({ podeTrocar: true, trocaveis: { [RARO]: 1 } });
    const p = await s.req('POST', '/online/trocas/propor', { para: bia.id, da: [C1, C2, C3], pede: [RARO] }, ana.token);
    expect(p).toMatchObject({ status: 200, j: { ok: true, proposta: { estado: 'aberta', minha: true }, fichas: 1, inventario: [] } });
    const id = p.j.proposta.id;
    expect((await s.req('GET', '/online/trocas', undefined, bia.token)).j.propostas).toEqual([expect.objectContaining({ id, deApelido: 'Ana_T', minha: false })]);
    expect((await s.req('POST', '/online/trocas/aceitar', { id }, ana.token)).j.codigo).toBe('proposta_indisponivel');
    const a = await s.req('POST', '/online/trocas/aceitar', { id }, bia.token);
    expect(a).toMatchObject({ status: 200, j: { ok: true, proposta: { estado: 'feita' }, fichas: 1 } });
    expect([...s.rec(bia.id).inventario].sort()).toEqual([C1, C2, C3].sort());
    expect(s.rec(ana.id).inventario).toEqual([RARO]);
    expect((await s.req('POST', '/online/trocas/aceitar', { id }, bia.token)).j.codigo).toBe('proposta_indisponivel');
    // o que chegou numa troca espera antes de sair de novo
    expect((await s.req('GET', '/online/trocas', undefined, ana.token)).j.trocaveis).toEqual({});
  });

  it('só entre amigos de alguns dias, lados equilibrados e o amigo precisa ter o item e ficha', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_Q', { inventario: [C1, C2, RARO] });
    const bia = await s.conta('Bia_Q', { inventario: [RARO, C3] });
    const caio = await s.conta('Caio_Q', { inventario: [RARO] });
    expect(await s.req('POST', '/online/trocas/propor', { para: bia.id, da: [RARO], pede: [RARO] }, ana.token)).toMatchObject({ status: 403, j: { codigo: 'nao_amigos' } });
    s.amigos(ana, bia, 1);
    expect((await s.req('POST', '/online/trocas/propor', { para: bia.id, da: [RARO], pede: [RARO] }, ana.token)).j.codigo).toBe('amizade_recente');
    s.amigos(ana, caio, 5);
    expect((await s.req('POST', '/online/trocas/propor', { para: caio.id, da: [C1, C2], pede: [RARO] }, ana.token)).j.codigo).toBe('troca_desequilibrada');
    expect((await s.req('POST', '/online/trocas/propor', { para: caio.id, da: [C1], pede: [C3] }, ana.token)).j.codigo).toBe('amigo_sem_item');
    s.rec(caio.id).fichas = 0;
    expect((await s.req('POST', '/online/trocas/propor', { para: caio.id, da: [RARO], pede: [RARO] }, ana.token)).j.codigo).toBe('amigo_sem_fichas');
    expect((await s.req('GET', `/online/trocas/amigo?id=${caio.id}`, undefined, ana.token)).j).toMatchObject({ podeTrocar: false, mensagem: expect.stringContaining('fichas') });
    s.rec(caio.id).fichas = 1;
    s.soc(caio.id).maior13 = false;
    const r = await s.req('POST', '/online/trocas/propor', { para: caio.id, da: [RARO], pede: [RARO] }, ana.token);
    expect(r.j.codigo).toBe('amigo_nao_pode');
    expect(r.j.erro).not.toContain('13'); // o motivo do amigo não aparece
    expect((await s.req('GET', `/online/trocas/amigo?id=${caio.id}`, undefined, ana.token)).j).toMatchObject({ podeTrocar: false, trocaveis: {} });
    // nada saiu da conta de Ana nessas tentativas
    expect(s.rec(ana.id)).toMatchObject({ fichas: 2, inventario: [C1, C2, RARO] });
    expect((await s.req('POST', '/online/trocas/propor', { para: ana.id, da: [RARO], pede: [RARO] }, ana.token)).j.codigo).toBe('proprio_usuario');
    expect((await s.req('POST', '/online/trocas/propor', { para: caio.id, da: 'x', pede: [RARO] }, ana.token)).status).toBe(400);
  });

  it('recusar e cancelar devolvem os itens e a ficha; propostas vencem sozinhas', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_R', { inventario: [C1, C2, RARO], fichas: 3 });
    const bia = await s.conta('Bia_R', { inventario: [C3, EPICO] });
    s.amigos(ana, bia);
    const x = (await s.req('POST', '/online/trocas/propor', { para: bia.id, da: [C1], pede: [C3] }, ana.token)).j.proposta.id;
    expect((await s.req('POST', '/online/trocas/propor', { para: bia.id, da: [C2], pede: [C3] }, ana.token)).j.codigo).toBe('proposta_aberta');
    expect((await s.req('POST', '/online/trocas/recusar', { id: x }, ana.token)).j.codigo).toBe('proposta_inexistente');
    expect(await s.req('POST', '/online/trocas/recusar', { id: x }, bia.token)).toMatchObject({ status: 200, j: { proposta: { estado: 'recusada' }, devolvido: true } });
    expect(s.rec(ana.id)).toMatchObject({ fichas: 3 });
    expect(s.rec(ana.id).inventario).toContain(C1);
    const y = (await s.req('POST', '/online/trocas/propor', { para: bia.id, da: [C2], pede: [C3] }, ana.token)).j.proposta.id;
    expect(await s.req('POST', '/online/trocas/cancelar', { id: y }, ana.token)).toMatchObject({ status: 200, j: { proposta: { estado: 'cancelada' }, fichas: 3 } });
    const z = (await s.req('POST', '/online/trocas/propor', { para: bia.id, da: [RARO, RARO, RARO].slice(0, 1), pede: [C3, C3, C3].slice(0, 1) }, ana.token));
    expect(z.j.codigo).toBe('troca_desequilibrada');
    const w = (await s.req('POST', '/online/trocas/propor', { para: bia.id, da: [C1], pede: [C3] }, ana.token)).j.proposta.id;
    expect(s.rec(ana.id).fichas).toBe(2);
    expect(s.trocas.estado('global').alarme).toBe(T + 24 * H);
    s.t.now = T + 24 * H;
    await s.alarme();
    expect(s.rec(ana.id)).toMatchObject({ fichas: 3 });
    expect((await s.req('GET', '/online/trocas', undefined, ana.token)).j.propostas.find((p: any) => p.id === w).estado).toBe('expirada');
    expect((await s.req('POST', '/online/trocas/aceitar', { id: w }, bia.token)).j.codigo).toBe('proposta_indisponivel');
    s.t.now += GUARDAR_MS + 1;
    await s.alarme();
    expect((await s.req('GET', '/online/trocas', undefined, ana.token)).j.propostas).toEqual([]);
  });

  it('duas respostas ao mesmo tempo: a troca acontece uma vez só', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_D', { inventario: [C1] });
    const bia = await s.conta('Bia_D', { inventario: [C2] });
    s.amigos(ana, bia);
    const id = (await s.req('POST', '/online/trocas/propor', { para: bia.id, da: [C1], pede: [C2] }, ana.token)).j.proposta.id;
    const rs = await Promise.all([1, 2, 3].map(() => s.req('POST', '/online/trocas/aceitar', { id }, bia.token)));
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
    expect(s.rec(bia.id)).toMatchObject({ inventario: [C1], fichas: 1 });
    expect(s.rec(ana.id)).toMatchObject({ inventario: [C2], fichas: 1 });
  });

  it('aceite que caiu no meio: o alarme pergunta à conta e termina ou devolve a proposta', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_F', { inventario: [C1] });
    const bia = await s.conta('Bia_F', { inventario: [C2] });
    s.amigos(ana, bia);
    const id = (await s.req('POST', '/online/trocas/propor', { para: bia.id, da: [C1], pede: [C2] }, ana.token)).j.proposta.id;
    const obj = s.trocas.obj<any>('global');
    Object.assign(obj.props.get(id), { estado: 'fechando', tentativa: 1, travaEm: T });
    s.t.now = T + TRAVA_MS;
    await s.alarme();
    expect(obj.props.get(id).estado).toBe('aberta');
    expect(s.rec(bia.id).inventario).toEqual([C2]);
    // o passo chegou na conta, mas a resposta se perdeu: o alarme fecha e entrega a quem propôs
    await s.contas.get(bia.id).fetch('https://conta/eco/troca/fechar', { method: 'POST', body: JSON.stringify({ op: `tp:${id}:2`, dar: [C2], receber: [C1], outro: ana.id, trocas: PADRAO.trocas, nivel: PADRAO.nivel, copias: PADRAO.copias }) });
    Object.assign(obj.props.get(id), { estado: 'fechando', tentativa: 2, travaEm: s.t.now });
    s.t.now += TRAVA_MS;
    await s.alarme();
    expect(obj.props.get(id)).toMatchObject({ estado: 'feita', entregue: true });
    expect(s.rec(ana.id).inventario).toEqual([C2]);
    expect(s.rec(bia.id).inventario).toEqual([C1]);
  });

  it('ADM bloqueia as trocas de uma conta; catálogo desliga; sem o Durable Object fecha', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_B', { inventario: [C1] });
    const bia = await s.conta('Bia_B', { inventario: [C2] });
    s.amigos(ana, bia);
    s.rec(ana.id).trocas = { ops: [], bloqueado: true };
    expect((await s.req('GET', '/online/trocas', undefined, ana.token)).j).toMatchObject({ podeUsar: false, motivo: 'trocas_bloqueadas' });
    expect((await s.req('POST', '/online/trocas/propor', { para: bia.id, da: [C1], pede: [C2] }, ana.token)).j.codigo).toBe('trocas_bloqueadas');
    await (s.env.KV as MemKV).put(CHAVE_ECONOMIA, JSON.stringify({ trocas: { ...TROCAS_PADRAO, ativa: false } }));
    expect((await s.req('GET', '/online/trocas', undefined, bia.token)).j).toMatchObject({ aberto: false, podeUsar: false, motivo: 'trocas_fechadas' });
    s.env.TROCAS = undefined;
    expect((await s.req('GET', '/online/trocas', undefined, bia.token)).status).toBe(503);
    expect((await s.req('GET', '/online/envio', undefined, bia.token)).status).toBe(503);
  });
});

describe('envio de moedas: rotas', () => {
  it('achar a pessoa, enviar e ver o comprovante: chega o valor menos a taxa', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_E', { moedas: 1000 });
    const bia = await s.conta('Bia_E', { moedas: 0 });
    const v = (await s.req('GET', '/online/envio', undefined, ana.token)).j;
    expect(v).toMatchObject({ aberto: true, podeUsar: true, disponivel: 1000, enviadoHoje: 0, regras: { taxaPct: 5, minimo: 10 }, frases: { presente: 'Presente' } });
    expect((await s.req('GET', '/online/envio/alvo?apelido=Bia_E', undefined, ana.token)).j).toMatchObject({ apelido: 'Bia_E', amigo: false, pode: true, nivel: expect.any(Number) });
    expect((await s.req('GET', '/online/envio/alvo?apelido=Ninguem_E', undefined, ana.token)).status).toBe(404);
    expect((await s.req('GET', '/online/envio/alvo?apelido=Ana_E', undefined, ana.token)).j.codigo).toBe('proprio_usuario');
    const id = s.idEnvio();
    const r = await s.req('POST', '/online/envio', { apelido: 'Bia_E', valor: 200, msg: 'presente', id }, ana.token);
    expect(r).toMatchObject({ status: 200, j: { ok: true, saldo: 800, taxa: 10, liquido: 190, envio: { enviado: true, apelido: 'Bia_E', valor: 200, liquido: 190, estado: 'feito' } } });
    expect(s.rec(bia.id).moedas).toBe(190);
    expect(s.rec(bia.id).historicoMoedas[0].motivo).toBe('envio:de:Ana_E:presente');
    // repetir o mesmo pedido não paga de novo
    expect((await s.req('POST', '/online/envio', { apelido: 'Bia_E', valor: 200, msg: 'presente', id }, ana.token)).j).toMatchObject({ ok: true, repetido: true });
    expect(s.rec(ana.id).moedas).toBe(800);
    expect((await s.req('GET', '/online/envio', undefined, bia.token)).j).toMatchObject({ recebidoHoje: 190, disponivel: 0, travadas: 190, envios: [{ enviado: false, apelido: 'Ana_E', liquido: 190 }] });
    expect((await s.req('GET', '/online/envio', undefined, ana.token)).j).toMatchObject({ enviadoHoje: 200, disponivel: 800 });
  });

  it('quem não pode receber (menor de 13): as moedas voltam e o motivo dele não aparece', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_M', { moedas: 500 });
    await s.conta('Kid_M', { moedas: 0, maior13: false });
    expect((await s.req('GET', '/online/envio/alvo?apelido=Kid_M', undefined, ana.token)).j).toMatchObject({ pode: false, mensagem: expect.not.stringContaining('13') });
    const r = await s.req('POST', '/online/envio', { apelido: 'Kid_M', valor: 100, msg: 'presente', id: s.idEnvio() }, ana.token);
    expect(r).toMatchObject({ status: 409, j: { codigo: 'destino_indisponivel' } });
    expect(r.j.erro).not.toContain('13');
    expect(s.rec(ana.id).moedas).toBe(500);
    expect((await s.req('GET', '/online/envio', undefined, ana.token)).j).toMatchObject({ enviadoHoje: 0, envios: [{ estado: 'estornado' }] });
    expect(s.rec(ana.id).historicoMoedas.map((h: any) => h.motivo)).toEqual(['envio:volta:Kid_M', 'envio:para:Kid_M']);
  });

  it('teto de recebimento: as moedas voltam para quem enviou', async () => {
    const s = await setup();
    const bia = await s.conta('Bia_X', { moedas: 0 });
    const envios = await Promise.all(['Ana_X', 'Caio_X', 'Duda_X'].map((n) => s.conta(n, { moedas: 500 })));
    for (const e of envios.slice(0, 2)) expect((await s.req('POST', '/online/envio', { apelido: 'Bia_X', valor: 500, msg: 'presente', id: s.idEnvio() }, e.token)).status).toBe(200);
    expect(s.rec(bia.id).moedas).toBe(950);
    const r = await s.req('POST', '/online/envio', { apelido: 'Bia_X', valor: 100, msg: 'obrigado', id: s.idEnvio() }, envios[2].token);
    expect(r.j.codigo).toBe('limite_recebimento');
    expect(s.rec(envios[2].id).moedas).toBe(500);
    expect(s.rec(bia.id).moedas).toBe(950);
  });

  it('só moedas ganhas, frases prontas, mínimo e moedas recebidas travadas', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_G', { moedas: 1000 });
    const bia = await s.conta('Bia_G', { moedas: 0 });
    await s.conta('Caio_G', { moedas: 0 });
    s.rec(ana.id).moedasPagas = 950;
    expect((await s.req('POST', '/online/envio', { apelido: 'Bia_G', valor: 100, msg: 'presente', id: s.idEnvio() }, ana.token)).j.codigo).toBe('so_moedas_ganhas');
    expect((await s.req('POST', '/online/envio', { apelido: 'Bia_G', valor: 5, msg: 'presente', id: s.idEnvio() }, ana.token)).j.codigo).toBe('valor_minimo');
    expect((await s.req('POST', '/online/envio', { apelido: 'Bia_G', valor: 20, msg: 'oi, me manda o pix', id: s.idEnvio() }, ana.token)).status).toBe(400);
    expect((await s.req('POST', '/online/envio', { apelido: 'Bia_G', valor: 20, msg: 'presente', id: 'curto' }, ana.token)).status).toBe(400);
    expect((await s.req('POST', '/online/envio', { apelido: 'Bia_G', valor: 50, msg: 'parabens', id: s.idEnvio() }, ana.token)).status).toBe(200);
    expect(s.rec(ana.id)).toMatchObject({ moedas: 950, moedasPagas: 950 });
    // quem recebeu não repassa na hora
    expect((await s.req('POST', '/online/envio', { apelido: 'Caio_G', valor: 20, msg: 'presente', id: s.idEnvio() }, bia.token)).j.codigo).toBe('moedas_travadas');
    s.t.now = T + 24 * H + 1;
    expect((await s.req('POST', '/online/envio', { apelido: 'Caio_G', valor: 20, msg: 'presente', id: s.idEnvio() }, bia.token)).status).toBe(200);
  });

  it('crédito que caiu no meio: o alarme termina o envio sem pagar duas vezes', async () => {
    const s = await setup();
    const ana = await s.conta('Ana_K', { moedas: 500 });
    const bia = await s.conta('Bia_K', { moedas: 0 });
    const id = s.idEnvio();
    expect((await s.req('POST', '/online/envio', { apelido: 'Bia_K', valor: 100, msg: 'troca', id }, ana.token)).status).toBe(200);
    const obj = s.trocas.obj<any>('global');
    // simula a resposta perdida: o crédito entrou, mas o registro ficou em "creditando"
    Object.assign(obj.envios.get(id), { estado: 'creditando', travaEm: T });
    s.t.now = T + TRAVA_MS + 1;
    await s.alarme();
    expect(obj.envios.get(id).estado).toBe('feito');
    expect(s.rec(bia.id).moedas).toBe(95);
    expect(s.rec(ana.id).moedas).toBe(400);
  });
});
