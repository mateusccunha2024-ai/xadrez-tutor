/**
 * Métricas de retenção ANÔNIMAS (estratégia de engajamento, 2026-12).
 * Sem id do aluno: o aparelho guarda só a data de instalação e manda contagens por dia.
 * O servidor soma por (instalado, dia, evento); D1/D7/D30 saem de `ativo` no dia da instalação + N.
 * Funciona offline (fila no localStorage) e pode ser desligado nas Configurações.
 */
import { dayKey, streak, metGoal, DEFAULT_GOAL, type DailyGoal, type HabitDays } from '../progress/habit';

export const EVENTOS = [
  'ativo', // 1 por dia em que o app foi aberto
  'abertura', // sessão: abertura depois de 30 min sem uso
  'meta', // dia completo (meta cumprida), contado no dia seguinte
  'seq_mantida', 'seq_congelada', 'seq_reparada', 'seq_quebrada',
  'vit_1m', 'vit_2m', 'vit_5m', 'vit_15m', 'vit_60m', 'vit_mais', // tempo até a primeira vitória
  'quebra_1', 'quebra_3', 'quebra_7', 'quebra_30', // tamanho da sequência que quebrou (1–2, 3–6, 7–29, 30+ dias)
  'selo', 'desafio', 'bau', 'pausa_sim', 'pausa_nao', // Fase P10: mecanismos de progressão
  'continuar', 'sessao10', 'usar', 'exame', 'diploma', 'objetivo', 'revisar_tema', // estratégia da Escola
] as const;
export type Evento = (typeof EVENTOS)[number];
export type Fila = Record<string, Partial<Record<Evento, number>>>;

export interface Mem { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export const K = {
  off: 'xt.met.off',
  instalado: 'xt.met.instalado',
  inicio: 'xt.met.inicio',
  fila: 'xt.met.fila',
  ultimoAtivo: 'xt.met.ultimoAtivo',
  ultimoUso: 'xt.met.ultimoUso',
  vitoria: 'xt.met.vitoria',
} as const;
export const SESSAO_MS = 30 * 60_000;
/** Dias guardados na fila sem conseguir enviar (os mais antigos saem). */
export const MAX_DIAS_FILA = 14;

const ler = (m: Mem, k: string): string | null => { try { return m.getItem(k); } catch { return null; } };
const gravar = (m: Mem, k: string, v: string): void => { try { m.setItem(k, v); } catch { /* sem espaço: ignora */ } };

export const ligado = (m: Mem): boolean => ler(m, K.off) !== '1';
export function definirLigado(m: Mem, v: boolean): void {
  if (v) { try { m.removeItem(K.off); } catch { /* */ } }
  else { gravar(m, K.off, '1'); try { m.removeItem(K.fila); } catch { /* */ } }
}

export function lerFila(m: Mem): Fila {
  try {
    const j = JSON.parse(ler(m, K.fila) ?? '{}') as unknown;
    return j && typeof j === 'object' && !Array.isArray(j) ? (j as Fila) : {};
  } catch { return {}; }
}

/** Soma um evento na fila do dia (puro). Mantém no máximo MAX_DIAS_FILA dias. */
export function somar(fila: Fila, dia: string, ev: Evento, n = 1): Fila {
  const d = { ...(fila[dia] ?? {}) };
  d[ev] = (d[ev] ?? 0) + n;
  const nova: Fila = { ...fila, [dia]: d };
  const dias = Object.keys(nova).sort();
  for (const velho of dias.slice(0, Math.max(0, dias.length - MAX_DIAS_FILA))) delete nova[velho];
  return nova;
}

function registrar(m: Mem, dia: string, ev: Evento, n = 1): void {
  if (!ligado(m)) return;
  gravar(m, K.fila, JSON.stringify(somar(lerFila(m), dia, ev, n)));
}

/** Data de instalação (primeira vez que o app abriu com métricas). */
export function instalado(m: Mem, agora: number): string {
  let d = ler(m, K.instalado);
  if (!d) {
    d = dayKey(new Date(agora));
    gravar(m, K.instalado, d);
    gravar(m, K.inicio, String(agora));
  }
  return d;
}

/** Faixa do tempo até a primeira vitória (puro). */
export function faixaVitoria(seg: number): Evento {
  if (seg < 60) return 'vit_1m';
  if (seg < 120) return 'vit_2m';
  if (seg < 300) return 'vit_5m';
  if (seg < 900) return 'vit_15m';
  if (seg < 3600) return 'vit_60m';
  return 'vit_mais';
}

/** Faixa do tamanho da sequência perdida (puro). */
export function faixaQuebra(dias: number): Evento {
  if (dias >= 30) return 'quebra_30';
  if (dias >= 7) return 'quebra_7';
  if (dias >= 3) return 'quebra_3';
  return 'quebra_1';
}

/** Eventos de ontem tirados da sequência e da meta (puro). Contados na primeira abertura do dia. */
export function eventosDeOntem(days: HabitDays, hoje: Date, goal: DailyGoal = DEFAULT_GOAL): Evento[] {
  const dia = (n: number) => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - n, 12);
  const ontem = dayKey(dia(1));
  const out: Evento[] = [];
  if (metGoal(days[ontem], goal)) {
    out.push('seq_mantida', 'meta');
  } else {
    // ontem sem meta: a corrente que termina anteontem (com congelamento) estava viva?
    const antes = streak(days, dia(1), goal);
    if (antes > 0) {
      // ou o congelamento cobriu ontem, ou ela quebrou. Hoje não entra na conta (a meta de hoje não pode "salvar" ontem).
      const semHoje = { ...days };
      delete semHoje[dayKey(hoje)];
      if (streak(semHoje, dia(0), goal) > 0) out.push('seq_congelada');
      else out.push('seq_quebrada', faixaQuebra(antes));
    }
  }
  return out;
}

/** Dias (AAAA-MM-DD) desde o último dia contado até ontem, sem passar de `max` nem de antes da instalação (puro). */
export function diasParaContar(hoje: Date, ultimo: string | null, instalado: string, max = MAX_DIAS_FILA): string[] {
  const out: string[] = [];
  for (let n = 1; n <= max; n++) {
    const d = dayKey(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - n, 12));
    if (d < instalado || (ultimo && d < ultimo)) break;
    out.push(d);
  }
  return out.reverse();
}

/**
 * Chamado ao abrir o app e quando ele volta ao primeiro plano.
 * `days` é opcional: se vier, conta os eventos da sequência de ontem (1 vez por dia).
 */
export function aoAbrir(m: Mem, agora = Date.now(), days?: HabitDays, goal?: DailyGoal): void {
  if (!ligado(m)) return;
  const inst = instalado(m, agora);
  const hoje = dayKey(new Date(agora));
  const ultimoUso = Number(ler(m, K.ultimoUso) ?? 0);
  if (!ultimoUso || agora - ultimoUso > SESSAO_MS) registrar(m, hoje, 'abertura');
  gravar(m, K.ultimoUso, String(agora));
  const ultimoContado = ler(m, K.ultimoAtivo);
  if (ultimoContado !== hoje) {
    gravar(m, K.ultimoAtivo, hoje);
    registrar(m, hoje, 'ativo');
    if (days) {
      // conta cada dia desde a última abertura (quem volta depois de uma pausa também gera o evento da quebra),
      // nunca antes da instalação (o servidor descarta esses dias)
      const h = new Date(agora);
      for (const d of diasParaContar(h, ultimoContado, inst)) {
        const amanhaDeD = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + 1, 12);
        for (const ev of eventosDeOntem(days, amanhaDeD, goal)) registrar(m, d, ev);
      }
    }
  }
}

/** Marca uso (sem contar abertura): mantém a sessão viva enquanto o aluno joga. */
/** Primeira vitória (puzzle certo ou partida vencida). Só conta uma vez por aparelho. */
/** Fase P10: conta um evento de progressão no dia (anônimo, só soma). */
export function contarEvento(ev: Evento, m: Mem = localStorage, agora = Date.now()): void {
  try { registrar(m, dayKey(new Date(agora)), ev); } catch { /* sem armazenamento */ }
}

export function primeiraVitoria(m: Mem, agora = Date.now()): void {
  if (!ligado(m) || ler(m, K.vitoria)) return;
  gravar(m, K.vitoria, '1');
  const inicio = Number(ler(m, K.inicio) ?? agora);
  registrar(m, dayKey(new Date(agora)), faixaVitoria(Math.max(0, (agora - inicio) / 1000)));
}

export function reparou(m: Mem, agora = Date.now()): void {
  registrar(m, dayKey(new Date(agora)), 'seq_reparada');
}

export interface Envio { instalado: string; dias: Fila }

/** Envia a fila ao servidor. Só apaga o que foi aceito; falha de rede deixa para a próxima. */
export async function enviar(m: Mem, url: string, f: typeof fetch = fetch): Promise<boolean> {
  if (!url || !ligado(m)) return false;
  const fila = lerFila(m);
  if (Object.keys(fila).length === 0) return true;
  const inst = ler(m, K.instalado);
  if (!inst) return false;
  try {
    const r = await f(`${url}/v1/metricas`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ instalado: inst, dias: fila } satisfies Envio),
      keepalive: true,
    });
    // 4xx: o servidor nunca vai aceitar esta fila (formato velho ou dia inválido): descarta para não travar as próximas
    if (r.status >= 400 && r.status < 500 && r.status !== 429) { try { m.removeItem(K.fila); } catch { /* */ } return false; }
    if (!r.ok) return false;
    // o que chegou durante o envio continua na fila
    const agora = lerFila(m);
    for (const [dia, evs] of Object.entries(fila)) {
      for (const [ev, n] of Object.entries(evs)) {
        const resto = (agora[dia]?.[ev as Evento] ?? 0) - (n ?? 0);
        if (agora[dia]) { if (resto > 0) agora[dia][ev as Evento] = resto; else delete agora[dia][ev as Evento]; }
      }
      if (agora[dia] && Object.keys(agora[dia]).length === 0) delete agora[dia];
    }
    gravar(m, K.fila, JSON.stringify(agora));
    return true;
  } catch {
    return false;
  }
}
