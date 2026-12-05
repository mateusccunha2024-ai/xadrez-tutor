import { describe, expect, it } from 'vitest';
import {
  buildPanelScript, currentStep, decideInject, exitGuide, hashAction, isSafeSelector, nextStep, parsePanelAction,
  prevStep, startGuide,
} from './guide';
import { GUIDES } from '../../chesscom';
import { outcomeFor, sendToReview } from './review-handoff';

describe('decideInject', () => {
  it.each([
    'https://www.chess.com/login',
    'https://www.chess.com/login_and_go?returnUrl=%2Fhome',
    'https://www.chess.com/register',
    'https://www.chess.com/settings/password',
    'https://www.chess.com/settings/email',
    'https://www.chess.com/settings/security',
    'https://www.chess.com/game/live/123456',
    'https://www.chess.com/play/online',
    'https://www.chess.com/live#g=123456',
    'https://example.com/home',
    'http://www.chess.com/home',
    'not a url',
  ])('nunca injeta em %s', (u) => {
    expect(decideInject(u).inject).toBe(false);
  });
  it('partida ao vivo mostra o aviso de Fair Play, login mostra aviso de conta', () => {
    expect(decideInject('https://www.chess.com/game/live/123456')).toEqual({ inject: false, reason: 'blocked' });
    expect(decideInject('https://www.chess.com/login')).toEqual({ inject: false, reason: 'sensitive' });
  });
  it('partida/análise só com id confirmado como terminado pela API', () => {
    const ids = new Set(['777']);
    expect(decideInject('https://www.chess.com/game/live/777', ids).inject).toBe(true);
    expect(decideInject('https://www.chess.com/analysis/game/live/777', ids).inject).toBe(true);
    expect(decideInject('https://www.chess.com/game/live/888', ids).inject).toBe(false);
    expect(decideInject('https://www.chess.com/game/live/777')).toEqual({ inject: false, reason: 'blocked' });
    expect(decideInject('https://www.chess.com/login', new Set(['777'])).inject).toBe(false);
  });
  it('injeta em páginas seguras', () => {
    expect(decideInject('https://www.chess.com/home').inject).toBe(true);
    expect(decideInject('https://www.chess.com/games/archive').inject).toBe(true);
    expect(decideInject('https://www.chess.com/puzzles/problem').inject).toBe(true);
    expect(decideInject('https://www.chess.com/settings/board').inject).toBe(true);
  });
});

describe('máquina de estados do guia', () => {
  it('percorre todos os passos e termina', () => {
    const g = GUIDES[0];
    let s = startGuide(g.id);
    expect(currentStep(s)?.n).toBe(1);
    for (let i = 1; i < g.steps.length; i++) s = nextStep(s);
    expect(currentStep(s)?.n).toBe(g.steps.length);
    s = nextStep(s);
    expect(s?.status).toBe('done');
    expect(currentStep(s)).toBeNull();
  });
  it('voltar não passa do primeiro; sair zera; id inválido não inicia', () => {
    const s = startGuide(GUIDES[0].id);
    expect(prevStep(s)?.index).toBe(0);
    expect(exitGuide()).toBeNull();
    expect(startGuide('nao-existe')).toBeNull();
  });
  it('interpreta ações do painel', () => {
    expect(parsePanelAction({ xt: 1, action: 'next' })).toBe('next');
    expect(parsePanelAction({ xt: 1, action: 'x' })).toBeNull();
    expect(parsePanelAction('lixo')).toBeNull();
    expect(hashAction('https://www.chess.com/home#xt-exit')).toBe('exit');
    expect(hashAction('https://www.chess.com/home')).toBeNull();
  });
});

describe('script do painel', () => {
  it('é autocontido, sem rede nem leitura de cookies/campos', () => {
    const code = buildPanelScript({ text: 'Olá </script> "x"', highlightSelector: 'a[href*="/x"]' }, 2, 5, false);
    expect(code).not.toMatch(/fetch|XMLHttpRequest|cookie|localStorage|\.value|sendBeacon|WebSocket|<\/script>/);
    expect(code).toContain('Passo ');
  });
  it('rejeita seletor perigoso', () => {
    expect(isSafeSelector('a;alert(1)')).toBe(false);
    expect(isSafeSelector('[data-cy="review-button"]')).toBe(true);
  });
});

describe('envio para a análise', () => {
  it('grava {pgn,color,fonte,id}', () => {
    const mem: Record<string, string> = {};
    const g = { url: 'https://www.chess.com/game/live/777', pgn: '1. e4 e5', userColor: 'black', endTime: 0, white: { result: 'win' }, black: { result: 'resigned' } } as never;
    const h = sendToReview(g, 'mateus', { setItem: (k, v) => { mem[k] = v; } });
    expect(JSON.parse(mem['xt.review.pgn'])).toEqual({ pgn: '1. e4 e5', color: 'black', fonte: 'chesscom', id: '777', gameRef: { fonte: 'chesscom', id: '777', usuario: 'mateus', mes: '1970-01' } });
    expect(h.fonte).toBe('chesscom');
    expect(outcomeFor(g)).toBe('loss');
  });
});
