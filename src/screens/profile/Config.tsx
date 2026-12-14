import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icone, IconBack, IconClose } from '../../ui';
import { buscarSecoes, secaoValida, SECOES } from './busca';
import { useVoltar } from '../../platform/voltar';

/** Painel de configurações: barra lateral com as seções e o conteúdo ao lado (no celular, lista → seção). */
export function ConfigPanel({ secao, onClose, children }: { secao: string; onClose: () => void; children: (s: string) => ComponentChildren }) {
  const atual = secaoValida(secao);
  const [q, setQ] = useState('');
  const achadas = buscarSecoes(q);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    ref.current?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; };
  }, []);
  const ir = (id: string | null) => location.replace(`#/profile?cfg=${id ?? 'menu'}`);
  useVoltar(() => (atual && window.innerWidth < 720 ? ir(null) : onClose()));
  const mostrada = atual ?? 'interface'; // no layout largo, sem seção escolhida mostra "Interface"
  const titulo = SECOES.find((x) => x.id === mostrada)!.nome;
  return (
    <div class="cfg" role="dialog" aria-modal="true" aria-label="Configurações">
      <div class="cfg__fundo" onClick={onClose} />
      <div ref={ref} tabIndex={-1} class={`cfg__painel${atual ? ' cfg--det' : ''}`}>
        <nav class="cfg__nav" aria-label="Seções das configurações">
          <div class="cfg__topo">
            <h2 class="cfg__h">Configurações</h2>
            <button type="button" class="cfg__x" aria-label="Fechar configurações" onClick={onClose}><IconClose width={22} height={22} /></button>
          </div>
          <input type="search" class="cfg__busca" placeholder="Buscar configuração" aria-label="Buscar configuração" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
          {achadas.length === 0 && <p class="cfg__nada" role="status">Nada encontrado.</p>}
          <ul class="cfg__lista">
            {achadas.map((x) => (
              <li key={x.id}>
                <button type="button" class={`cfg__item${mostrada === x.id ? ' cfg__item--on' : ''}${atual === x.id ? ' cfg__item--atual' : ''}`} aria-current={atual === x.id ? 'page' : undefined} onClick={() => ir(x.id)}>
                  <span class="cfg__ico"><Icone de={x.ic} size={20} /></span>
                  <span class="cfg__txt"><b>{x.nome}</b><small>{x.desc}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <section class="cfg__conteudo" aria-label={titulo}>
          <div class="cfg__topo cfg__topo--det">
            <button type="button" class="cfg__x" aria-label="Voltar para as seções" onClick={() => ir(null)}><IconBack width={22} height={22} /></button>
            <h2 class="cfg__h">{titulo}</h2>
            <button type="button" class="cfg__x" aria-label="Fechar configurações" onClick={onClose}><IconClose width={22} height={22} /></button>
          </div>
          <div key={mostrada} class="cfg__secao">{children(mostrada)}</div>
        </section>
      </div>
    </div>
  );
}
