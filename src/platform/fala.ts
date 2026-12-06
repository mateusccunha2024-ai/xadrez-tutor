// Reconhecimento de fala nativo (android/.../FalaPlugin.java): jogar falando e "pensar alto". Sem app nativo = sem botão.
import { Capacitor, registerPlugin } from '@capacitor/core';

interface FalaNativo {
  disponivel(): Promise<{ disponivel: boolean }>;
  ouvir(o: { offline?: boolean }): Promise<{ texto: string; alternativas: string[] }>;
  cancelar(): Promise<void>;
}
const Fala = registerPlugin<FalaNativo>('Fala');

export type ErroFala = 'permissao' | 'sem-modelo-offline' | 'indisponivel' | 'cancelado' | 'erro';

export function erroFalaDe(e: unknown): ErroFala {
  const m = String((e as { message?: unknown })?.message ?? e ?? '').toLowerCase();
  if (m.includes('permiss')) return 'permissao';
  if (m.includes('offline')) return 'sem-modelo-offline';
  if (m.includes('indispon')) return 'indisponivel';
  if (m.includes('cancel')) return 'cancelado';
  return 'erro';
}

export const TEXTO_ERRO_FALA: Record<ErroFala, string> = {
  permissao: 'Preciso da permissão do microfone para ouvir você. Libere nos ajustes do Android.',
  'sem-modelo-offline': 'Sem internet, o Android precisa do pacote de voz em português baixado (Ajustes > Idiomas > Digitação por voz).',
  indisponivel: 'Este aparelho não tem reconhecimento de voz.',
  cancelado: '',
  erro: 'Não consegui ouvir agora. Tente de novo.',
};

/** true só no app Android com serviço de reconhecimento de fala instalado. */
export async function falaDisponivel(): Promise<boolean> {
  try {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return false;
    return (await Fala.disponivel()).disponivel === true;
  } catch { return false; }
}

/** Ouve uma frase (preferindo o modo offline). Lança Error com a causa; use erroFalaDe. */
export async function ouvirFala(offline = true): Promise<string[]> {
  const r = await Fala.ouvir({ offline });
  const lista = [r.texto, ...(r.alternativas ?? [])].filter((t) => typeof t === 'string' && t.trim());
  return [...new Set(lista)];
}

export async function cancelarFala(): Promise<void> {
  try { await Fala.cancelar(); } catch { /* nada ouvindo */ }
}
