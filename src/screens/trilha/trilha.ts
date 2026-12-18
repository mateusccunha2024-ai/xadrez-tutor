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
