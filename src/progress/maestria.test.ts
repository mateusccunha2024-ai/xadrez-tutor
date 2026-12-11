import { describe, expect, it } from 'vitest';
import { maestria, seloGanho, textoMeta } from './maestria';

describe('maestria por trilha', () => {
  it('sem lições feitas: meta é o Bronze (metade)', () => {
    const m = maestria([0, 0, 0, 0, 0]);
    expect(m.selo).toBe('nenhum');
    expect(m.proximo).toEqual({ selo: 'bronze', faltam: 3 });
    expect(m.pct).toBe(0);
    expect(textoMeta(m)).toBe('Faltam 3 lições para o selo Bronze');
  });
  it('bronze com metade, prata com todas, ouro com todas em 3 estrelas', () => {
    expect(maestria([1, 2, 3, 0, 0]).selo).toBe('bronze');
    expect(maestria([1, 2, 3, 1, 1]).selo).toBe('prata');
    expect(maestria([3, 3, 3, 3, 3]).selo).toBe('ouro');
  });
  it('mostra quanto falta e o progresso até o próximo selo', () => {
    const b = maestria([1, 1, 1, 1, 0, 0]);
    expect(b.proximo).toEqual({ selo: 'prata', faltam: 2 });
    expect(b.pct).toBe(33);
    expect(textoMeta(maestria([1, 1, 1, 1, 0]))).toBe('Falta 1 lição para o selo Prata');
    const p = maestria([3, 3, 1, 2, 3]);
    expect(p.proximo).toEqual({ selo: 'ouro', faltam: 2 });
    expect(p.pct).toBe(60);
    expect(textoMeta(p)).toBe('Faltam 2 lições com 3 estrelas para o Ouro');
    const o = maestria([3, 3]);
    expect(o.selo).toBe('ouro');
    expect(o.proximo).toEqual({ selo: 'diamante', faltam: 2 });
    expect(textoMeta(o)).toBe('Ouro! Faltam 2 lições no modo desafio para o Diamante');
    const d = maestria([3, 3], [true, true]);
    expect(d.selo).toBe('diamante');
    expect(d.proximo).toBeNull();
    expect(d.pct).toBe(100);
    expect(textoMeta(d)).toBe('Selo Diamante: trilha dominada!');
    expect(maestria([3, 2], [true, true]).selo).toBe('prata');
  });
  it('trilha vazia não quebra', () => {
    const v = maestria([]);
    expect(v).toMatchObject({ selo: 'nenhum', total: 0, proximo: null });
    expect(textoMeta(v)).toBe('');
  });
  it('seloGanho só quando sobe', () => {
    expect(seloGanho(maestria([0, 0]), maestria([1, 0]))).toBe('bronze');
    expect(seloGanho(maestria([1, 0]), maestria([1, 1]))).toBe('prata');
    expect(seloGanho(maestria([1, 1]), maestria([3, 3]))).toBe('ouro');
    expect(seloGanho(maestria([1, 1]), maestria([2, 1]))).toBeNull();
    expect(seloGanho(maestria([3, 3]), maestria([3, 3]))).toBeNull();
    expect(seloGanho(maestria([3, 3], [true, false]), maestria([3, 3], [true, true]))).toBe('diamante');
  });
});

describe('marco para compartilhar (P7)', () => {
  it('fala do selo e da trilha, sem dados pessoais', async () => {
    const { textoMarco } = await import('./maestria');
    expect(textoMarco('Ouro', 'Gambitos')).toBe('Ganhei o selo Ouro na trilha Gambitos da Escola do Metchess! ♟️');
  });
});
