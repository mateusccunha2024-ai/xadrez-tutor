// Atualização da parte web sem APK novo (plugin nativo AtualizacaoWebPlugin.java).
// O app baixa a versão nova em segundo plano e ela entra na próxima vez que o jogador abrir o Metchess.
// Se a versão nova não abrir direito (não chega a chamar `pronto`), o Android volta para a anterior sozinho.
import { Capacitor, registerPlugin } from '@capacitor/core';

export interface EstadoWeb { ligado: boolean; apk: number; atual: number; pendente: number; novo?: number; baixados?: number }
interface AtualizacaoWebPlugin {
  pronto(): Promise<EstadoWeb>;
  verificar(): Promise<EstadoWeb>;
  estado(): Promise<EstadoWeb>;
}
const Plugin = registerPlugin<AtualizacaoWebPlugin>('AtualizacaoWeb');

/** Tempo depois de abrir para dar a versão como boa (a tela já apareceu e o JS está rodando). */
export const ESPERA_PRONTO_MS = 3000;

function nativo(): boolean {
  try { return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'; } catch { return false; }
}

/** Confirma que esta versão abriu direito (sem isso, a próxima abertura volta para a anterior). */
export function confirmarAbertura(espera = ESPERA_PRONTO_MS): void {
  if (!nativo()) return;
  window.setTimeout(() => { void Plugin.pronto().catch(() => { /* APK antigo sem o plugin */ }); }, espera);
}

/** Procura versão web nova. Nunca lança: sem plugin, desligada ou sem rede = null. */
export async function procurarVersaoWeb(): Promise<EstadoWeb | null> {
  if (!nativo()) return null;
  try {
    const r = await Plugin.verificar();
    return r.ligado ? r : null;
  } catch {
    return null;
  }
}

/** Texto curto para a tela de Perfil. */
export function textoVersaoWeb(r: EstadoWeb | null): string | null {
  if (!r) return null;
  if (r.pendente > r.atual) return 'Atualização baixada. Feche e abra o Metchess novamente para carregar a nova versão.';
  return null;
}
