import { ABERTURAS_BRANCAS, ABERTURAS_PRETAS } from './aberturas';
import { ARMADILHAS } from './armadilhas';
import { ESTRATEGIA } from './estrategia';
import { FUNDAMENTOS } from './fundamentos';
import { GAMBITOS } from './gambitos';
import type { Licao, Nivel, RawCard, TrilhaId } from './types';

export * from './types';
export { NIVEIS, PARTIDAS_MESTRE, nivelPorN } from './curriculo';
export { CALCULO, calculoDoNivel, type LicaoCalculo } from './calculo';
export { IDEIAS_ABERTURA, ideiasDaAbertura, type IdeiasAbertura } from './ideias';

const NIVEL: Record<RawCard['n'], Nivel> = { i: 'iniciante', m: 'intermediario', a: 'avancado' };

function build(trilha: TrilhaId, raws: RawCard[]): Licao[] {
  return raws.map((c) => ({
    id: c.id, trilha, titulo: c.t, nivel: NIVEL[c.n], resumo: c.r, ideias: c.k, lado: c.s,
    lance: c.m.trim().split(/\s+/),
    notas: Object.fromEntries(Object.entries(c.c).map(([ply, txt]) => [Number(ply) - 1, txt])),
  }));
}

export const LICOES: Licao[] = [
  ...build('fundamentos', FUNDAMENTOS),
  ...build('aberturas-brancas', ABERTURAS_BRANCAS),
  ...build('aberturas-pretas', ABERTURAS_PRETAS),
  ...build('gambitos', GAMBITOS),
  ...build('estrategia', ESTRATEGIA),
  ...build('armadilhas', ARMADILHAS),
];

export const licaoPorId = (id: string): Licao | undefined => LICOES.find((l) => l.id === id);
