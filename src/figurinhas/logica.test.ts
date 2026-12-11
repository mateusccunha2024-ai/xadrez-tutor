import { describe, expect, it } from 'vitest';
import { guardarFigurinha,
  adicionar, base64ParaBytes, bytesParaBase64, ehImagem, idFigurinha, lerColecao, MAX_COLECAO, MAX_FIGURINHA_BYTES, recorteQuadrado, remover, salvarColecao,
  tipoPelosBytes, validarFigurinha, type Figurinha,
} from './logica';

const webp = (n = 40, x = 7) => new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, ...new Array(n).fill(x)]);
const png = (n = 40) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, ...new Array(n).fill(1)]);
const b64 = (b: Uint8Array) => bytesParaBase64(b);
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('recorte quadrado', () => {
  it('centraliza o maior quadrado', () => {
    expect(recorteQuadrado(400, 200)).toEqual({ sx: 100, sy: 0, lado: 200 });
    expect(recorteQuadrado(100, 301)).toEqual({ sx: 0, sy: 100, lado: 100 });
    expect(recorteQuadrado(256, 256)).toEqual({ sx: 0, sy: 0, lado: 256 });
  });
});

describe('validação pelos bytes', () => {
  it('só PNG e WebP, até 60 KB', () => {
    expect(tipoPelosBytes(webp())).toBe('image/webp');
    expect(tipoPelosBytes(png())).toBe('image/png');
    expect(tipoPelosBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(30).fill(0)]))).toBeNull();
    expect(ehImagem(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(ehImagem(new Uint8Array([1, 2, 3, 4, 5]))).toBe(false);
    expect(validarFigurinha(b64(webp()))).toBe('image/webp');
    expect(validarFigurinha(b64(webp(MAX_FIGURINHA_BYTES)))).toBeNull(); // passou do limite
    expect(validarFigurinha('!!!')).toBeNull();
    expect(validarFigurinha(42)).toBeNull();
    expect(validarFigurinha(b64(new Uint8Array(100).fill(9)))).toBeNull(); // não é imagem
  });
  it('base64 faz ida e volta', () => {
    const b = webp(1000);
    expect(base64ParaBytes(bytesParaBase64(b))).toEqual(b);
  });
});

describe('coleção local', () => {
  it('adiciona, recusa repetida/inválida, limita a 80 e remove', () => {
    let l: Figurinha[] = [];
    const r = adicionar(l, b64(webp(40, 1)), 1);
    expect(r.ok).toBe(true);
    if (r.ok) l = r.lista;
    expect(adicionar(l, b64(webp(40, 1)))).toEqual({ ok: false, motivo: 'repetida' });
    expect(adicionar(l, 'zzz')).toEqual({ ok: false, motivo: 'invalida' });
    for (let i = 2; l.length < MAX_COLECAO; i++) { const x = adicionar(l, b64(webp(40, i % 250 + 1).map((v, k) => (k === 20 ? i % 256 : v)).slice(0, 20 + (i % 7)))); if (x.ok) l = x.lista; }
    expect(l).toHaveLength(MAX_COLECAO);
    expect(adicionar(l, b64(png(77)))).toEqual({ ok: false, motivo: 'cheia' });
    expect(remover(l, l[0].id)).toHaveLength(MAX_COLECAO - 1);
  });
  it('guarda e lê do armazenamento; ignora lixo', () => {
    const s = mem();
    const r = adicionar([], b64(png()), 5);
    if (!r.ok) throw new Error('x');
    expect(salvarColecao(r.lista, s)).toBe(true);
    expect(lerColecao(s)).toEqual(r.lista);
    s.setItem('xt.figurinhas', '{lixo');
    expect(lerColecao(s)).toEqual([]);
    s.setItem('xt.figurinhas', JSON.stringify([{ id: 'a', b64: 'AAAA', mime: 'image/png', em: 1 }]));
    expect(lerColecao(s)).toEqual([]);
  });
  it('salvar devolve false se o armazenamento estourar', () => {
    expect(salvarColecao([], { setItem: () => { throw new Error('cota'); } })).toBe(false);
  });
  it('id é estável e muda com o conteúdo', () => {
    expect(idFigurinha('abc')).toBe(idFigurinha('abc'));
    expect(idFigurinha('abc')).not.toBe(idFigurinha('abd'));
  });
});

describe('figurinha animada e salvar a recebida', () => {
  it('GIF serve de figurinha e a recebida vai para a coleção (sem repetir)', () => {
    const gif = new Uint8Array(40); gif.set([...'GIF89a'].map((c) => c.charCodeAt(0)));
    const b64 = Buffer.from(gif).toString('base64');
    const mem = new Map<string, string>();
    const s = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(guardarFigurinha(b64, s)).toBe('');
    expect(lerColecao(s)[0].mime).toBe('image/gif');
    expect(guardarFigurinha(b64, s)).toMatch(/já tem/);
  });
});

import { juntarAudio, separarAudio } from './logica';
describe('figurinha com áudio', () => {
  const img = new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...Array(40).fill(7)]);
  const som = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, ...Array(30).fill(3)]);
  it('junta e separa sem perder bytes', () => {
    const j = juntarAudio(img, som)!;
    const s = separarAudio(j);
    expect([...s.img]).toEqual([...img]);
    expect([...s.audio!]).toEqual([...som]);
  });
  it('figurinha comum continua sem áudio; áudio grande demais é recusado', () => {
    expect(separarAudio(img).audio).toBeNull();
    expect(juntarAudio(img, new Uint8Array(61 * 1024))).toBeNull();
  });
});
