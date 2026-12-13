/**
 * Coleções históricas dos baús: dados PUROS (catálogo do servidor + parâmetros da arte do app).
 * Regra de direitos: nome e arte nunca usam nome, rosto ou semelhança de pessoa real (só evento, lugar e época).
 * O texto `saiba` é educativo e pode citar os jogadores de forma factual.
 */
export type R = 'c' | 'r' | 'e' | 'm' | 'l';
export type SlotHist = 'cabeca' | 'rosto' | 'pescoco';
export type Motivo =
  | 'riscas' | 'pontos' | 'losangos' | 'arcos' | 'ondas' | 'estrelas' | 'grade' | 'veios' | 'raios' | 'folhas'
  | 'quadros' | 'aneis' | 'escamas' | 'circuito' | 'ladrilho' | 'colunas';
export type EstiloMoldura = 'liso' | 'duplo' | 'contas' | 'tracos' | 'dentes' | 'laurel' | 'raios' | 'blocos';
export type Forma =
  | 'tricornio' | 'cartola' | 'fedora' | 'bone' | 'boina' | 'gorropelo' | 'fone' | 'peruca'
  | 'oculos' | 'redondos' | 'monoculo' | 'bigode' | 'visor'
  | 'casaco' | 'colete' | 'gravata' | 'laco' | 'lenco' | 'medalha';

export interface ColecaoHist {
  id: string;
  nome: string;
  /** [slug, raridade, nome, casa clara, casa escura, motivo, cor do motivo, saiba] */
  tabuleiros: [string, R, string, string, string, Motivo, string, string][];
  /** [slug, raridade, nome, branca topo, branca base, traço, preta topo, preta base, traço, saiba] */
  pecas: [string, R, string, string, string, string, string, string, string, string][];
  /** [slug, raridade, nome, tom, fundo topo, fundo base, motivo, cor do motivo, saiba] */
  fundos: [string, R, string, 'claro' | 'escuro', string, string, Motivo, string, string][];
  /** [slug, raridade, nome, estilo, cor 1, cor 2, saiba] */
  molduras: [string, R, string, EstiloMoldura, string, string, string][];
  /** [slug, raridade, nome, slot, forma, cor 1, cor 2, saiba] */
  hans: [string, R, string, SlotHist, Forma, string, string, string][];
}
