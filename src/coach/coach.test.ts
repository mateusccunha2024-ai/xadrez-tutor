import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { hangingPieces, materialBalance, mateThreat, pins, forks, type MoveReview } from '../analysis';
import { MemoryStore, Progress } from '../progress';
import { FEN, reviewOf } from './fixtures';
import {
  COACH_NAME,
  CoachDialog,
  FRASES,
  OfflineCoach,
  explainFact,
  explainPosition,
  explainReview,
  planLesson,
  buildTodayPlan,
  validateMessage,
  withFallback,
  sanPt,
  type CoachMessage,
  type CoachProvider,
} from './index';

const frases = (t: string): string[] => t.split(/(?<=[.!?])\s+/).filter(Boolean);
const palavras = (s: string): number => s.trim().split(/\s+/).length;
const sanTokens = (t: string): string[] => t.match(/\b(?:O-O-O|O-O|[RDTBC][a-h]?[1-8]?x?[a-h][1-8][+#]?)/g) ?? [];

let pendurada: MoveReview;
let garfo: MoveReview;
let mate: MoveReview;
let otimo: MoveReview;

describe('coach (offline)', () => {
  it('prepara revisões reais', async () => {
    pendurada = await reviewOf(FEN.pendurada, 'Ra2', 'Ra8+', { before: 0, after: 500 });
    garfo = await reviewOf(FEN.garfo, 'Nd3', 'Nf7+', { before: 600, after: 50 });
    mate = await reviewOf(FEN.mate, 'Kd2', 'Ra8#', { before: 0, after: 0, mateBefore: 1 });
    otimo = await reviewOf(FEN.garfo, 'Nf7+', 'Nf7+', { before: 600, after: 600 });
    expect(pendurada.fatos.deixouPendurado).toHaveLength(1);
    expect(garfo.fatos.melhorLanceGanhava.some((f) => f.tipo === 'garfo')).toBe(true);
    expect(mate.classificacao).toBe('capivarada');
    expect(otimo.classificacao).toBe('otimo');
  });

  describe('persona', () => {
    it('nome do professor e frases curtas', () => {
      expect(COACH_NAME).toBe('Mestre Bispo');
      for (const lista of Object.values(FRASES)) for (const f of lista) for (const s of frases(f)) expect(palavras(s)).toBeLessThanOrEqual(20);
    });
  });

  describe('explain', () => {
    it('peça pendurada com nome e casa', () => {
      const [f] = hangingPieces('4k3/8/8/3b4/8/8/R7/4K3 w - - 0 1', 'w');
      const m = explainFact(f, { aluno: 'w' });
      expect(m.fala).toBe('Sua torre em a2 está atacada e sem defesa.');
      expect(m.setas).toEqual([{ de: 'd5', para: 'a2', cor: 'vermelho' }]);
      expect(explainFact(f, { aluno: 'b' }).fala).toContain('A torre adversária em a2');
    });
    it('garfo', () => {
      const [f] = forks(FEN.garfo, 'Nf7+');
      const m = explainFact(f, { aluno: 'w', modo: 'melhor' });
      expect(m.fala).toBe('Cf7+ fazia um garfo: seu cavalo em f7 atacava rei em d8 e torre em h8 ao mesmo tempo.');
      expect(m.setas).toHaveLength(2);
    });
    it('cravada absoluta e relativa', () => {
      const [a] = pins(FEN.cravada, 'b');
      expect(explainFact(a, { aluno: 'b' }).fala).toBe('Seu cavalo em e7 está cravado contra o rei e não pode sair.');
      const [r] = pins('3q2k1/8/5n2/6B1/8/8/8/6K1 b - - 0 1', 'b');
      expect(explainFact(r, { aluno: 'b' }).fala).toContain('cravado: se sair, dama em d8 fica exposto');
    });
    it('mate em 1 e material', () => {
      const [mt] = mateThreat(FEN.mate);
      expect(explainFact(mt, { aluno: 'w' }).fala).toBe('Tem mate em 1: Ta8#. Sua torre em a1 dá o mate.');
      expect(explainFact(materialBalance('4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1'), { aluno: 'w' }).fala).toBe('Você está 9 pontos à frente em material.');
      expect(explainFact(materialBalance('4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1'), { aluno: 'b' }).fala).toBe('As brancas estão 9 pontos à frente em material.');
      expect(explainFact(materialBalance(new Chess().fen()), { aluno: 'w' }).fala).toContain('igual');
    });
    it('revisão do erro: nunca inventa lance', () => {
      for (const r of [pendurada, garfo, mate, otimo]) {
        const permitidos = new Set([r.san, r.bestMoveSan, ...r.fatos.melhorLanceGanhava.map((f) => ('lance' in f ? f.lance : null))].map((x) => (x ? sanPt(x) : x)));
        const msgs = explainReview(r, 3);
        for (const m of msgs) {
          for (const t of sanTokens(m.fala)) expect(permitidos.has(t), `${t} em "${m.fala}"`).toBe(true);
          for (const s of frases(m.fala)) expect(palavras(s)).toBeLessThanOrEqual(20);
        }
      }
    });
    it('conteúdo por classificação', () => {
      const p = explainReview(pendurada, 0).map((m) => m.fala).join(' | ');
      expect(p).toContain('sua torre em a2');
      expect(p).toContain('O melhor era Ta8+.');
      const g = explainReview(garfo, 0).map((m) => m.fala).join(' | ');
      expect(g).toContain('Cf7+ fazia um garfo');
      expect(explainReview(mate, 0).map((m) => m.fala).join(' ')).toContain('Você tinha mate forçado. O lance era Ta8#.');
      expect(explainReview(otimo, 0)).toHaveLength(1);
    });
    it('determinismo com semente e variação entre sementes', () => {
      expect(explainReview(pendurada, 5)).toEqual(explainReview(pendurada, 5));
      const abertura = new Set([0, 1, 2, 3, 4, 5].map((s) => explainReview(pendurada, s)[0].fala));
      expect(abertura.size).toBeGreaterThan(1);
    });
    it('posição sem lance', async () => {
      const msgs = explainPosition(FEN.mate);
      expect(msgs[0].fala).toContain('Tem mate em 1: Ta8#');
      expect((await new OfflineCoach().explain({ fen: FEN.pendurada, aluno: 'w' })).length).toBeGreaterThan(0);
      expect(explainPosition(new Chess().fen())[0].fala).toBeTruthy();
    });
  });

  describe('socrático', () => {
    const correta = (m: CoachMessage, trecho: string): string => m.opcoes!.find((o) => o.texto.includes(trecho))!.id;

    it('pergunta com opções reais e fluxo de acerto', () => {
      const d = new CoachDialog(7);
      const q = d.start(pendurada);
      expect(q.fala).toContain('O que as pretas ameaçam depois desse lance?');
      expect(q.opcoes!.length).toBeGreaterThanOrEqual(2);
      expect(new Set(q.opcoes!.map((o) => o.texto)).size).toBe(q.opcoes!.length);
      const board = new Chess(pendurada.fenAfter);
      for (const o of q.opcoes!.filter((x) => x.texto.startsWith('Capturar'))) {
        const casa = /em ([a-h][1-8])/.exec(o.texto)![1] as 'a1';
        expect(board.get(casa)?.color).toBe('w');
      }
      const r = d.answer(correta(q, 'torre em a2'));
      expect(r.acertou).toBe(true);
      expect(r.fala).toContain('sua torre em a2');
      expect(d.estado).toBe('revelado');
      expect(d.next().fim).toBe(true);
      expect(d.estado).toBe('fim');
    });
    it('erro -> dica -> acerto na segunda', () => {
      const d = new CoachDialog(7);
      const q = d.start(pendurada);
      const errada = q.opcoes!.find((o) => !o.texto.includes('torre em a2'))!.id;
      const dica = d.answer(errada);
      expect(dica.acertou).toBe(false);
      expect(dica.destaque).toEqual(['d5']);
      expect(dica.opcoes!.some((o) => o.id === errada)).toBe(false);
      expect(d.estado).toBe('dica');
      const fim = d.answer(correta(dica, 'torre em a2'));
      expect(fim.acertou).toBe(true);
    });
    it('dois erros revelam a resposta; next() também avança', () => {
      const d = new CoachDialog(2);
      const q = d.start(pendurada);
      const erradas = q.opcoes!.filter((o) => !o.texto.includes('torre em a2'));
      d.answer(erradas[0].id);
      const rev = d.answer(erradas[1].id);
      expect(rev.acertou).toBe(false);
      expect(rev.fala).toContain('sua torre em a2');
      expect(rev.setas?.some((s) => s.cor === 'verde' && s.de === 'a1' && s.para === 'a8')).toBe(true);

      const e = new CoachDialog(2);
      e.start(pendurada);
      expect(e.next().destaque).toBeDefined();
      expect(e.next().fala).toContain('Ta8+');
      expect(e.next().fim).toBe(true);
    });
    it('sem peça pendurada: pergunta pelo melhor lance, só com lances legais', () => {
      const d = new CoachDialog(4);
      const q = d.start(garfo);
      expect(q.fala).toContain('Qual destes lances era melhor?');
      const legais = new Chess(garfo.fenBefore).moves().map(sanPt);
      for (const o of q.opcoes!) expect(legais).toContain(o.texto);
      expect(q.opcoes!.map((o) => o.texto)).toContain('Cf7+');
      expect(q.opcoes!.map((o) => o.texto)).not.toContain('Cd3');
      expect(q.fala).toContain('Você jogou Cd3.');
      const r = d.answer(correta(q, 'Cf7+'));
      expect(r.acertou).toBe(true);
      expect(r.fala).toContain('garfo');
    });
    it('determinístico por semente', () => {
      expect(new CoachDialog(9).start(garfo)).toEqual(new CoachDialog(9).start(garfo));
    });
    it('lance ótimo/bom: elogio e fim, sem pergunta', () => {
      const d = new CoachDialog(1);
      const m = d.start(otimo);
      expect(m.opcoes).toBeUndefined();
      expect(m.fim).toBe(true);
      expect(m.fala).toBeTruthy();
      expect(d.estado).toBe('fim');
      const bom = { ...pendurada, classificacao: 'bom' as const };
      const d3 = new CoachDialog(1);
      const mb = d3.start(bom);
      expect(mb.opcoes).toBeUndefined();
      expect(mb.fim).toBe(true);
    });
    it('respostas fora de hora são ignoradas', () => {
      const d2 = new CoachDialog(1);
      expect(d2.answer('o1').fala).toBeTruthy();
    });
  });

  describe('notação portuguesa', () => {
    it('sanPt converte só a exibição', () => {
      expect(sanPt('Nf3')).toBe('Cf3');
      expect(sanPt('Rxa8+')).toBe('Txa8+');
      expect(sanPt('Qh5')).toBe('Dh5');
      expect(sanPt('Kd2')).toBe('Rd2');
      expect(sanPt('Bxc4')).toBe('Bxc4');
      expect(sanPt('e8=Q#')).toBe('e8=D#');
      expect(sanPt('exd8=N+')).toBe('exd8=C+');
      expect(sanPt('O-O')).toBe('O-O');
      expect(sanPt('O-O-O+')).toBe('O-O-O+');
      expect(sanPt('e4')).toBe('e4');
    });
    it('falas e opções do coach usam a notação portuguesa, MoveReview segue em SAN', () => {
      expect(garfo.bestMoveSan).toBe('Nf7+');
      const falas = explainReview(garfo, 0).map((m) => m.fala).join(' ');
      expect(falas).not.toMatch(/\bNf7/);
      expect(falas).toContain('Cf7+');
    });
  });

  describe('planner', () => {
    const puzzles = [
      { id: 'p1', rating: 700, themes: ['fork'] },
      { id: 'p2', rating: 900, themes: ['fork', 'short'] },
      { id: 'p3', rating: 820, themes: ['pin'] },
      { id: 'p4', rating: 810, themes: ['fork'] },
      { id: 'p5', rating: 1500, themes: ['fork'] },
    ];
    const licoes = [
      { id: 'l1', titulo: 'Peças', minutos: 2 },
      { id: 'l2', titulo: 'Garfos', minutos: 3, tema: 'fork' },
    ];
    it('monta revisão, puzzles do tema fraco, lição e partida (~10 min)', async () => {
      const prog = new Progress(new MemoryStore(), { now: () => new Date('2026-01-10T12:00:00Z') });
      await prog.addMistake({ fen: FEN.garfo, bestMove: 'e5f7', theme: 'fork' });
      await prog.addMistake({ fen: FEN.mate, bestMove: 'a1a8', theme: 'fork' });
      const plan = await buildTodayPlan(prog, { puzzles, licoes, licoesConcluidas: ['l1'] }, 1);
      expect(plan.itens.map((i) => i.tipo)).toEqual(['revisao', 'puzzles', 'licao', 'partida']);
      const pz = plan.itens[1];
      expect(pz.tipo === 'puzzles' && pz.tema).toBe('fork');
      expect(pz.tipo === 'puzzles' && pz.puzzleIds).toEqual(['p4', 'p1', 'p2']);
      expect(plan.itens[2]).toMatchObject({ tipo: 'licao', lessonId: 'l2' });
      expect(plan.minutosTotal).toBeGreaterThanOrEqual(8);
      expect(plan.minutosTotal).toBeLessThanOrEqual(12);
      expect(plan.fala).toContain(String(plan.minutosTotal));
    });
    it('sem progresso: só lição e partida; tudo concluído: só partida', () => {
      const base = { vencidos: [], temasFracos: [], puzzles, licoes, licoesConcluidas: [] as string[] };
      expect(planLesson(base).itens.map((i) => i.tipo)).toEqual(['licao', 'partida']);
      const p = planLesson({ ...base, licoesConcluidas: ['l1', 'l2'], rating: 1300 });
      expect(p.itens).toHaveLength(1);
      expect(p.itens[0]).toMatchObject({ tipo: 'partida', botNivel: 4 });
    });
    it('tema fraco sem puzzles é ignorado e o próximo é usado', () => {
      const p = planLesson({ vencidos: [], temasFracos: ['skewer', 'pin'], puzzles, licoes: [], licoesConcluidas: [] });
      expect(p.itens[0]).toMatchObject({ tipo: 'puzzles', tema: 'pin', puzzleIds: ['p3'] });
    });
  });

  describe('provider', () => {
    const ctx = () => ({ fen: pendurada.fenBefore, review: pendurada, seed: 1 });
    const bom: CoachMessage = { fala: 'O melhor era Ra8+.', setas: [{ de: 'a1', para: 'a8', cor: 'verde' }] };

    it('validateMessage remove seta ilegal e lance inventado', () => {
      const fen = pendurada.fenBefore;
      const m = validateMessage(
        {
          fala: 'Jogue Ra8+. Depois Qh5 ganha tudo! Veja a casa e5.',
          setas: [
            { de: 'a1', para: 'a8', cor: 'verde' },
            { de: 'a1', para: 'h8', cor: 'vermelho' },
            { de: 'e1', para: 'e8', cor: 'azul' },
          ],
          destaque: ['a1', 'z9' as 'a1'],
        },
        fen,
        ['a1a8'],
      )!;
      expect(m.fala).toBe('Jogue Ra8+. Veja a casa e5.');
      expect(m.setas).toEqual([{ de: 'a1', para: 'a8', cor: 'verde' }]);
      expect(m.destaque).toEqual(['a1']);
    });
    it('validateMessage: lance legal mas não permitido cai; sem lista, legal basta; fala vazia vira null', () => {
      const fen = pendurada.fenBefore;
      expect(validateMessage({ fala: 'Jogue Kd2.' }, fen, ['a1a8'])).toBeNull();
      expect(validateMessage({ fala: 'Jogue Kd2.' }, fen)?.fala).toBe('Jogue Kd2.');
      expect(validateMessage({ fala: 'Jogue Qh5.' }, fen)).toBeNull();
      expect(validateMessage({ fala: 'x' }, 'fen inválida')).toBeNull();
    });
    it('usa o online quando funciona (validado)', async () => {
      const online: CoachProvider = { explain: async () => [bom] };
      expect(await withFallback(online, new OfflineCoach()).explain(ctx())).toEqual([bom]);
    });
    it('cai para o offline se o online falha, atrasa, é nulo ou só devolve lixo', async () => {
      const off = new OfflineCoach();
      const esperado = await off.explain(ctx());
      const falha: CoachProvider = { explain: async () => Promise.reject(new Error('x')) };
      const lento: CoachProvider = { explain: () => new Promise(() => undefined) };
      const lixo: CoachProvider = { explain: async () => [{ fala: 'Jogue Qh5.' }] };
      expect(await withFallback(falha, off).explain(ctx())).toEqual(esperado);
      expect(await withFallback(lento, off, { timeoutMs: 15 }).explain(ctx())).toEqual(esperado);
      expect(await withFallback(lixo, off).explain(ctx())).toEqual(esperado);
      expect(await withFallback(null, off).explain(ctx())).toEqual(esperado);
    });
  });
});
