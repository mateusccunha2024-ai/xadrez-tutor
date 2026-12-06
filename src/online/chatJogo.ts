// Chat da partida online: histórico local (por partida) e textos dos erros do servidor.
/** `img` (figurinha, data URL) só fica na memória: não vai para o armazenamento da sessão. */
export interface MsgChat { quem: string; meu: boolean; texto: string; ts: number; img?: string }

const MAX = 60;
const chave = (jogoId: string) => `xt.chat.jogo.${jogoId}`;

export function lerChat(jogoId: string, s: Pick<Storage, 'getItem'> | null = typeof sessionStorage === 'undefined' ? null : sessionStorage): MsgChat[] {
  try {
    const v = JSON.parse(s?.getItem(chave(jogoId)) ?? '[]');
    return Array.isArray(v) ? v.filter((m) => m && typeof m.texto === 'string' && typeof m.quem === 'string').slice(-MAX) : [];
  } catch {
    return [];
  }
}

/** Acrescenta uma mensagem (guarda só as últimas 60) e salva na sessão. */
export function addChat(lista: MsgChat[], m: MsgChat, jogoId: string, s: Pick<Storage, 'setItem'> | null = typeof sessionStorage === 'undefined' ? null : sessionStorage): MsgChat[] {
  const nova = [...lista, m].slice(-MAX);
  try { s?.setItem(chave(jogoId), JSON.stringify(nova.map(({ img: _img, ...resto }) => resto))); } catch { /* sessão cheia: fica só na memória */ }
  return nova;
}

const ERROS: Record<string, string> = {
  devagar: 'Calma: espere um pouquinho antes de mandar outra mensagem.',
  so_frases: 'Nesta partida o chat é só com frases prontas.',
  texto_invalido: 'Mensagem vazia ou longa demais (máx. 200 caracteres).',
  frase_invalida: 'Frase não reconhecida.',
  so_amigos: 'Figurinhas só entre amigos com 13 anos ou mais.',
  figurinha_invalida: 'Figurinha inválida (use WebP ou PNG de até 60 KB).',
};
/** Texto amigável para um código de erro do servidor (os outros passam como estão). */
export const textoErroJogo = (codigo: string): string => ERROS[codigo] ?? codigo;
