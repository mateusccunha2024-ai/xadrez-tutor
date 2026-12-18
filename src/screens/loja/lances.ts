// Leilão com lances: textos e contas puras da aba Lances (sem contagem regressiva: mostra a hora em que termina).
import type { LoteSrv, MercadoSrv, SituacaoLanceSrv } from '../../online/economia';

const fmt = (n: number) => n.toLocaleString('pt-BR');
const hora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "hoje às 14:30", "amanhã às 09:05" ou "20/12 às 10:00". */
export function quandoTermina(fim: number, now: number): string {
  const f = new Date(fim);
  if (!Number.isFinite(f.getTime())) return '';
  const dias = Math.round((dia(f) - dia(new Date(now))) / 86_400_000);
  if (dias <= 0) return `hoje às ${hora(f)}`;
  if (dias === 1) return `amanhã às ${hora(f)}`;
  return `${f.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hora(f)}`;
}

export const NOME_SITUACAO: Record<SituacaoLanceSrv, string> = {
  ganhando: 'Você está ganhando', coberto: 'Cobriram seu lance', venceu: 'Você venceu', perdeu: 'Outro jogador levou',
};

/** O que há de errado com o valor digitado (null = pode dar o lance). */
export function erroLance(texto: string, minimo: number, saldo: number): string | null {
  const n = Number(texto);
  if (texto.trim() === '' || !Number.isInteger(n) || n < 1) return 'Escreva um número inteiro de Gold.';
  if (n < minimo) return `O lance precisa ser de pelo menos ${fmt(minimo)} Gold.`;
  if (n > saldo) return `Você tem ${fmt(saldo)} Gold para lances.`;
  return null;
}

/** Leilões em que eu dei lance: os abertos primeiro (cobertos no topo), depois os que acabaram. */
export function meusLances(m: Pick<MercadoSrv, 'lotes' | 'lancesFechados'>): LoteSrv[] {
  const peso = (l: LoteSrv) => (l.situacao === 'coberto' ? 0 : l.situacao === 'ganhando' ? 1 : 2);
  const abertos = m.lotes.filter((l) => l.situacao).sort((a, b) => peso(a) - peso(b) || a.fim - b.fim);
  return [...abertos, ...m.lancesFechados];
}

/** Linha de um leilão meu, como vendedor. */
export function textoMeuLote(l: LoteSrv, now: number): string {
  if (l.estado === 'ativo' || l.estado === 'pendente') {
    const fim = `Termina ${quandoTermina(l.fim, now)}.`;
    if (l.lance === null) return `Ninguém deu lance ainda (lance inicial ${fmt(l.inicial)} Gold). ${fim}`;
    return `Lance atual ${fmt(l.lance)} Gold; se ficar assim, você recebe ${fmt(l.liquido ?? l.lance)}. ${fim}`;
  }
  if (l.estado === 'encerrado') return `Vendido por ${fmt(l.lance ?? 0)} Gold. Você recebeu ${fmt(l.liquido ?? 0)} Gold.`;
  if (l.estado === 'sem_lances') return 'Ninguém deu lance. O item voltou para a sua Coleção.';
  return 'Cancelado. O item voltou para a sua Coleção.';
}

/** Linha de um leilão em que dei lance. */
export function textoMeuLance(l: LoteSrv, now: number): string {
  const meu = l.meuLance !== undefined ? `Seu lance: ${fmt(l.meuLance)} Gold.` : '';
  if (l.situacao === 'ganhando') return `${meu} Termina ${quandoTermina(l.fim, now)}. Seu Gold fica guardado até lá.`;
  if (l.situacao === 'coberto') return `Lance atual ${fmt(l.lance ?? 0)} Gold. Seu Gold já voltou; dá para dar outro lance até ${quandoTermina(l.fim, now)}.`;
  if (l.situacao === 'venceu') return `${meu} O item está na sua Coleção.`;
  return `Terminou em ${fmt(l.lance ?? 0)} Gold. Seu Gold voltou.`;
}
