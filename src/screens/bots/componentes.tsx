// Peças visuais dos bots, usadas no menu de Jogar e na Liga: avatar, barrinhas de força, cartão e destaque.
import { Icone, temIcone } from '../../ui/icons';
import { FAIXAS } from '../../bots/liga';
import { forcaEmBarras, nivelDoRating, nomeDaCategoria, nomeDoNivel, type CategoriaBot } from '../../bots/apresentacao';

/** Item mostrado nos cartões (montado em MenuBots.tsx e na Liga). */
export interface ItemBot {
  key: string;
  nome: string;
  avatar: string;
  rating: number;
  desc: string;
  categoria: CategoriaBot;
  /** Posição na Liga (1–100); null fora dela. */
  n: number | null;
  /** Estilo/jeito de jogar, em rótulos curtos. */
  estilo?: string;
  tracos: readonly string[];
  /** Linha extra (ex.: nome do nível do Stockfish). */
  sub?: string;
}

export const faixaDoRating = (r: number): number => Math.max(0, Math.min(9, Math.floor((r - 100) / 310)));

export function Avatar({ avatar, faixa, tamanho = 22 }: { avatar: string; faixa: number; tamanho?: number }) {
  return <span class="bt-av" data-faixa={faixa} aria-hidden="true">{temIcone(avatar) ? <Icone de={avatar} size={tamanho} /> : avatar}</span>;
}

/** Cinco barrinhas: quantas acesas = força (comparação de relance, não é medida exata). */
export function Forca({ rating, rotulo = false }: { rating: number; rotulo?: boolean }) {
  const n = forcaEmBarras(rating);
  return (
    <span class="bt-forca" role="img" aria-label={`Força ${n} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => <i key={i} class={i <= n ? 'on' : ''} style={{ height: `${6 + i * 3}px` }} />)}
      {rotulo && <small>{nomeDoNivel(nivelDoRating(rating))}</small>}
    </span>
  );
}

interface CartaoProps { b: ItemBot; selecionado: boolean; preso: boolean; ligaLib: number; onEscolher(): void; vencido?: boolean; /** bot preso não pode ser escolhido (menu de Jogar); na Liga dá para ver os presos */ travar?: boolean }

export function CartaoBot({ b, selecionado, preso, ligaLib, onEscolher, vencido, travar = true }: CartaoProps) {
  const fx = faixaDoRating(b.rating);
  return (
    <button type="button" role="radio" aria-checked={selecionado} disabled={preso && travar} data-faixa={fx} data-nivel={nivelDoRating(b.rating)}
      class={`bt-cart ${preso ? 'is-lock' : 'is-livre'}${selecionado ? ' is-sel' : ''}`}
      aria-label={`${b.nome}, ${b.rating}, ${nomeDoNivel(nivelDoRating(b.rating))}${vencido ? ', vencido' : ''}${preso ? `, bloqueado: vença o bot ${ligaLib} da Liga` : ''}`} onClick={onEscolher}>
      <span class="bt-cart__topo">
        {preso ? <span class="bt-av bt-av--lock" aria-hidden="true"><Icone de="lock" size={18} /></span> : <Avatar avatar={b.avatar} faixa={fx} />}
        <span class="bt-cart__txt">
          <span class="bt-cart__nome">{b.nome}</span>
          <span class="bt-cart__r">{b.rating}</span>
        </span>
      </span>
      <span class="bt-cart__base">
        <Forca rating={b.rating} />
        <small class="bt-cart__tag">{b.estilo ?? b.sub ?? nomeDoNivel(nivelDoRating(b.rating))}</small>
      </span>
      {selecionado && <span class="bt-cart__ok" aria-hidden="true"><Icone de="check" size={12} /></span>}
      {vencido && !selecionado && <span class="bt-cart__ok bt-cart__ok--venc" aria-hidden="true"><Icone de="medal" size={12} /></span>}
    </button>
  );
}

/** Bot escolhido, em destaque: avatar grande, nome, rating, nível, personalidade e força. */
export function DestaqueBot({ b, preso, ligaLib, vencido, children }: { b: ItemBot; preso?: boolean; ligaLib?: number; vencido?: boolean; children?: preact.ComponentChildren }) {
  const fx = faixaDoRating(b.rating);
  const nivel = nomeDoNivel(nivelDoRating(b.rating));
  return (
    <section class={`bt-dest${preso ? ' is-lock' : ''}`} data-faixa={fx} aria-live="polite" aria-label={`Adversário escolhido: ${b.nome}`}>
      <div class="bt-dest__av" aria-hidden="true">{preso ? <Icone de="lock" size={44} /> : temIcone(b.avatar) ? <Icone de={b.avatar} size={44} /> : b.avatar}</div>
      <div class="bt-dest__info">
        <span class="bt-dest__cat">{b.n ? `Liga #${b.n} · ${FAIXAS[Math.floor((b.n - 1) / 10)].nome}` : nomeDaCategoria(b.categoria)}{b.sub && !b.n ? ` · ${b.sub}` : ''}</span>
        <h2 class="bt-dest__nome">{b.nome} <span class="bt-dest__rating" title="Rating estimado">{b.rating}</span></h2>
        <div class="bt-dest__meta">
          <Forca rating={b.rating} rotulo />
          {b.estilo && <span class="bt-pill bt-pill--estilo">{b.estilo}</span>}
          {vencido && <span class="bt-pill bt-pill--venc"><Icone de="medal" size={12} /> Vencido</span>}
        </div>
        <p class="bt-dest__fala">{b.desc}</p>
        {b.tracos.length > 0 && <ul class="bt-dest__tracos" aria-label="Como joga">{b.tracos.map((t) => <li key={t}>{t}</li>)}</ul>}
        {preso && <p class="bt-dest__aviso">Vença o bot #{ligaLib} da Liga para liberar este adversário.</p>}
        <p class="bt-dest__nota">{nivel} · rating estimado, não calibrado</p>
      </div>
      {children}
    </section>
  );
}
