import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../online/economia', () => ({ sincronizarFila: vi.fn() }));
vi.mock('../online/api', () => ({ lerConta: vi.fn(), onlineConfigurado: vi.fn() }));
import { sincronizarFila } from '../online/economia';
import { lerConta, onlineConfigurado } from '../online/api';
import {
  _esperaAtual, creditarXpServidor, emAtividade, escutarFimAtividade, escutarJornada, gravarXpServidor, lerJornada, lerXpServidor, marcarAtividade, marcarVisto, missoesPermitidas, registrarAcao, sincronizar,
} from './jornadaServico';
import { JORNADA_KEY } from './jornada';

const mockSync = vi.mocked(sincronizarFila);
const conta = (id: string | null) => vi.mocked(lerConta).mockReturnValue(id ? ({ id, token: `${id}.s`, apelido: 'x', rating: 0 }) : null);
const D = new Date(2026, 0, 5, 10);

beforeEach(() => {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  mockSync.mockReset();
  vi.mocked(onlineConfigurado).mockReturnValue(true);
  conta('c1');
});

describe('jornadaServico', () => {
  it('registrarAcao grava, emite e enfileira com a conta', () => {
    const vistos: number[] = [];
    const off = escutarJornada((e) => vistos.push(e.xp));
    const r = registrarAcao('licao', true, D);
    off();
    registrarAcao('licao', true, D);
    expect(vistos).toEqual([r.xp]);
    expect(lerJornada().xp).toBe(r.xp * 2);
    expect(lerJornada().fila.find((i) => i.tipo === 'licao')).toMatchObject({ n: 2, conta: 'c1' });
  });
  it('ouvinte com erro não derruba', () => {
    const off = escutarJornada(() => { throw new Error('x'); });
    expect(() => registrarAcao('puzzle', true)).not.toThrow();
    off();
  });
  it('sincronizar desconta só o que foi enviado', async () => {
    registrarAcao('exercicio', true, D);
    registrarAcao('exercicio', true, D);
    const missoes = { dia: 'd', semana: 's', diarias: [], semanais: [] };
    mockSync.mockImplementation(async (fila) => ({ fila: fila.filter((i) => i.tipo === 'exercicio').map((i) => ({ ...i, n: 1 })), missoes, enviou: true, falhou: false }));
    expect(await sincronizar()).toBe(missoes);
    expect(lerJornada().fila).toEqual([{ tipo: 'exercicio', n: 1, conta: 'c1' }]);
  });
  it('sem conta não envia nem consulta a rede', async () => {
    conta(null);
    registrarAcao('licao', true, D);
    expect(await sincronizar()).toBeNull();
    expect(mockSync).not.toHaveBeenCalled();
  });
  it('troca de conta descarta a fila da outra', async () => {
    registrarAcao('licao', true, D);
    conta('c2');
    expect(await sincronizar()).toBeNull();
    expect(mockSync).not.toHaveBeenCalled();
    expect(lerJornada().fila).toEqual([]);
  });
  it('falha dobra a espera; sucesso zera', async () => {
    registrarAcao('prova', true, D);
    mockSync.mockResolvedValueOnce({ fila: [{ tipo: 'prova', n: 1, conta: 'c1' }], missoes: null, enviou: false, falhou: true });
    await sincronizar();
    expect(_esperaAtual()).toBe(24_000);
    mockSync.mockRejectedValueOnce(new Error('boom'));
    expect(await sincronizar()).toBeNull();
    expect(_esperaAtual()).toBe(48_000);
    mockSync.mockResolvedValueOnce({ fila: [], missoes: null, enviou: true, falhou: false });
    await sincronizar();
    expect(_esperaAtual()).toBe(12_000);
    expect(lerJornada().fila.find((i) => i.tipo === 'prova')).toBeUndefined();
  });
  it('xp do servidor pertence à conta', () => {
    expect(lerXpServidor()).toBe(0);
    gravarXpServidor(120.9);
    expect(lerXpServidor()).toBe(120);
    conta('c2');
    expect(lerXpServidor()).toBe(0);
    conta(null);
    expect(lerXpServidor()).toBe(0);
  });
  it('creditarXpServidor detecta subida e emite', () => {
    const got: (number | null)[] = [];
    const off = escutarJornada((e) => got.push(e.subiu?.para ?? null));
    expect(creditarXpServidor(10, 10)).toBeNull();
    const s = creditarXpServidor(300, 290);
    off();
    expect(s?.para).toBeGreaterThanOrEqual(3);
    expect(got).toEqual([null, s!.para]);
  });
  it('atividade em andamento e fim', () => {
    let fim = 0;
    const off = escutarFimAtividade(() => fim++);
    marcarAtividade(true); marcarAtividade(true);
    expect(emAtividade()).toBe(true);
    marcarAtividade(false);
    expect(fim).toBe(0);
    marcarAtividade(false);
    expect(fim).toBe(1);
    expect(emAtividade()).toBe(false);
    off();
  });
  it('marcarVisto e missoesPermitidas', () => {
    marcarVisto(3);
    expect(lerJornada().nivelVisto).toBe(3);
    expect(missoesPermitidas()).toBe(true);
    localStorage.setItem(JORNADA_KEY, 'lixo');
    expect(lerJornada().xp).toBe(0);
  });
});
