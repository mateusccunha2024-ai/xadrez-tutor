import { describe, expect, it } from 'vitest';
import { addChat, lerChat, textoErroJogo, type MsgChat } from './chatJogo';

const mem = () => { const d: Record<string, string> = {}; return { getItem: (k: string) => d[k] ?? null, setItem: (k: string, v: string) => { d[k] = v; } }; };

describe('chat da partida', () => {
  it('guarda por partida e limita a 60 mensagens', () => {
    const s = mem();
    let l: MsgChat[] = [];
    for (let i = 0; i < 70; i++) l = addChat(l, { quem: 'Ana', meu: i % 2 === 0, texto: `m${i}`, ts: i }, 'j1', s);
    expect(l).toHaveLength(60);
    expect(l[0].texto).toBe('m10');
    expect(lerChat('j1', s)).toEqual(l);
    expect(lerChat('j2', s)).toEqual([]);
  });
  it('figurinha fica só na memória (não vai para o armazenamento da sessão)', () => {
    const s = mem();
    const l = addChat([], { quem: 'Ana', meu: false, texto: 'Figurinha', ts: 1, img: 'data:image/webp;base64,AAAA' }, 'j1', s);
    expect(l[0].img).toBeDefined();
    expect(lerChat('j1', s)[0].img).toBeUndefined();
    expect(textoErroJogo('so_amigos')).toMatch(/amigos/);
  });
  it('ignora lixo salvo e traduz erros', () => {
    const s = mem();
    s.setItem('xt.chat.jogo.j1', '{"x":1}');
    expect(lerChat('j1', s)).toEqual([]);
    expect(textoErroJogo('so_frases')).toMatch(/Chat indisponível/);
    expect(textoErroJogo('outro')).toBe('outro');
  });
});
