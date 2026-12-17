// Como uma compra na Loja do jogo é paga: Fragmentos primeiro, e o Gold completa o que faltar.
// É o mesmo que o servidor faz (debitar gasta antes a parte comprada); aqui só explicamos na tela.
export interface Saldos { gold: number; fragmentos: number }

const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Quanto de cada moeda sai numa compra de `preco` (null = não dá). */
export function divisaoPagamento(preco: number, s: Saldos): Saldos | null {
  if (!Number.isFinite(preco) || preco < 0) return null;
  const fragmentos = Math.min(Math.max(0, s.fragmentos), preco);
  const gold = preco - fragmentos;
  return gold <= Math.max(0, s.gold) ? { gold, fragmentos } : null;
}

/** "Usa 50 Fragmentos e 200 Gold." / "Usa 250 Gold." (para o modal de confirmação). */
export function textoPagamento(preco: number, s: Saldos): string {
  const d = divisaoPagamento(preco, s);
  if (!d) return `Faltam ${fmt(Math.max(0, preco - s.gold - s.fragmentos))} para esta compra.`;
  if (preco === 0) return 'Não custa nada.';
  const partes = [d.fragmentos > 0 ? `${fmt(d.fragmentos)} Fragmentos` : '', d.gold > 0 ? `${fmt(d.gold)} Gold` : ''].filter(Boolean);
  return `Usa ${partes.join(' e ')}.`;
}

/** "Depois: 30 Gold e 0 Fragmentos." */
export function textoDepois(preco: number, s: Saldos): string {
  const d = divisaoPagamento(preco, s);
  const g = d ? s.gold - d.gold : s.gold;
  const f = d ? s.fragmentos - d.fragmentos : s.fragmentos;
  return `Depois da compra: ${fmt(g)} Gold e ${fmt(f)} Fragmentos.`;
}
