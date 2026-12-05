import type { Progress, TrainingItem } from '../progress';
import { frase } from './persona';

export const META_MINUTOS = 10;

export interface LessonRef {
  id: string;
  titulo: string;
  minutos?: number;
  tema?: string;
}
export interface PuzzleRef {
  id: string;
  rating: number;
  themes: string[];
}

export type PlanItem =
  | { tipo: 'revisao'; titulo: string; minutos: number; itens: TrainingItem[] }
  | { tipo: 'puzzles'; titulo: string; minutos: number; tema: string; puzzleIds: string[] }
  | { tipo: 'licao'; titulo: string; minutos: number; lessonId: string }
  | { tipo: 'partida'; titulo: string; minutos: number; botNivel: number; maxLances: number };

export interface TodayPlan {
  itens: PlanItem[];
  minutosTotal: number;
  fala: string;
}

export interface PlanInput {
  /** Itens de treino vencidos (SRS). */
  vencidos: TrainingItem[];
  /** Temas fracos, do pior para o melhor. */
  temasFracos: string[];
  puzzles: PuzzleRef[];
  licoes: LessonRef[];
  licoesConcluidas: string[];
  /** Rating estimado do aluno (escolhe puzzles e nível do bot). */
  rating?: number;
  seed?: number;
  /** Nome legível do tema (padrão: o próprio id). */
  nomeTema?: (t: string) => string;
}

const MIN_REVISAO = 0.5;
const MIN_PUZZLE = 1;
const MAX_REVISAO = 4;
const MAX_PUZZLES = 3;
const MIN_PARTIDA = 3;

export function botNivelPara(rating: number): number {
  return rating < 600 ? 1 : rating < 900 ? 2 : rating < 1200 ? 3 : rating < 1500 ? 4 : 5;
}

/** Monta a "aula de hoje" (~10 min): revisão -> puzzles do tema fraco -> lição -> partida curta. */
export function planLesson(inp: PlanInput): TodayPlan {
  const rating = inp.rating ?? 800;
  const nome = inp.nomeTema ?? ((t: string) => t);
  const itens: PlanItem[] = [];

  const rev = inp.vencidos.slice(0, MAX_REVISAO);
  if (rev.length) {
    itens.push({
      tipo: 'revisao',
      titulo: `Revisar ${rev.length} erro${rev.length > 1 ? 's' : ''} antigo${rev.length > 1 ? 's' : ''}`,
      minutos: Math.ceil(rev.length * MIN_REVISAO),
      itens: rev,
    });
  }

  let temaPuzzle: string | undefined;
  for (const t of inp.temasFracos) {
    if (inp.puzzles.some((p) => p.themes.includes(t))) {
      temaPuzzle = t;
      break;
    }
  }
  if (temaPuzzle) {
    const tema = temaPuzzle;
    const ids = inp.puzzles
      .filter((p) => p.themes.includes(tema))
      .sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating) || a.id.localeCompare(b.id))
      .slice(0, MAX_PUZZLES)
      .map((p) => p.id);
    itens.push({ tipo: 'puzzles', titulo: `Puzzles de ${nome(tema)}`, minutos: ids.length * MIN_PUZZLE, tema, puzzleIds: ids });
  }

  const pendentes = inp.licoes.filter((l) => !inp.licoesConcluidas.includes(l.id));
  const licao = pendentes.find((l) => l.tema && l.tema === temaPuzzle) ?? pendentes[0];
  if (licao) itens.push({ tipo: 'licao', titulo: licao.titulo, minutos: licao.minutos ?? 3, lessonId: licao.id });

  itens.push({ tipo: 'partida', titulo: 'Partida curta contra o bot', minutos: MIN_PARTIDA, botNivel: botNivelPara(rating), maxLances: 12 });

  const minutosTotal = itens.reduce((s, i) => s + i.minutos, 0);
  return { itens, minutosTotal, fala: `${frase('aula', inp.seed ?? 0)} Dá uns ${minutosTotal} minutos.` };
}

/** Lê o progresso do aluno e monta o plano. */
export async function buildTodayPlan(
  progress: Pick<Progress, 'dueTraining' | 'weakestThemes' | 'getProfile'>,
  content: { puzzles: PuzzleRef[]; licoes: LessonRef[]; licoesConcluidas?: string[]; nomeTema?: (t: string) => string },
  seed = 0,
): Promise<TodayPlan> {
  const [vencidos, temasFracos, perfil] = await Promise.all([
    progress.dueTraining(MAX_REVISAO),
    progress.weakestThemes(3),
    progress.getProfile(),
  ]);
  return planLesson({
    vencidos,
    temasFracos,
    puzzles: content.puzzles,
    licoes: content.licoes,
    licoesConcluidas: content.licoesConcluidas ?? [],
    rating: perfil.ratingEstimado,
    nomeTema: content.nomeTema,
    seed,
  });
}
