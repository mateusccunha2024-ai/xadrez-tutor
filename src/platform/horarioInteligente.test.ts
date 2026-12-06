import { describe, expect, it } from 'vitest';
import { ajusteAoAbrir, CHAVE_LIGADO, horarioAjustado, lerHist, registrar, registrarAbertura, sugerirHorario, type Mem } from './horarioInteligente';

const AGORA = new Date(2026, 5, 20, 12, 0).getTime();
const dia = (d: number, h: number, m = 0) => new Date(2026, 5, 20 - d, h, m).getTime();
function mem(): Mem & { d: Record<string, string> } {
  const d: Record<string, string> = {};
  return { d, getItem: (k) => d[k] ?? null, setItem: (k, v) => { d[k] = v; } };
}

describe('horário inteligente', () => {
  it('registra no máximo uma abertura por 30 min', () => {
    const a = registrar([], 1_000_000);
    expect(registrar(a, 1_000_000 + 10 * 60_000)).toBe(a);
    expect(registrar(a, 1_000_000 + 40 * 60_000)).toHaveLength(2);
  });
  it('limita o histórico', () => {
    let h: number[] = [];
    for (let i = 0; i < 200; i++) h = registrar(h, i * 3_600_000);
    expect(h.length).toBe(80);
  });
  it('sem amostras suficientes não sugere', () => {
    expect(sugerirHorario([dia(1, 20), dia(2, 20)], AGORA)).toBeNull();
  });
  it('sugere um pouco antes do horário habitual (noite)', () => {
    const h = [1, 2, 3, 4, 5, 6, 7].map((d) => dia(d, 20, 30));
    const s = sugerirHorario(h, AGORA)!;
    expect(s.hora * 60 + s.minuto).toBe(20 * 60 + 20);
    expect(s.amostras).toBe(7);
  });
  it('ignora madrugada e horários espalhados', () => {
    expect(sugerirHorario([1, 2, 3, 4, 5, 6].map((d) => dia(d, 2)), AGORA)).toBeNull();
    expect(sugerirHorario([dia(1, 7), dia(2, 10), dia(3, 13), dia(4, 16), dia(5, 19), dia(6, 22)], AGORA)).toBeNull();
  });
  it('dá mais peso ao uso recente', () => {
    const antigas = [30, 31, 32, 33, 34].map((d) => dia(d, 8));
    const novas = [1, 2, 3, 4, 5].map((d) => dia(d, 21));
    const s = sugerirHorario([...antigas, ...novas], AGORA)!;
    expect(s.hora).toBe(20);
  });
  it('só ajusta se a diferença for de 30 min ou mais', () => {
    const s = { hora: 20, minuto: 20, amostras: 6 };
    expect(horarioAjustado({ hora: 20, minuto: 0 }, s)).toBeNull();
    expect(horarioAjustado({ hora: 19, minuto: 0 }, s)).toEqual({ hora: 20, minuto: 20 });
    expect(horarioAjustado({ hora: 19, minuto: 0 }, null)).toBeNull();
  });
  it('ajusteAoAbrir: guarda uso e respeita liga/desliga e lembrete ativo', () => {
    const m = mem();
    for (let d = 7; d >= 1; d--) registrarAbertura(m, dia(d, 20, 30));
    expect(lerHist(m)).toHaveLength(7);
    const l = { ativo: true, hora: 7, minuto: 0 };
    expect(ajusteAoAbrir(m, l, AGORA)).toBeNull(); // modo desligado
    m.setItem(CHAVE_LIGADO, '1');
    expect(ajusteAoAbrir(m, { ...l, ativo: false }, AGORA)).toBeNull();
    expect(ajusteAoAbrir(m, l, AGORA)).toEqual({ hora: 20, minuto: 20 });
  });
  it('histórico corrompido vira lista vazia', () => {
    const m = mem(); m.setItem('xt.usoHoras', '{x');
    expect(lerHist(m)).toEqual([]);
  });
});
