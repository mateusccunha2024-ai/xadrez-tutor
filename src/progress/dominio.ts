// Mapa de domínio por tema tático: progresso visível que só sobe com aprendizado espaçado.
// "Dominado" exige boa taxa de acerto E acertos em 3 dias diferentes (repetir no mesmo dia não basta).
import { errorRate, record, type ThemeStats } from './weakness';

export const DOMINIO_KEY = 'xt.dominio';
const DIAS_GUARDADOS = 5;

export interface TemaDominio extends ThemeStats { dias: string[] }
export type MapaDominio = Record<string, TemaDominio>;
export type NivelDominio = 'novo' | 'aprendendo' | 'firme' | 'dominado';

interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

const dia = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function registrarDominio(m: MapaDominio, tema: string, correto: boolean, now: number): MapaDominio {
  if (!tema) return m;
  const cur = m[tema];
  const base = record(cur ? { [tema]: cur } : {}, tema, correto, now)[tema];
  let dias = cur?.dias ?? [];
  if (correto) {
    const hoje = dia(now);
    if (!dias.includes(hoje)) dias = [...dias, hoje].slice(-DIAS_GUARDADOS);
  }
  return { ...m, [tema]: { ...base, dias } };
}

export interface InfoDominio { tema: string; pct: number; nivel: NivelDominio; tentativas: number; diasCertos: number }

export function infoDominio(tema: string, t: TemaDominio, now: number): InfoDominio {
  const pct = Math.round((1 - errorRate(t, now)) * 100);
  const tentativas = Math.round(t.acertos + t.erros);
  const diasCertos = t.dias.length;
  let nivel: NivelDominio = 'novo';
  if (tentativas >= 3) nivel = 'aprendendo';
  if (tentativas >= 5 && pct >= 65) nivel = 'firme';
  if (tentativas >= 8 && pct >= 80 && diasCertos >= 3) nivel = 'dominado';
  return { tema, pct, nivel, tentativas, diasCertos };
}

const ORDEM: Record<NivelDominio, number> = { dominado: 0, firme: 1, aprendendo: 2, novo: 3 };

/** Lista para a tela: dominados primeiro, depois por % de acerto. */
export function listarDominio(m: MapaDominio, now: number): InfoDominio[] {
  return Object.keys(m)
    .map((k) => infoDominio(k, m[k], now))
    .sort((a, b) => ORDEM[a.nivel] - ORDEM[b.nivel] || b.pct - a.pct || a.tema.localeCompare(b.tema));
}

/** O que falta para o próximo nível, em linguagem simples. */
export function faltaPara(i: InfoDominio): string | null {
  if (i.nivel === 'dominado') return null;
  if (i.tentativas < 8) return `Faltam ${8 - i.tentativas} puzzles para poder dominar`;
  if (i.pct < 80) return 'Acerte mais para passar de 80%';
  return `Acerte em ${3 - i.diasCertos} ${3 - i.diasCertos === 1 ? 'dia diferente' : 'dias diferentes'} para fixar`;
}

export function lerDominio(store: KV): MapaDominio {
  try {
    const raw = JSON.parse(store.getItem(DOMINIO_KEY) ?? '{}') as unknown;
    if (!raw || typeof raw !== 'object') return {};
    const out: MapaDominio = {};
    for (const [k, v] of Object.entries(raw as Record<string, Partial<TemaDominio>>)) {
      if (typeof v?.acertos === 'number' && typeof v.erros === 'number' && typeof v.atualizadoEm === 'number') {
        out[k] = { acertos: v.acertos, erros: v.erros, atualizadoEm: v.atualizadoEm, dias: Array.isArray(v.dias) ? v.dias.filter((d) => typeof d === 'string') : [] };
      }
    }
    return out;
  } catch { return {}; }
}

export function gravarDominio(store: KV, tema: string, correto: boolean, now: number = Date.now()): MapaDominio {
  const m = registrarDominio(lerDominio(store), tema, correto, now);
  try { store.setItem(DOMINIO_KEY, JSON.stringify(m)); } catch { /* sem armazenamento */ }
  return m;
}
