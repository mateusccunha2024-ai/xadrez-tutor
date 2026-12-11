// Fala do professor (TTS via Web Speech API). Respeita a configuração "voz".
import { getSettings } from './settings';
import { vozId } from './vozid';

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

/** Só no app (Android): a voz do navegador no site para PC soava robótica e foi desligada. */
export function voiceSupported(): boolean {
  return !!(globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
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

let vozIdx: number | undefined | null = null;
/** Voz de "mordomo": masculina pt-BR se o aparelho tiver (Google: pt-br-x-ptd), senão a padrão pt-BR, mais grave e calma. */
async function vozMordomo(n: NonNullable<Awaited<ReturnType<typeof tts>>>): Promise<number | undefined> {
  if (vozIdx !== null) return vozIdx;
  try {
    const { voices } = await n.getSupportedVoices();
    const pt = voices.map((v, i) => ({ v, i })).filter(({ v }) => /pt[-_]br/i.test(v.lang));
    const m = pt.find(({ v }) => /ptd|male|mascul/i.test(`${v.name} ${v.voiceURI}`)) ?? pt.find(({ v }) => /ptd|ptc/i.test(v.voiceURI));
    vozIdx = m?.i;
  } catch { vozIdx = undefined; }
  return vozIdx;
}

/** Limpa o texto para falar (tira emojis e símbolos que o leitor soletraria). */
export function textoFalado(t: string): string {
  return t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/[*_#>|]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Falas gravadas (Voice Studio): public/voz/index.json lista os ids que têm public/voz/<id>.mp3.
let gravadas: Promise<Set<string>> | null = null;
let tocando: HTMLAudioElement | null = null;
function falasGravadas(): Promise<Set<string>> {
  gravadas ??= fetch(`${import.meta.env.BASE_URL}voz/index.json`).then((r) => (r.ok ? r.json() : [])).then((l: unknown) => new Set(Array.isArray(l) ? (l as string[]) : [])).catch(() => new Set<string>());
  return gravadas;
}
async function tocarGravada(fala: string, onEnd?: () => void): Promise<boolean> {
  try {
    const id = vozId(fala);
    if (!(await falasGravadas()).has(id)) return false;
    tocando?.pause();
    const a = new Audio(`${import.meta.env.BASE_URL}voz/${id}.mp3`);
    tocando = a;
    if (onEnd) { a.onended = onEnd; a.onerror = onEnd; }
    await a.play();
    return true;
  } catch { return false; }
}

/** Fala o texto em pt-BR (voz do Android no app; voz do navegador no site). `force` ignora a configuração. Nunca lança. */
export async function speak(text: string, opts: { force?: boolean; onEnd?: () => void } = {}): Promise<boolean> {
  const fala = textoFalado(text);
  if (!fala) return false;
  if (!opts.force && !getSettings().get().voz) return false;
  stopSpeaking();
  if (await tocarGravada(fala, opts.onEnd)) return true;
  try {
    const n = await tts();
    if (n) {
      await n.stop().catch(() => undefined);
      const voice = await vozMordomo(n);
      void n.speak({ text: fala, lang: 'pt-BR', rate: 0.9, pitch: 0.82, volume: 1.0, category: 'playback', ...(voice !== undefined ? { voice } : {}) })
        .then(() => opts.onEnd?.(), () => opts.onEnd?.());
      return true;
    }
  } catch { /* sem voz */ }
  // site para PC: sem voz do navegador (robótica); só toca as falas gravadas acima
  return false;
}

export function stopSpeaking(): void {
  try { tocando?.pause(); tocando = null; } catch { /* ignora */ }
  void tts().then((n) => n?.stop()).catch(() => undefined);
}

/** Liga a voz do professor uma vez para quem já tinha o app (a voz passou a funcionar no Android). */
export function migrarVoz(): void {
  try {
    if (localStorage.getItem('xt.voz.v2')) return;
    localStorage.setItem('xt.voz.v2', '1');
    getSettings().update({ voz: true });
  } catch { /* sem storage */ }
}
