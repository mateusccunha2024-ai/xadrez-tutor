// Torneio entre bots: aberturas, calendário reproduzível, execução e agregação. Lógica pura.
import { ajustarElo, eloDaPontuacao, intervaloPontuacao, type EloAjustado, type Jogo } from './elo';
import { FASES, desvioPerda, jogarPartida, perdaMedia, type Avaliador, type Competidor, type Fase, type MetricasLado, type ResultadoPartida } from './partida';
import { misturar } from './semente';

/** Aberturas variadas (lances em SAN) para os bots não repetirem sempre a mesma partida. */
export const ABERTURAS: readonly { nome: string; san: string[] }[] = [
  { nome: 'Italiana', san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'] },
  { nome: 'Espanhola', san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'] },
  { nome: 'Siciliana', san: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4'] },
  { nome: 'Francesa', san: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6'] },
  { nome: 'Caro-Kann', san: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4'] },
  { nome: 'Escandinava', san: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5'] },
  { nome: 'Gambito da Dama', san: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'] },
  { nome: 'Índia do Rei', san: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7'] },
  { nome: 'Londres', san: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'e6'] },
  { nome: 'Inglesa', san: ['c4', 'e5', 'Nc3', 'Nf6', 'g3', 'd5'] },
  { nome: 'Réti', san: ['Nf3', 'd5', 'g3', 'Nf6', 'Bg2', 'e6'] },
  { nome: 'Defesa Pirc', san: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'] },
];

export interface PartidaPlanejada { id: string; a: string; b: string; /** `a` joga de brancas? */ aBrancas: boolean; abertura: number; semente: number }

export interface OpcoesPlano {
  /** Quantos adversários mais fortes cada bot enfrenta (por ordem de rating anunciado). */
  vizinhos: number;
  /** Partidas por par (par = cores alternadas). */
  jogosPorPar: number;
  semente: number;
}

/** Calendário: cada bot contra os `vizinhos` seguintes na ordem do rating anunciado. Reproduzível. */
export function planejar(competidores: readonly Pick<Competidor, 'id' | 'anunciado'>[], o: OpcoesPlano): PartidaPlanejada[] {
  const ord = [...competidores].sort((x, y) => x.anunciado - y.anunciado || x.id.localeCompare(y.id));
  const out: PartidaPlanejada[] = [];
  let par = 0;
  for (let i = 0; i < ord.length; i++) {
    for (let d = 1; d <= o.vizinhos && i + d < ord.length; d++) {
      const a = ord[i].id; const b = ord[i + d].id;
      // aberturas distintas em cada par; cada abertura é jogada com as duas cores
      const base = misturar(o.semente, par) % ABERTURAS.length;
      for (let g = 0; g < o.jogosPorPar; g++) {
        const abertura = (base + Math.floor(g / 2)) % ABERTURAS.length;
        out.push({ id: `${a}|${b}|${g}`, a, b, aBrancas: g % 2 === 0, abertura, semente: misturar(o.semente, par, g) });
      }
      par++;
    }
  }
  return out;
}

/** Fatia `i` de `n` do calendário (para dividir o trabalho entre processos). */
export const fatia = <T>(lista: readonly T[], i: number, n: number): T[] => lista.filter((_, k) => k % n === i);

export async function executarPlano(plano: readonly PartidaPlanejada[], competidores: readonly Competidor[], ref: Avaliador, progresso?: (feitas: number, total: number, r: ResultadoPartida) => void, maxPlies?: number): Promise<ResultadoPartida[]> {
  const por = new Map(competidores.map((c) => [c.id, c]));
  const out: ResultadoPartida[] = [];
  for (const p of plano) {
    const a = por.get(p.a)!; const b = por.get(p.b)!;
    const [br, pr] = p.aBrancas ? [a, b] : [b, a];
    const r = await jogarPartida(br, pr, ref, { abertura: ABERTURAS[p.abertura], semente: p.semente, maxPlies });
    out.push(r);
    progresso?.(out.length, plano.length, r);
  }
  return out;
}

// ---------- agregação ----------
export interface ResumoBot {
  id: string;
  nome: string;
  anunciado: number;
  jogos: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  pontuacao: number;
  /** Elo relativo ajustado, já deslocado para a escala do anunciado (ver `ancorar`). */
  elo: number;
  erro: number;
  desvio: number;
  perdaMedia: number;
  perdaDesvio: number;
  pctErros: number;
  pctGraves: number;
  penduradasPorPartida: number;
  ilegais: number;
  comBrancas: { jogos: number; pontos: number };
  comPretas: { jogos: number; pontos: number };
  porFase: Record<Fase, { lances: number; perdaMedia: number; pctGraves: number }>;
  /** Tempo médio por lance (ms) neste ambiente (Node; no celular será maior). */
  msPorLance: number;
}

export interface ParAdjacente { menor: string; maior: string; jogos: number; pontosDoMaior: number; ic95: [number, number]; diffElo: number; distingue: boolean }

/** Par qualquer de bots (não só vizinhos). `inversao`: o de rating MENOR ganhou com folga. `indistinguivel`: ratings ≥ 200 distantes e sem diferença estatística. */
export interface ParGeral { menor: string; maior: string; jogos: number; pontosDoMaior: number; ic95: [number, number]; inversao: boolean; indistinguivel: boolean }
export interface PorAbertura { abertura: string; jogos: number; pontosBrancas: number; ic95: [number, number] }

export interface Agregado { bots: ResumoBot[]; adjacentes: ParAdjacente[]; pares: ParGeral[]; aberturas: PorAbertura[]; msTotal: number; brancas: { jogos: number; pontos: number }; motivos: Record<string, number>; plies: number; partidas: number }

function somar(a: MetricasLado, b: MetricasLado): MetricasLado {
  const porFase = {} as MetricasLado['porFase'];
  for (const f of FASES) porFase[f] = { lances: a.porFase[f].lances + b.porFase[f].lances, perdaTotal: a.porFase[f].perdaTotal + b.porFase[f].perdaTotal, graves: a.porFase[f].graves + b.porFase[f].graves };
  return { lances: a.lances + b.lances, perdaTotal: a.perdaTotal + b.perdaTotal, erros: a.erros + b.erros, graves: a.graves + b.graves, penduradas: a.penduradas + b.penduradas, ilegais: a.ilegais + b.ilegais, porFase, perdas: [...a.perdas, ...b.perdas] };
}
const vazio = (): MetricasLado => ({ lances: 0, perdaTotal: 0, erros: 0, graves: 0, penduradas: 0, ilegais: 0, porFase: { abertura: { lances: 0, perdaTotal: 0, graves: 0 }, meio: { lances: 0, perdaTotal: 0, graves: 0 }, final: { lances: 0, perdaTotal: 0, graves: 0 } }, perdas: [] });

/**
 * Junta as partidas: placar, Elo relativo (ancorado para ter a mesma média do anunciado), qualidade dos lances
 * e a comparação entre bots vizinhos (o mais forte vence mesmo? a diferença é estatisticamente clara?).
 */
export function agregar(partidas: readonly ResultadoPartida[], competidores: readonly Pick<Competidor, 'id' | 'nome' | 'anunciado'>[]): Agregado {
  const ids = competidores.map((c) => c.id);
  const jogos: Jogo[] = partidas.map((p) => ({ a: p.brancas, b: p.pretas, pontosA: p.pontosBrancas }));
  const aj: Record<string, EloAjustado> = ajustarElo(jogos, ids);
  const mediaAnunciada = competidores.reduce((s, c) => s + c.anunciado, 0) / (competidores.length || 1);
  const bots: ResumoBot[] = competidores.map((c) => {
    let v = 0, e = 0, d = 0, jb = 0, jp = 0, pb = 0, pp = 0;
    let m = vazio(); let ms = 0;
    for (const p of partidas) {
      if (p.brancas !== c.id && p.pretas !== c.id) continue;
      const branca = p.brancas === c.id;
      const pts = branca ? p.pontosBrancas : 1 - p.pontosBrancas;
      if (pts === 1) v++; else if (pts === 0.5) e++; else d++;
      if (branca) { jb++; pb += pts; } else { jp++; pp += pts; }
      m = somar(m, branca ? p.w : p.b);
      ms += branca ? p.ms?.w ?? 0 : p.ms?.b ?? 0;
    }
    const n = v + e + d;
    const fase = {} as ResumoBot['porFase'];
    for (const f of FASES) fase[f] = { lances: m.porFase[f].lances, perdaMedia: m.porFase[f].lances ? m.porFase[f].perdaTotal / m.porFase[f].lances : 0, pctGraves: m.porFase[f].lances ? m.porFase[f].graves / m.porFase[f].lances : 0 };
    const elo = aj[c.id].elo + mediaAnunciada;
    return {
      id: c.id, nome: c.nome, anunciado: c.anunciado, jogos: n, vitorias: v, empates: e, derrotas: d, pontuacao: n ? (v + e / 2) / n : 0,
      elo, erro: aj[c.id].erro, desvio: elo - c.anunciado, perdaMedia: perdaMedia(m), perdaDesvio: desvioPerda(m),
      pctErros: m.lances ? m.erros / m.lances : 0, pctGraves: m.lances ? m.graves / m.lances : 0, penduradasPorPartida: n ? m.penduradas / n : 0, ilegais: m.ilegais,
      comBrancas: { jogos: jb, pontos: pb }, comPretas: { jogos: jp, pontos: pp }, porFase: fase, msPorLance: m.lances ? ms / m.lances : 0,
    };
  });
  const ord = [...bots].sort((x, y) => x.anunciado - y.anunciado || x.id.localeCompare(y.id));
  const adjacentes: ParAdjacente[] = [];
  for (let i = 0; i + 1 < ord.length; i++) {
    const menor = ord[i], maior = ord[i + 1];
    let n = 0, pts = 0;
    for (const p of partidas) {
      const par = (p.brancas === menor.id && p.pretas === maior.id) || (p.brancas === maior.id && p.pretas === menor.id);
      if (!par) continue;
      n++; pts += p.brancas === maior.id ? p.pontosBrancas : 1 - p.pontosBrancas;
    }
    const ic = intervaloPontuacao(pts, n);
    adjacentes.push({ menor: menor.id, maior: maior.id, jogos: n, pontosDoMaior: n ? pts / n : 0, ic95: ic, diffElo: n ? eloDaPontuacao(pts / n, n) : 0, distingue: n > 0 && ic[0] > 0.5 });
  }
  const pares: ParGeral[] = [];
  const acum = new Map<string, { n: number; pts: number; menor: ResumoBot; maior: ResumoBot }>();
  const porId = new Map(ord.map((b) => [b.id, b]));
  for (const p of partidas) {
    const x = porId.get(p.brancas)!, y = porId.get(p.pretas)!;
    const [menor, maior] = x.anunciado < y.anunciado || (x.anunciado === y.anunciado && x.id < y.id) ? [x, y] : [y, x];
    const k = `${menor.id}|${maior.id}`;
    const a = acum.get(k) ?? { n: 0, pts: 0, menor, maior };
    a.n++; a.pts += p.brancas === maior.id ? p.pontosBrancas : 1 - p.pontosBrancas;
    acum.set(k, a);
  }
  for (const a of acum.values()) {
    const ic = intervaloPontuacao(a.pts, a.n);
    pares.push({ menor: a.menor.id, maior: a.maior.id, jogos: a.n, pontosDoMaior: a.pts / a.n, ic95: ic, inversao: ic[1] < 0.5 && a.maior.anunciado > a.menor.anunciado, indistinguivel: a.n >= 20 && a.maior.anunciado - a.menor.anunciado >= 200 && ic[0] <= 0.5 });
  }
  const abert = new Map<string, { n: number; pts: number }>();
  for (const p of partidas) { const a = abert.get(p.abertura) ?? { n: 0, pts: 0 }; a.n++; a.pts += p.pontosBrancas; abert.set(p.abertura, a); }
  const aberturas: PorAbertura[] = [...abert].map(([abertura, a]) => ({ abertura, jogos: a.n, pontosBrancas: a.pts / a.n, ic95: intervaloPontuacao(a.pts, a.n) }));
  let msTotal = 0; for (const p of partidas) msTotal += (p.ms?.w ?? 0) + (p.ms?.b ?? 0);
  const motivos: Record<string, number> = {};
  let plies = 0, pb = 0;
  for (const p of partidas) { motivos[p.motivo] = (motivos[p.motivo] ?? 0) + 1; plies += p.plies; pb += p.pontosBrancas; }
  return { bots, adjacentes, pares, aberturas, msTotal, brancas: { jogos: partidas.length, pontos: pb }, motivos, plies, partidas: partidas.length };
}
