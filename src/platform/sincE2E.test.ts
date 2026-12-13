// Ponta a ponta: duas "instalações" (localStorage e IndexedDB separados) contra o servidor local.
// Rodar: (cd server && npx wrangler dev --port 8799) e depois XT_E2E_URL=http://127.0.0.1:8799 npx vitest run src/platform/sincE2E.test.ts
import { describe, expect, it, vi } from 'vitest';
import { api } from '../online/api';
import { sincronizar, type Idb } from './contaProgresso';

const URL_E2E = process.env.XT_E2E_URL;

function mem(ini: Record<string, string> = {}) {
  const m = new Map(Object.entries(ini));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } } as unknown as Storage;
}
const idb = (games: Record<string, unknown>) => { const o = { v: JSON.stringify({ version: 1, data: { games } }), exportJson: async () => o.v, importJson: async (j: string) => { o.v = j; } }; return o as Idb & { v: string }; };

describe.skipIf(!URL_E2E)('progresso na conta, ponta a ponta', () => {
  it('aparelho A guarda, B entra com "Já tenho conta": tudo se junta nos dois', async () => {
    vi.stubGlobal('localStorage', mem({ 'xt.online.url': URL_E2E! }));
    const apelido = `e2e${Date.now().toString(36).slice(-6)}`;
    const senha = 'senha-e2e-123';
    const ca = await api.criarConta(apelido, senha, 'e2e@example.test');
    const A = mem({ 'xt.lessons': '["l1","l2"]', 'xt.jornada': '{"xp":500}', 'xt.settings': '{"tema":"verde","installId":"aaaaaaaaaaaaaaaa"}', 'xt.sync.ts': '{"xt.settings":100}' });
    const iA = idb({ g1: { id: 'g1', playedAt: 1, result: 1, opponentRating: 800 } });
    expect((await sincronizar(ca, { puxar: true }, A, iA)).enviado).toBe(true);

    const cb = await api.login(apelido, senha); // segundo aparelho
    const B = mem({ 'xt.lessons': '["l3"]', 'xt.jornada': '{"xp":200}', 'xt.settings': '{"tema":"azul","installId":"bbbbbbbbbbbbbbbb"}', 'xt.sync.ts': '{"xt.settings":200}' });
    const iB = idb({ g2: { id: 'g2', playedAt: 2, result: 0, opponentRating: 900 } });
    expect(await sincronizar(cb, { puxar: true }, B, iB)).toMatchObject({ contaTinha: true, mudouLocal: true, enviado: true });
    expect(JSON.parse(B.getItem('xt.lessons')!).sort()).toEqual(['l1', 'l2', 'l3']);
    expect(JSON.parse(B.getItem('xt.jornada')!)).toEqual({ xp: 500 });
    expect(JSON.parse(B.getItem('xt.settings')!)).toMatchObject({ tema: 'azul', installId: 'bbbbbbbbbbbbbbbb' });

    // A com versão velha (409 no servidor de verdade): junta em vez de apagar o de B
    A.setItem('xt.lessons', '["l1","l2","l4"]');
    expect((await sincronizar(ca, {}, A, iA)).enviado).toBe(true);
    expect(JSON.parse(A.getItem('xt.lessons')!).sort()).toEqual(['l1', 'l2', 'l3', 'l4']);
    expect(Object.keys(JSON.parse(iA.v).data.games).sort()).toEqual(['g1', 'g2']);

    const conta = JSON.parse((await api.progresso(cb.token)).dados!);
    expect(JSON.parse(conta['xt.lessons']).sort()).toEqual(['l1', 'l2', 'l3', 'l4']);
    expect(Object.keys(JSON.parse(conta['xt.idb']).data.games).sort()).toEqual(['g1', 'g2']);
    vi.unstubAllGlobals();
  }, 30_000);
});
