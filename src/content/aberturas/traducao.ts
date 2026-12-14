// Tradução dos nomes por regras: "Najdorf Variation" → "Variante Najdorf". Nomes próprios ficam como estão;
// trecho que não der para traduzir direito fica em inglês.
import { NOMES_PT } from './nomes';

export type Idioma = 'pt' | 'en';
export const IDIOMA_KEY = 'xt.aberturas.idioma';
interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const lerIdioma = (s: KV): Idioma => (s.getItem(IDIOMA_KEY) === 'en' ? 'en' : 'pt');
export function gravarIdioma(s: KV, i: Idioma): void { try { s.setItem(IDIOMA_KEY, i); } catch { /* sem armazenamento */ } }

const TIPOS: Record<string, [string, 'm' | 'f']> = {
  Variation: ['Variante', 'f'], Attack: ['Ataque', 'm'], Defense: ['Defesa', 'f'], Gambit: ['Gambito', 'm'], Countergambit: ['Contragambito', 'm'],
  System: ['Sistema', 'm'], Line: ['Linha', 'f'], Opening: ['Abertura', 'f'], Game: ['Abertura', 'f'],
};
const SUFIXOS: Record<string, [string, string]> = {
  Accepted: ['Aceito', 'Aceita'], Declined: ['Recusado', 'Recusada'], Deferred: ['Adiado', 'Adiada'], Reversed: ['Invertido', 'Invertida'],
};
/** Adjetivo antes do tipo: [masculino, feminino]; um só = invariável. */
const ADJ: Record<string, string[]> = {
  Classical: ['Clássico', 'Clássica'], Modern: ['Moderno', 'Moderna'], Closed: ['Fechado', 'Fechada'], Open: ['Aberto', 'Aberta'], Old: ['Antigo', 'Antiga'],
  Symmetrical: ['Simétrico', 'Simétrica'], Normal: ['Normal'], Quiet: ['Tranquilo', 'Tranquila'], Positional: ['Posicional'], Traditional: ['Tradicional'],
  Orthodox: ['Ortodoxo', 'Ortodoxa'], Central: ['Central'], Accelerated: ['Acelerado', 'Acelerada'], Delayed: ['Retardado', 'Retardada'],
  Russian: ['Russo', 'Russa'], English: ['Inglês', 'Inglesa'], Spanish: ['Espanhol', 'Espanhola'], Italian: ['Italiano', 'Italiana'],
  French: ['Francês', 'Francesa'], Sicilian: ['Siciliano', 'Siciliana'], Scotch: ['Escocês', 'Escocesa'], Dutch: ['Holandês', 'Holandesa'],
  Czech: ['Tcheco', 'Tcheca'], Yugoslav: ['Iugoslavo', 'Iugoslava'], Austrian: ['Austríaco', 'Austríaca'], Portuguese: ['Português', 'Portuguesa'],
  Scandinavian: ['Escandinavo', 'Escandinava'], Polish: ['Polonês', 'Polonesa'], Baltic: ['Báltico', 'Báltica'], Hungarian: ['Húngaro', 'Húngara'],
  Indian: ['Índio', 'Índia'], Mexican: ['Mexicano', 'Mexicana'], Danish: ['Dinamarquês', 'Dinamarquesa'], Irish: ['Irlandês', 'Irlandesa'], Zurich: ['Zurique'], American: ['Americano', 'Americana'], German: ['Alemão', 'Alemã'],
  Swiss: ['Suíço', 'Suíça'], Vienna: ['Vienense'], London: ['Londres'], Moscow: ['Moscou'], Leningrad: ['Leningrado'], Berlin: ['Berlim'],
  'St. Petersburg': ['São Petersburgo'], Exchange: ['das Trocas'], Advance: ['do Avanço'], Fianchetto: ['do Fianqueto'], Dragon: ['do Dragão'],
  'Two Knights': ['dos Dois Cavalos'], 'Three Knights': ['dos Três Cavalos'], 'Four Knights': ['dos Quatro Cavalos'], 'Four Pawns': ['dos Quatro Peões'],
  "Bishop's": ['do Bispo'], "King's": ['do Rei'], "Queen's": ['da Dama'], Wing: ['da Ala'], Center: ['do Centro'], Retreat: ['do Recuo'],
  'Poisoned Pawn': ['do Peão Envenenado'], Stonewall: ['Stonewall'], Lion: ['do Leão'],
};
const EXATOS: Record<string, string> = {
  'Main Line': 'Linha principal', Closed: 'Fechada', Open: 'Aberta', Classical: 'Clássica', Modern: 'Moderna', Accepted: 'Aceito', Declined: 'Recusado',
  'Accelerated Dragon': 'Dragão Acelerado', 'Maróczy Bind': 'Amarra Maróczy', Sicilian: 'Siciliana', "King's Pawn Line": 'Linha do Peão do Rei',
  "King's English Variation": 'Variante Inglesa do Rei',
};
/** Palavra destas no prefixo sem tradução pronta: melhor deixar o trecho em inglês. */
const INGLES = /'s\b|\b(Sharp|Horsefly|Counterthrust|East|West|Standard|Bavarian|Siberian|Pawns?|Knights?|Bishop'?s?|Rook'?s?|Queen'?s?|King'?s?|Delayed|Ultra|Neo|Anti|Semi|Double|Early|Late|Long|Short|New|Old|Big|Little|Great|Wild|Mad|Dog|Accelerated|Modern|Classical|Closed|Open|Reversed|Exchange|Advance|Attack|Defense|Gambit|System|Variation|Line|Main|Side|Center|Wing|Fianchetto|Dragon|Two|Three|Four|Five|with|and|the|of)\b/;

function trecho(t: string): string {
  if (EXATOS[t]) return EXATOS[t];
  if (t.startsWith('with ')) return `com ${t.slice(5)}`;
  const m = /^(.*?) ?\b(Variation|Attack|Defense|Gambit|Countergambit|System|Line|Opening|Game)( Accepted| Declined| Deferred| Reversed)?$/.exec(t);
  if (!m) return t;
  const [, pre, tipo, suf] = m;
  const [nome, g] = TIPOS[tipo];
  const i = g === 'm' ? 0 : 1;
  const fim = suf ? ` ${SUFIXOS[suf.trim()][i]}` : '';
  if (!pre) return `${nome}${fim}`;
  const adj = ADJ[pre];
  if (adj) return `${nome} ${adj[i] ?? adj[0]}${fim}`;
  return INGLES.test(pre) ? t : `${nome} ${pre}${fim}`;
}

export const familiaEm = (familia: string, i: Idioma): string =>
  i === 'en' ? familia : NOMES_PT[familia] ?? familia.split(', ').map(trecho).join(', ');

/** Só a parte depois da família ('' se o nome é a própria família). */
export function varianteEm(nome: string, i: Idioma): string {
  const corte = nome.indexOf(': ');
  if (corte < 0) return '';
  const v = nome.slice(corte + 2);
  return i === 'en' ? v : v.split(', ').map(trecho).join(', ');
}

export function nomeEm(nome: string, i: Idioma): string {
  const v = varianteEm(nome, i);
  return `${familiaEm(nome.split(':')[0], i)}${v ? `${i === 'en' ? ': ' : ', '}${v}` : ''}`;
}
