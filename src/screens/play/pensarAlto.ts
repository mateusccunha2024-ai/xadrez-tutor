// "Pensar alto": compara a explicação do aluno (palavras-chave) com o que o motor vê no melhor lance. Lógica pura.
import { Chess } from 'chess.js';
import { normalizar } from '../../chess/falaLance';

export type Tema = 'ataque' | 'defesa' | 'centro' | 'xeque' | 'troca' | 'desenvolvimento' | 'rei';

export const NOME_TEMA: Record<Tema, string> = {
  ataque: 'ataque', defesa: 'defesa', centro: 'controle do centro', xeque: 'xeque', troca: 'troca de peças',
  desenvolvimento: 'desenvolvimento das peças', rei: 'segurança do rei',
};

const RAIZES: Record<Tema, string[]> = {
  ataque: ['atac', 'ataq', 'ameac', 'pression', 'investid'],
  defesa: ['defend', 'defes', 'proteg', 'salv', 'escap', 'fugir', 'recu'],
  centro: ['centro', 'central'],
  xeque: ['xeque', 'cheque', 'mate'],
  troca: ['troc', 'captur', 'toma', 'comer', 'ganhar a peca', 'ganhar peca'],
  desenvolvimento: ['desenvolv', 'tirar', 'sair', 'saida', 'ativar', 'colocar a peca'],
  rei: ['roque', ' rei ', 'seguranca', 'abrigar'],
};

/** Temas que o aluno citou (por raiz de palavra, sem acento). */
export function temasCitados(texto: string): Tema[] {
  const t = ` ${normalizar(texto)} `;
  return (Object.keys(RAIZES) as Tema[]).filter((k) => RAIZES[k].some((r) => t.includes(r)));
}

const VALOR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const CENTRO = new Set(['d4', 'e4', 'd5', 'e5']);

/** O que o lance (UCI) faz na posição, em temas. */
export function temasDoLance(fen: string, uci: string): Tema[] {
  const out = new Set<Tema>();
  try {
    const c = new Chess(fen);
    const eu = c.turn();
    const ele = eu === 'w' ? 'b' : 'w';
    const from = uci.slice(0, 2), to = uci.slice(2, 4);
    const estavaAtacada = c.attackers(from as never, ele).length > 0;
    const m = c.move({ from, to, promotion: uci[4] });
    if (m.san.includes('+') || m.san.includes('#')) out.add('xeque');
    if (m.captured) out.add('troca');
    if (CENTRO.has(m.to)) out.add('centro');
    if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === (eu === 'w' ? '1' : '8')) out.add('desenvolvimento');
    if (m.flags.includes('k') || m.flags.includes('q') || m.piece === 'k') out.add('rei');
    if (estavaAtacada && !m.captured && m.piece !== 'p') out.add('defesa');
    // ataque: a peça movida passa a atacar algo de valor igual/maior ou sem defesa
    for (const fila of c.board()) {
      for (const sq of fila) {
        if (!sq || sq.color !== ele || sq.type === 'k') continue;
        if (!c.attackers(sq.square as never, eu).includes(m.to as never)) continue;
        if (VALOR[sq.type]! >= VALOR[m.piece]! || c.attackers(sq.square as never, ele).length === 0) out.add('ataque');
      }
    }
  } catch { /* lance inválido: sem temas */ }
  return [...out];
}

const lista = (t: Tema[]): string => {
  const n = t.map((x) => NOME_TEMA[x]);
  return n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`;
};

/** Frase sobre o placar, do ponto de vista de quem joga. */
export function textoAvaliacao(cp: number | null, mate: number | null): string {
  if (mate !== null) return mate > 0 ? 'O motor vê um mate a seu favor.' : 'Cuidado: o motor vê um mate contra você.';
  if (cp === null) return '';
  if (cp > 150) return 'O motor acha que você está bem melhor.';
  if (cp > 40) return 'O motor acha que você está um pouco melhor.';
  if (cp >= -40) return 'O motor acha a posição equilibrada.';
  if (cp >= -150) return 'O motor acha que você está um pouco pior.';
  return 'O motor acha que você está em apuros.';
}

export interface EntradaComentario { texto: string; temasMotor: Tema[]; cp: number | null; mate: number | null }

/** Comentário do professor. Não entrega o lance: só diz que ideias o motor enxerga. */
export function comentarExplicacao(e: EntradaComentario): string {
  if (!e.texto.trim()) return 'Não ouvi nada. Conte o que você quer fazer: atacar, defender, ocupar o centro, dar xeque, trocar peças...';
  const citados = temasCitados(e.texto);
  const comuns = citados.filter((t) => e.temasMotor.includes(t));
  const faltou = e.temasMotor.filter((t) => !citados.includes(t));
  const partes: string[] = [];
  if (!citados.length) partes.push('Não achei um plano claro na sua fala (ataque, defesa, centro, xeque, troca...). Tente dizer o que quer atacar ou defender.');
  else if (comuns.length) partes.push(`Boa! Você falou de ${lista(comuns)} e o motor também vê isso como importante aqui.`);
  else partes.push(`Você pensou em ${lista(citados)}, mas o motor enxerga outra ideia nesta posição.`);
  if (e.temasMotor.length === 0) partes.push('O melhor lance do motor é calmo: não tem xeque, troca nem ameaça direta.');
  else if (faltou.length) partes.push(`Olhe também para ${lista(faltou)}.`);
  const av = textoAvaliacao(e.cp, e.mate);
  if (av) partes.push(av);
  partes.push('Quer conferir? Toque em Dica.');
  return partes.join(' ');
}
