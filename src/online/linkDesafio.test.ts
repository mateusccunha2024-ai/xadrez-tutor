import { describe, expect, it } from 'vitest';
import { codigoValido, intentDoApp, linkDoDesafio, resumoConvite, rotaDoLink, textoConvite, textoRitmo } from './linkDesafio';

describe('desafio por link', () => {
  it('link do site e rota do convite', () => {
    expect(linkDoDesafio('ABC234')).toBe('https://metchess.pages.dev/#/online?desafio=ABC234');
    expect(rotaDoLink('https://metchess.pages.dev/#/online?desafio=abc234')).toBe('#/online?desafio=ABC234');
    expect(rotaDoLink('metchess://desafio/ABC234')).toBe('#/online?desafio=ABC234');
  });

  it('rejeita código inválido e link de outro site', () => {
    expect(codigoValido('ABC10O')).toBeNull(); // 0, 1 e O não existem no código
    expect(rotaDoLink('metchess://desafio/<x>')).toBeNull();
    expect(rotaDoLink('https://outro.site/#/online?desafio=ABC234')).toBeNull();
    expect(rotaDoLink('https://metchess.pages.dev.golpe.com/#/online?desafio=ABC234')).toBeNull();
  });

  it('intent do Android volta para o site sem o app', () => {
    const i = intentDoApp('ABC234');
    expect(i).toMatch(/^intent:\/\/desafio\/ABC234#Intent;scheme=metchess;package=com\.cunhac\.xadreztutor;S\.browser_fallback_url=/);
    expect(i.endsWith(';end')).toBe(true);
  });

  it('textos', () => {
    expect(textoRitmo('10+0')).toBe('10 min');
    expect(textoRitmo('3+2')).toBe('3 min + 2 s por lance');
    expect(textoRitmo('1d')).toBe('1 dia por lance');
    expect(resumoConvite('5+0', true)).toBe('Partida de 5 min · valendo rating');
    expect(textoConvite('Ana', '10+0', false, 'ABC234')).toContain('https://metchess.pages.dev/#/online?desafio=ABC234');
  });
});
