import { describe, it, expect } from 'vitest';
import { Progress, MemoryStore, type Collection } from './index';

const DAY = 86400000;
let clock = new Date(2026, 0, 5, 12);
const mk = (store = new MemoryStore()) => new Progress(store, { now: () => clock, newId: (() => { let i = 0; return () => `id${i++}`; })() });

describe('Progress', () => {
  it('getProfile cria perfil padrão e persiste', async () => {
    const store = new MemoryStore();
    const p = mk(store);
    const a = await p.getProfile();
    expect(a.ratingEstimado).toBe(800);
    expect((await mk(store).getProfile()).id).toBe(a.id);
  });
  it('setNivelInicial define rating inicial', async () => {
    const p = mk();
    const pr = await p.setNivelInicial(1200, 'Léo');
    expect(pr).toMatchObject({ nivelInicial: 1200, ratingEstimado: 1200, nome: 'Léo' });
  });
  it('saveGameSummary guarda e atualiza rating', async () => {
    const p = mk();
    await p.setNivelInicial(1000);
    await p.saveGameSummary({ result: 1, opponentRating: 1000, color: 'w', moves: 30 });
    expect((await p.getProfile()).ratingEstimado).toBe(1020);
    expect((await p.listGames())).toHaveLength(1);
  });
  it('addMistake -> dueTraining -> recordTrainingResult', async () => {
    clock = new Date(2026, 0, 5, 12);
    const p = mk();
    const item = await p.addMistake({ fen: 'f', bestMove: 'e2e4', theme: 'garfo' });
    expect(await p.dueTraining()).toHaveLength(1);
    await p.recordTrainingResult(item.id, true);
    expect(await p.dueTraining()).toHaveLength(0);
    clock = new Date(clock.getTime() + 2 * DAY);
    expect(await p.dueTraining()).toHaveLength(1);
    await p.recordTrainingResult(item.id, false);
    expect((await p.weakestThemes(1))).toEqual(['garfo']);
  });
  it('recordTrainingResult com id desconhecido falha', async () => {
    await expect(mk().recordTrainingResult('nope', true)).rejects.toThrow();
  });
  it('registerActivity e streak', async () => {
    clock = new Date(2026, 0, 5, 12);
    const p = mk();
    await p.registerActivity(clock, 15);
    expect(await p.streak(clock)).toBe(1);
    expect((await p.sequencia(clock)).metaHoje).toBe(true);
    // a meta não decide mais a sequência: só o "dia completo"
    await p.setDailyGoal({ minutes: 30, exercises: 0 });
    expect(await p.streak(clock)).toBe(1);
    expect((await p.sequencia(clock)).metaHoje).toBe(false);
  });
  it('reparo da sequência pela fachada', async () => {
    const p = mk();
    for (let d = 1; d <= 3; d++) await p.registerActivity(new Date(2026, 0, d, 12), 0, 1);
    const hoje = new Date(2026, 0, 5, 12); // dia 4 perdido
    expect(await p.repararSequencia(hoje)).toBe(false);
    await p.registerActivity(hoje, 3, 6, 6);
    expect(await p.repararSequencia(hoje)).toBe(true);
    expect(await p.streak(hoje)).toBe(4);
    const backup = JSON.parse(await p.exportJson()) as { data: { daily: Record<string, { reparado?: boolean }> } };
    expect(backup.data.daily['2026-01-04'].reparado).toBe(true);
    await p.importJson(JSON.stringify(backup));
  });
  it('export/import round-trip', async () => {
    clock = new Date(2026, 0, 5, 12);
    const a = mk();
    await a.setNivelInicial(1100, 'Zé');
    await a.addMistake({ fen: 'f', bestMove: 'e2e4', theme: 'mate' });
    await a.registerActivity(clock, 20);
    const json = await a.exportJson();
    const b = mk();
    await b.importJson(json);
    expect((await b.getProfile()).nome).toBe('Zé');
    expect(await b.dueTraining()).toHaveLength(1);
    expect(await b.streak(clock)).toBe(1);
    expect(await b.weakestThemes(1)).toEqual(['mate']);
  });
  it('importJson valida e não destrói dados em caso de erro', async () => {
    const p = mk();
    await p.setNivelInicial(900, 'Keep');
    await expect(p.importJson('not json')).rejects.toThrow();
    await expect(p.importJson('{"version":99,"data":{}}')).rejects.toThrow();
    await expect(p.importJson('{"version":1}')).rejects.toThrow();
    expect((await p.getProfile()).nome).toBe('Keep');
  });

  it('importJson recusa valores inválidos antes de tocar em qualquer coisa', async () => {
    const p = mk();
    await p.setNivelInicial(900, 'Keep');
    const bad = (data: unknown) => JSON.stringify({ version: 1, exportedAt: 0, data });
    await expect(p.importJson(bad({ profile: { me: { nome: 'X' } }, games: { g1: 5 } }))).rejects.toThrow();
    await expect(p.importJson(bad({ mistakes: { m: { id: 'm', fen: 'f' } } }))).rejects.toThrow();
    await expect(p.importJson(bad({ daily: { '2026-01-01': { minutes: 'x', exercises: 0 } } }))).rejects.toThrow();
    await expect(p.importJson(bad({ profile: { me: [] } }))).rejects.toThrow();
    expect((await p.getProfile()).nome).toBe('Keep');
  });
  it('importJson restaura o estado anterior se falhar no meio', async () => {
    class Flaky extends MemoryStore {
      puts = 0;
      armed = false;
      async put<T>(c: Collection, key: string, value: T): Promise<void> {
        if (this.armed && ++this.puts === 2) {
          this.armed = false;
          throw new Error('disco cheio');
        }
        return super.put(c, key, value);
      }
    }
    const store = new Flaky();
    const a = mk();
    await a.setNivelInicial(1100, 'Zé');
    await a.addMistake({ fen: 'x', bestMove: 'e2e4', theme: 'pin' });
    const json = await a.exportJson();
    const p = mk(store);
    await p.setNivelInicial(900, 'Keep');
    await p.addMistake({ fen: 'f', bestMove: 'e2e4', theme: 'mate' });
    const before = await p.exportJson();
    store.armed = true;
    await expect(p.importJson(json)).rejects.toThrow('disco cheio');
    const after = JSON.parse(await p.exportJson());
    expect(after.data).toEqual(JSON.parse(before).data);
  });
  it('saveGameSummary é idempotente por id', async () => {
    const p = mk();
    await p.setNivelInicial(1000);
    const g = { id: 'g1', result: 1 as const, opponentRating: 1000, color: 'w' as const };
    await p.saveGameSummary(g);
    await p.saveGameSummary(g);
    expect((await p.getProfile()).ratingEstimado).toBe(1020);
    expect(await p.listGames()).toHaveLength(1);
  });
  it('operações concorrentes não perdem atualização', async () => {
    clock = new Date(2026, 0, 5, 12);
    const store = new MemoryStore();
    const p = mk(store);
    await Promise.all([p.registerActivity(clock, 5), p.registerActivity(clock, 5), p.registerActivity(clock, 5)]);
    expect((await store.get<{ minutes: number }>('daily', '2026-01-05'))?.minutes).toBe(15);
    await Promise.all([
      p.addMistake({ fen: 'a', bestMove: 'e2e4', theme: 'garfo' }),
      p.addMistake({ fen: 'b', bestMove: 'd2d4', theme: 'garfo' }),
    ]);
    expect((await store.get<{ erros: number }>('puzzleStats', 'garfo'))?.erros).toBeCloseTo(2);
    await Promise.all([p.getProfile(), p.getProfile()]);
    expect(await store.entries('profile')).toHaveLength(1);
  });
});
