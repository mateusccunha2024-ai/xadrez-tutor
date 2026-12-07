import { describe, it, expect } from 'vitest';
import { faixaQuebra, diasParaContar, aoAbrir, primeiraVitoria, enviar, lerFila, somar, faixaVitoria, eventosDeOntem, definirLigado, reparou, K, MAX_DIAS_FILA, type Mem } from './metricas';
import { registerActivity, type HabitDays } from '../progress/habit';

function mem(): Mem & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}
const t = (y: number, mo: number, d: number, h = 10, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

describe('métricas anônimas', () => {
  it('conta ativo 1 vez por dia e abertura por sessão de 30 min', () => {
    const m = mem();
    aoAbrir(m, t(2026, 1, 5, 10));
    aoAbrir(m, t(2026, 1, 5, 10, 10)); // mesma sessão
    aoAbrir(m, t(2026, 1, 5, 11)); // nova sessão
    expect(lerFila(m)['2026-01-05']).toEqual({ ativo: 1, abertura: 2 });
    expect(m.getItem(K.instalado)).toBe('2026-01-05');
  });
  it('não guarda nenhum identificador', () => {
    const m = mem();
    aoAbrir(m, t(2026, 1, 5));
    for (const v of m.m.values()) expect(v).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/);
  });
  it('desligado não registra e apaga a fila', () => {
    const m = mem();
    aoAbrir(m, t(2026, 1, 5));
    definirLigado(m, false);
    aoAbrir(m, t(2026, 1, 6));
    expect(lerFila(m)).toEqual({});
  });
  it('primeira vitória conta uma vez, com a faixa de tempo', () => {
    const m = mem();
    aoAbrir(m, t(2026, 1, 5, 10));
    primeiraVitoria(m, t(2026, 1, 5, 10, 1) + 30_000); // 90 s
    primeiraVitoria(m, t(2026, 1, 5, 12));
    expect(lerFila(m)['2026-01-05'].vit_2m).toBe(1);
    expect(Object.keys(lerFila(m)['2026-01-05']).filter((k) => k.startsWith('vit_'))).toHaveLength(1);
  });
  it('faixas de vitória', () => {
    expect(faixaVitoria(10)).toBe('vit_1m');
    expect(faixaVitoria(299)).toBe('vit_5m');
    expect(faixaVitoria(4000)).toBe('vit_mais');
  });
  it('fila guarda no máximo 14 dias', () => {
    let f = {};
    for (let i = 1; i <= 20; i++) f = somar(f, `2026-01-${String(i).padStart(2, '0')}`, 'ativo');
    expect(Object.keys(f)).toHaveLength(MAX_DIAS_FILA);
    expect(Object.keys(f)[0]).toBe('2026-01-07');
  });
  it('eventos da sequência de ontem', () => {
    let h: HabitDays = {};
    h = registerActivity(h, new Date(2026, 0, 4, 12), 10, 1);
    expect(eventosDeOntem(h, new Date(2026, 0, 5, 9))).toEqual(['seq_mantida', 'meta']);
    // na dev a sequência segue a meta, com 1 congelamento por semana: 1 dia sem estudo é coberto, 2 quebram
    expect(eventosDeOntem(h, new Date(2026, 0, 6, 9))).toEqual(['seq_congelada']);
    expect(eventosDeOntem(h, new Date(2026, 0, 7, 9))).toEqual(['seq_quebrada', 'quebra_1']);
    expect(eventosDeOntem({}, new Date(2026, 0, 7, 9))).toEqual([]);
    expect(eventosDeOntem(h, new Date(2026, 0, 8, 9))).toEqual([]); // a quebra só conta uma vez
    // meta de hoje não salva ontem
    const h2 = registerActivity(registerActivity(h, new Date(2026, 0, 7, 12), 10, 1), new Date(2026, 0, 4, 12), 0, 0);
    expect(eventosDeOntem(h2, new Date(2026, 0, 7, 9))).toEqual(['seq_quebrada', 'quebra_1']);
  });
  it('conta eventos de ontem no dia de ontem, na primeira abertura', () => {
    const m = mem();
    const h = registerActivity({}, new Date(2026, 0, 4, 12), 10, 1);
    aoAbrir(m, t(2026, 1, 4), h); // instalou no dia 4
    aoAbrir(m, t(2026, 1, 5), h);
    aoAbrir(m, t(2026, 1, 5, 18), h);
    expect(lerFila(m)['2026-01-04']).toMatchObject({ seq_mantida: 1, meta: 1 });
    // instalou hoje (ex.: atualizou o app): dias antes da instalação não entram
    const m2 = mem();
    aoAbrir(m2, t(2026, 1, 5), h);
    expect(lerFila(m2)['2026-01-04']).toBeUndefined();
  });
  it('reparo vira evento', () => {
    const m = mem();
    reparou(m, t(2026, 1, 5));
    expect(lerFila(m)['2026-01-05']).toEqual({ seq_reparada: 1 });
  });
  it('envia e limpa só o que foi aceito', async () => {
    const m = mem();
    aoAbrir(m, t(2026, 1, 5));
    let corpo: unknown;
    const f = (async (_u: string, init: RequestInit) => {
      corpo = JSON.parse(String(init.body));
      reparou(m, t(2026, 1, 5)); // chega durante o envio
      return new Response(null, { status: 204 });
    }) as unknown as typeof fetch;
    expect(await enviar(m, 'https://srv', f)).toBe(true);
    expect(corpo).toEqual({ instalado: '2026-01-05', dias: { '2026-01-05': { ativo: 1, abertura: 1 } } });
    expect(lerFila(m)).toEqual({ '2026-01-05': { seq_reparada: 1 } });
  });
  it('falha de rede mantém a fila', async () => {
    const m = mem();
    aoAbrir(m, t(2026, 1, 5));
    const f = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect(await enviar(m, 'https://srv', f)).toBe(false);
    expect(lerFila(m)['2026-01-05'].ativo).toBe(1);
  });
  it('sem servidor não envia', async () => {
    expect(await enviar(mem(), '')).toBe(false);
  });
});

describe('faixa da sequência quebrada', () => {
  it('1–2, 3–6, 7–29 e 30+ dias', () => {
    expect([1, 2, 3, 6, 7, 29, 30, 400].map(faixaQuebra)).toEqual(['quebra_1', 'quebra_1', 'quebra_3', 'quebra_3', 'quebra_7', 'quebra_7', 'quebra_30', 'quebra_30']);
  });
});

describe('volta depois de pausa e dias antes da instalação', () => {
  it('conta cada dia desde a última abertura, nunca antes da instalação', () => {
    expect(diasParaContar(new Date(2026, 0, 10, 9), '2026-01-06', '2026-01-01')).toEqual(['2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09']);
    expect(diasParaContar(new Date(2026, 0, 10, 9), null, '2026-01-10')).toEqual([]);
    expect(diasParaContar(new Date(2026, 0, 10, 9), '2026-01-09', '2026-01-08')).toEqual(['2026-01-09']);
  });
  it('quem volta depois de 3 dias gera a quebra (uma vez) no dia certo', () => {
    const m = mem();
    const h = registerActivity({}, new Date(2026, 0, 4, 12), 10, 1);
    aoAbrir(m, t(2026, 1, 4), h);
    aoAbrir(m, t(2026, 1, 8), h);
    const f = lerFila(m);
    expect(f['2026-01-04']).toMatchObject({ seq_mantida: 1, meta: 1 });
    expect(f['2026-01-05']).toEqual({ seq_congelada: 1 });
    expect(f['2026-01-06']).toEqual({ seq_quebrada: 1, quebra_1: 1 });
    expect(f['2026-01-07']).toBeUndefined();
  });
  it('4xx do servidor descarta a fila (não trava); 5xx guarda para depois', async () => {
    const m = mem();
    aoAbrir(m, t(2026, 1, 5));
    expect(await enviar(m, 'https://x', (async () => new Response(null, { status: 500 })) as typeof fetch)).toBe(false);
    expect(Object.keys(lerFila(m))).toHaveLength(1);
    expect(await enviar(m, 'https://x', (async () => new Response(null, { status: 400 })) as typeof fetch)).toBe(false);
    expect(lerFila(m)).toEqual({});
  });
});
