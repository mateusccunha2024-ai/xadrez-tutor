// Junta as estatísticas dos títulos a partir do que o app já guarda (Escola, puzzles, partidas, online).
import type { Snapshot } from '../platform/snapshot';
import { loadPuzzleState, type KV } from '../screens/train/logic';
import { contarDominadas, loadMetodo, provaPassou } from '../screens/train/escolaMetodoDados';
import { lerContOnline, lerHistorico } from '../online/state';
import type { StatsTitulos } from './titulos';

export function statsTitulos(snap: Snapshot, store: KV, ratingOnline = 0): StatsTitulos {
  const e = loadMetodo(store);
  const contra = snap.games.filter((g) => !!g.opponentKey);
  const vitorias = contra.filter((g) => g.result === 1);
  let online = { partidas: 0, vitorias: 0, maiorRating: 0 };
  let hist: { resultado: number }[] = [];
  try { online = lerContOnline(store as unknown as Storage); hist = lerHistorico(store as unknown as Storage); } catch { /* sem dados */ }
  return {
    provas: [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => provaPassou(e, n)),
    provas100: Object.values(e.provas).filter((v) => v >= 100).length,
    licoes: Object.values(e.licoes).filter((v) => v > 0).length,
    mestre: Object.keys(e.mestre).length,
    dominadas: contarDominadas(e),
    puzzles: loadPuzzleState(store, snap.profile.ratingEstimado).done.length,
    streak: snap.streak,
    partidas: contra.length,
    vitorias: vitorias.length,
    empates: contra.filter((g) => g.result === 0.5).length,
    vitoriasPretas: vitorias.filter((g) => g.color === 'b').length,
    vitoriasRapidas: vitorias.filter((g) => typeof g.moves === 'number' && g.moves > 0 && g.moves <= 20).length,
    melhorPrecisao: contra.reduce((m, g) => Math.max(m, typeof g.accuracy === 'number' ? g.accuracy : 0), 0),
    venceu: [...new Set(vitorias.map((g) => g.opponentKey!))],
    onlinePartidas: Math.max(online.partidas, hist.length),
    onlineVitorias: Math.max(online.vitorias, hist.filter((h) => h.resultado === 1).length),
    ratingOnline: Math.max(online.maiorRating, Math.round(ratingOnline)),
  };
}
