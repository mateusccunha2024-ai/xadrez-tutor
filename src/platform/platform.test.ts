import { describe, expect, it } from 'vitest';
import { baseAvailability } from './billing';
import { serverEnabled } from './coach';
import { SERVER_URL } from './config';
import {
  BANDAS, chartPoints, dailyPuzzle, destsOf, estimateLevel, greeting, pickTestPuzzles, planHref, playRun, ratingSeries, startRun,
} from './logic';
import { minutesOn, parseBackup } from './snapshot';
import { SettingsStore, parseSettings, type KV } from './settings';
import { pickVoice } from './voice';
import { normalizePuzzle } from '../content/puzzles';

const memKV = (): KV & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

describe('config', () => {
  it('servidor vazio por padrão = premium desativado', () => {
    expect(SERVER_URL).toBe('');
    expect(serverEnabled()).toBe(false);
    expect(serverEnabled('https://x.workers.dev')).toBe(true);
  });
});

describe('settings lembrete', () => {
  it('padrão desligado 19:00 e saneia valores', () => {
    expect(parseSettings(null).lembrete).toEqual({ ativo: false, hora: 19, minuto: 0 });
    expect(parseSettings(JSON.stringify({ lembrete: { ativo: true, hora: 25, minuto: -1 } })).lembrete).toEqual({ ativo: true, hora: 19, minuto: 0 });
    expect(parseSettings(JSON.stringify({ lembrete: { ativo: 'x', hora: 7, minuto: 45 } })).lembrete).toEqual({ ativo: false, hora: 7, minuto: 45 });
    expect(parseSettings(JSON.stringify({ lembrete: 5 })).lembrete.hora).toBe(19);
  });
});

describe('settings', () => {
  it('gera installId válido e persiste', () => {
    const kv = memKV();
    const s = new SettingsStore(kv);
    expect(s.get().installId).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    s.update({ metaMin: 15, voz: true, onboarded: true });
    const again = new SettingsStore(kv);
    expect(again.get()).toMatchObject({ metaMin: 15, voz: true, onboarded: true, installId: s.get().installId });
  });
  it('sanitiza JSON ruim', () => {
    expect(parseSettings('{{')).toMatchObject({ onboarded: false, metaMin: 10 });
    expect(parseSettings('{"metaMin":7,"compra":{"x":1}}')).toMatchObject({ metaMin: 10, compra: null });
  });
  it('notifica assinantes', () => {
    const s = new SettingsStore(memKV());
    let n = 0;
    const off = s.subscribe(() => n++);
    s.update({ som: false });
    off();
    s.update({ som: true });
    expect(n).toBe(1);
  });
});

describe('settings opções do tabuleiro', () => {
  const campos = ['coordenadas', 'ultimoLance', 'lancesPossiveis'] as const;
  it('vêm ligadas por padrão e em dados antigos', () => {
    for (const c of campos) {
      expect(parseSettings(null)[c]).toBe(true);
      expect(parseSettings(JSON.stringify({ onboarded: true }))[c]).toBe(true);
    }
  });
  it('respeitam false e ignoram lixo', () => {
    for (const c of campos) {
      expect(parseSettings(JSON.stringify({ [c]: false }))[c]).toBe(false);
      expect(parseSettings(JSON.stringify({ [c]: 'nao' }))[c]).toBe(true);
      expect(parseSettings(JSON.stringify({ [c]: 0 }))[c]).toBe(true);
    }
  });
  it('persistem no aparelho', () => {
    const m = new Map<string, string>();
    const kv: KV = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
    new SettingsStore(kv).update({ coordenadas: false, ultimoLance: false, lancesPossiveis: false });
    const s = new SettingsStore(kv).get();
    expect([s.coordenadas, s.ultimoLance, s.lancesPossiveis]).toEqual([false, false, false]);
  });
});

describe('billing', () => {
  it('estados sem tocar na loja', () => {
    expect(baseAvailability(false, true)).toEqual({ kind: 'soon' });
    expect(baseAvailability(true, false)).toEqual({ kind: 'web' });
    expect(baseAvailability(true, true)).toBeNull();
  });
});

describe('voz', () => {
  it('prefere pt-BR, depois pt, e local', () => {
    const v = [
      { lang: 'en-US', name: 'a' },
      { lang: 'pt_PT', name: 'b' },
      { lang: 'pt-BR', name: 'c', localService: false },
      { lang: 'pt-BR', name: 'd', localService: true },
    ];
    expect(pickVoice(v)?.name).toBe('d');
    expect(pickVoice(v.slice(0, 2))?.name).toBe('b');
    expect(pickVoice([{ lang: 'en-US', name: 'x' }])).toBeNull();
  });
});

describe('saudação', () => {
  it('hora e sequência', () => {
    expect(greeting(8, 0).text).toMatch(/^Bom dia!/);
    expect(greeting(15, 3, 'Ana').text).toMatch(/^Boa tarde, Ana! 3 dias seguidos/);
    expect(greeting(21, 10).mood).toBe('feliz');
    expect(greeting(2, 0).text).toMatch(/^Boa noite/);
    expect(greeting(9, 0, 'Aluno').text).not.toMatch(/Aluno/);
  });
});

describe('planHref', () => {
  it('leva à tela certa', () => {
    expect(planHref({ tipo: 'revisao', titulo: '', minutos: 1, itens: [] })).toBe('#/train?aba=erros');
    expect(planHref({ tipo: 'puzzles', titulo: '', minutos: 1, tema: 'fork', puzzleIds: [] })).toBe('#/train?aba=puzzles&tema=fork');
    expect(planHref({ tipo: 'licao', titulo: '', minutos: 1, lessonId: 'm1-l1' })).toBe('#/train?aba=licoes&id=m1-l1');
    expect(planHref({ tipo: 'partida', titulo: '', minutos: 1, botNivel: 3, maxLances: 12 })).toBe('#/play?nivel=3');
  });
});

describe('desafio do dia', () => {
  const pool = Array.from({ length: 50 }, (_, i) => ({ id: `p${String(i).padStart(2, '0')}`, rating: 700 + i * 10 }));
  it('é fixo por data e muda entre datas', () => {
    expect(dailyPuzzle(pool, '2026-12-05')).toEqual(dailyPuzzle([...pool].reverse(), '2026-12-05'));
    const ids = new Set(['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'].map((d) => dailyPuzzle(pool, d)!.id));
    expect(ids.size).toBeGreaterThan(1);
  });
  it('lista vazia', () => expect(dailyPuzzle([], 'x')).toBeNull());
});

describe('rating', () => {
  it('série repete o Elo', () => {
    const s = ratingSeries(800, [
      { playedAt: 2, result: 0, opponentRating: 800 },
      { playedAt: 1, result: 1, opponentRating: 800 },
      { playedAt: 3, result: 1, opponentRating: 800, rated: false },
    ]);
    expect(s.map((x) => x.rating)).toEqual([800, 820, 799]);
  });
  it('sem partidas: um ponto', () => expect(ratingSeries(900, [])).toHaveLength(1));
  it('pontos ficam dentro da caixa', () => {
    const pts = chartPoints([{ t: 0, rating: 800 }, { t: 1, rating: 900 }, { t: 2, rating: 850 }], 320, 130, 10);
    for (const p of pts) { expect(p.x).toBeGreaterThanOrEqual(10); expect(p.x).toBeLessThanOrEqual(310); expect(p.y).toBeGreaterThanOrEqual(10); expect(p.y).toBeLessThanOrEqual(120); }
    expect(pts[1].y).toBeLessThan(pts[0].y);
  });
});

describe('teste de nível', () => {
  const mk = (rating: number, i: number) => normalizePuzzle({ id: `t${rating}-${i}`, fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', moves: 'f3e5 c6e5', rating, themes: 'fork' })!;
  it('um puzzle por faixa, do fácil ao difícil', () => {
    const pool = BANDAS.flatMap((b) => [mk(b - 50, 0), mk(b + 40, 1)]);
    const t = pickTestPuzzles(pool, () => 0.3);
    expect(t).toHaveLength(6);
    expect(t.map((p) => p.rating)).toEqual([...t.map((p) => p.rating)].sort((a, b) => a - b));
    expect(new Set(t.map((p) => p.id)).size).toBe(6);
  });
  it('estimativa cresce com os acertos e fica em 400..1800', () => {
    const r = (n: number) => BANDAS.map((b, i) => ({ rating: b, ok: i < n }));
    const est = [0, 1, 2, 3, 4, 5, 6].map((n) => estimateLevel(r(n)));
    for (let i = 1; i < est.length; i++) expect(est[i]).toBeGreaterThanOrEqual(est[i - 1]);
    expect(est[0]).toBe(400);
    expect(est[6]).toBeLessThanOrEqual(1800);
    expect(est[3]).toBeGreaterThan(est[1]);
    expect(estimateLevel([])).toBe(800);
  });
});

describe('puzzle run', () => {
  // posição: brancas dão mate em 1 com Dh5xf7 (Scholar's) — usamos puzzle simples de 2 lances do adversário primeiro
  const raw = { id: 'x1', fen: 'rnbqkbnr/pppp1ppp/8/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR b KQkq - 1 2', moves: 'b8c6 d1h5 g8f6 h5f7', rating: 600, themes: 'mateIn2' };
  const p = normalizePuzzle(raw)!;
  it('acerto avança e responde', () => {
    const st = startRun(p);
    expect(st.last).toEqual(['b8', 'c6']);
    const a = playRun(p, st, 'd1h5');
    expect(a.correct).toBe(true);
    expect(a.replyUci).toBe('g8f6');
    expect(a.state.step).toBe(2);
    const b = playRun(p, a.state, 'h5f7');
    expect(b.correct && b.state.done).toBe(true);
  });
  it('erro não muda o estado', () => {
    const st = startRun(p);
    const r = playRun(p, st, 'a2a3');
    expect(r.correct).toBe(false);
    expect(r.state).toBe(st);
  });
  it('dests', () => {
    expect(destsOf(startRun(p).fen).get('d1')).toContain('h5');
  });
});

describe('snapshot', () => {
  it('lê backup', () => {
    const bag = parseBackup(JSON.stringify({ version: 1, data: { daily: { '2026-12-05': { minutes: 7, exercises: 2 } }, lessons: { a: 1 } } }));
    expect(minutesOn(bag.daily, '2026-12-05')).toBe(7);
    expect(minutesOn(bag.daily, '2026-12-06')).toBe(0);
    expect(Object.keys(bag.lessons!)).toEqual(['a']);
    expect(parseBackup('xx')).toEqual({});
  });
});
