// "Por que esse lance?": depois de um acerto, o aluno escolhe entre 3 razões. Lógica pura.
import { Chess } from 'chess.js';
import { hash } from './escolaMetodoDados';

export type Razao = 'ameaca' | 'defesa' | 'plano';
export interface OpcaoPorque { id: Razao; label: string }
export interface Porque { pergunta: string; opcoes: OpcaoPorque[]; correta: Razao; explicacao: string; regra: string; checagem: string }

const LABEL: Record<Razao, string> = {
  ameaca: 'Cria uma ameaça',
  defesa: 'Defende uma peça em perigo',
  plano: 'Melhora a posição (plano)',
};
/** Regra geral para levar, por razão. */
export const REGRA_RAZAO: Record<Razao, string> = {
  ameaca: 'Lance que ameaça algo obriga o adversário a responder. Você manda no jogo.',
  defesa: 'Antes de atacar, veja o que o adversário quer fazer. Defender vem primeiro.',
  plano: 'Sem ameaça à vista, melhore a peça que menos trabalha.',
};
/** Mini-checagem, por razão. */
export const CHECAGEM_RAZAO: Record<Razao, string> = {
  ameaca: 'No próximo lance, procure um xeque, uma captura ou uma ameaça.',
  defesa: 'No próximo lance, pergunte: o que o adversário ameaça agora?',
  plano: 'No próximo lance, qual das suas peças está mais parada?',
};
const VALOR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/** Mesma posição, mas com a vez trocada (passa a vez), sem en passant. null se o rei estiver em xeque. */
function passarVez(fen: string): Chess | null {
  const p = fen.split(' ');
  p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-';
  try { return new Chess(p.join(' ')); } catch { return null; }
}

/** Capturas "boas" para quem joga na posição: pegam peça mais valiosa ou peça sem proteção. */
export function capturasBoas(fen: string): number {
  let g: Chess;
  try { g = new Chess(fen); } catch { return 0; }
  let n = 0;
  for (const m of g.moves({ verbose: true })) {
    if (!m.captured) continue;
    const ganha = VALOR[m.captured] - VALOR[m.piece];
    if (ganha > 0 && m.captured !== 'k') { n++; continue; }
    const t = new Chess(g.fen());
    t.move(m);
    if (m.captured !== 'k' && !t.isAttacked(m.to as never, t.turn())) n++;
  }
  return n;
}

/** Classifica o lance: ameaça (xeque, captura ou nova ameaça), defesa (apaga ameaça do adversário) ou plano. */
export function razaoDoLance(fen: string, san: string): Razao {
  let g: Chess;
  try { g = new Chess(fen); } catch { return 'plano'; }
  let m;
  try { m = g.move(san); } catch { return 'plano'; }
  if (m.san.endsWith('#') || m.san.endsWith('+') || m.captured) return 'ameaca';
  const antes = passarVez(fen);
  const depoisAdv = capturasBoas(g.fen()); // ameaças que o adversário (que joga agora) tem
  const antesAdv = antes ? capturasBoas(antes.fen()) : 0; // idem, antes do lance (adversário jogaria)
  const proprias = passarVez(g.fen());
  if (antesAdv > 0 && depoisAdv < antesAdv) return 'defesa';
  if (proprias && capturasBoas(proprias.fen()) > 0) return 'ameaca';
  return 'plano';
}

export function explicarRazao(san: string, r: Razao): string {
  if (r === 'ameaca') {
    if (san.endsWith('#')) return 'Esse lance dá xeque-mate. A ameaça já virou vitória.';
    if (san.endsWith('+')) return 'Esse lance dá xeque. O adversário precisa responder, e você ganha tempo.';
    if (san.includes('x')) return 'Esse lance captura uma peça. Você fica com mais material.';
    return 'Esse lance cria uma ameaça concreta. O adversário precisa resolver.';
  }
  if (r === 'defesa') return 'Esse lance resolve a ameaça do adversário. A peça fica protegida ou sai do ataque.';
  return 'Esse lance não ameaça nada agora. Ele melhora suas peças e prepara o próximo lance.';
}

/** Pergunta com 3 opções (ordem girada de forma estável pela posição). */
export function gerarPorque(fen: string, san: string): Porque {
  const correta = razaoDoLance(fen, san);
  const ids: Razao[] = ['ameaca', 'defesa', 'plano'];
  const giro = hash(fen + san) % 3;
  const ordem = ids.map((_, i) => ids[(i + giro) % 3]);
  return { pergunta: 'Você acertou. Agora, com calma: por que esse lance é bom?', opcoes: ordem.map((id) => ({ id, label: LABEL[id] })), correta, explicacao: explicarRazao(san, correta), regra: REGRA_RAZAO[correta], checagem: CHECAGEM_RAZAO[correta] };
}

export function responderPorque(q: Porque, id: string): { ok: boolean; texto: string } {
  return id === q.correta
    ? { ok: true, texto: `Isso mesmo! ${q.explicacao} Para levar: ${q.regra} Mini-checagem: ${q.checagem}` }
    : { ok: false, texto: `Quase. O motivo principal era: ${LABEL[q.correta].toLowerCase()}. ${q.explicacao} Para levar: ${q.regra} Mini-checagem: ${q.checagem}` };
}
