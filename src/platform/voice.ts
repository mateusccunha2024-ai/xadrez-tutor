// Fala do professor (TTS via Web Speech API). Respeita a configuração "voz".
import { getSettings } from './settings';

export interface VoiceLike { lang: string; name: string; default?: boolean; localService?: boolean }

/** Melhor voz para o idioma: pt-BR exato, depois qualquer pt, senão null. */
export function pickVoice<T extends VoiceLike>(voices: T[], lang = 'pt-BR'): T | null {
  const norm = (s: string) => s.replace('_', '-').toLowerCase();
  const l = norm(lang);
  const exact = voices.filter((v) => norm(v.lang) === l);
  const base = voices.filter((v) => norm(v.lang).startsWith(l.slice(0, 2)));
  const pool = exact.length ? exact : base;
  return pool.find((v) => v.localService) ?? pool[0] ?? null;
}

export function voiceSupported(): boolean {
  if ((globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()) return true;
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const s = window.speechSynthesis;
  const now = s.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((res) => {
    const done = () => { s.removeEventListener('voiceschanged', done); res(s.getVoices()); };
    s.addEventListener('voiceschanged', done);
    setTimeout(done, 800);
  });
}

let nativo: typeof import('@capacitor-community/text-to-speech').TextToSpeech | null | undefined;
async function tts() {
  if (nativo !== undefined) return nativo;
  try {
    const { Capacitor } = await import('@capacitor/core');
    nativo = Capacitor.isNativePlatform() ? (await import('@capacitor-community/text-to-speech')).TextToSpeech : null;
  } catch { nativo = null; }
  return nativo;
}

/** Limpa o texto para falar (tira emojis e símbolos que o leitor soletraria). */
export function textoFalado(t: string): string {
  return t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/[*_#>|]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Fala o texto em pt-BR (voz do Android no app; voz do navegador no site). `force` ignora a configuração. Nunca lança. */
export async function speak(text: string, opts: { force?: boolean; onEnd?: () => void } = {}): Promise<boolean> {
  const fala = textoFalado(text);
  if (!fala) return false;
  if (!opts.force && !getSettings().get().voz) return false;
  try {
    const n = await tts();
    if (n) {
      await n.stop().catch(() => undefined);
      void n.speak({ text: fala, lang: 'pt-BR', rate: 1.0, pitch: 1.0, volume: 1.0, category: 'playback' })
        .then(() => opts.onEnd?.(), () => opts.onEnd?.());
      return true;
    }
  } catch { /* cai para a voz do navegador */ }
  try {
    if (!voiceSupported()) return false;
    const s = window.speechSynthesis;
    s.cancel();
    const u = new SpeechSynthesisUtterance(fala);
    u.lang = 'pt-BR';
    u.rate = 0.98;
    const v = pickVoice(await loadVoices(), 'pt-BR');
    if (v) u.voice = v as SpeechSynthesisVoice;
    if (opts.onEnd) { u.onend = opts.onEnd; u.onerror = opts.onEnd; }
    s.speak(u);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  void tts().then((n) => n?.stop()).catch(() => undefined);
  try { if (voiceSupported()) window.speechSynthesis.cancel(); } catch { /* ignora */ }
}

/** Liga a voz do professor uma vez para quem já tinha o app (a voz passou a funcionar no Android). */
export function migrarVoz(): void {
  try {
    if (localStorage.getItem('xt.voz.v2')) return;
    localStorage.setItem('xt.voz.v2', '1');
    getSettings().update({ voz: true });
  } catch { /* sem storage */ }
}
