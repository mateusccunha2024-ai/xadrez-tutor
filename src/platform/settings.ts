// Configurações do aparelho (localStorage). Nada sai do aparelho.
import type { CompraPlay } from '../coachclient';
import { DEFAULT_THEME, isThemeId, type ThemeId } from '../ui/themes';
import { parseTela, telaPadrao, type Tela } from './tela';
import { isFundoId } from '../ui/fundos';
import { DEFAULT_ESTILO, isEstiloId, type EstiloId } from '../ui/estilos';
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
  /** Chaves da tela de Configurações (ver platform/tela.ts). */
  tela: Tela;
  /** Desenho de fundo do app (ui/fundos.ts); '' = só a cor do tema. */
  papel: string;
  /** Caixas quase transparentes, deixando o desenho de fundo aparecer. */
  caixasVidro: boolean;
  /** Tema de cores escolhido no Perfil. */
  tema: ThemeId;
  /** Cor da interface (o destaque de um tema). `tema` é o fundo do app. */
  destaque: ThemeId;
  /** Estilo visual (fonte, cantos, sombras), escolhido no Perfil. */
  estilo: EstiloId;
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
  /** Peças com sombra e leve 3D que acompanham a inclinação do celular (padrão: ligado). */
  paralaxe: boolean;
  /** Letras e números nas bordas do tabuleiro (padrão: ligado). */
  coordenadas: boolean;
  /** Destacar as casas do último lance (padrão: ligado). */
  ultimoLance: boolean;
  /** Pontos nas casas para onde a peça tocada pode ir (padrão: ligado). */
  lancesPossiveis: boolean;
  /** Faixa de classificação dos lances sobre o tabuleiro na tela de análise (padrão: ligado). */
  mostrarLancesNoTabuleiro: boolean;
  /** Pré-lance nas partidas (padrão: ligado). */
  premove: boolean;
  /** No pré-lance, promover sempre para dama; desligado, escolher a peça (padrão: ligado). */
  damaSempre: boolean;
  /** Tamanho da letra em % (80–140, padrão 100). */
  fonte: number;
  /** Layout size (icons, components, spacing and touch targets) in % (70-130, default 100). */
  layout: number;
}

export const FONTE = { min: 80, max: 140, passo: 5 } as const;
export const LAYOUT = { min: 70, max: 130, passo: 5 } as const;
/** Arredonda para o passo e limita à faixa; valor inválido vira 100. */
export function escalaDe(v: unknown, f: { min: number; max: number; passo: number }): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 100;
  return Math.min(f.max, Math.max(f.min, Math.round(v / f.passo) * f.passo));
}
/** Versão anterior guardava `tamanho: 'normal' | 'grande' | 'maior'`. */
function escalaAntiga(t: unknown): number {
  return t === 'grande' ? 110 : t === 'maior' ? 125 : 100;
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
  return { onboarded: false, metaMin: 10, som: true, voz: false, tema: DEFAULT_THEME, destaque: DEFAULT_THEME, estilo: DEFAULT_ESTILO, tabuleiro: DEFAULT_BOARD, pecas: DEFAULT_PIECES, somLance: 'madeira', vistos: [], installId: '', compra: null, lembrete: { ativo: false, hora: 19, minuto: 0 }, animacoes: true, paralaxe: true, coordenadas: true, ultimoLance: true, lancesPossiveis: true, mostrarLancesNoTabuleiro: true, premove: true, damaSempre: true, fonte: 100, layout: 100, papel: '', caixasVidro: false, tela: telaPadrao() };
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
      // Antes era uma escolha só: quem não tem `destaque` fica com a cor do próprio tema.
      tela: parseTela(j.tela),
      papel: isFundoId(j.papel) ? j.papel : '',
      caixasVidro: j.caixasVidro === true,
      destaque: isThemeId(j.destaque) ? j.destaque : isThemeId(j.tema) ? j.tema : d.destaque,
      estilo: isEstiloId(j.estilo) ? j.estilo : d.estilo,
      tabuleiro: isBoardId(j.tabuleiro) ? j.tabuleiro : d.tabuleiro,
      pecas: isPieceSetId(j.pecas) ? j.pecas : d.pecas,
      somLance: j.somLance === undefined ? d.somLance : somLanceDe(j.somLance),
      vistos: Array.isArray(j.vistos) ? j.vistos.filter((x): x is string => typeof x === 'string' && REWARDS.some((r) => r.id === x)) : [],
      installId: typeof j.installId === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(j.installId) ? j.installId : '',
      lembrete: parseLembrete(j.lembrete),
      animacoes: j.animacoes !== false,
      paralaxe: j.paralaxe !== false,
      coordenadas: j.coordenadas !== false,
      ultimoLance: j.ultimoLance !== false,
      lancesPossiveis: j.lancesPossiveis !== false,
      mostrarLancesNoTabuleiro: j.mostrarLancesNoTabuleiro !== false,
      premove: j.premove !== false,
      damaSempre: j.damaSempre !== false,
      fonte: j.fonte === undefined ? escalaAntiga((j as { tamanho?: unknown }).tamanho) : escalaDe(j.fonte, FONTE),
      layout: j.layout === undefined ? escalaAntiga((j as { tamanho?: unknown }).tamanho) : escalaDe(j.layout, LAYOUT),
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
