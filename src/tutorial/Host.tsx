// Decide quando o tutorial aparece e põe o "?" no topo das telas com guia. O balão e os textos baixam sob demanda.
import type { ComponentType } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { getSettings } from '../platform/settings';
import { abrirSozinho, EVENTO_TUTORIAL, guiasDaRota, lerVistos, marcarVistos, type GuiaId } from './logica';
import './ajuda.css';

type BalaoC = ComponentType<{ ids: GuiaId[]; onFim: () => void }>;
let modulo: BalaoC | null = null;

/** Abre um guia de qualquer lugar do app (usado por Configurações › Como funciona). */
export const abrirGuia = (id: GuiaId) => window.dispatchEvent(new CustomEvent(EVENTO_TUTORIAL, { detail: id }));

/** Outra coisa na frente (janela, ajustes) ou partida em curso: o guia não abre sozinho. */
const ocupado = (path: string) =>
  !!document.querySelector('.modal, .cfg, [aria-modal="true"]') || ((path === '/play' || path === '/online') && !!document.querySelector('main cg-board'));

export function TutorialHost({ path, query }: { path: string; query: Record<string, string> }) {
  const [ids, setIds] = useState<GuiaId[] | null>(null);
  const [B, setB] = useState<BalaoC | null>(() => modulo);
  const tourAgora = useRef(false);
  const aba = query.aba;
  const daqui = guiasDaRota(path, query);

  useEffect(() => {
    const on = (e: Event) => setIds([(e as CustomEvent<GuiaId>).detail]);
    window.addEventListener(EVENTO_TUTORIAL, on);
    return () => window.removeEventListener(EVENTO_TUTORIAL, on);
  }, []);

  useEffect(() => {
    setIds(null);
    if (!getSettings().get().onboarded || path === '/welcome') return;
    const t = window.setTimeout(() => {
      if (ocupado(path)) return;
      const abrir = abrirSozinho(path, query, lerVistos(localStorage), tourAgora.current);
      if (!abrir.length) return;
      if (abrir[0] === 'tour') tourAgora.current = true;
      setIds((ja) => ja ?? abrir);
    }, 900);
    return () => clearTimeout(t);
  }, [path, aba]);

  useEffect(() => {
    if (!ids || B) return;
    let vivo = true;
    import('./Balao').then((m) => { modulo = m.default as BalaoC; if (vivo) setB(() => modulo); }).catch(() => { if (vivo) setIds(null); });
    return () => { vivo = false; };
  }, [ids, B]);

  const fim = () => {
    if (ids) { try { marcarVistos(localStorage, ids); } catch { /* sem armazenamento */ } }
    setIds(null);
  };

  return (
    <>
      {daqui.length > 0 && <button type="button" class="tut-ajuda" data-rota={path} aria-label="Como funciona esta tela" aria-haspopup="dialog" onClick={() => setIds(daqui)}>?</button>}
      {ids && B && <B key={ids.join()} ids={ids} onFim={fim} />}
    </>
  );
}
