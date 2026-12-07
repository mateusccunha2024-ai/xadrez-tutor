import { describe, expect, it } from 'vitest';
import { casasCitadas, cortesDigitacao, dividirCasas, escolherEstado, estadoDeExpressao, ESTADOS, intervaloDigitacao, tipoDaFala } from './mascotEstado';

describe('estado do mascote', () => {
  it('tem os 6 estados', () => {
    expect(ESTADOS).toEqual(['parado', 'falando', 'pensando', 'comemorando', 'preocupado', 'apontando']);
  });
  it('acerto e elogio comemoram; erro preocupa; pergunta e checagem pensam', () => {
    expect(escolherEstado({ tipo: 'acerto' })).toBe('comemorando');
    expect(escolherEstado({ tipo: 'elogio' })).toBe('comemorando');
    expect(escolherEstado({ tipo: 'erro' })).toBe('preocupado');
    expect(escolherEstado({ tipo: 'pergunta' })).toBe('pensando');
    expect(escolherEstado({ tipo: 'checagem' })).toBe('pensando');
  });
  it('dica aponta; explicação aponta se cita casas, senão fala enquanto digita e descansa depois', () => {
    expect(escolherEstado({ tipo: 'dica' })).toBe('apontando');
    expect(escolherEstado({ tipo: 'porque', temCasas: true })).toBe('apontando');
    expect(escolherEstado({ tipo: 'porque', digitando: true })).toBe('falando');
    expect(escolherEstado({ tipo: 'regra', digitando: false })).toBe('parado');
  });
  it('carregando vence tudo', () => {
    expect(escolherEstado({ thinking: true, tipo: 'acerto' })).toBe('pensando');
  });
  it('sem tipo: usa o humor antigo e depois o texto', () => {
    expect(escolherEstado({ mood: 'feliz' })).toBe('comemorando');
    expect(escolherEstado({ mood: 'alerta' })).toBe('preocupado');
    expect(escolherEstado({ mood: 'pensando' })).toBe('pensando');
    expect(escolherEstado({ mood: 'neutro' })).toBe('parado');
    expect(escolherEstado({ mood: 'neutro', digitando: true })).toBe('falando');
    expect(escolherEstado({ mood: 'neutro', texto: 'Isso mesmo! Bom olho.' })).toBe('comemorando');
    expect(escolherEstado({ mood: 'neutro', texto: 'Não foi esse. Tente de novo.' })).toBe('preocupado');
    expect(escolherEstado({ texto: 'Qual é o melhor lance?' })).toBe('pensando');
  });
  it('expressões antigas têm estado de repouso', () => {
    expect(estadoDeExpressao('neutro')).toBe('parado');
    expect(estadoDeExpressao('feliz')).toBe('parado');
    expect(estadoDeExpressao('alerta')).toBe('preocupado');
    expect(estadoDeExpressao('pensando')).toBe('pensando');
  });
  it('tipoDaFala só adivinha casos óbvios', () => {
    expect(tipoDaFala('Acertou! Muito bem.')).toBe('acerto');
    expect(tipoDaFala('Explicação comum.')).toBeUndefined();
  });
});

describe('casas citadas na fala', () => {
  it('acha casas soltas e destinos de lances, sem repetir', () => {
    expect(casasCitadas('Jogue e4 e depois e4 de novo. A torre em a2 está solta.')).toEqual(['e4', 'a2']);
    expect(casasCitadas('O melhor era Cf7+, atacando h8.')).toEqual(['f7', 'h8']);
    expect(casasCitadas('Nada por aqui.')).toEqual([]);
  });
  it('não confunde palavras com casas', () => {
    expect(casasCitadas('Cada dama vale 9 pontos. Abade3x.')).toEqual([]);
  });
  it('dividirCasas preserva o texto', () => {
    const t = 'Sua torre em a2 ataca e4!';
    const partes = dividirCasas(t);
    expect(partes.map((p) => p.texto).join('')).toBe(t);
    expect(partes.filter((p) => p.casa).map((p) => p.casa)).toEqual(['a2', 'e4']);
  });
});

describe('texto aparecendo aos poucos', () => {
  it('corta no fim de cada palavra e termina no texto inteiro', () => {
    const t = 'Olhe a torre.';
    const c = cortesDigitacao(t);
    expect(c).toEqual([4, 6, 13]);
    expect(c[c.length - 1]).toBe(t.length);
  });
  it('fala longa nunca passa de ~4 s', () => {
    expect(intervaloDigitacao(10)).toBe(48);
    expect(intervaloDigitacao(200) * 200).toBeLessThanOrEqual(4000);
    expect(intervaloDigitacao(0)).toBe(0);
  });
});
