// Configurações do aparelho (localStorage). Nada sai do aparelho.
import type { CompraPlay } from '../coachclient';
import { DEFAULT_THEME, isThemeId, type ThemeId } from '../ui/themes';
import { DEFAULT_BOARD, isBoardId } from '../ui/boards';
import { DEFAULT_PIECES, isPieceSetId, somLanceDe, REWARDS, type SomLance } from '../ui/collection';

export type MetaMin = 5 | 10 | 15;
export const METAS: MetaMin[] = [5, 10, 15];

export interface Settings {
  /** Já fez a apresentação / teste de nível. */
  onboarded: boolean;
  metaMin: MetaMin;
  som: boolean;
  voz: boolean;
  /** Tema de cores escolhido no Perfil. */
  tema: ThemeId;
  /** Tabuleiro e conjunto de peças escolhidos (precisam estar desbloqueados). */
  tabuleiro: string;
  pecas: string;
  /** Estilo do som de lance. */
  somLance: SomLance;
  /** Ids de recompensas já anunciadas (modal "Novo tabuleiro desbloqueado!"). */
  vistos: string[];
  /** Identificador anônimo do aparelho para o servidor (16-64 chars [A-Za-z0-9_-]). */
  installId: string;
  /** Última compra Play conhecida (para renovar a sessão do servidor). */
  compra: CompraPlay | null;
  /** Lembrete diário (notificação local). */
  lembrete: Lembrete;
  /** Animações e movimentos suaves (padrão: ligado). */
  animacoes: boolean;
  /** Tamanho do texto e da interface. */
  tamanho: Tamanho;
}

export type Tamanho = 'normal' | 'grande' | 'maior';
export const TAMANHOS: { id: Tamanho; nome: string }[] = [
  { id: 'normal', nome: 'Normal' }, { id: 'grande', nome: 'Grande' }, { id: 'maior', nome: 'Maior' },
];
export function tamanhoDe(v: unknown): Tamanho {
  return v === 'grande' || v === 'maior' ? v : 'normal';
}

export interface Lembrete { ativo: boolean; hora: number; minuto: number }

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const KEY = 'xt.settings';

function memoryKV(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

function defaultKV(): KV {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch { /* acesso negado */ }
  return memoryKV();
}

export function newInstallId(rand: () => number = Math.random): string {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = 'xt';
  for (let i = 0; i < 26; i++) s += abc[Math.floor(rand() * abc.length)];
  return s;
}

export function defaultSettings(): Settings {
  return { onboarded: false, metaMin: 10, som: true, voz: false, tema: DEFAULT_THEME, tabuleiro: DEFAULT_BOARD, pecas: DEFAULT_PIECES, somLance: 'madeira', vistos: [], installId: '', compra: null, lembrete: { ativo: false, hora: 19, minuto: 0 }, animacoes: true, tamanho: 'normal' };
}

function parseLembrete(v: unknown): Lembrete {
  const l = (v && typeof v === 'object' ? v : {}) as Partial<Lembrete>;
  const int = (n: unknown, max: number, d: number) =>
    typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max ? n : d;
  return { ativo: l.ativo === true, hora: int(l.hora, 23, 19), minuto: int(l.minuto, 59, 0) };
}

/** Lê e sanitiza (valores inválidos voltam ao padrão). */
export function parseSettings(raw: string | null): Settings {
  const d = defaultSettings();
  if (!raw) return d;
  try {
    const j = JSON.parse(raw) as Partial<Settings>;
    return {
      onboarded: j.onboarded === true,
      metaMin: METAS.includes(j.metaMin as MetaMin) ? (j.metaMin as MetaMin) : d.metaMin,
      som: j.som !== false,
      voz: j.voz === true,
      tema: isThemeId(j.tema) ? j.tema : d.tema,
      tabuleiro: isBoardId(j.tabuleiro) ? j.tabuleiro : d.tabuleiro,
      pecas: isPieceSetId(j.pecas) ? j.pecas : d.pecas,
      somLance: j.somLance === undefined ? d.somLance : somLanceDe(j.somLance),
      vistos: Array.isArray(j.vistos) ? j.vistos.filter((x): x is string => typeof x === 'string' && REWARDS.some((r) => r.id === x)) : [],
      installId: typeof j.installId === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(j.installId) ? j.installId : '',
      lembrete: parseLembrete(j.lembrete),
      animacoes: j.animacoes !== false,
      tamanho: tamanhoDe(j.tamanho),
      compra:
        j.compra && typeof j.compra.purchaseToken === 'string' && typeof j.compra.productId === 'string'
          ? { purchaseToken: j.compra.purchaseToken, productId: j.compra.productId }
          : null,
    };
  } catch {
    return d;
  }
}

export class SettingsStore {
  private cur: Settings;
  private subs = new Set<() => void>();
  constructor(private readonly kv: KV = defaultKV(), private readonly rand: () => number = Math.random) {
    this.cur = parseSettings(this.kv.getItem(KEY));
    if (!this.cur.installId) {
      this.cur = { ...this.cur, installId: newInstallId(this.rand) };
      this.persist();
    }
  }
  get(): Settings {
    return this.cur;
  }
  update(patch: Partial<Settings>): Settings {
    this.cur = { ...this.cur, ...patch };
    this.persist();
    this.subs.forEach((f) => f());
    return this.cur;
  }
  subscribe(f: () => void): () => void {
    this.subs.add(f);
    return () => this.subs.delete(f);
  }
  private persist() {
    try { this.kv.setItem(KEY, JSON.stringify(this.cur)); } catch { /* cota cheia: segue em memória */ }
  }
}

let shared: SettingsStore | null = null;
/** Configurações únicas do app. */
export function getSettings(): SettingsStore {
  return (shared ??= new SettingsStore());
}
