export { MaiaBot, DEFAULT_TEMPERATURE } from './maia';
export type { MaiaLevel, MaiaPick, MaiaRunner } from './maia';
export { encodePlanes, PLANES } from './lc0encode';
export { POLICY_MOVES, POLICY_SIZE, uciToIndex, indexToUci, mirrorUci } from './policymap';

/** URL do modelo dentro do app (public/models), respeitando o base relativo do Vite. */
export function maiaModelUrl(level: 1100 | 1500 | 1900, base = import.meta.env?.BASE_URL ?? './'): string {
  return `${base}models/maia-${level}.onnx`;
}
