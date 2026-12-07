// "+N" que voa de um ponto até um alvo (contador de XP/moedas) e dá um pulinho no alvo ao chegar.
//
// Uso:
//   import { voarAte } from '../ui/VoaAte';
//   voarAte({ texto: '+10 XP', de: botaoEl, para: '#contador-xp' });
//   voarAte({ texto: '+5', de: { x: 160, y: 400 }, para: contadorEl, tom: 'moeda' });
// `para` aceita Element ou seletor CSS. Sem alvo ou com "Animações" desligado, não faz nada (devolve false).
import { efeitosPermitidos, trajetoriaVoo, type Ponto } from './motion';

export interface OpcoesVoo {
  texto: string;
  de: Element | Ponto;
  para: Element | string;
  /** 'xp' (cor de destaque) ou 'moeda' (amarelo). Padrão 'xp'. */
  tom?: 'xp' | 'moeda';
}

function centro(x: Element | Ponto): Ponto {
  if ('getBoundingClientRect' in x) {
    const r = x.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return x;
}

export function voarAte(op: OpcoesVoo): boolean {
  if (typeof document === 'undefined' || !efeitosPermitidos()) return false;
  const alvo = typeof op.para === 'string' ? document.querySelector(op.para) : op.para;
  if (!alvo) return false;
  const de = centro(op.de);
  const para = centro(alvo);
  const { frames, duracao } = trajetoriaVoo(de, para);
  const el = document.createElement('span');
  el.className = `xt-voa xt-voa--${op.tom ?? 'xp'}`;
  el.setAttribute('aria-hidden', 'true');
  el.textContent = op.texto;
  el.style.left = `${Math.round(de.x)}px`;
  el.style.top = `${Math.round(de.y)}px`;
  document.body.appendChild(el);
  let acabou = false;
  const fim = () => {
    if (acabou) return;
    acabou = true;
    el.remove();
    alvo.classList.remove('xt-bump');
    void (alvo as HTMLElement).offsetWidth; // reinicia a animação se repetir
    alvo.classList.add('xt-bump');
    window.setTimeout(() => alvo.classList.remove('xt-bump'), 400);
  };
  // rastro de luz: duas cópias apagadas seguem o mesmo caminho um pouco atrás (só transform/opacity)
  const rastro = [0.5, 0.25].map((forca, i) => {
    const r = document.createElement('span');
    r.className = `xt-voa xt-voa--${op.tom ?? 'xp'} xt-voa--rastro`;
    r.setAttribute('aria-hidden', 'true');
    r.textContent = op.texto; // mesmo tamanho da pílula; o texto fica transparente
    r.style.left = el.style.left;
    r.style.top = el.style.top;
    document.body.appendChild(r);
    if (typeof r.animate === 'function') {
      r.animate(frames.map((f) => ({ ...f, opacity: f.opacity * forca })), { duration: duracao, delay: 45 * (i + 1), easing: 'cubic-bezier(.32,.72,0,1)', fill: 'both' });
    }
    return r;
  });
  const limparRastro = () => rastro.forEach((r) => r.remove());
  window.setTimeout(limparRastro, duracao + 200);
  if (typeof el.animate === 'function') {
    const a = el.animate(frames, { duration: duracao, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' });
    a.onfinish = fim;
    window.setTimeout(fim, duracao + 300); // garantia (ex.: aba em segundo plano)
  } else {
    limparRastro();
    window.setTimeout(fim, 50);
  }
  return true;
}
