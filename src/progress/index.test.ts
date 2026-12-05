import { describe, it, expect } from 'vitest';
import { Progress, MemoryStore } from './index';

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
    await p.setDailyGoal({ minutes: 30, exercises: 0 });
    expect(await p.streak(clock)).toBe(0);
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
});
