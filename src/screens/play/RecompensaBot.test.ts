import { describe, expect, it } from 'vitest';
import { textoRecompensa } from './RecompensaBot';
import type { RespVitoriaBot } from '../../online/economia';

const base: RespVitoriaBot = { faixa: 'avancado', moedas: 15, bau: null, vitoriasHoje: 1, porDia: 10, limiteDia: false, saldo: 15, moedasGanhas: 15, baus: { madeira: 0, prata: 0, real: 0, mestre: 0 } } as unknown as RespVitoriaBot;

describe('textoRecompensa', () => {
  it('moedas e baú', () => {
    expect(textoRecompensa({ ...base, bau: 'prata' })).toBe('Vitória contra um bot Avançado: você ganhou 15 moedas e 1 Baú de Prata. O baú está na sua Coleção.');
    expect(textoRecompensa(base)).toBe('Vitória contra um bot Avançado: você ganhou 15 moedas.');
  });
  it('teto do dia e nada ganho', () => {
    expect(textoRecompensa({ ...base, moedas: 0, limiteDia: true })).toContain('10 recompensas');
    expect(textoRecompensa({ ...base, moedas: 0 })).toBeNull();
  });
});
