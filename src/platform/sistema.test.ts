import { describe, expect, it } from 'vitest';
import { lerEstadoNotif } from './sistema';

describe('estado das notificações (Android)', () => {
  it('ligadas = sim', () => expect(lerEstadoNotif({ ligadas: true, permissao: 'granted' })).toBe('sim'));
  it('ainda dá para mostrar o pedido do Android', () => {
    expect(lerEstadoNotif({ ligadas: false, permissao: 'prompt' })).toBe('perguntar');
    expect(lerEstadoNotif({ ligadas: false, permissao: 'prompt-with-rationale' })).toBe('perguntar');
  });
  it('negada de vez ou desligada nos ajustes: só pelos ajustes', () => {
    expect(lerEstadoNotif({ ligadas: false, permissao: 'denied' })).toBe('nao');
    expect(lerEstadoNotif({ ligadas: false, permissao: 'granted' })).toBe('nao');
  });
});

import { avisosFechadoPreferido } from './sistema';
describe('avisos com o app fechado', () => {
  it('ligado por padrão; desliga só se o usuário pedir', () => {
    expect(avisosFechadoPreferido({ getItem: () => null })).toBe(true);
    expect(avisosFechadoPreferido({ getItem: () => '0' })).toBe(false);
  });
});
