import { describe, expect, it } from 'vitest';
import { POSES, poseDoEstado } from './HansSvg';
import { ESTADOS } from './mascotEstado';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

describe('Clever Hans cinema', () => {
  it('todo estado cai numa pose existente', () => {
    for (const e of ESTADOS) expect(POSES).toContain(poseDoEstado(e));
    expect(poseDoEstado('parado')).toBe('neutro');
    expect(poseDoEstado('comemorando')).toBe('feliz');
  });
  it('cada pose tem os arquivos 320 e 640', () => {
    for (const p of POSES) for (const lado of [320, 640]) {
      expect(existsSync(fileURLToPath(new URL(`../../public/brand/cine/hans-${p}-${lado}.webp`, import.meta.url)))).toBe(true);
    }
  });
});

describe('tabuleiros com textura cinema', async () => {
  const { BOARDS, COM_FOTO, boardCss } = await import('./boards');
  it('cada id com foto existe e tem arquivo', () => {
    for (const id of COM_FOTO) {
      expect(BOARDS.some((b) => b.id === id)).toBe(true);
      expect(existsSync(fileURLToPath(new URL(`../../public/boards/${id}.webp`, import.meta.url)))).toBe(true);
      expect(boardCss(id)).toContain(`boards/${id}.webp`);
    }
  });
});
