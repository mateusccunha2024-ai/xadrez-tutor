/** Geometria da lista de mensagens: preserva a posição quando o usuário lê o histórico. */
export interface MedidasRolagem { scrollHeight: number; scrollTop: number; clientHeight: number }

/** Considera que o usuário está no fim quando faltam até 120 px para alcançar a última mensagem. */
export function estaPertoDoFim(el: MedidasRolagem, limite = 120): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= limite;
}
