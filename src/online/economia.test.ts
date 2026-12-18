import { describe, it, expect, vi } from 'vitest';
import { ApiError } from './api';
import { completa, enviarFila, normalizarCarteira, normalizarMissoes, normalizarPasse, motivoResgate, podeResgatar, POR_CHAMADA, progressoDe, resgatada, type Missoes, type MissaoServidor } from './economia';

const M: Missoes = { dia: 'd', semana: 's', diarias: [], semanais: [] };
const ok = (aplicado: number) => ({ ok: true, aplicado, missoes: M });

describe('enviarFila', () => {
  it('quebra em chamadas do tamanho aceito e esvazia a fila', async () => {
    const chamadas: [string, number][] = [];
    const r = await enviarFila([{ tipo: 'exercicio', n: 25, conta: 'a' }], async (t, n) => { chamadas.push([t, n]); return ok(n); });
    expect(chamadas.map((c) => c[1])).toEqual([10, 10, 5]);
    expect(r.fila).toEqual([]);
    expect(r.enviou).toBe(true);
    expect(r.missoes).toEqual(M);
  });
  it('intervalo mínimo (429) para e mantém o resto, sem erro', async () => {
    const f = vi.fn().mockRejectedValue(new ApiError(429, 'calma'));
    const r = await enviarFila([{ tipo: 'licao', n: 1, conta: 'a' }, { tipo: 'puzzle', n: 2, conta: 'a' }], f);
    expect(f).toHaveBeenCalledTimes(1);
    expect(r.fila).toEqual([{ tipo: 'licao', n: 1, conta: 'a' }, { tipo: 'puzzle', n: 2, conta: 'a' }]);
    expect(r.enviou).toBe(false);
    expect(r.falhou).toBe(false); // 429 não aumenta a espera: senão a fila de puzzles atrasava até 10 min
  });
  it('teto diário: avisa o tipo e tira o resto da fila', async () => {
    const r = await enviarFila([{ tipo: 'puzzle', n: 8, conta: 'a' }], async (_t, n) => ({ ok: true, aplicado: Math.min(n, 2) }));
    expect(r.limiteDia).toEqual(['puzzle']);
    expect(r.fila).toEqual([]);
  });
  it('401, 404 e 5xx mantêm a fila e marcam falha', async () => {
    for (const st of [401, 403, 404, 500, 503]) {
      const r = await enviarFila([{ tipo: 'licao', n: 1, conta: 'a' }], async () => { throw new ApiError(st, 'x'); });
      expect(r.fila).toHaveLength(1);
      expect(r.falhou).toBe(true);
    }
    for (const st of [400, 409, 422]) expect((await enviarFila([{ tipo: 'licao', n: 1, conta: 'a' }], async () => { throw new ApiError(st, 'x'); })).fila).toEqual([]);
  });
  it('sem conexão mantém a fila', async () => {
    const r = await enviarFila([{ tipo: 'prova', n: 1, conta: 'a' }], async () => { throw new ApiError(0, 'Sem conexão'); });
    expect(r.fila).toEqual([{ tipo: 'prova', n: 1, conta: 'a' }]);
  });
  it('recusa definitiva descarta só o item e segue para o próximo', async () => {
    const f = vi.fn().mockRejectedValueOnce(new ApiError(400, 'tipo')).mockResolvedValueOnce(ok(1));
    const r = await enviarFila([{ tipo: 'licao', n: 2, conta: 'a' }, { tipo: 'puzzle', n: 1, conta: 'a' }], f);
    expect(r.fila).toEqual([]);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('limite do dia (aplicado menor) descarta o excedente', async () => {
    const f = vi.fn().mockResolvedValue(ok(0));
    const r = await enviarFila([{ tipo: 'exercicio', n: 30, conta: 'a' }], f);
    expect(f).toHaveBeenCalledTimes(1);
    expect(r.fila).toEqual([]);
    const g = vi.fn().mockResolvedValue({ ok: false, aplicado: 0 });
    expect((await enviarFila([{ tipo: 'licao', n: 3, conta: 'a' }], g)).fila).toEqual([]);
  });
  it('fila vazia não chama nada', async () => {
    const f = vi.fn();
    expect((await enviarFila([], f)).enviou).toBe(false);
    expect(f).not.toHaveBeenCalled();
    expect(POR_CHAMADA.prova).toBe(1);
  });
});

describe('missões', () => {
  const base: MissaoServidor = { id: 'a', texto: 't', meta: 5, evento: 'exercicio', progresso: 0, resgatada: false, pronta: false, recompensa: { moedas: 10, xp: 10 } };
  it('progresso limitado à meta e resgate só quando completa', () => {
    expect(progressoDe({ ...base, progresso: 9 })).toBe(5);
    expect(progressoDe({ ...base, progresso: 2 })).toBe(2);
    expect(progressoDe(base)).toBe(0);
    expect(completa({ ...base, progresso: 5 })).toBe(true);
    expect(podeResgatar({ ...base, progresso: 5 })).toBe(true);
    expect(podeResgatar({ ...base, progresso: 5, resgatada: true })).toBe(false);
    expect(resgatada({ ...base, resgatada: true })).toBe(true);
    expect(podeResgatar({ ...base, progresso: 1 })).toBe(false);
  });
  it('motivo do erro 409', () => {
    expect(motivoResgate(new ApiError(409, 'Essa missão já foi resgatada.'))).toBe('ja_resgatada');
    expect(motivoResgate(new ApiError(409, 'A missão ainda não foi concluída.'))).toBe('incompleta');
    expect(motivoResgate(new ApiError(500, 'x'))).toBe('erro');
    expect(motivoResgate(new Error('x'))).toBe('erro');
  });
});

describe('validação da carteira', () => {
  it('campos ausentes viram valores seguros e meta 0 é descartada', () => {
    expect(normalizarCarteira(null)).toBeNull();
    const c = normalizarCarteira({ moedas: 'x', missoes: { diarias: [{ id: 'a', texto: 't', meta: 0, progresso: 1 }, { id: 'b', texto: 't', meta: 4, progresso: 9, recompensa: { moedas: 5, xp: 2 } }, null], semanais: 3 }, bau: { abertoHoje: true } })!;
    expect(c.moedas).toBe(0);
    expect(c.missoes.diarias).toHaveLength(1);
    expect(c.missoes.diarias[0]).toMatchObject({ id: 'b', progresso: 4, resgatada: false });
    expect(c.missoes.semanais).toEqual([]);
    expect(c.nivel.nivel).toBe(1);
    expect(c.bau?.abertoHoje).toBe(true);
    expect(normalizarMissoes(undefined).diarias).toEqual([]);
  });
});

describe('normalizarPasse', () => {
  const base = {
    semana: '2026-12-14', fimEm: '2026-12-21T03:00:00.000Z', xp: 250, xpPorDegrau: 100, total: 20, degrau: 2, paraColetar: 1, itemSemana: 'x',
    degraus: [{ n: 1, premios: [{ tipo: 'gold', qtd: 30 }], alcancado: true, coletado: true }, { n: 2, premios: [{ tipo: 'bau', bau: 'madeira' }, { tipo: 'bau', bau: 'ouro' }], alcancado: true, coletado: false }],
    xpPartidasHoje: 40, tetoPartidasDia: 400, xpEvento: { partida: 20, vitoria: 15, bot: 10, botv: 10 }, entregues: null,
    nivel: 3, proximoBauNivel: { nivel: 4, bau: 'madeira' }, bausNivel: [{ nivel: 3, bau: 'madeira', em: 1 }, { nivel: 'x', bau: 'madeira' }],
  };
  it('aceita a trilha do servidor e tira prêmios desconhecidos', () => {
    const p = normalizarPasse(base)!;
    expect(p.total).toBe(2);
    expect(p.degraus[1].premios).toEqual([{ tipo: 'bau', bau: 'madeira' }]);
    expect(p.bausNivel).toHaveLength(1);
    expect(normalizarCarteira({ moedas: 0, passe: base })?.passe?.degrau).toBe(2);
  });
  it('servidor antigo ou trilha quebrada: null', () => {
    expect(normalizarPasse(undefined)).toBeNull();
    expect(normalizarPasse({ semana: 's', fimEm: 'f', degraus: [] })).toBeNull();
    expect(normalizarCarteira({ moedas: 0 })?.passe).toBeNull();
  });
});
