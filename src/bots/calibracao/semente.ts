/** Gerador pseudoaleatório reproduzível (mesma semente, mesma sequência). */
export function rngSemente(s: number): () => number {
  let x = (Math.floor(s) >>> 0) || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}
/** Mistura números numa semente só (por partida, por par...). */
export function misturar(...n: number[]): number {
  let h = 2166136261;
  for (const v of n) { h ^= Math.floor(v) >>> 0; h = Math.imul(h, 16777619) >>> 0; }
  return h || 1;
}
