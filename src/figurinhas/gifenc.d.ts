declare module 'gifenc' {
  type Paleta = number[][];
  export function quantize(rgba: Uint8Array | Uint8ClampedArray, maxCores: number, opcoes?: Record<string, unknown>): Paleta;
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, paleta: Paleta, formato?: string): Uint8Array;
  export function GIFEncoder(opcoes?: Record<string, unknown>): {
    writeFrame(indice: Uint8Array, w: number, h: number, opcoes?: { palette?: Paleta; delay?: number; repeat?: number; transparent?: boolean }): void;
    finish(): void;
    bytes(): Uint8Array;
  };
}
