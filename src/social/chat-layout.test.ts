import { describe, expect, it } from 'vitest';
import { estaPertoDoFim } from './chat-layout';

describe('rolagem da conversa', () => {
  it('acompanha mensagens novas quando a pessoa está no fim', () => {
    expect(estaPertoDoFim({ scrollHeight: 1000, scrollTop: 800, clientHeight: 180 })).toBe(true);
    expect(estaPertoDoFim({ scrollHeight: 1000, scrollTop: 700, clientHeight: 180 })).toBe(true);
  });
  it('não tira a pessoa do histórico quando ela está lendo mensagens antigas', () => {
    expect(estaPertoDoFim({ scrollHeight: 1000, scrollTop: 400, clientHeight: 180 })).toBe(false);
  });
  it('permite configurar a margem de proximidade do fim', () => {
    expect(estaPertoDoFim({ scrollHeight: 1000, scrollTop: 700, clientHeight: 180 }, 100)).toBe(false);
  });
});
