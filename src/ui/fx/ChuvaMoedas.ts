// Gold voando até o saldo: as moedas estouram num leque onde o Gold foi ganho, voam uma atrás da outra até o
// contador de Gold, e cada uma que chega faz um tique e o contador sobe aquele pedaço, número a número.
//
// Para o saldo não pular antes da hora, reserve o ganho quando ele acontecer (antes de guardar o saldo novo) e
// solte a chuva quando a tela de recompensa fechar:
//   const g = reservarGold(30); guardarPosse(...);   ...depois...   chuvaDeMoedas({ de: botao, ganho: g });
// Sem reserva, a chuva só voa (o número já está certo). Com "menos animação", nada voa e o saldo fica certo na hora.
import { useEffect, useState } from 'preact/hooks';
import { somMoedaCai } from '../../platform/sound';
import { efeitosPermitidos, type Ponto } from '../motion';
import { atrasoMoeda, espalhar, quantasMoedas } from './chuva';

export const ALVO_GOLD = '#xt-moedas';
const SOLTA_SOZINHO_MS = 20_000; // se a chuva nunca vier (tela fechou de outro jeito), o saldo volta ao certo

export interface GanhoGold { qtd: number; restante: number; ativo: boolean }

let pendente = 0;
const ouvintes = new Set<(n: number) => void>();
function mudar(delta: number): void {
  pendente = Math.max(0, pendente + delta);
  for (const f of ouvintes) f(pendente);
}

/** Gold que já entrou no saldo mas ainda está "voando": o contador mostra o saldo menos isto. */
export function goldPendente(): number { return pendente; }
export function useGoldPendente(): number {
  const [n, setN] = useState(pendente);
  useEffect(() => { setN(pendente); ouvintes.add(setN); return () => { ouvintes.delete(setN); }; }, []);
  return n;
}

function soltar(g: GanhoGold, parte: number): void {
  if (!g.ativo) return;
  const q = Math.min(g.restante, parte);
  g.restante -= q;
  mudar(-q);
  if (g.restante <= 0) g.ativo = false;
}

/** Desiste da chuva: o saldo mostra o valor certo na hora (tela fechada de outro jeito, alvo sumiu). */
export function soltarGold(g: GanhoGold | null | undefined): void {
  if (g) soltar(g, g.restante);
}

/** Segura o contador no valor antigo até a chuva chegar. Sem animação, não segura nada. */
export function reservarGold(qtd: number): GanhoGold {
  const g: GanhoGold = { qtd: Math.max(0, Math.floor(qtd)), restante: 0, ativo: false };
  if (g.qtd <= 0 || typeof document === 'undefined' || !efeitosPermitidos()) return g;
  g.restante = g.qtd; g.ativo = true;
  mudar(g.qtd);
  window.setTimeout(() => soltar(g, g.restante), SOLTA_SOZINHO_MS);
  return g;
}

function centro(x: Element | Ponto): Ponto {
  if ('getBoundingClientRect' in x) {
    const r = x.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return x;
}

export interface OpcoesChuva {
  de: Element | Ponto;
  /** O ganho reservado (o contador sobe conforme as moedas chegam) ou só a quantidade. */
  ganho?: GanhoGold;
  qtd?: number;
  para?: Element | string;
}

/** Solta a chuva de moedas. Devolve false se nada voou (sem alvo ou sem animação); o saldo fica certo mesmo assim. */
export function chuvaDeMoedas(op: OpcoesChuva): boolean {
  const g = op.ganho;
  const qtd = g ? g.qtd : Math.max(0, Math.floor(op.qtd ?? 0));
  const alvo = typeof document === 'undefined' ? null : (typeof op.para === 'string' || !op.para ? document.querySelector(op.para ?? ALVO_GOLD) : op.para);
  if (!alvo || qtd <= 0 || !efeitosPermitidos()) { if (g) soltar(g, g.restante); return false; }
  const de = centro(op.de);
  const para = centro(alvo);
  const n = quantasMoedas(qtd);
  const base = Math.floor(qtd / n);
  let sobra = qtd - base * n;
  for (let i = 0; i < n; i++) {
    const parte = base + (sobra-- > 0 ? 1 : 0);
    const esp = espalhar(i, n);
    const ini: Ponto = { x: de.x + esp.x, y: de.y + esp.y };
    const dx = para.x - ini.x;
    const dy = para.y - ini.y;
    const dur = Math.min(900, 480 + Math.round(Math.hypot(dx, dy) * 0.4));
    const el = document.createElement('span');
    el.className = 'xt-moeda';
    el.setAttribute('aria-hidden', 'true');
    el.style.left = `${Math.round(de.x)}px`;
    el.style.top = `${Math.round(de.y)}px`;
    document.body.appendChild(el);
    const t = (x: number, y: number, s: number, r = 0) => `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) scale(${s}) rotate(${r}deg)`;
    const atraso = atrasoMoeda(i);
    const total = atraso + dur;
    const ab = atraso / total; // fração do tempo que a moeda fica no leque antes de partir
    let chegou = false;
    const chegar = () => {
      if (chegou) return;
      chegou = true;
      el.remove();
      somMoedaCai(i);
      alvo.classList.remove('xt-bump');
      void (alvo as HTMLElement).offsetWidth;
      alvo.classList.add('xt-bump');
      window.setTimeout(() => alvo.classList.remove('xt-bump'), 400);
      if (g) soltar(g, i === n - 1 ? g.restante : parte);
    };
    if (typeof el.animate === 'function') {
      const a = el.animate([
        { transform: t(0, 0, 0.2), opacity: 0, offset: 0 },
        { transform: t(esp.x, esp.y, 1.15, -20), opacity: 1, offset: Math.min(0.5, ab * 0.6) },
        { transform: t(esp.x, esp.y, 1, 0), opacity: 1, offset: ab },
        { transform: t(esp.x + dx * 0.4, esp.y + dy * 0.3 - 40, 0.95, 180), opacity: 1, offset: ab + (1 - ab) * 0.5 },
        { transform: t(esp.x + dx, esp.y + dy, 0.5, 360), opacity: 0.9, offset: 1 },
      ], { duration: total, easing: 'cubic-bezier(.4,.1,.6,1)', fill: 'forwards' });
      a.onfinish = chegar;
    }
    window.setTimeout(chegar, total + 250); // garantia (aba em segundo plano ou sem element.animate)
  }
  return true;
}
