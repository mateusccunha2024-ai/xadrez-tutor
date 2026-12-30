// Peças visuais do social: avatar, ícones (SVG próprios), áudio em pílula e tela de ligação.
import { useEffect, useRef, useState } from 'preact/hooks';
import './social.css';
import { Icone, IconBack, IconCamera, IconClock, IconImage, IconMic, IconPhone, IconSend, IconTrash, IconVideo } from '../../ui/icons';
import { api, lerConta } from '../../online/api';
import { lerPreset } from '../../social/avatar';
import { barrasOnda, duracaoTexto, iniciais, matizDoNome } from '../../social/state';

type IP = { size?: number; class?: string };
// Ícones compartilhados (src/ui/icons.tsx) com o atalho `size`; só os específicos do chat ficam aqui.
const com = (C: (p: { width?: number; height?: number; class?: string }) => preact.JSX.Element, d = 22) => (p: IP) => <C width={p.size ?? d} height={p.size ?? d} class={p.class} />;
export const IcVoltar = com(IconBack);
export const IcFone = com(IconPhone);
export const IcVideo = com(IconVideo);
export const IcCamera = com(IconCamera);
export const IcGaleria = com(IconImage);
export const IcMic = com(IconMic);
export const IcEnviar = com(IconSend);
export const IcLixo = com(IconTrash);
export const IcRelogio = com(IconClock);
const svg = (p: IP, children: preact.ComponentChildren, fill = false) => (
  <svg class={`ico${p.class ? ' ' + p.class : ''}`} width={p.size ?? 22} height={p.size ?? 22} viewBox="0 0 24 24" aria-hidden="true" focusable="false"
    fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{children}</svg>
);
export const IcMais = (p: IP) => svg(p, <><circle cx="5" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="19" cy="12" r="1.2" fill="currentColor" /></>);
export const IcPlay = (p: IP) => svg(p, <path d="M8 5.5v13l11-6.5z" />, true);
export const IcPausa = (p: IP) => svg(p, <><rect x="6.5" y="5" width="4" height="14" rx="1.2" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" /></>, true);
export const IcMicMudo = (p: IP) => svg(p, <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21M4 4l16 16" /></>);
export const IcCameraOff = (p: IP) => svg(p, <path d="M3 7h10a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2zM15 11l6-3.5v9L15 13M3 3l18 18" />);
export const IcAlto = (p: IP) => svg(p, <><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" /><path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11" /></>);
export const IcDesligar = (p: IP) => svg(p, <path d="M3 14.5c5-4.5 13-4.5 18 0l-2.3 2.3-3.2-1.6v-2.4a11 11 0 00-7 0v2.4l-3.2 1.6z" />, true);

const fotos = new Map<string, string>();
const pedindo = new Map<string, Promise<string | null>>();
/** Foto de um amigo ('f:<versão>'): busca uma vez e guarda na memória. */
function useFoto(contaId: string | undefined, avatar: string | undefined): string | null {
  const local = avatar?.startsWith('f:data:image/') ? avatar.slice(2) : null;
  const chave = !local && contaId && avatar?.startsWith('f:') ? `${contaId}|${avatar}` : '';
  const [url, setUrl] = useState<string | null>(() => local ?? (chave ? fotos.get(chave) ?? null : null));
  useEffect(() => {
    if (local) { setUrl(local); return; }
    if (!chave) { setUrl(null); return; }
    if (fotos.has(chave)) { setUrl(fotos.get(chave)!); return; }
    const conta = lerConta();
    if (!conta) return;
    let vivo = true;
    let p = pedindo.get(chave);
    if (!p) {
      p = api.fotoDe(conta.token, contaId!).then((f) => { const u = `data:${f.mime};base64,${f.foto}`; fotos.set(chave, u); return u; }).catch(() => null).finally(() => pedindo.delete(chave));
      pedindo.set(chave, p);
    }
    void p.then((u) => { if (vivo) setUrl(u); });
    return () => { vivo = false; };
  }, [chave, local]);
  return url;
}

export function Avatar({ nome, tam = 44, online, class: cls, avatar, contaId }: { nome: string; tam?: number; online?: boolean; class?: string; avatar?: string | null; contaId?: string }) {
  const h = matizDoNome(nome);
  const foto = useFoto(contaId, avatar ?? undefined);
  const preset = lerPreset(avatar ?? undefined);
  const fundo = foto ? `center / cover no-repeat url("${foto}")`
    : preset ? `linear-gradient(135deg, ${preset.cores[0]}, ${preset.cores[1]})`
    : `linear-gradient(135deg, hsl(${h} 70% 55%), hsl(${(h + 50) % 360} 75% 48%))`;
  return (
    <span class={`so__av${cls ? ' ' + cls : ''}`} aria-hidden="true"
      style={{ width: `${tam}px`, height: `${tam}px`, fontSize: `${Math.round(tam * 0.38)}px`, background: fundo }}>
      {foto ? null : preset ? <Icone de={preset.icone} size={Math.round(tam * 0.58)} class="ico-solid" /> : iniciais(nome)}
      {online !== undefined && <span class={`so__av-dot${online ? ' so__av-dot--on' : ''}`} />}
    </span>
  );
}

/** Barras de onda; `progresso` (0–1) pinta as já tocadas. */
export function Onda({ seed, progresso = 0, n = 28 }: { seed: number; progresso?: number; n?: number }) {
  const b = barrasOnda(seed, n);
  return (
    <span class="so__wave" aria-hidden="true">
      {b.map((h, i) => <i key={i} class={i / n < progresso ? 'is-on' : ''} style={{ height: `${Math.round(h * 100)}%` }} />)}
    </span>
  );
}

/** Mensagem de áudio como pílula: play/pausa, onda e tempo. */
export function AudioPilula({ url, dur, seed }: { url: string; dur: number; seed: number }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [tocando, setTocando] = useState(false);
  const [prog, setProg] = useState(0);
  const total = Math.max(dur, 0.1);
  const alternar = () => { const a = ref.current; if (!a) return; if (a.paused) void a.play().catch(() => {}); else a.pause(); };
  return (
    <div class="so__aud">
      <button type="button" class="so__aud-btn" aria-label={tocando ? 'Pausar áudio' : 'Tocar áudio'} onClick={alternar}>{tocando ? <IcPausa size={16} /> : <IcPlay size={16} />}</button>
      <Onda seed={seed} progresso={prog} />
      <span class="so__aud-t">{duracaoTexto(tocando || prog > 0 ? prog * total : dur)}</span>
      <audio ref={ref} src={url} preload="metadata" onPlay={() => setTocando(true)} onPause={() => setTocando(false)}
        onEnded={() => { setTocando(false); setProg(0); }}
        onTimeUpdate={(e) => { const a = e.currentTarget as HTMLAudioElement; setProg(Math.min(1, a.currentTime / (a.duration && isFinite(a.duration) ? a.duration : total))); }} />
    </div>
  );
}

export interface TelaLigacaoProps {
  nome: string; video: boolean; estado: 'chamando' | 'tocando' | 'conectando' | 'ativa'; inicio: number;
  avatar?: string; contaId?: string;
  remotoRef: preact.RefObject<HTMLVideoElement | null>; localRef: preact.RefObject<HTMLVideoElement | null>;
  onAceitar(): void; onRecusar(): void; onDesligar(): void; onMudo(v: boolean): void; onCamera(v: boolean): void; onAlto(v: boolean): void;
}

/** Ligação em tela cheia: fundo desfocado em degradê, avatar grande, nome, estado/cronômetro e botões redondos. */
export function TelaLigacao(p: TelaLigacaoProps) {
  const [, tick] = useState(0);
  const [mudo, setMudo] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [alto, setAlto] = useState(false);
  const [minimizada, setMinimizada] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [tamanho, setTamanho] = useState<{ w: number; h: number } | null>(null);
  const arrasto = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const redimensionamento = useRef<{ id: number; direcao: string; pointerX: number; pointerY: number; x: number; y: number; w: number; h: number } | null>(null);
  useEffect(() => { if (p.estado !== 'ativa') return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, [p.estado]);
  const foto = useFoto(p.contaId, p.avatar);
  const status = p.estado === 'tocando' ? (p.video ? 'Chamada de vídeo recebida' : 'Ligação recebida')
    : p.estado === 'chamando' ? 'chamando…' : p.estado === 'conectando' ? 'conectando…' : duracaoTexto((Date.now() - p.inicio) / 1000);
  const comVideo = p.video && p.estado === 'ativa';
  function iniciarArrasto(e: PointerEvent) {
    if ((e.target as HTMLElement).closest('button')) return;
    const painel = (e.currentTarget as HTMLElement).parentElement;
    if (!painel) return;
    const r = painel.getBoundingClientRect();
    arrasto.current = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top };
    setPos({ x: r.left, y: r.top });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function moverArrasto(e: PointerEvent) {
    const a = arrasto.current;
    if (!a || a.id !== e.pointerId) return;
    const painel = (e.currentTarget as HTMLElement).parentElement;
    const w = painel?.offsetWidth ?? 280;
    const h = painel?.offsetHeight ?? 220;
    setPos({
      x: Math.max(8, Math.min(window.innerWidth - w - 8, e.clientX - a.dx)),
      y: Math.max(8, Math.min(window.innerHeight - h - 8, e.clientY - a.dy)),
    });
  }
  function fimArrasto(e: PointerEvent) {
    if (arrasto.current?.id === e.pointerId) arrasto.current = null;
  }
  function iniciarRedimensionamento(e: PointerEvent, direcao: string) {
    e.preventDefault();
    e.stopPropagation();
    const painel = (e.currentTarget as HTMLElement).parentElement;
    if (!painel) return;
    const r = painel.getBoundingClientRect();
    redimensionamento.current = { id: e.pointerId, direcao, pointerX: e.clientX, pointerY: e.clientY, x: r.left, y: r.top, w: r.width, h: r.height };
    setPos({ x: r.left, y: r.top });
    setTamanho({ w: r.width, h: r.height });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function moverRedimensionamento(e: PointerEvent) {
    const a = redimensionamento.current;
    if (!a || a.id !== e.pointerId) return;
    e.preventDefault();
    const dx = e.clientX - a.pointerX;
    const dy = e.clientY - a.pointerY;
    const minW = 200, minH = 140, margem = 8;
    let x = a.x, y = a.y, w = a.w, h = a.h;
    if (a.direcao.includes('w')) { x = Math.max(margem, Math.min(a.x + dx, a.x + a.w - minW)); w = a.w + a.x - x; }
    if (a.direcao.includes('e')) w = Math.max(minW, Math.min(a.w + dx, window.innerWidth - a.x - margem));
    if (a.direcao.includes('n')) { y = Math.max(margem, Math.min(a.y + dy, a.y + a.h - minH)); h = a.h + a.y - y; }
    if (a.direcao.includes('s')) h = Math.max(minH, Math.min(a.h + dy, window.innerHeight - a.y - margem));
    w = Math.min(w, window.innerWidth - x - margem);
    h = Math.min(h, window.innerHeight - y - margem);
    setPos({ x, y });
    setTamanho({ w, h });
  }
  function fimRedimensionamento(e: PointerEvent) {
    if (redimensionamento.current?.id === e.pointerId) redimensionamento.current = null;
  }
  return (
    <div class={`so__tela${minimizada ? ' so__tela--mini' : ''}`} style={{ ...(pos ? { left: pos.x + 'px', top: pos.y + 'px', right: 'auto', bottom: 'auto' } : {}), ...(!minimizada && tamanho ? { width: tamanho.w + 'px', height: tamanho.h + 'px' } : {}) }}
      role="dialog" aria-label={p.estado === 'tocando' ? 'Ligação recebida' : 'Ligação em andamento'}>
      <div class={`so__tela-bg${foto ? ' so__tela-bg--foto' : ''}`} style={{ background: foto ? `center / cover no-repeat url("${foto}")`
        : 'radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--accent) 30%, transparent), transparent 65%), #14101f' }} />
      <video ref={p.remotoRef} class={`so__vremoto${comVideo ? '' : ' so__vremoto--off'}`} autoPlay playsInline />
      <video ref={p.localRef} class={`so__vlocal${p.video && p.estado !== 'tocando' ? '' : ' so__vremoto--off'}`} autoPlay playsInline muted />
      <header class="so__tela-head" onPointerDown={iniciarArrasto} onPointerMove={moverArrasto} onPointerUp={fimArrasto} onPointerCancel={fimArrasto}>
        <span class="so__tela-head-title"><b>{p.nome}</b><small role="status">{status}</small></span>
        <button type="button" class="so__tela-mini" aria-label={minimizada ? 'Restaurar chamada' : 'Minimizar chamada'} onClick={() => setMinimizada(!minimizada)}>{minimizada ? '□' : '—'}</button>
      </header>
      {!minimizada && !comVideo && (
        <div class="so__tela-id">
          <Avatar nome={p.nome} tam={64} class="so__av--pulso" avatar={p.avatar} contaId={p.contaId} />
          <p class="so__tela-st" role="status">{p.estado === 'tocando' ? 'Chamada recebida' : status}</p>
        </div>
      )}
      {!minimizada && p.estado === 'tocando' ? (
        <div class="so__tela-btns">
          <Rotulo txt="Recusar"><button type="button" class="so__rb so__rb--red" aria-label="Recusar" onClick={p.onRecusar}><IcDesligar size={22} /></button></Rotulo>
          <Rotulo txt="Atender"><button type="button" class="so__rb so__rb--green" aria-label="Atender" onClick={p.onAceitar}>{p.video ? <IcVideo size={22} /> : <IcFone size={22} />}</button></Rotulo>
        </div>
      ) : !minimizada && (
        <div class="so__tela-btns">
          <Rotulo txt="Mudo"><button type="button" class={`so__rb${mudo ? ' so__rb--on' : ''}`} aria-label={mudo ? 'Ativar microfone' : 'Silenciar microfone'} aria-pressed={mudo} onClick={() => { setMudo(!mudo); p.onMudo(!mudo); }}>{mudo ? <IcMicMudo /> : <IcMic />}</button></Rotulo>
          {p.video && <Rotulo txt="Câmera"><button type="button" class={`so__rb${camOff ? ' so__rb--on' : ''}`} aria-label={camOff ? 'Ligar câmera' : 'Desligar câmera'} aria-pressed={camOff} onClick={() => { setCamOff(!camOff); p.onCamera(camOff); }}>{camOff ? <IcCameraOff /> : <IcVideo />}</button></Rotulo>}
          <Rotulo txt="Alto-falante"><button type="button" class={`so__rb${alto ? ' so__rb--on' : ''}`} aria-label="Alto-falante" aria-pressed={alto} onClick={() => { setAlto(!alto); p.onAlto(!alto); }}><IcAlto /></button></Rotulo>
          <Rotulo txt="Desligar"><button type="button" class="so__rb so__rb--red" aria-label="Desligar" onClick={p.onDesligar}><IcDesligar size={22} /></button></Rotulo>
        </div>
      )}
      {minimizada && <button type="button" class="so__mini-end" aria-label="Encerrar chamada" onClick={p.onDesligar}>Encerrar</button>}
      {!minimizada && ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'].map((dir) => (
        <button key={dir} type="button" class={`so__resize so__resize--${dir}`} aria-label={`Redimensionar janela ${dir}`}
          onPointerDown={(e) => iniciarRedimensionamento(e, dir)} onPointerMove={moverRedimensionamento}
          onPointerUp={fimRedimensionamento} onPointerCancel={fimRedimensionamento} />
      ))}
    </div>
  );
}
const Rotulo = ({ txt, children }: { txt: string; children: preact.ComponentChildren }) => <span class="so__rbwrap">{children}<small>{txt}</small></span>;
