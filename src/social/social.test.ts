import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  duracaoTexto, erroAmigavel, fraseTexto, horaCurta, lerIdade, lerLimpos, limparLocal, linkConvite, mesclar, nomeConversa, normalizarCodigo,
  ordenarConversas, podeMudarIdade, resumoMsg, salvarIdade, textoValido, totalNaoLidas, visiveis,
} from './state';
import { dimensoesAlvo } from './media';
import { abrirConversa } from './chat';
import { Ligacao } from './call';
import { admin, social, SocialError } from './api';
import { MAX_TEXTO, SOCIAL_FRASES, type Mensagem, type MsgSocialCliente, type ResumoConversa } from './protocol';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k), clear: () => store.clear(),
});
const msg = (id: number, o: Partial<Mensagem> = {}): Mensagem => ({ id, de: 'u1', apelido: 'ana', tipo: 'texto', texto: 't' + id, em: id * 1000, ...o });
const conv = (o: Partial<ResumoConversa> = {}): ResumoConversa => ({
  id: 'c1', tipo: 'dm', membros: [{ id: 'u1', apelido: 'ana', admin: true }, { id: 'u2', apelido: 'beto', admin: false }], criador: 'u1',
  temporarias: 'off', restrita: false, fechada: false, naoLidas: 0, lidos: {}, ...o,
});

describe('social/idade', () => {
  it('guarda só o booleano', () => {
    const s = mem();
    expect(lerIdade(s)).toBeNull();
    salvarIdade(false, s); expect(lerIdade(s)).toBe(false);
    salvarIdade(true, s); expect(lerIdade(s)).toBe(true);
  });
  it('só muda para "sim" e com confirmação', () => {
    expect(podeMudarIdade(false, true)).toBe('confirmar');
    expect(podeMudarIdade(true, false)).toBe('negado');
    expect(podeMudarIdade(null, false)).toBe('ok');
  });
});

describe('social/mensagens', () => {
  it('mescla sem duplicar, em ordem, atualizando apagadas', () => {
    const r = mesclar([msg(1), msg(3)], [msg(2), msg(3, { apagada: true })]);
    expect(r.map((m) => m.id)).toEqual([1, 2, 3]);
    expect(r[2].apagada).toBe(true);
  });
  it('limpar chat é local e esconde só até o id', () => {
    const s = mem();
    limparLocal('c1', 2, s);
    expect(lerLimpos(s)).toEqual({ c1: 2 });
    expect(visiveis([msg(1), msg(2), msg(3)], 2).map((m) => m.id)).toEqual([3]);
  });
  it('resumos de cada tipo', () => {
    expect(resumoMsg()).toMatch(/Sem mensagens/);
    expect(resumoMsg(msg(1, { apagada: true }))).toBe('Mensagem apagada');
    expect(resumoMsg(msg(1, { tipo: 'frase', frase: 'oi', texto: undefined }))).toBe('Oi!');
    expect(resumoMsg(msg(1, { tipo: 'imagem' }))).toBe('Imagem');
    expect(resumoMsg(msg(1, { tipo: 'ligacao', ligacao: { video: false, dur: 0, perdida: true } }))).toBe('Ligação perdida');
    expect(fraseTexto('naoexiste')).toBe('');
    expect(SOCIAL_FRASES.length).toBeGreaterThan(5);
  });
  it('texto válido: não vazio e até 2000', () => {
    expect(textoValido('  ')).toBe(false);
    expect(textoValido('oi')).toBe(true);
    expect(textoValido('x'.repeat(MAX_TEXTO))).toBe(true);
    expect(textoValido('x'.repeat(MAX_TEXTO + 1))).toBe(false);
  });
});

describe('social/conversas e convite', () => {
  it('nome, ordem e não lidas', () => {
    expect(nomeConversa(conv(), 'u1')).toBe('beto');
    expect(nomeConversa(conv({ tipo: 'grupo', nome: 'Clube' }), 'u1')).toBe('Clube');
    const l = ordenarConversas([conv({ id: 'a', ultima: msg(1), naoLidas: 2 }), conv({ id: 'b', ultima: msg(5), naoLidas: 1 })]);
    expect(l.map((c) => c.id)).toEqual(['b', 'a']);
    expect(totalNaoLidas(l)).toBe(3);
  });
  it('link e código de amigo', () => {
    expect(linkConvite('https://app.test/x/#/play', '#ABC234')).toBe('https://app.test/x/#/amigos?amigo=%23ABC234');
    expect(normalizarCodigo(' #abc234 ')).toBe('#ABC234');
    expect(normalizarCodigo('Maria_1')).toBe('Maria_1');
    expect(normalizarCodigo('a!')).toBeNull();
  });
  it('formata hora e duração', () => {
    const agora = new Date(2025, 0, 10, 12).getTime();
    expect(horaCurta(new Date(2025, 0, 10, 9, 5).getTime(), agora)).toBe('09:05');
    expect(horaCurta(new Date(2025, 0, 9, 9, 5).getTime(), agora)).toBe('09/01 09:05');
    expect(duracaoTexto(65)).toBe('1:05');
  });
  it('erros amigáveis', () => {
    expect(erroAmigavel('menor_restrito', 'x')).toMatch(/menores de 13/);
    expect(erroAmigavel('desconhecido', 'padrão')).toBe('padrão');
  });
});

describe('social/media', () => {
  it('limita o lado maior a 1280 px mantendo a proporção', () => {
    expect(dimensoesAlvo(4000, 2000)).toEqual({ w: 1280, h: 640 });
    expect(dimensoesAlvo(800, 600)).toEqual({ w: 800, h: 600 });
    expect(dimensoesAlvo(600, 3000)).toEqual({ w: 256, h: 1280 });
  });
});

describe('social/api (fetch falso)', () => {
  afterEach(() => { vi.stubGlobal('fetch', undefined); localStorage.clear(); });
  const prepara = (resp: (url: string, init: RequestInit) => { status?: number; body: unknown }) => {
    localStorage.setItem('xt.online.url', 'https://s.test');
    localStorage.setItem('xt.online.conta', JSON.stringify({ id: 'u1', token: 'tok', apelido: 'ana', rating: 1500 }));
    const chamadas: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      chamadas.push({ url, init });
      const r = resp(url, init);
      return new Response(JSON.stringify(r.body), { status: r.status ?? 200, headers: { 'content-type': 'application/json' } });
    });
    return chamadas;
  };
  it('manda o token da conta online e usa a mesma base', async () => {
    const ch = prepara(() => ({ body: { maior13: null, amigos: [], recebidos: [], enviados: [] } }));
    await social.estado();
    expect(ch[0].url).toBe('https://s.test/online/social/estado');
    expect((ch[0].init.headers as Record<string, string>).authorization).toBe('Bearer tok');
  });
  it('erro do servidor vira SocialError com código', async () => {
    prepara(() => ({ status: 403, body: { erro: 'Menor.', codigo: 'menor_restrito' } }));
    await expect(social.enviarTexto('c1', 'oi')).rejects.toMatchObject({ status: 403, codigo: 'menor_restrito' });
    await expect(social.enviarTexto('c1', 'oi')).rejects.toBeInstanceOf(SocialError);
  });
  it('envia mídia com o tipo no caminho e a duração arredondada', async () => {
    const ch = prepara(() => ({ body: msg(9) }));
    await social.enviarMidia('c 1', 'audio', new Blob(['x'], { type: 'audio/webm' }), 12.6);
    expect(ch[0].url).toBe('https://s.test/online/social/conversa/c%201/midia?tipo=audio&dur=13');
  });
  it('moderação usa a senha como Bearer e não grava em disco', async () => {
    const ch = prepara(() => ({ body: { denuncias: [] } }));
    await admin.denuncias('segredo', 'abertas');
    expect((ch[0].init.headers as Record<string, string>).authorization).toBe('Bearer segredo');
    expect(ch[0].url).toContain('/online/admin/denuncias?estado=abertas');
    expect(JSON.stringify([...store.values()])).not.toContain('segredo');
  });
  it('sem conta, falha sem chamar a rede', async () => {
    localStorage.setItem('xt.online.url', 'https://s.test');
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    await expect(social.estado()).rejects.toMatchObject({ codigo: 'nao_autorizado' });
    expect(f).not.toHaveBeenCalled();
  });
});

describe('social/chat (WebSocket falso)', () => {
  it('abre na URL da conversa com o token, entrega mensagens e fecha', () => {
    localStorage.setItem('xt.online.url', 'https://s.test');
    const abertos: FakeWS[] = [];
    class FakeWS {
      readyState = 1; sent: string[] = [];
      onopen: (() => void) | null = null; onmessage: ((e: { data: string }) => void) | null = null; onclose: (() => void) | null = null;
      constructor(public url: string) { abertos.push(this); }
      send(s: string) { this.sent.push(s); }
      close() { this.readyState = 3; }
    }
    const recebidas: unknown[] = []; const estados: string[] = [];
    const c = abrirConversa('c1', 'tok', { onMsg: (m) => recebidas.push(m), onEstado: (s) => estados.push(s) }, FakeWS as unknown as typeof WebSocket);
    expect(abertos[0].url).toBe('wss://s.test/online/social/conversa/c1/ws?token=tok');
    abertos[0].onopen?.();
    abertos[0].onmessage?.({ data: JSON.stringify({ t: 'digitando', de: 'u2' }) });
    abertos[0].onmessage?.({ data: 'lixo' });
    c.enviar({ t: 'frase', frase: 'oi' });
    expect(recebidas).toEqual([{ t: 'digitando', de: 'u2' }]);
    expect(abertos[0].sent).toEqual([JSON.stringify({ t: 'frase', frase: 'oi' })]);
    c.fechar(); abertos[0].onclose?.();
    expect(estados).toEqual(['conectado']);
    localStorage.clear();
  });
});

describe('social/ligação', () => {
  it('chamar/recusar/desligar enviam a sinalização certa e atualizam o estado', async () => {
    const env: MsgSocialCliente[] = []; const st: string[] = [];
    const l = new Ligacao({ enviar: (m) => env.push(m), onEstado: (e) => st.push(e), onRemoto: () => {}, onLocal: () => {} });
    l.chamar(true);
    expect(env).toEqual([{ t: 'chamar', video: true }]);
    await l.tratar({ t: 'recusou', de: 'u2' });
    expect(st).toEqual(['chamando', 'fim']);
    l.receber(false);
    l.recusar();
    expect(env[1]).toEqual({ t: 'recusar' });
    expect(l.estado).toBe('fim');
  });
});

import { addPendente, lerPendentes, removerPendente } from './state';
describe('desafios pendentes', () => {
  it('guarda, expira e remove', () => {
    localStorage.clear();
    addPendente({ codigo: 'ABC', ritmo: '5+0', valendo: false, em: Date.now() });
    addPendente({ codigo: 'VELHO', ritmo: '5+0', valendo: false, em: Date.now() - 60 * 60_000 });
    expect(lerPendentes().map((d) => d.codigo)).toEqual(['ABC']);
    removerPendente('ABC');
    expect(lerPendentes()).toEqual([]);
  });
});
