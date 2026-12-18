// Textos da Trilha da semana (puros, testados). O servidor decide os prêmios; aqui só dizemos o que são.
import type { EntregaPasseSrv, PasseSrv, PremioPasseSrv } from '../../online/economia';
import { BAUS, NOME_RARIDADE, SKINS } from '../../../server/src/economia/skins';

const fmt = (n: number) => n.toLocaleString('pt-BR');

export const nomeItem = (id: string): string => SKINS.find((s) => s.id === id)?.nome ?? 'Item da semana';

/** "30 Gold", "Baú de Prata", "Item raro: Peças de Vidro"... */
export function textoPremio(p: PremioPasseSrv, itemSemana = ''): string {
  switch (p.tipo) {
    case 'gold': return `${fmt(p.qtd)} Gold`;
    case 'fragmentos': return `${fmt(p.qtd)} Fragmentos`;
    case 'bau': return BAUS[p.bau].nome;
    case 'ficha': return p.qtd === 1 ? '1 ficha de troca' : `${fmt(p.qtd)} fichas de troca`;
    case 'item': return `Item ${NOME_RARIDADE[p.raridade].toLowerCase()}: ${itemSemana ? nomeItem(itemSemana) : 'surpresa'}`;
  }
}

/** O que veio numa coleta, em uma frase: "Você pegou 30 Gold e Baú de Madeira." */
export function resumoEntregas(es: EntregaPasseSrv[], itemSemana = ''): string {
  if (!es.length) return '';
  const partes = es.map((e) => {
    const t = textoPremio(e.premio, e.item ?? itemSemana);
    if (e.premio.tipo !== 'item' || !e.repetido) return t;
    return e.copia ? `${t} (repetido, virou cópia extra)` : `${t} (repetido, virou ${fmt(e.moedas ?? 0)} Gold)`;
  });
  const lista = partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}`;
  return `Você pegou ${lista}.`;
}

/** Quanto falta para o próximo degrau (null quando a trilha acabou). */
export function faltaParaProximo(p: Pick<PasseSrv, 'xp' | 'xpPorDegrau' | 'total' | 'degrau'>): { degrau: number; faltam: number; noDegrau: number } | null {
  if (p.degrau >= p.total) return null;
  const alvo = (p.degrau + 1) * p.xpPorDegrau;
  return { degrau: p.degrau + 1, faltam: Math.max(0, alvo - p.xp), noDegrau: Math.max(0, p.xp - p.degrau * p.xpPorDegrau) };
}

/** Quando a trilha recomeça, em data e hora de Brasília (sem contagem regressiva). */
export function textoFim(fimEm: string): string {
  const d = new Date(fimEm);
  if (Number.isNaN(d.getTime())) return 'A trilha recomeça toda segunda-feira à 0h (horário de Brasília).';
  const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(d);
  return `A trilha desta semana vai até domingo. Na segunda-feira, ${dia}, à 0h (horário de Brasília), começa uma nova.`;
}

/** Aviso da virada da semana: prêmios que ficaram sem pegar e foram entregues sozinhos. */
export function textoEntregues(degraus: number): string {
  return degraus === 1
    ? 'O prêmio da semana passada que ficou sem pegar já foi para a sua conta.'
    : `Os ${fmt(degraus)} prêmios da semana passada que ficaram sem pegar já foram para a sua conta.`;
}

const CHAVE_AVISO = 'trilha:aviso-entregues';

/** O aviso da virada aparece uma vez por semana (o servidor guarda a informação a semana toda). */
export function avisoEntreguesNovo(semana: string, guardado: string | null): boolean {
  return guardado !== semana;
}

export function lerAvisoVisto(): string | null {
  try { return localStorage.getItem(CHAVE_AVISO); } catch { return null; }
}

export function marcarAvisoVisto(semana: string): void {
  try { localStorage.setItem(CHAVE_AVISO, semana); } catch { /* sem armazenamento */ }
}

// ---- Trilha acendendo: ao abrir a tela, a barra sobe do XP visto da última vez até o de agora,
// e os degraus alcançados nesse meio acendem um por um.
const CHAVE_XP = 'trilha:xp-visto';

/** Degraus (números) alcançados entre `antes` e `agora` (XP da semana). */
export function degrausNovos(antes: number, agora: number, xpPorDegrau: number, total: number): number[] {
  if (!(xpPorDegrau > 0) || agora <= antes) return [];
  const de = Math.min(total, Math.floor(Math.max(0, antes) / xpPorDegrau));
  const ate = Math.min(total, Math.floor(agora / xpPorDegrau));
  return Array.from({ length: Math.max(0, ate - de) }, (_, i) => de + i + 1);
}

/** XP visto da última vez nesta semana (outra semana ou nada guardado = começa do 0 se ainda não viu nada; ver `xpDeInicio`). */
export function xpVistoDe(guardado: string | null, semana: string): number | null {
  if (!guardado) return null;
  const [s, n] = guardado.split('|');
  const v = Number(n);
  return s === semana && Number.isFinite(v) && v >= 0 ? v : null;
}

/** De onde a barra começa: o XP visto (se for desta semana e não maior que o de agora); primeira visita = sem animação. */
export function xpDeInicio(visto: number | null, agora: number): number {
  return visto === null ? agora : Math.min(visto, agora);
}

export function lerXpVisto(): string | null {
  try { return localStorage.getItem(CHAVE_XP); } catch { return null; }
}

export function marcarXpVisto(semana: string, xp: number): void {
  try { localStorage.setItem(CHAVE_XP, `${semana}|${Math.max(0, Math.floor(xp))}`); } catch { /* sem armazenamento */ }
}

/** Atraso (ms) de cada degrau novo acender, depois que a barra começa a subir. */
export const atrasoDegrau = (i: number) => 700 + i * 260;
