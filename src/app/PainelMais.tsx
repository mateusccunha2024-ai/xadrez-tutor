import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { IconChevronUp, IconProfile } from '../ui';
import { getProgress } from '../services';
import { loadSnapshot } from '../platform';
import './painel.css';
import { useVoltar } from '../platform/voltar';

/** Atalhos do painel "Mais": seções que antes ficavam escondidas dentro de Perfil > Aparência. */
export const SECOES_PAINEL: { id: string; titulo: string; links: { label: string; href: string }[] }[] = [
  {
    id: 'aparencia',
    titulo: 'Aparência',
    links: [
      { label: 'Fundo do app', href: '#/aparencia?sec=fundo' },
      { label: 'Estilo', href: '#/aparencia?sec=estilo' },
    ],
  },
  {
    id: 'tabuleiro',
    titulo: 'Tabuleiro e peças',
    links: [
      { label: 'Tabuleiro', href: '#/aparencia?sec=tabuleiro' },
      { label: 'Peças', href: '#/aparencia?sec=pecas' },
      { label: 'Opções do tabuleiro', href: '#/aparencia?sec=opcoes' },
    ],
  },
];

/** Atalhos da área do perfil (além do cartão com o nome, que abre o Perfil). */
export const LINKS_PERFIL = [
  { label: 'Amigos', href: '#/amigos' },
  { label: 'Loja', href: '#/loja' },
];

/**
 * Seta na barra de navegação que abre o painel "Mais".
 * Celular: folha que sobe acima da barra de baixo. Paisagem larga: painel que sai ao lado do trilho.
 * Esc, toque fora ou escolher um atalho fecham; o foco volta para a seta.
 */
export function PainelMais({ fora = [], pendente = false }: { fora?: { key: string; label: string; href: string }[]; pendente?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState('');
  const botao = useRef<HTMLButtonElement>(null);
  const painel = useRef<HTMLDivElement>(null);

  const fechar = (devolverFoco = true) => {
    setAberto(false);
    if (devolverFoco) botao.current?.focus();
  };

  useVoltar(aberto && (() => fechar()));

  useLayoutEffect(() => {
    if (!aberto) return;
    void loadSnapshot(getProgress()).then((sn) => setNome(sn.profile.nome ?? '')).catch(() => {});
    painel.current?.querySelector<HTMLElement>('a')?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); fechar(); } };
    const rota = () => fechar(false);
    window.addEventListener('keydown', tecla);
    window.addEventListener('hashchange', rota);
    return () => { window.removeEventListener('keydown', tecla); window.removeEventListener('hashchange', rota); };
  }, [aberto]);

  return (
    <>
      <button ref={botao} type="button" class="bnav__item bnav__mais" aria-expanded={aberto} aria-controls="painel-mais"
        aria-label="Mais: aparência, tabuleiro, peças e perfil" onClick={() => (aberto ? fechar() : setAberto(true))}>
        <span class="bnav__pill"><IconChevronUp class="bnav__seta" />{pendente && <span class="bnav__dot" aria-hidden="true" />}</span>
        <span aria-hidden="true">Mais</span>
      </button>
      {aberto && <div class="pmais__fundo" aria-hidden="true" onClick={() => fechar()} />}
      <div ref={painel} id="painel-mais" class="pmais" role="region" aria-label="Mais opções" hidden={!aberto}
        onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setAberto(false); }}>
        <div class="pmais__perfil-area">
          <a class="pmais__perfil" href="#/profile">
            <span class="pmais__avatar" aria-hidden="true">{nome.trim() ? nome.trim().charAt(0).toUpperCase() : <IconProfile />}</span>
            <span class="pmais__quem"><b>{nome.trim() || 'Seu perfil'}</b><small>Perfil, conquistas e configurações</small></span>
          </a>
          <ul class="pmais__lista pmais__lista--linha" aria-label="Atalhos do perfil">
            {LINKS_PERFIL.map((l) => <li key={l.href}><a class="pmais__link" href={l.href}>{l.label}</a></li>)}
          </ul>
        </div>
        {fora.length > 0 && (
          <section class="pmais__secao" aria-labelledby="pm-fora">
            <h2 id="pm-fora" class="pmais__titulo">Tirados da barra</h2>
            <ul class="pmais__lista">
              {fora.map((l) => <li key={l.key}><a class="pmais__link" href={l.href}>{l.label}</a></li>)}
            </ul>
          </section>
        )}
        {SECOES_PAINEL.map((s) => (
          <section key={s.id} class="pmais__secao" aria-labelledby={`pm-${s.id}`}>
            <h2 id={`pm-${s.id}`} class="pmais__titulo">{s.titulo}</h2>
            <ul class="pmais__lista">
              {s.links.map((l) => <li key={l.href}><a class="pmais__link" href={l.href}>{l.label}</a></li>)}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
