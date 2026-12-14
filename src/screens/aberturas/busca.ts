// Busca e ordem alfabética das aberturas, no idioma escolhido. Puro.
import type { Familia, Indice, Linha } from '../../content/aberturas/arvore';
import { familiaEm, nomeEm, varianteEm, type Idioma } from '../../content/aberturas/traducao';

export const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const comparar = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true }).compare;

export const familiasEmOrdem = (fs: Iterable<Familia>, i: Idioma): Familia[] => [...fs].sort((a, b) => comparar(familiaEm(a.nome, i), familiaEm(b.nome, i)));
export const variantesEmOrdem = (ls: readonly Linha[], i: Idioma): Linha[] => [...ls].sort((a, b) => comparar(varianteEm(a.nome, i), varianteEm(b.nome, i)) || a.sans.length - b.sans.length);

/** Todas as palavras digitadas precisam aparecer, em português ou em inglês (ou o código ECO). */
export function buscador(ind: Indice) {
  const itens = [...ind.linhas.values()].map((l) => ({ l, en: semAcento(`${l.nome} ${l.eco}`), pt: semAcento(`${nomeEm(l.nome, 'pt')} ${l.eco}`) }));
  return (busca: string, i: Idioma): { familias: Familia[]; variantes: Linha[] } => {
    const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
    if (!palavras.length) return { familias: [], variantes: [] };
    const bate = (t: string) => palavras.every((p) => t.includes(p));
    const familias = familiasEmOrdem(ind.familias.values(), i).filter((f) => bate(semAcento(f.nome)) || bate(semAcento(familiaEm(f.nome, 'pt'))));
    const variantes = itens.filter(({ l, en, pt }) => varianteEm(l.nome, 'en') !== '' && (bate(en) || bate(pt))).map((x) => x.l)
      .sort((a, b) => comparar(nomeEm(a.nome, i), nomeEm(b.nome, i)));
    return { familias, variantes };
  };
}
