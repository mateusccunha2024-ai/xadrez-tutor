// Trilha de finais essenciais da Escola: cada um é treinado contra o motor até vencer (ou empatar, no Philidor) 3 vezes.
import { drillById, type Drill } from './finais';
import type { KV } from './logic';

export const VITORIAS_PARA_DOMINAR = 3;
export interface FinalEscola extends Drill { teoria: string[] }

const base = (id: string): Drill => { const d = drillById(id); if (!d) throw new Error(`final ${id} não existe`); return d; };

export const FINAIS_ESCOLA: FinalEscola[] = [
  { ...base('rei-frente-peao'), id: 'fe-rei-peao', title: 'Rei e peão contra rei',
    teoria: ['Seu rei vai à frente do peão: com o rei na 6ª fileira, o peão promove mesmo se o adversário jogar primeiro.', 'Empurre o peão só quando o seu rei já está na frente, nunca antes.', 'Cuidado com o afogamento: não deixe o rei adversário sem lances quando ele não está em xeque.'] },
  { ...base('oposicao-vencer'), id: 'fe-oposicao', title: 'Oposição',
    teoria: ['Oposição: os dois reis ficam frente a frente com uma casa vazia no meio, e quem precisa mover cede o caminho.', 'Com a oposição, empurre o rei adversário para trás e abra passagem ao peão.', 'Se perdeu a oposição, use um lance de espera do peão para devolvê-la.'] },
  { ...base('lucena'), id: 'fe-lucena', title: 'Posição de Lucena',
    teoria: ['É o final de torre e peão que vence: peão na 7ª, seu rei na frente dele, e o rei adversário cortado na lateral.', 'Passo 1: leve a torre para a 4ª fileira. Passo 2: o rei sai da frente. Passo 3: use a torre como ponte para bloquear os xeques.', 'Pratique até sair sem pensar.'] },
  { ...base('philidor'), id: 'fe-philidor', title: 'Posição de Philidor (defesa)',
    teoria: ['Para empatar com a torre contra torre e peão: mantenha a torre na 6ª fileira, cortando o rei adversário.', 'Quando o peão chegar na 6ª, passe a torre para a fileira de trás e dê xeques de longe.', 'O seu rei fica na casa de promoção ou perto dela.'] },
  { ...base('mate-dama'), id: 'fe-mate-dama', title: 'Mate com dama e rei',
    teoria: ['Corte o rei adversário com a dama a um salto de cavalo de distância e feche a caixa aos poucos.', 'Traga o seu rei para ajudar no último passo.', 'Antes de cada lance, confira se o adversário ainda tem uma casa: se não tiver e não houver xeque, é afogamento.'] },
  { ...base('mate-torre'), id: 'fe-mate-torre', title: 'Mate com torre e rei',
    teoria: ['Use a torre para cortar o rei por fileiras e aproxime o seu rei até ter a oposição.', 'Com a oposição, um xeque de torre na borda dá o mate.', 'Mantenha a torre protegida e longe do rei adversário.'] },
  { id: 'fe-mate-bc', title: 'Mate com bispo e cavalo', tip: 'Leve o rei adversário para o canto da cor do seu bispo. É o mate mais difícil: tenha paciência.', fen: '8/8/8/8/4k3/8/8/KNB5 w - - 0 1', side: 'w', goal: 'win', ideal: 30,
    teoria: ['Só dá mate em cantos da cor do seu bispo: se o rei fugir para o canto errado, leve-o de volta pela diagonal longa.', 'Os três (rei, bispo e cavalo) trabalham juntos: o rei empurra, o bispo corta, o cavalo fecha a casa.', 'Use a "regra do W" do cavalo para arrumar o rei no canto certo. Você tem muitos lances, mas não perca o ritmo.'] },
];

export const FINAIS_ESC_KEY = 'xt.escola.finais';
export type FinaisEscProg = Record<string, number>;

export function parseFinaisEsc(raw: string | null): FinaisEscProg {
  if (!raw) return {};
  try {
    const o = JSON.parse(raw) as unknown;
    const out: FinaisEscProg = {};
    if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) if (typeof v === 'number' && Number.isFinite(v) && v >= 1) out[k] = Math.min(VITORIAS_PARA_DOMINAR, Math.floor(v));
    return out;
  } catch { return {}; }
}
export const loadFinaisEsc = (s: KV): FinaisEscProg => { try { return parseFinaisEsc(s.getItem(FINAIS_ESC_KEY)); } catch { return {}; } };

/** Soma uma vitória (ou empate pedido pelo objetivo). Derrota não tira progresso. Máximo 3. */
export function registrarFinalEsc(p: FinaisEscProg, id: string, sucesso: boolean): FinaisEscProg {
  if (!sucesso) return p;
  return { ...p, [id]: Math.min(VITORIAS_PARA_DOMINAR, (p[id] ?? 0) + 1) };
}
export function salvarFinalEsc(s: KV, id: string, sucesso: boolean): FinaisEscProg {
  const n = registrarFinalEsc(loadFinaisEsc(s), id, sucesso);
  try { s.setItem(FINAIS_ESC_KEY, JSON.stringify(n)); } catch { /* sem armazenamento */ }
  return n;
}
export const finalDominado = (p: FinaisEscProg, id: string): boolean => (p[id] ?? 0) >= VITORIAS_PARA_DOMINAR;
export const progressoFinais = (p: FinaisEscProg): { dominados: number; total: number } => ({ dominados: FINAIS_ESCOLA.filter((f) => finalDominado(p, f.id)).length, total: FINAIS_ESCOLA.length });
/** Primeiro final ainda não dominado (o "nó atual" da trilha), ou null se todos prontos. */
export const finalAtual = (p: FinaisEscProg): FinalEscola | null => FINAIS_ESCOLA.find((f) => !finalDominado(p, f.id)) ?? null;
/** Objetivo em linguagem simples: "vencer" ou "empatar". */
export const verboObjetivo = (d: Drill): string => (d.goal === 'draw' ? 'empatar' : 'vencer');
