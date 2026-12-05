import { describe, expect, it } from 'vitest';
import { isAssistanceAllowed } from './livegate';

const B = 'https://www.chess.com';
const allowed = [
  `${B}/`, `${B}`, `${B}/home`, 'https://chess.com/home',
  `${B}/analysis/game/live/123456789`, `${B}/analysis/game/daily/987654/?tab=review`,
  `${B}/lessons`, `${B}/lessons/openings`, `${B}/puzzles`, `${B}/puzzles/problem`, `${B}/puzzles/daily`,
  `${B}/settings`, `${B}/settings/board`, `${B}/member/hikaru`, `${B}/games/archive`, `${B}/games/archive/hikaru`,
];
const blocked = [
  `${B}/play`, `${B}/play/online`, `${B}/play/computer`, `${B}/game/live/123`, `${B}/game/daily/456`,
  `${B}/live`, `${B}/live/game/123`, `${B}/variants`, `${B}/tournaments`, `${B}/tournament/live/foo`,
  `${B}/arena/foo`, `${B}/puzzles/rush`, `${B}/puzzles/battle`, `${B}/puzzles/rush/survival`,
  `${B}/analysis`, `${B}/analysis/game/computer/1`, `${B}/analysis/game/live/abc`,
  `${B}/member/a/b`, `${B}/unknown-page`, `${B}/events/x`,
  'http://www.chess.com/home', 'https://evil.com/home', 'https://www.chess.com.evil.com/home',
  'https://user@www.chess.com/home', 'https://www.chess.com:8443/home', `${B}/lessons/%2e%2e/play`,
  `${B}//play`, 'not a url', '', 'javascript:alert(1)', 'https://lichess.org/',
];

describe('isAssistanceAllowed', () => {
  it.each(allowed)('permite %s', (u) => expect(isAssistanceAllowed(u)).toBe(true));
  it.each(blocked)('bloqueia %s', (u) => expect(isAssistanceAllowed(u)).toBe(false));
  it('tem pelo menos 25 casos', () => expect(allowed.length + blocked.length).toBeGreaterThanOrEqual(25));
  it('inProgress bloqueia até páginas seguras', () => {
    expect(isAssistanceAllowed(`${B}/home`, { inProgress: true })).toBe(false);
    expect(isAssistanceAllowed(`${B}/analysis/game/live/1`, { inProgress: true })).toBe(false);
  });
  it('/game/... só com gameOver explícito', () => {
    expect(isAssistanceAllowed(`${B}/game/live/123`, { gameOver: true })).toBe(true);
    expect(isAssistanceAllowed(`${B}/game/live/123`, { gameOver: false })).toBe(false);
    expect(isAssistanceAllowed(`${B}/game/daily/123`, {})).toBe(false);
    expect(isAssistanceAllowed(`${B}/game/live/123`, { gameOver: true, inProgress: true })).toBe(false);
  });
  it('gameOver não libera /play', () => expect(isAssistanceAllowed(`${B}/play`, { gameOver: true })).toBe(false));
});
