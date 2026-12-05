import { describe, expect, it } from 'vitest';
import { isBackup } from './backup';

describe('backup', () => {
  it('reconhece só arquivos de backup', () => {
    expect(isBackup(JSON.stringify({ version: 1, data: { games: [] } }))).toBe(true);
    expect(isBackup('{}')).toBe(false);
    expect(isBackup('não é json')).toBe(false);
  });
});
