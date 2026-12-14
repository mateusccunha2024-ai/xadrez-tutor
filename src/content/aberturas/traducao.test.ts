import { describe, expect, it } from 'vitest';
import { nomeEm, varianteEm } from './traducao';

describe('nomes em português', () => {
  it('traduz família e variante, mantendo nomes próprios', () => {
    expect(nomeEm('Sicilian Defense: Najdorf Variation', 'pt')).toBe('Defesa Siciliana, Variante Najdorf');
    expect(nomeEm('French Defense: Winawer Variation', 'pt')).toBe('Defesa Francesa, Variante Winawer');
    expect(varianteEm('Ruy Lopez: Exchange Variation', 'pt')).toBe('Variante das Trocas');
    expect(varianteEm('X: Two Knights Defense, Main Line', 'pt')).toBe('Defesa dos Dois Cavalos, Linha principal');
  });
  it('sem tradução segura fica em inglês; EN é o original', () => {
    expect(varianteEm('X: Ultra-Delayed Exchange Variation', 'pt')).toBe('Ultra-Delayed Exchange Variation');
    expect(nomeEm('Sicilian Defense: Najdorf Variation', 'en')).toBe('Sicilian Defense: Najdorf Variation');
  });
});
