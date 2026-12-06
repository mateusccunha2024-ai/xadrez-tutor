// Perfil → Notificações: quais tipos de aviso a pessoa quer receber. Guardado no aparelho e no servidor (push).
export type CategoriaNotif = 'msg' | 'desafio' | 'amizade' | 'vez' | 'duelo';
export const CATEGORIAS_NOTIF: { id: CategoriaNotif; nome: string; desc: string }[] = [
  { id: 'msg', nome: 'Mensagens', desc: 'Textos, áudios, fotos, figurinhas e ligações perdidas' },
  { id: 'desafio', nome: 'Desafios', desc: 'Quando um amigo te chama para jogar' },
  { id: 'amizade', nome: 'Amizades', desc: 'Pedidos de amizade e pedidos aceitos' },
  { id: 'vez', nome: 'Sua vez', desc: 'Partidas diárias esperando o seu lance' },
  { id: 'duelo', nome: 'Duelos de puzzles', desc: 'Convites e resultados de duelos' },
];
const CHAVE = 'xt.notif.off';
const IDS = new Set(CATEGORIAS_NOTIF.map((c) => c.id));

export function lerNotifOff(s: Pick<Storage, 'getItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): CategoriaNotif[] {
  try {
    const v = JSON.parse(s?.getItem(CHAVE) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is CategoriaNotif => IDS.has(x)) : [];
  } catch { return []; }
}
export function salvarNotifOff(off: CategoriaNotif[], s: Pick<Storage, 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): CategoriaNotif[] {
  const limpo = [...new Set(off.filter((x) => IDS.has(x)))];
  try { s?.setItem(CHAVE, JSON.stringify(limpo)); } catch { /* sem storage */ }
  return limpo;
}
export function alternar(off: CategoriaNotif[], id: CategoriaNotif, ligado: boolean): CategoriaNotif[] {
  return ligado ? off.filter((x) => x !== id) : [...new Set([...off, id])];
}
