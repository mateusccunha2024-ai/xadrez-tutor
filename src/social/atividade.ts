// Lógica pura da atividade dos amigos e do "Assistir" (sem DOM, testável).
import { rotuloRitmo } from '../online/protocol';
import type { AtividadeAmigo, AmigoInfo, EstadoAssistir } from './protocol';

/** Sinal da Escola a cada ~60 s (o servidor guarda por ~2 min). */
export const ATIVIDADE_INTERVALO_MS = 60_000;
/** Tela "Assistindo": polling a cada ~3 s. */
export const ASSISTIR_POLL_MS = 3_000;
export const AVISO_ATRASO = 'Ao vivo com atraso de 1 lance (fair play)';

const CHAVE_OPCAO = 'metchess.atividade.mostrar';

/** Texto da lista de amigos; undefined = sem atividade. */
export function textoAtividade(a?: AtividadeAmigo): string | undefined {
  if (!a) return undefined;
  if (a.tipo === 'jogando') return `Jogando contra ${a.contra} (${rotuloRitmo(a.ritmo)})`;
  return `Treinando na Escola: Nível ${a.nivel} — ${a.licao}`;
}

/** Só quem está numa partida ao vivo (com id) pode ser assistido. */
export function podeAssistir(a: Pick<AmigoInfo, 'atividade'>): string | null {
  const t = a.atividade;
  return t && t.tipo === 'jogando' && t.ao_vivo && t.jogoId ? t.jogoId : null;
}

/** Corpo do sinal da Escola (null = inválido, não envia). */
export function corpoAtividade(nivel: number, licao: string): { nivel: number; licao: string } | null {
  const t = licao.replace(/\s+/g, ' ').trim().slice(0, 60);
  return Number.isInteger(nivel) && nivel >= 1 && t ? { nivel, licao: t } : null;
}

type Kv = Pick<Storage, 'getItem' | 'setItem'>;
/** Opção "Mostrar para amigos o que estou fazendo" (padrão ligada). */
export function lerOpcaoAtividade(s: Kv = localStorage): boolean {
  try { return s.getItem(CHAVE_OPCAO) !== '0'; } catch { return true; }
}
export function salvarOpcaoAtividade(v: boolean, s: Kv = localStorage): void {
  try { s.setItem(CHAVE_OPCAO, v ? '1' : '0'); } catch { /* sem armazenamento */ }
}

/** Relógio aproximado: só o lado da vez desconta, desde o recebimento. Parado quando terminou. */
export function relogioAssistir(e: Pick<EstadoAssistir, 'relogio' | 'vez' | 'fim' | 'ply'>, recebidoEm: number, agora: number): { b: number; p: number } {
  if (e.fim || e.ply < 2) return { ...e.relogio };
  const gasto = Math.max(0, agora - recebidoEm);
  return { b: Math.max(0, e.relogio.b - (e.vez === 'b' ? gasto : 0)), p: Math.max(0, e.relogio.p - (e.vez === 'p' ? gasto : 0)) };
}

const MOTIVOS: Record<string, string> = {
  'xeque-mate': 'xeque-mate', tempo: 'tempo esgotado', desistencia: 'desistência', abandono: 'abandono', afogamento: 'afogamento',
  'empate-acordado': 'empate combinado', material: 'material insuficiente', repeticao: 'repetição', '50-lances': 'regra dos 50 lances', abortada: 'partida cancelada',
};
/** "Brancas venceram por xeque-mate" etc. */
export function textoResultado(f: { resultado: string; motivo: string }): string {
  const m = MOTIVOS[f.motivo] ?? f.motivo;
  if (f.resultado === '1/2-1/2') return `Empate (${m})`;
  return `${f.resultado === '1-0' ? 'Brancas' : 'Pretas'} venceram por ${m}`;
}

/** Mensagem de erro do Assistir (404 = não achou/sem permissão, sem revelar o motivo). */
export function erroAssistir(status: number): string {
  if (status === 404) return 'Esta partida não está disponível para você assistir.';
  if (status === 0) return 'Sem conexão. Tentando de novo...';
  return 'Não consegui carregar a partida.';
}
