import { describe, expect, it, vi } from 'vitest';
import { challengeShareText, shareText, SHARE_LINK } from './share';

const d = new Date(2026, 11, 5);

describe('challengeShareText', () => {
  it('de primeira', () => {
    const t = challengeShareText({ marks: ['ok', 'ok'], streak: 4, date: d });
    expect(t).toBe(`Xadrez Tutor · Desafio de 05/12\n♟ Resolvi de primeira! 🟩🟩\nSequência: 4 dias 🔥\nTreine também: ${SHARE_LINK}`);
  });
  it('com dica e com erro', () => {
    expect(challengeShareText({ marks: ['ok', 'hint'], streak: 1, date: d })).toContain('Resolvi com uma dica 🟩🟨');
    const t = challengeShareText({ marks: ['fail', 'fail'], streak: 0, date: d });
    expect(t).toContain('Não resolvi dessa vez 🟥🟥');
    expect(t).not.toContain('Sequência');
  });
  it('singular e sem spoiler', () => {
    expect(challengeShareText({ marks: ['ok'], streak: 1, date: d })).toContain('1 dia 🔥');
    expect(challengeShareText({ marks: ['ok'], streak: 1, date: d }).replace(SHARE_LINK, '')).not.toMatch(/\b[a-h][1-8]\b/);
  });
});

describe('shareText', () => {
  it('usa share', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    expect(await shareText('x', { share })).toBe('shared');
  });
  it('cancelamento não copia', async () => {
    const writeText = vi.fn();
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    expect(await shareText('x', { share, writeText })).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });
  it('copia sem share', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await shareText('x', { writeText })).toBe('copied');
  });
  it('falha de share cai na cópia; tudo falha = failed', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await shareText('x', { share: () => Promise.reject(new Error('n')), writeText })).toBe('copied');
    expect(await shareText('x', { writeText: () => Promise.reject(new Error('n')) })).toBe('failed');
    expect(await shareText('x', {})).toBe('failed');
  });
});
