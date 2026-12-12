/**
 * Caminho único da Escola (docs/ESTRATEGIA-ESCOLA.md). Lógica pura, sem DOM.
 * As 8 faixas são os 8 níveis do Currículo: nada precisa ser migrado, o progresso já existe.
 */
import { NIVEIS } from '../content/escola';
import { LESSONS, TRAIL } from '../content/lessons';
import { licaoConcluida, nivelLiberado, type MetodoEstado } from '../screens/train/escolaMetodoDados';

export interface Faixa { n: number; nome: string; cor: string }
export const FAIXAS: Faixa[] = [
  { n: 1, nome: 'Branca', cor: '#f4f4f4' }, { n: 2, nome: 'Amarela', cor: '#f5c518' },
  { n: 3, nome: 'Laranja', cor: '#f08a24' }, { n: 4, nome: 'Verde', cor: '#2e9e4f' },
  { n: 5, nome: 'Azul', cor: '#2f6fdf' }, { n: 6, nome: 'Roxa', cor: '#7b3fbf' },
  { n: 7, nome: 'Marrom', cor: '#7a4a24' }, { n: 8, nome: 'Preta', cor: '#1b1b1b' },
];
export const faixaDoNivel = (n: number): Faixa => FAIXAS[Math.min(FAIXAS.length, Math.max(1, n)) - 1];

/** Faixa atual: o maior nível liberado (a prova do anterior foi aprovada). */
export function faixaAtual(e: MetodoEstado): Faixa {
  let n = 1;
  for (const nv of NIVEIS) if (nivelLiberado(e, nv.n)) n = nv.n;
  return faixaDoNivel(n);
}

export interface Passo { titulo: string; contexto: string; href: string; feitas: number; total: number }

/** O próximo passo de estudo, em um toque: lição do Currículo, senão da trilha de Lições, senão a Escola. */
export function proximoPasso(e: MetodoEstado, licoesFeitas: readonly string[]): Passo {
  for (const n of NIVEIS) {
    if (!nivelLiberado(e, n.n)) break;
    const i = n.licoes.findIndex((l) => !licaoConcluida(e, l.id));
    const feitas = n.licoes.filter((l) => licaoConcluida(e, l.id)).length;
    if (i >= 0) {
      return { titulo: n.licoes[i].titulo, contexto: `Faixa ${faixaDoNivel(n.n).nome} · lição ${i + 1} de ${n.licoes.length}`, href: `#/train?aba=escola&sub=curriculo&nivel=${n.n}&licao=${encodeURIComponent(n.licoes[i].id)}`, feitas, total: n.licoes.length };
    }
    const prox = NIVEIS.find((x) => x.n === n.n + 1);
    if (prox && !nivelLiberado(e, prox.n)) {
      return { titulo: `Exame da faixa ${faixaDoNivel(prox.n).nome}`, contexto: `Faixa ${faixaDoNivel(n.n).nome} · todas as lições feitas`, href: `#/train?aba=escola&sub=curriculo&nivel=${n.n}&prova=1`, feitas, total: n.licoes.length };
    }
  }
  const l = LESSONS.find((x) => !licoesFeitas.includes(x.id));
  if (l) return { titulo: l.title, contexto: 'Trilha de lições', href: `#/train?aba=licoes&id=${encodeURIComponent(l.id)}`, feitas: licoesFeitas.length, total: LESSONS.length };
  return { titulo: 'Revisar e treinar', contexto: 'Você concluiu o caminho', href: '#/train?aba=escola', feitas: 1, total: 1 };
}

// ---- Etapa 4: passo "Usar" (a partida temática da unidade) ----
interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const USADOS_KEY = 'xt.caminho.usados';
export function lerUsados(s: KV): string[] {
  try { const v = JSON.parse(s.getItem(USADOS_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}
/** Marca o passo Usar da lição. Devolve true só na primeira vez. */
export function marcarUsado(s: KV, id: string): boolean {
  const u = lerUsados(s);
  if (u.includes(id)) return false;
  s.setItem(USADOS_KEY, JSON.stringify([...u, id]));
  return true;
}

// ---- Etapa 6: sessão de 10 minutos (revisão, lição nova e desafio; fim claro) ----
export const SESSAO_KEY = 'xt.caminho.sessao';
export const PASSOS_SESSAO = ['revisao', 'licao', 'desafio'] as const;
export type PassoSessao = (typeof PASSOS_SESSAO)[number];
export function lerSessao(s: KV, dia: string): PassoSessao[] {
  try { const v = JSON.parse(s.getItem(SESSAO_KEY) ?? '{}'); return v.dia === dia && Array.isArray(v.feitos) ? v.feitos.filter((x: string) => (PASSOS_SESSAO as readonly string[]).includes(x)) : []; } catch { return []; }
}
/** Marca um passo da sessão de hoje. `completou` é true só no momento em que o 3º passo fecha a sessão. */
export function marcarSessao(s: KV, dia: string, p: PassoSessao): { feitos: PassoSessao[]; completou: boolean } {
  const antes = lerSessao(s, dia);
  if (antes.includes(p)) return { feitos: antes, completou: false };
  const feitos = [...antes, p];
  s.setItem(SESSAO_KEY, JSON.stringify({ dia, feitos }));
  return { feitos, completou: feitos.length === PASSOS_SESSAO.length };
}

// ---- Etapa 7: domínio que esfria (novo, aprendido, firme) e mapa de temas ----
export const TEMAS_KEY = 'xt.caminho.temas';
const DIA = 86_400_000;
export const FIRME_APOS = 3 * DIA; // revisar o tema 3+ dias depois de aprender
export const ESFRIA_APOS = 30 * DIA; // sem contato por 30 dias, "firme" volta a "aprendido"
export interface RegistroTema { primeiro: number; ultimo: number }
export type EstadoTema = 'novo' | 'aprendido' | 'firme';
export function lerTemas(s: KV): Record<string, RegistroTema> {
  try { const v = JSON.parse(s.getItem(TEMAS_KEY) ?? '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
/** Registra contato com o tema (lição do módulo concluída ou refeita). */
export function registrarTema(s: KV, tema: string, agora: number): void {
  const t = lerTemas(s);
  t[tema] = { primeiro: t[tema]?.primeiro ?? agora, ultimo: agora };
  s.setItem(TEMAS_KEY, JSON.stringify(t));
}
/** Estado do tema. Lições antigas sem data contam como "aprendido": nada se perde na migração. */
export function estadoTema(completo: boolean, r: RegistroTema | undefined, agora: number): { estado: EstadoTema; revisar: boolean } {
  if (!completo) return { estado: 'novo', revisar: false };
  if (!r) return { estado: 'aprendido', revisar: false };
  const longe = agora - r.ultimo > ESFRIA_APOS;
  if (r.ultimo - r.primeiro >= FIRME_APOS && !longe) return { estado: 'firme', revisar: false };
  return { estado: 'aprendido', revisar: longe || (agora - r.ultimo > 7 * DIA) };
}

// ---- Etapa 8: exame de faixa e diploma ----
/** Passar no exame do nível n dá a faixa do nível n+1 (no último nível, fecha a faixa Preta). */
export function faixaDoExame(n: number): Faixa { return faixaDoNivel(Math.min(FAIXAS.length, n + 1)); }
/** Texto do diploma para compartilhar: só a faixa, a data e os temas. Nada de dados pessoais. */
export function textoDiploma(n: number, temas: readonly string[], data: Date): string {
  const f = faixaDoExame(n);
  const d = `${String(data.getDate()).padStart(2, '0')}/${String(data.getMonth() + 1).padStart(2, '0')}/${data.getFullYear()}`;
  const fechou = n >= FAIXAS.length ? 'Concluí a faixa Preta' : `Conquistei a faixa ${f.nome}`;
  return `🥋 ${fechou} no Metchess (${d})!${temas.length ? ` Temas: ${temas.slice(0, 4).join(', ')}.` : ''}`;
}

// ---- Etapa 9: caminho por objetivo (destaca módulos; não esconde nada) ----
export const OBJETIVO_KEY = 'xt.caminho.objetivo';
export const OBJETIVOS = [
  { id: 'amigos', nome: 'Ganhar dos amigos', modulos: ['taticas', 'mates', 'mates-classicos', 'erros-abertura', 'taticas-avancadas'] },
  { id: 'torneio', nome: 'Jogar torneio', modulos: ['calculo', 'rei-peao-2', 'finais-torre', 'estruturas', 'planos'] },
  { id: 'aberturas', nome: 'Entender aberturas', modulos: ['aberturas', 'erros-abertura', 'mais-aberturas', 'estruturas'] },
] as const;
export type Objetivo = (typeof OBJETIVOS)[number]['id'];
export function lerObjetivo(s: KV): Objetivo | null {
  const v = s.getItem(OBJETIVO_KEY);
  return OBJETIVOS.some((o) => o.id === v) ? (v as Objetivo) : null;
}
export function escolherObjetivo(s: KV, o: Objetivo): void { s.setItem(OBJETIVO_KEY, o); }
/** Até `n` módulos recomendados para o objetivo, os ainda não concluídos primeiro, com a próxima lição de cada. */
export function recomendados(o: Objetivo, feitas: readonly string[], n = 3): { modulo: string; titulo: string; licao: string }[] {
  const ids = OBJETIVOS.find((x) => x.id === o)?.modulos ?? [];
  const out: { modulo: string; titulo: string; licao: string; feito: boolean }[] = [];
  for (const id of ids) {
    const m = TRAIL.find((x) => x.id === id);
    if (!m) continue;
    const l = m.lessons.find((x) => !feitas.includes(x.id));
    out.push({ modulo: m.id, titulo: m.title, licao: (l ?? m.lessons[0]).id, feito: !l });
  }
  return out.sort((a, b) => Number(a.feito) - Number(b.feito)).slice(0, n).map(({ feito: _f, ...r }) => r);
}
