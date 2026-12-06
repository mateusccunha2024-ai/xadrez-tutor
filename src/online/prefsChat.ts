// Preferência do Perfil: "Chat com desconhecidos nas partidas" (padrão: ligada) e o que o chat da partida mostra.
const CHAVE = 'xt.chat.desconhecidos';

export function chatDesconhecidos(s: Pick<Storage, 'getItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): boolean {
  try { return s?.getItem(CHAVE) !== '0'; } catch { return true; }
}
export function salvarChatDesconhecidos(v: boolean, s: Pick<Storage, 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): void {
  try { s?.setItem(CHAVE, v ? '1' : '0'); } catch { /* sem storage */ }
}

export interface ModoChat {
  /** Mostra e recebe mensagens. */
  ver: boolean;
  /** Campo de texto livre (os dois 13+ confirmado). */
  campo: boolean;
  /** Botão de figurinhas (amigos 13+). */
  figurinhas: boolean;
  /** Botão compacto "Frases" (quem não tem texto livre). */
  frases: boolean;
}
/** Regras do chat da partida: menores de 13 (ou idade desconhecida) só frases; estranhos só se a preferência permitir. */
export function modoChat(est: { textoLivre?: boolean; amigos?: boolean }, desconhecidos: boolean): ModoChat {
  const amigos = !!est.amigos && !!est.textoLivre;
  const ver = desconhecidos || amigos;
  const texto = !!est.textoLivre;
  return { ver, campo: ver && texto, figurinhas: amigos, frases: ver && !texto };
}
