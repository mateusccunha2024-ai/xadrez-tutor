// Fair play: durante uma partida online o motor, o Clever Hans, as dicas e a análise ficam desligados.
let ativa = false;
const ouvintes = new Set<() => void>();

export function partidaOnlineAtiva(): boolean { return ativa; }
export function setPartidaOnline(v: boolean): void {
  if (ativa === v) return;
  ativa = v;
  ouvintes.forEach((f) => f());
}
export function onPartidaOnline(f: () => void): () => void { ouvintes.add(f); return () => ouvintes.delete(f); }
/** Lançado quando algo tenta usar o motor durante uma partida online. */
export class FairPlayError extends Error {
  constructor() { super('Motor desligado durante a partida online (fair play).'); }
}
