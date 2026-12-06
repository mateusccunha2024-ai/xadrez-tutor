// "Por que esse lance?": depois de um acerto, o aluno escolhe entre 3 razões. Lógica pura.
import { Chess } from 'chess.js';
import { hash } from './escolaMetodo';

export type Razao = 'ameaca' | 'defesa' | 'plano';
export interface OpcaoPorque { id: Razao; label: string }
export interface Porque { pergunta: string; opcoes: OpcaoPorque[]; correta: Razao; explicacao: string }

const LABEL: Record<Razao, string> = {
  ameaca: 'Cria uma ameaça',
  defesa: 'Defende uma peça em perigo',
  plano: 'Melhora a posição (plano)',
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
    if (san.endsWith('#')) return 'Dá xeque-mate: a ameaça já vira vitória.';
    if (san.endsWith('+')) return 'Dá xeque e obriga o adversário a responder, ganhando tempo.';
    if (san.includes('x')) return 'Captura material e tira uma peça do adversário.';
    return 'Cria uma ameaça concreta que o adversário precisa resolver.';
  }
  if (r === 'defesa') return 'Resolve a ameaça do adversário: protege a peça ou sai do ataque.';
  return 'Não ameaça nada na hora, mas melhora suas peças e prepara o próximo lance.';
}

/** Pergunta com 3 opções (ordem girada de forma estável pela posição). */
export function gerarPorque(fen: string, san: string): Porque {
  const correta = razaoDoLance(fen, san);
  const ids: Razao[] = ['ameaca', 'defesa', 'plano'];
  const giro = hash(fen + san) % 3;
  const ordem = ids.map((_, i) => ids[(i + giro) % 3]);
  return { pergunta: 'Por que esse lance é bom?', opcoes: ordem.map((id) => ({ id, label: LABEL[id] })), correta, explicacao: explicarRazao(san, correta) };
}

export function responderPorque(q: Porque, id: string): { ok: boolean; texto: string } {
  return id === q.correta
    ? { ok: true, texto: `Isso! ${q.explicacao}` }
    : { ok: false, texto: `Quase. O motivo principal era: ${LABEL[q.correta].toLowerCase()}. ${q.explicacao}` };
}
