import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { repetirVisivel } from './intervalo';

// documento falso: só `hidden` e o evento de visibilidade
class Doc extends EventTarget { hidden = false; }
let doc: Doc;
beforeEach(() => { vi.useFakeTimers(); doc = new Doc(); vi.stubGlobal('document', doc); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const esconder = (h: boolean) => { doc.hidden = h; doc.dispatchEvent(new Event('visibilitychange')); };

describe('repetirVisivel', () => {
  it('na tela usa o intervalo curto; em segundo plano o longo', () => {
    const fn = vi.fn();
    const parar = repetirVisivel(fn, 10_000, 60_000);
    vi.advanceTimersByTime(30_000);
    expect(fn).toHaveBeenCalledTimes(3);
    esconder(true);
    vi.advanceTimersByTime(59_000);
    expect(fn).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(1000);
    expect(fn).toHaveBeenCalledTimes(4);
    parar();
    vi.advanceTimersByTime(600_000);
    expect(fn).toHaveBeenCalledTimes(4);
  });

  it('oculto = 0 pausa; ao voltar para a tela roda na hora', () => {
    const fn = vi.fn();
    const parar = repetirVisivel(fn, 10_000, 0);
    esconder(true);
    vi.advanceTimersByTime(600_000);
    expect(fn).not.toHaveBeenCalled();
    esconder(false);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000);
    expect(fn).toHaveBeenCalledTimes(2);
    parar();
  });
});
