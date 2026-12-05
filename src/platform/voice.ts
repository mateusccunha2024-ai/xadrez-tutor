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

/** Fala o texto em pt-BR. `force` ignora a configuração (botão "ouvir" explícito). Nunca lança. */
export async function speak(text: string, opts: { force?: boolean; onEnd?: () => void } = {}): Promise<boolean> {
  try {
    if (!voiceSupported() || !text.trim()) return false;
    if (!opts.force && !getSettings().get().voz) return false;
    const s = window.speechSynthesis;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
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
  try { if (voiceSupported()) window.speechSynthesis.cancel(); } catch { /* ignora */ }
}
