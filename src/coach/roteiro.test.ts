import { describe, expect, it } from 'vitest';
import { FEN, reviewOf } from './fixtures';
import { CHECAGENS, CoachDialog, FRASES, PORQUES, REGRAS, ROTEIRO, explainReview, temaDoReview, type CoachMessage, type Tema } from './index';
import { CHECAGEM_RAZAO, REGRA_RAZAO, gerarPorque, responderPorque } from '../screens/train/escolaPorque';
import { DICAS_ESCADA, textoDica } from '../screens/train/escolaDicas';

const LIMITE_PALAVRAS = 20;
const frases = (t: string): string[] => t.split(/(?<=[.!?])\s+/).filter(Boolean);
const palavras = (s: string): number => s.trim().split(/\s+/).length;
const PROIBIDAS = /\b(burro|burra|idiota|imbecil|besta|péssimo|horrível|ridículo|vergonha|incompetente|estúpid[oa]|lixo|nunca vai|desista)\b/i;

function todasFalasFixas(): string[] {
  return [
    ...Object.values(FRASES).flat(),
    ...Object.values(REGRAS),
    ...Object.values(PORQUES),
    ...Object.values(CHECAGENS),
    ...Object.values(REGRA_RAZAO),
    ...Object.values(CHECAGEM_RAZAO),
    ...DICAS_ESCADA,
  ];
}

describe('roteiro didático', () => {
  it('ordem fixa do roteiro', () => {
    expect(ROTEIRO).toEqual(['observar', 'perguntar', 'dica', 'porque', 'regra', 'checagem']);
  });

  it('falas fixas: frases curtas e nada humilhante', () => {
    for (const f of todasFalasFixas()) {
      expect(f.trim().length).toBeGreaterThan(0);
      expect(PROIBIDAS.test(f), f).toBe(false);
      for (const s of frases(f)) expect(palavras(s), s).toBeLessThanOrEqual(LIMITE_PALAVRAS);
    }
  });

  it('todo tema tem porquê, regra e mini-checagem', () => {
    const temas: Tema[] = ['mate', 'pendurada', 'garfo', 'cravada', 'captura', 'generico'];
    for (const t of temas) {
      expect(PORQUES[t].length).toBeGreaterThan(10);
      expect(REGRAS[t].length).toBeGreaterThan(10);
      expect(CHECAGENS[t]).toMatch(/\?$/);
    }
  });

  it('escada de dicas: 3 degraus, do leve ao claro', () => {
    expect(DICAS_ESCADA).toHaveLength(3);
    expect(textoDica(1)).toBe(DICAS_ESCADA[0]);
    expect(textoDica(2)).toBe(DICAS_ESCADA[1]);
    expect(textoDica(9)).toBe(DICAS_ESCADA[2]);
    expect(textoDica(0)).toBe(DICAS_ESCADA[0]);
  });

  it('"Por que esse lance?": toda razão tem porquê, regra e checagem; resposta repete a regra', () => {
    const q = gerarPorque('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'Nf3');
    expect(q.explicacao.length).toBeGreaterThan(10);
    expect(q.regra).toBeTruthy();
    expect(q.checagem).toBeTruthy();
    const certo = responderPorque(q, q.correta);
    expect(certo.texto).toContain(q.regra);
    const errada = q.opcoes.find((o) => o.id !== q.correta)!.id;
    expect(responderPorque(q, errada).texto).toContain(q.regra);
    for (const t of [certo.texto, responderPorque(q, errada).texto, q.pergunta]) {
      expect(PROIBIDAS.test(t)).toBe(false);
      for (const s of frases(t)) expect(palavras(s), s).toBeLessThanOrEqual(LIMITE_PALAVRAS);
    }
  });

  it('cada explicação de erro traz porquê, regra e mini-checagem, em ordem', async () => {
    const casos = [
      await reviewOf(FEN.pendurada, 'Ra2', 'Ra8+', { before: 0, after: 500 }),
      await reviewOf(FEN.garfo, 'Nd3', 'Nf7+', { before: 600, after: 50 }),
      await reviewOf(FEN.mate, 'Kd2', 'Ra8#', { before: 0, after: 0, mateBefore: 1 }),
    ];
    const temas = new Set<Tema>();
    for (const r of casos) {
      temas.add(temaDoReview(r));
      const msgs = explainReview(r, 2);
      const tipos = msgs.map((m) => m.tipo);
      expect(tipos[0]).toBe('erro');
      const ip = tipos.indexOf('porque');
      const ir = tipos.indexOf('regra');
      const ic = tipos.indexOf('checagem');
      expect(ip).toBeGreaterThan(0);
      expect(ir).toBe(ip + 1);
      expect(ic).toBe(ir + 1);
      expect(msgs[ir].fala).toMatch(/^(Para levar:|Guarde esta regra:|Regra de bolso:)/);
      expect(msgs[ic].fala).toMatch(/\?$/);
      for (const m of msgs) {
        expect(PROIBIDAS.test(m.fala), m.fala).toBe(false);
        for (const s of frases(m.fala)) expect(palavras(s), s).toBeLessThanOrEqual(LIMITE_PALAVRAS);
      }
    }
    expect([...temas].sort()).toEqual(['garfo', 'mate', 'pendurada']);
  });

  it('diálogo socrático segue observar → perguntar → dica → porquê+regra, e entrega a mini-checagem', async () => {
    const r = await reviewOf(FEN.pendurada, 'Ra2', 'Ra8+', { before: 0, after: 500 });
    const d = new CoachDialog(7);
    const q = d.start(r);
    expect(q.tipo).toBe('pergunta');
    expect(FRASES.observar.some((o) => q.fala.startsWith(o))).toBe(true);
    const errada = q.opcoes!.find((o) => !o.texto.includes('torre em a2'))!.id;
    const dica = d.answer(errada);
    expect(dica.tipo).toBe('dica');
    expect(dica.destaque?.length).toBeGreaterThan(0);
    const fim = d.answer(dica.opcoes!.find((o) => o.texto.includes('torre em a2'))!.id);
    expect(fim.tipo).toBe('acerto');
    expect(fim.fala).toMatch(/(Para levar:|Guarde esta regra:|Regra de bolso:)/);
    expect(fim.fala).not.toContain('Mini-checagem');
    expect(fim.checagem).toMatch(/^Mini-checagem:|^Para fixar:|^Teste rápido:/);
    const todas: CoachMessage[] = [q, dica, fim];
    for (const m of todas) {
      expect(PROIBIDAS.test(m.fala)).toBe(false);
      for (const s of frases(m.fala)) expect(palavras(s), s).toBeLessThanOrEqual(LIMITE_PALAVRAS);
    }
  });

  it('revelação sem acerto não é "erro": o professor só mostra a resposta', async () => {
    const r = await reviewOf(FEN.pendurada, 'Ra2', 'Ra8+', { before: 0, after: 500 });
    const d = new CoachDialog(2);
    d.start(r);
    d.next();
    expect(d.next().tipo).toBe('porque');
  });
});
