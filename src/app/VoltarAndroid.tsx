// Liga o botão voltar do Android (@capacitor/app) à pilha de src/platform/voltar.ts.
import { useEffect, useState } from 'preact/hooks';
import { Capacitor } from '@capacitor/core';
import { App as AppNativo } from '@capacitor/app';
import { Button, Modal, Toast } from '../ui';
import { abertos, decidirVoltar, JANELA_SAIR_MS, type Pergunta } from '../platform/voltar';
import { parseHash } from './router';

const ir = (podeVoltar: boolean) => { if (podeVoltar) history.back(); else location.hash = '#/'; };

export function VoltarAndroid() {
  const [pergunta, setPergunta] = useState<(Pergunta & { podeVoltar: boolean }) | null>(null);
  const [aviso, setAviso] = useState(false);

  useEffect(() => {
    let avisadoEm = 0;
    const voltar = (podeVoltar: boolean) => {
      const d = decidirVoltar({
        teclado: document.documentElement.classList.contains('kb'),
        itens: abertos(),
        naHome: parseHash(location.hash).path === '/',
        podeVoltar, avisadoEm, agora: Date.now(),
      });
      if (d.acao === 'teclado') (document.activeElement as HTMLElement | null)?.blur();
      else if (d.acao === 'fechar') d.item.fechar?.();
      else if (d.acao === 'perguntar') {
        const p = d.item.pergunta!;
        setPergunta({ titulo: p.titulo, texto: p.texto, aoSair: p.aoSair, podeVoltar });
      } else if (d.acao === 'historico' || d.acao === 'inicio') ir(d.acao === 'historico');
      else if (d.acao === 'avisar') { avisadoEm = Date.now(); setAviso(true); }
      else void AppNativo.exitApp();
    };
    // Evento de simulação (testes no navegador): window.dispatchEvent(new CustomEvent('xt:voltar', { detail: { canGoBack } }))
    const simulado = (e: Event) => voltar(!!(e as CustomEvent<{ canGoBack?: boolean }>).detail?.canGoBack);
    window.addEventListener('xt:voltar', simulado);
    const nativo = Capacitor.isNativePlatform() ? AppNativo.addListener('backButton', (e) => voltar(e.canGoBack)) : null;
    return () => { window.removeEventListener('xt:voltar', simulado); void nativo?.then((h) => h.remove()); };
  }, []);

  return (
    <>
      {pergunta && (
        <div class="voltar-pergunta">
          <Modal title={pergunta.titulo} onClose={() => setPergunta(null)} actions={<>
            <Button variant="ghost" onClick={() => setPergunta(null)}>Ficar</Button>
            <Button onClick={() => { setPergunta(null); pergunta.aoSair?.(); ir(pergunta.podeVoltar); }}>Sair</Button>
          </>}>
            <p>{pergunta.texto}</p>
          </Modal>
        </div>
      )}
      {aviso && <Toast message="Toque de novo para sair" autoCloseMs={JANELA_SAIR_MS} onClose={() => setAviso(false)} />}
    </>
  );
}
