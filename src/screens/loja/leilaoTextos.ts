// Textos e contas puras do Leilão (o mercado entre jogadores), usados pela tela e pelos testes.
import { liquidoVenda, type AnuncioSrv, type MercadoSrv, type RaridadeSkinSrv, type RegrasMercado } from '../../online/economia';
import { skinPorId } from '../../../server/src/economia/skins';
import { PRECO_MAX_LEILAO, precoLeilaoValido } from '../../../server/src/economia/mercado';

export { PRECO_MAX_LEILAO, precoLeilaoValido };

const fmt = (n: number) => n.toLocaleString('pt-BR');

/** Texto de quem ainda não pode usar o leilão (as regras para chegar lá). */
export function textoRequisitos(m: Pick<MercadoSrv, 'regras'>): string {
  const r = m.regras;
  const partes = [`nível ${r.nivelMin}`];
  if (r.diasMin) partes.push(`conta com ${r.diasMin} ${r.diasMin === 1 ? 'dia' : 'dias'}`);
  if (r.partidasMin) partes.push(`${r.partidasMin} ${r.partidasMin === 1 ? 'partida online' : 'partidas online'}`);
  if (r.exigeEmail) partes.push('e-mail cadastrado');
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}` : partes[0];
  return `Para usar o leilão: 13 anos ou mais, ${lista}.`;
}

/** Passo a passo para vender, com as regras que o servidor mandou (taxa, porcentagem e duração). */
export function passosAnunciar(r: Pick<RegrasMercado, 'taxaAnuncio' | 'taxaPct' | 'duracaoH'>): string[] {
  return [
    'Abra a aba Vender aqui no Leilão e toque no item que quer vender.',
    'Escolha o preço em Gold que você quiser. A média da semana ajuda a decidir.',
    `Toque em Anunciar. Custa ${fmt(r.taxaAnuncio)} Gold, e o item fica guardado pelo jogo enquanto está à venda.`,
    `Se alguém comprar, você recebe o preço em Gold, menos ${r.taxaPct}%. Se ninguém comprar em ${r.duracaoH} horas, ou se você cancelar, o item volta para a sua Coleção.`,
  ];
}

export type OrdemLeilao = 'barato' | 'caro' | 'novos';

/** Busca pelo nome, filtro de raridade e ordem, como no leilão de servidor: o mais barato primeiro por padrão. */
export function filtrarAnuncios<T extends AnuncioSrv>(anuncios: T[], o: { busca: string; raridade: RaridadeSkinSrv | 'todas'; ordem: OrdemLeilao }): T[] {
  const termo = o.busca.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const lista = anuncios.filter((a) => {
    if (o.raridade !== 'todas' && a.raridade !== o.raridade) return false;
    if (!termo) return true;
    const nome = (skinPorId(a.itemId)?.nome ?? a.itemId).toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '');
    return nome.includes(termo);
  });
  if (o.ordem === 'caro') return [...lista].sort((x, y) => y.preco - x.preco);
  if (o.ordem === 'novos') return [...lista].sort((x, y) => y.expira - x.expira);
  return [...lista].sort((x, y) => x.preco - y.preco);
}

/** Aviso quando o preço é tão baixo que a venda não paga nem a taxa de anunciar (null = preço ok). */
export function avisoPrecoBaixo(preco: number, r: Pick<RegrasMercado, 'taxaAnuncio' | 'taxaPct'>): string | null {
  if (!precoLeilaoValido(preco)) return null;
  const recebe = liquidoVenda(preco, r.taxaPct);
  if (recebe > r.taxaAnuncio) return null;
  if (recebe <= 0) return `Com esse preço você não recebe nada: os ${r.taxaPct}% do jogo levam tudo, e anunciar custa ${fmt(r.taxaAnuncio)} Gold.`;
  return `Com esse preço você recebe ${fmt(recebe)} Gold e paga ${fmt(r.taxaAnuncio)} Gold para anunciar, então a venda não dá lucro.`;
}
