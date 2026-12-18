// Preferências de tela escolhidas em Configurações. Ficam em settings.tela e vão junto no backup.
import { getSettings } from './settings';

export const CARTOES_INICIO = [
  { id: 'continuar', nome: 'Continuar o estudo' }, { id: 'jogar', nome: 'Jogar' }, { id: 'puzzle', nome: 'Puzzle do dia' },
  { id: 'liga', nome: 'Liga' }, { id: 'missoes', nome: 'Missões' }, { id: 'semana', nome: 'Sua semana' }, { id: 'aula', nome: 'Aula de hoje' },
] as const;

export interface Tela {
  rating: boolean; selos: boolean; sequencia: boolean; pontosPuzzle: boolean; comentario: boolean; figuras: boolean;
  avisos: boolean; avisoLances: boolean; avisoAmigos: boolean;
  popupMsg: boolean; vibrarMsg: boolean;
  /** Ids dos cartões do Início que a pessoa escondeu. */
  ocultos: string[];
  /** Barra de navegação: ordem dos itens e quais ficam no painel "Mais". */
  barra: Barra;
}

export interface Barra { ordem: string[]; fora: string[] }
export const ITENS_BARRA = ['home', 'train', 'aberturas', 'play', 'rankings', 'colecao', 'leilao', 'profile'];
/** Cabem 6 num celular de 360px. */
export const MAX_NA_BARRA = 6;
// o Perfil começa no "Mais" (tem cartão próprio lá em cima) e as Aberturas também (estão em Treinar)
export const barraPadrao = (): Barra => ({ ordem: [...ITENS_BARRA], fora: ['aberturas', 'profile'] });

/** Ids desconhecidos saem, itens que faltam voltam ao fim e o Início nunca é escondido. */
export function parseBarra(v: unknown): Barra {
  const j = (v && typeof v === 'object' ? v : {}) as Partial<Barra>;
  if (!Array.isArray(j.ordem) && !Array.isArray(j.fora)) return barraPadrao(); // nada salvo ainda
  const lista = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((i): i is string => ITENS_BARRA.includes(i as string)))] : []);
  const ordem = lista(j.ordem);
  // quem já tinha salvo a barra antes da Coleção: ela entra antes do Perfil, não no fim
  if (ordem.length && !ordem.includes('colecao') && ordem.includes('profile')) ordem.splice(ordem.indexOf('profile'), 0, 'colecao');
  const fora = lista(j.fora).filter((i) => i !== 'home');
  // barra salva antes das Aberturas (ou nenhuma): ela entra depois de Treinar e o Perfil vai para o "Mais"
  if (!ordem.includes('aberturas')) {
    if (ordem.includes('train')) ordem.splice(ordem.indexOf('train') + 1, 0, 'aberturas');
    if (!fora.includes('profile')) fora.push('profile');
  }
  if (!ordem.length) return { ...barraPadrao(), fora };
  // barra salva antes do Leilão: ele entra logo depois da Coleção; se a barra passar de 6, as Aberturas vão
  // para o "Mais" (se já estavam lá, o Leilão é que vai)
  if (!ordem.includes('leilao')) {
    ordem.splice(ordem.includes('colecao') ? ordem.indexOf('colecao') + 1 : ordem.length, 0, 'leilao');
    const completa = [...ordem, ...ITENS_BARRA.filter((i) => !ordem.includes(i))];
    if (completa.filter((i) => !fora.includes(i)).length > MAX_NA_BARRA) fora.push(fora.includes('aberturas') ? 'leilao' : 'aberturas');
  }
  return { ordem: [...ordem, ...ITENS_BARRA.filter((i) => !ordem.includes(i))], fora };
}

export function separarBarra<T extends { key: string }>(itens: T[], b: Barra): { naBarra: T[]; noMais: T[] } {
  const ordenados = b.ordem.map((k) => itens.find((i) => i.key === k)).filter((i): i is T => !!i);
  return { naBarra: ordenados.filter((i) => !b.fora.includes(i.key)), noMais: ordenados.filter((i) => b.fora.includes(i.key)) };
}

export function mover<T>(lista: T[], de: number, para: number): T[] {
  const n = [...lista];
  const [x] = n.splice(de, 1);
  n.splice(Math.max(0, Math.min(n.length, para)), 0, x);
  return n;
}

export const telaPadrao = (): Tela => ({ rating: true, selos: true, sequencia: true, pontosPuzzle: true, comentario: true, figuras: false, avisos: true, avisoLances: true, avisoAmigos: true, popupMsg: true, vibrarMsg: true, ocultos: [], barra: barraPadrao() });

export function parseTela(v: unknown): Tela {
  const d = telaPadrao();
  const j = (v && typeof v === 'object' ? v : {}) as Partial<Record<keyof Tela, unknown>>;
  for (const k of Object.keys(d) as (keyof Tela)[]) if (typeof d[k] === 'boolean' && typeof j[k] === 'boolean') (d[k] as boolean) = j[k] as boolean;
  d.barra = parseBarra(j.barra);
  if (Array.isArray(j.ocultos)) d.ocultos = CARTOES_INICIO.map((c) => c.id).filter((id) => (j.ocultos as unknown[]).includes(id));
  return d;
}

export const lerTela = (): Tela => getSettings().get().tela;
export const mudarTela = (p: Partial<Tela>): void => { getSettings().update({ tela: { ...lerTela(), ...p } }); };

/** Um aviso dentro do app pode aparecer? 'vez' = meus lances; o resto vem de amigos. */
export function avisoLiberado(tipo: string | undefined, t: Tela = lerTela()): boolean {
  return t.avisos && (tipo === 'vez' ? t.avisoLances : t.avisoAmigos);
}

/** Popup e vibração de mensagem dependem de "Mostrar alertas" e dos avisos de amigos. */
export const mensagemLiberada = (k: 'popupMsg' | 'vibrarMsg', t: Tela = lerTela()): boolean => avisoLiberado('msg', t) && t[k];
