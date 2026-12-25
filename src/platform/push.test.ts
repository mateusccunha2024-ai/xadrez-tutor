import { describe, expect, it } from 'vitest';
import { aoTocar, ativarCom, desativarCom, devePerguntar, lerEstado, rotaDaNotificacao, salvarEstado, type PushApi } from './push';

function mem() { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; }
function fake(perm: string, depois: string, modo: 'token' | 'erro' | 'mudo' = 'token') {
  const ls: Record<string, (x: any) => void> = {};
  const api: PushApi = {
    checkPermissions: async () => ({ receive: perm }),
    requestPermissions: async () => ({ receive: depois }),
    register: async () => { setTimeout(() => { if (modo === 'token') ls.registration?.({ value: 'TOKEN-ABC' }); if (modo === 'erro') ls.registrationError?.({ error: 'x' }); }, 0); },
    addListener: async (ev, cb) => { ls[ev] = cb; return { remove: async () => {} }; },
  };
  return api;
}
const srv = () => { const c: string[] = []; let conta = 'conta-A'; return { c, contaId: () => conta, trocarConta: (id: string) => { conta = id; }, registrar: async (t: string) => void c.push('+' + t), remover: async (t: string) => void c.push('-' + t) }; };

describe('permissão de push', () => {
  it('permite: registra e envia o token ao servidor', async () => {
    const s = mem(), sv = srv();
    expect(await ativarCom(fake('prompt', 'granted'), sv, s)).toBe('ativo');
    expect(sv.c).toEqual(['+TOKEN-ABC']);
    expect(lerEstado(s)).toMatchObject({ ativo: true, token: 'TOKEN-ABC', contaId: 'conta-A' });
  });
  it('reassocia o mesmo token à conta B depois da troca de conta', async () => {
    const s = mem(), sv = srv();
    expect(await ativarCom(fake('granted', 'granted'), sv, s)).toBe('ativo');
    expect(lerEstado(s).contaId).toBe('conta-A');
    sv.trocarConta('conta-B');
    expect(await ativarCom(fake('granted', 'granted'), sv, s)).toBe('ativo');
    expect(sv.c).toEqual(['+TOKEN-ABC', '+TOKEN-ABC']);
    expect(lerEstado(s).contaId).toBe('conta-B');
  });
  it('aguarda o bridge instalar os listeners antes de registrar no FCM', async () => {
    const listeners: Record<string, (x: any) => void> = {};
    const api: PushApi = {
      checkPermissions: async () => ({ receive: 'granted' }),
      requestPermissions: async () => ({ receive: 'granted' }),
      addListener: async (ev, cb) => {
        await new Promise((resolve) => setTimeout(resolve, 15));
        listeners[ev] = cb;
        return { remove: async () => {} };
      },
      register: async () => { listeners.registration?.({ value: 'TOKEN-DELAYED' }); },
    };
    const s = mem(), sv = srv();
    expect(await ativarCom(api, sv, s, 100)).toBe('ativo');
    expect(sv.c).toEqual(['+TOKEN-DELAYED']);
    expect(lerEstado(s)).toMatchObject({ ativo: true, token: 'TOKEN-DELAYED' });
  });
  it('negado: não registra', async () => {
    const s = mem(), sv = srv();
    expect(await ativarCom(fake('prompt', 'denied'), sv, s)).toBe('negado');
    expect(sv.c).toEqual([]);
    expect(lerEstado(s).ativo).toBe(false);
  });
  it('sem google-services (registrationError) ou sem resposta: indisponível, sem quebrar, e esconde o pedido', async () => {
    for (const modo of ['erro', 'mudo'] as const) {
      const s = mem();
      expect(await ativarCom(fake('granted', 'granted', modo), srv(), s, 50)).toBe('indisponivel');
      expect(devePerguntar(true, true, lerEstado(s))).toBe(false);
    }
  });
  it('desligar remove o token do servidor', async () => {
    const s = mem(), sv = srv();
    salvarEstado({ ativo: true, token: 'T1' }, s);
    await desativarCom(sv, s);
    expect(sv.c).toEqual(['-T1']);
    expect(lerEstado(s)).toMatchObject({ ativo: false, token: undefined, desligou: true });
  });
  it('pergunta só uma vez, só no nativo e com conta', () => {
    expect(devePerguntar(true, true, { perguntou: false, ativo: false })).toBe(true);
    expect(devePerguntar(true, true, { perguntou: true, ativo: false })).toBe(false);
    expect(devePerguntar(false, true, { perguntou: false, ativo: false })).toBe(false);
    expect(devePerguntar(true, false, { perguntou: false, ativo: false })).toBe(false);
  });
});

describe('toque na notificação', () => {
  const conv = 'a'.repeat(24);
  it('rotas', () => {
    expect(rotaDaNotificacao({ tipo: 'msg', conversa: conv })).toBe(`#/amigos?c=${conv}`);
    expect(rotaDaNotificacao({ tipo: 'pedido' })).toBe('#/amigos');
    expect(rotaDaNotificacao({ tipo: 'lance' })).toBe('#/leilao?aba=lances');
    expect(rotaDaNotificacao({ tipo: 'duelo' })).toBe('#/amigos?aba=duelos');
    expect(rotaDaNotificacao({ tipo: 'msg', conversa: '../x' })).toBe('#/amigos');
    expect(rotaDaNotificacao(undefined)).toBe('#/amigos');
  });
  it('desafio abre a conversa e emite o pop-up', () => {
    const nav: string[] = [], ev: any[] = [];
    aoTocar({ tipo: 'desafio', conversa: conv, codigo: 'ABC123', ritmo: '5+0', valendo: '1', apelido: 'Ana' }, (h) => nav.push(h), (n, d) => ev.push([n, d]));
    expect(nav).toEqual([`#/amigos?c=${conv}`]);
    expect(ev[0][1]).toEqual({ codigo: 'ABC123', ritmo: '5+0', valendo: true, apelido: 'Ana' });
  });
});

describe('push "sua vez" (partida diária)', () => {
  it('abre a partida ao tocar', () => {
    const navs: string[] = []; const evs: Array<[string, unknown]> = [];
    aoTocar({ tipo: 'vez', jogoId: '0123456789abcdef', ritmo: '2d' }, (h) => navs.push(h), (n, d) => evs.push([n, d]));
    expect(navs).toEqual(['#/online']);
    expect(evs).toEqual([['xt-push-vez', { jogoId: '0123456789abcdef', ritmo: '2d' }]]);
  });
  it('ignora id estranho', () => {
    const evs: unknown[] = [];
    aoTocar({ tipo: 'vez', jogoId: '../x' }, () => {}, (n) => evs.push(n));
    expect(evs).toEqual([]);
  });
});
