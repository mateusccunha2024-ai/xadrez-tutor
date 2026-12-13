// Preferências de tela escolhidas em Configurações. Ficam em settings.tela e vão junto no backup.
import { getSettings } from './settings';

export const CARTOES_INICIO = [
  { id: 'continuar', nome: 'Continuar o estudo' }, { id: 'jogar', nome: 'Jogar' }, { id: 'puzzle', nome: 'Puzzle do dia' },
  { id: 'liga', nome: 'Liga' }, { id: 'missoes', nome: 'Missões' }, { id: 'semana', nome: 'Sua semana' }, { id: 'aula', nome: 'Aula de hoje' },
] as const;

export interface Tela {
  rating: boolean; selos: boolean; sequencia: boolean; pontosPuzzle: boolean; comentario: boolean; figuras: boolean;
  avisos: boolean; avisoLances: boolean; avisoAmigos: boolean;
  /** Ids dos cartões do Início que a pessoa escondeu. */
  ocultos: string[];
}

export const telaPadrao = (): Tela => ({ rating: true, selos: true, sequencia: true, pontosPuzzle: true, comentario: true, figuras: false, avisos: true, avisoLances: true, avisoAmigos: true, ocultos: [] });

export function parseTela(v: unknown): Tela {
  const d = telaPadrao();
  const j = (v && typeof v === 'object' ? v : {}) as Partial<Record<keyof Tela, unknown>>;
  for (const k of Object.keys(d) as (keyof Tela)[]) if (k !== 'ocultos' && typeof j[k] === 'boolean') (d[k] as boolean) = j[k] as boolean;
  if (Array.isArray(j.ocultos)) d.ocultos = CARTOES_INICIO.map((c) => c.id).filter((id) => (j.ocultos as unknown[]).includes(id));
  return d;
}

export const lerTela = (): Tela => getSettings().get().tela;
export const mudarTela = (p: Partial<Tela>): void => { getSettings().update({ tela: { ...lerTela(), ...p } }); };

/** Um aviso dentro do app pode aparecer? 'vez' = meus lances; o resto vem de amigos. */
export function avisoLiberado(tipo: string | undefined, t: Tela = lerTela()): boolean {
  return t.avisos && (tipo === 'vez' ? t.avisoLances : t.avisoAmigos);
}
