import { describe, expect, it } from 'vitest';
import { fraseFase, nomeBau, quando, textoPontos } from './torneio';

// sexta 18/12/2026, 12h em Brasília
const SEXTA = Date.UTC(2026, 11, 18, 15);

describe('torneio relâmpago: textos do app', () => {
  it('quando: hoje, amanhã ou o dia da semana com a data', () => {
    expect(quando('2026-12-18', SEXTA)).toBe('hoje');
    expect(quando('2026-12-19', SEXTA)).toBe('amanhã');
    expect(quando('2026-12-20', SEXTA)).toBe('domingo, 20/12');
  });

  it('frase da fase mostra o horário, nunca uma contagem regressiva', () => {
    expect(fraseFase('antes', '2026-12-19', SEXTA)).toBe('Próximo torneio: amanhã, das 16h às 17h.');
    expect(fraseFase('aberto', '2026-12-19', SEXTA)).toContain('até as 17h');
    expect(fraseFase('apurando', '2026-12-19', SEXTA)).toContain('17h20');
    for (const f of ['antes', 'aberto', 'apurando', 'final'] as const) expect(fraseFase(f, '2026-12-19', SEXTA)).not.toMatch(/faltam|\d+ ?min/i);
  });

  it('pontos e nomes dos baús', () => {
    expect(textoPontos(1)).toBe('1 ponto');
    expect(textoPontos(6)).toBe('6 pontos');
    expect(nomeBau('real')).toBe('Baú Real');
  });
});
