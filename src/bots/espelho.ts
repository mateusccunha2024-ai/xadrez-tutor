// Liga o perfil de estilo (src/bots/estilo.ts) ao app: reconstrói o perfil a partir das partidas salvas e registra o bot "Espelho".
import type { GameSummary } from '../progress';
import { lerPerfil, MIN_PARTIDAS, perfilDeEstilo, personalidadeEspelho, salvarPerfil, type PerfilEstilo } from './estilo';
import { registrarExtras } from './personalities';

const armazem = (): { getItem(k: string): string | null; setItem(k: string, v: string): void } | null => {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
};

export function perfilSalvo(): PerfilEstilo | null {
  const s = armazem();
  const v = s ? lerPerfil(s) : null;
  return v && v.perfil.partidas >= MIN_PARTIDAS ? v.perfil : null;
}

/** Registra o Espelho se já houver perfil suficiente. Chamado ao abrir a tela de jogar. */
export function carregarEspelho(): boolean {
  const s = armazem();
  const v = s ? lerPerfil(s) : null;
  if (!v || v.perfil.partidas < MIN_PARTIDAS) { registrarExtras([]); return false; }
  registrarExtras([personalidadeEspelho(v.perfil, v.rating)]);
  return true;
}

/** Recalcula o perfil com as últimas 40 partidas contra bots/computador (as que têm lances salvos). */
export function atualizarEspelho(jogos: readonly GameSummary[], rating: number): void {
  const s = armazem();
  if (!s) return;
  const uteis = jogos.filter((g) => g.uci && g.uci.length > 0).slice(0, 40);
  salvarPerfil(s, perfilDeEstilo(uteis.map((g) => ({ uci: g.uci!, color: g.color, minutos: g.minutes }))), rating);
  carregarEspelho();
}
