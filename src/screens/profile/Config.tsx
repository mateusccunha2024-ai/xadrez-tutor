import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Icone, IconBack, IconClose, type NomeIcone } from '../../ui';

export const SECOES: { id: string; nome: string; desc: string; ic: NomeIcone }[] = [
  { id: 'geral', nome: 'Geral', desc: 'Meta diária e cores do app', ic: 'settings' },
  { id: 'tabuleiro', nome: 'Tabuleiro e peças', desc: 'Temas, peças e coordenadas', ic: 'knight' },
  { id: 'som', nome: 'Som e voz', desc: 'Sons e voz do professor', ic: 'mic' },
  { id: 'notif', nome: 'Notificações', desc: 'Avisos e lembrete diário', ic: 'bell' },
  { id: 'premium', nome: 'Premium', desc: 'Recursos extras', ic: 'diamond' },
  { id: 'backup', nome: 'Backup e dados', desc: 'Salvar e restaurar progresso', ic: 'book' },
  { id: 'atualizacao', nome: 'Atualização e sobre', desc: 'Versão e novidades', ic: 'repeat' },
];

/** 'menu' (ou vazio/desconhecido) = lista de seções; no tablet/PC a lista fica sempre ao lado. */
export function secaoValida(s: string | undefined): string | null {
  return SECOES.some((x) => x.id === s) ? (s as string) : null;
}

/** Painel de configurações: barra lateral com as seções e o conteúdo ao lado (no celular, lista → seção). */
export function ConfigPanel({ secao, onClose, children }: { secao: string; onClose: () => void; children: (s: string) => ComponentChildren }) {
  const atual = secaoValida(secao);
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
  const mostrada = atual ?? 'geral'; // no layout largo, sem seção escolhida mostra "Geral"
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
          <ul class="cfg__lista">
            {SECOES.map((x) => (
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
