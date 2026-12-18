// Contas puras da tela de recompensa: que baú desenhar, a cor e a lista de prêmios de cada resgate.
import { BAUS, NOME_RARIDADE, skinPorId, type TipoBau } from '../../../server/src/economia/skins';

export type TipoPremioFx = 'gold' | 'xp' | 'fragmentos' | 'bau' | 'item' | 'ficha';
/** Um prêmio na tela: `qtd` conta de 0 até o valor; `bau` desenha o baú pequeno; `cor` pinta o item pela raridade. */
export interface PremioFx { tipo: TipoPremioFx; qtd?: number; texto: string; bau?: TipoBau; cor?: string; nota?: string }

/** Raridade do baú diário/da liga → arte do baú e cor do brilho. */
export type RaridadeResgate = 'comum' | 'boa' | 'rara' | 'lendaria' | 'liga';
export const BAU_DA_RARIDADE: Record<RaridadeResgate, TipoBau> = { comum: 'madeira', boa: 'prata', rara: 'real', lendaria: 'mestre', liga: 'real' };
export const COR_RESGATE: Record<RaridadeResgate, string> = { comum: '#5fcf73', boa: '#5aa9ff', rara: '#b26eff', lendaria: '#f0c14b', liga: '#f0c14b' };
/** Força da animação (0 a 4): mais forte = treme mais, mais faíscas, som mais longo. */
export const FORCA_RESGATE: Record<RaridadeResgate, number> = { comum: 0, boa: 1, rara: 2, lendaria: 4, liga: 3 };
export const COR_ITEM = { comum: '#9aa4b2', raro: '#3b9dff', epico: '#a45cff', mitico: '#ff4d6a', lendario: '#ffc22e' } as const;
const ORDEM_BAU: TipoBau[] = ['madeira', 'prata', 'real', 'mestre'];

const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Gold e XP (o que missões, baú diário e baú da liga dão), só o que veio maior que zero. */
export function premiosBasicos(moedas: number, xp = 0): PremioFx[] {
  const out: PremioFx[] = [];
  if (moedas > 0) out.push({ tipo: 'gold', qtd: moedas, texto: 'Gold' });
  if (xp > 0) out.push({ tipo: 'xp', qtd: xp, texto: 'XP' });
  return out;
}

type PremioPasse = { tipo: 'gold'; qtd: number } | { tipo: 'fragmentos'; qtd: number } | { tipo: 'bau'; bau: TipoBau } | { tipo: 'ficha'; qtd: number } | { tipo: 'item'; raridade: keyof typeof COR_ITEM };
interface EntregaPasse { premio: PremioPasse; item?: string; repetido?: boolean; copia?: boolean; moedas?: number }

/** Prêmios de uma coleta da Trilha, somando o que é igual (Gold com Gold, o mesmo baú junto). */
export function premiosDaTrilha(es: readonly EntregaPasse[]): PremioFx[] {
  let gold = 0; let frag = 0; let fichas = 0;
  const baus = new Map<TipoBau, number>();
  const itens: PremioFx[] = [];
  for (const e of es) {
    const p = e.premio;
    if (p.tipo === 'gold') gold += p.qtd;
    else if (p.tipo === 'fragmentos') frag += p.qtd;
    else if (p.tipo === 'ficha') fichas += p.qtd;
    else if (p.tipo === 'bau') baus.set(p.bau, (baus.get(p.bau) ?? 0) + 1);
    else {
      const s = e.item ? skinPorId(e.item) : undefined;
      const nota = e.repetido ? (e.copia ? 'Repetido: virou cópia extra' : `Repetido: virou ${fmt(e.moedas ?? 0)} Gold`) : 'Novo na Coleção';
      itens.push({ tipo: 'item', texto: s ? s.nome : `Item ${NOME_RARIDADE[p.raridade].toLowerCase()}`, cor: COR_ITEM[p.raridade], nota });
    }
  }
  const out: PremioFx[] = [];
  if (gold) out.push({ tipo: 'gold', qtd: gold, texto: 'Gold' });
  for (const t of ORDEM_BAU) { const n = baus.get(t); if (n) out.push({ tipo: 'bau', qtd: n, bau: t, texto: BAUS[t].nome }); }
  out.push(...itens);
  if (fichas) out.push({ tipo: 'ficha', qtd: fichas, texto: fichas === 1 ? 'Ficha de troca' : 'Fichas de troca' });
  if (frag) out.push({ tipo: 'fragmentos', qtd: frag, texto: 'Fragmentos' });
  return out;
}

/** O baú mais valioso entre os prêmios (para desenhar a abertura); nenhum = sem baú. */
export function melhorBau(ps: readonly PremioFx[]): TipoBau | undefined {
  let m = -1;
  for (const p of ps) if (p.tipo === 'bau' && p.bau) m = Math.max(m, ORDEM_BAU.indexOf(p.bau));
  return m >= 0 ? ORDEM_BAU[m] : undefined;
}

/** Tempos (ms) da sequência. Com `bau`: cai, carrega e estoura; sem: só o estouro. */
export function tempos(forca: number, comBau: boolean) {
  const cai = comBau ? 550 : 0;
  const carga = comBau ? 900 + forca * 150 : 0;
  const estouro = 600;
  return { cai, carga, estouro, inicioPremios: cai + carga + estouro, porPremio: 320 };
}
