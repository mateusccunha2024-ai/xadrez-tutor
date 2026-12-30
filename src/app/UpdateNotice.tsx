import { EVENTO_ATUALIZAR, ID_ATUALIZACAO, registrar } from '../platform/sino';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Modal } from '../ui';
import { APP_VERSION_CODE, checkForUpdates, hasNewerApk, isMandatoryUpdate, skipVersion, updateTarget, CANAL, type Manifest } from '../platform/update';
import { atualizarAgora, autoAtualizavel, instalarBaixado, limparAntigas, pedirPermissaoInstalar, type ResultadoAtualizacao } from '../platform/atualizador';
import { openExternal } from '../platform/inappbrowser';
import { resetPuzzles } from '../services';
import { procurarVersaoWeb } from '../platform/atualizacaoWeb';

const kv = () => localStorage;

/**
 * Procura atualização uns segundos depois de abrir o app (e a cada volta para a tela, respeitando o intervalo).
 * No app Android do GitHub: baixa sozinho e abre o instalador do Android, que só pede a confirmação.
 * Em outros casos (Play Store, navegador): mostra o aviso com o botão de baixar.
 */
export function UpdateNotice() {
  const [m, setM] = useState<Manifest | null>(null);
  const [webPronta, setWebPronta] = useState(false);
  const verificando = useRef(false);
  useEffect(() => {
    void limparAntigas();
    const checar = async () => {
      if (verificando.current) return;
      verificando.current = true;
      try {
        // Em toda abertura a verificação web é imediata, sem o intervalo de uma hora usado para o manifesto de APK.
        // O download ocorre em segundo plano; a versão só é aplicada na próxima abertura, com rollback nativo preservado.
        const [r, web] = await Promise.all([
          checkForUpdates(kv(), { force: true }),
          procurarVersaoWeb(),
        ]);
        if (web && web.pendente > web.atual) setWebPronta(true);
        if (r.contentUpdated) resetPuzzles();
        if (r.manifest && hasNewerApk(r.manifest)) registrar({ id: ID_ATUALIZACAO, v: r.manifest.versionCode, titulo: 'Atualização disponível', corpo: `Versão ${r.manifest.versionName}` });
        if (r.notify && r.manifest) setM(r.manifest);
      } finally {
        verificando.current = false;
      }
    };
    const t = window.setTimeout(() => void checar(), 1500);
    const vis = () => { if (!document.hidden) void checar(); };
    document.addEventListener('visibilitychange', vis);
    // toque no sino: confere de novo (mesmo depois de "Agora não") e reabre a janela
    const pedir = () => void checkForUpdates(kv(), { force: true }).then((r) => { if (r.notify && r.manifest) setM(r.manifest); });
    window.addEventListener(EVENTO_ATUALIZAR, pedir);
    return () => { window.removeEventListener(EVENTO_ATUALIZAR, pedir); clearTimeout(t); document.removeEventListener('visibilitychange', vis); };
  }, []);
  if (webPronta) return <Modal title="Atualização baixada!" onClose={() => setWebPronta(false)} actions={<Button onClick={() => setWebPronta(false)}>Entendi</Button>}>
    <p>A nova versão do Metchess já está pronta.</p>
    <p>Feche completamente o aplicativo e abra novamente para carregar a atualização.</p>
    <p class="upd-dica">Você pode continuar usando o app até decidir reiniciá-lo. Se a nova versão apresentar falha ao abrir, o Android restaura automaticamente a versão anterior.</p>
  </Modal>;
  if (!m) return null;
  const obrigatoria = isMandatoryUpdate(m, APP_VERSION_CODE);
  if (autoAtualizavel()) return <AutoUpdate key={m.versionCode} manifest={m} mandatory={obrigatoria} onFim={() => setM(null)} />;
  return <UpdateDialog manifest={m} mandatory={obrigatoria} onClose={() => { if (!obrigatoria) skipVersion(kv(), m.versionCode); setM(null); }} onDownload={() => { if (!obrigatoria) setM(null); }} />;
}

type Fase = { t: 'baixando'; pct: number } | { t: 'permissao' } | { t: 'erro' } | { t: 'pronto' };

function useAtualizacao(m: Manifest, iniciar: boolean) {
  const [fase, setFase] = useState<Fase | null>(iniciar ? { t: 'baixando', pct: 0 } : null);
  const rodando = useRef(false);
  const tratar = (r: ResultadoAtualizacao) => setFase(r === 'instalando' ? { t: 'pronto' } : r === 'permissao' ? { t: 'permissao' } : { t: 'erro' });
  const comecar = async () => {
    if (rodando.current) return;
    rodando.current = true;
    setFase({ t: 'baixando', pct: 0 });
    tratar(await atualizarAgora(m, (pct) => setFase({ t: 'baixando', pct })));
    rodando.current = false;
  };
  useEffect(() => { if (iniciar) void comecar(); }, []);
  // voltou dos ajustes com a permissão dada: abre o instalador de novo
  useEffect(() => {
    if (fase?.t !== 'permissao') return;
    const vis = () => { if (!document.hidden) void instalarBaixado().then(tratar); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [fase?.t]);
  return { fase, comecar };
}

/** Baixa sozinho e chama o instalador; na tela só aparece o progresso e, se preciso, o pedido de permissão. */
function AutoUpdate({ manifest: m, mandatory, onFim }: { manifest: Manifest; mandatory: boolean; onFim: () => void }) {
  const { fase } = useAtualizacao(m, true);
  if (!fase) return null;
  if (fase.t === 'pronto') return mandatory ? <Modal title={`Instale a versão ${m.versionName}`} onClose={() => {}} actions={<Button onClick={() => void instalarBaixado()}>Concluir instalação</Button>}><p>Esta atualização é obrigatória para continuar usando o Metchess.</p><p>Confirme a instalação na janela do Android. Se você cancelou, toque novamente em Concluir instalação.</p></Modal> : null;
  if (fase.t === 'baixando') return <div class="upd-pill" role="status" aria-live="polite">Baixando a versão {m.versionName}… {fase.pct}%<i style={{ width: `${fase.pct}%` }} /></div>;
  if (fase.t === 'permissao') return <PedidoPermissao m={m} mandatory={mandatory} onClose={() => { if (!mandatory) { skipVersion(kv(), m.versionCode); onFim(); } }} />;
  return <UpdateDialog manifest={m} mandatory={mandatory} onClose={() => { if (!mandatory) { skipVersion(kv(), m.versionCode); onFim(); } }} onDownload={onFim} forcarNavegador />;
}

function PedidoPermissao({ m, mandatory, onClose }: { m: Manifest; mandatory: boolean; onClose: () => void }) {
  return (
    <Modal title={`Versão ${m.versionName} pronta`} onClose={onClose}
      actions={<>{!mandatory && <Button variant="ghost" onClick={onClose}>Agora não</Button>}<Button onClick={() => void pedirPermissaoInstalar()}>Permitir</Button></>}>
      <p>Para o app se atualizar sozinho, o Android pede uma permissão uma única vez: ative <strong>Permitir desta fonte</strong> e volte para o app.</p>
      <p class="upd-dica">Depois, a cada versão nova, é só tocar em Instalar.</p>
    </Modal>
  );
}

export function UpdateDialog({ manifest: m, mandatory = false, onClose, onDownload, forcarNavegador }: { manifest: Manifest; mandatory?: boolean; onClose: () => void; onDownload?: () => void; forcarNavegador?: boolean }) {
  const auto = autoAtualizavel() && !forcarNavegador;
  const { fase, comecar } = useAtualizacao(m, false);
  useEffect(() => { if (auto && fase?.t === 'pronto' && !mandatory) (onDownload ?? onClose)(); }, [fase?.t, mandatory]);
  if (auto && fase?.t === 'permissao') return <PedidoPermissao m={m} mandatory={mandatory} onClose={onClose} />;
  if (auto && fase?.t === 'pronto') return mandatory ? <Modal title={`Instale a versão ${m.versionName}`} onClose={() => {}} actions={<Button onClick={() => void instalarBaixado()}>Concluir instalação</Button>}><p>Esta atualização é obrigatória para continuar usando o Metchess.</p><p>Confirme a instalação na janela do Android. Se você cancelou, toque novamente em Concluir instalação.</p></Modal> : null;
  const falhou = fase?.t === 'erro';
  const pct = fase?.t === 'baixando' ? fase.pct : null;
  const rotulo = CANAL === 'play' ? 'Abrir a Play Store' : pct !== null ? `Baixando… ${pct}%` : auto && !falhou ? 'Atualizar' : 'Baixar pelo navegador';
  return (
    <Modal
      title={forcarNavegador ? 'Não deu para baixar pelo app' : mandatory ? `Atualização obrigatória ${m.versionName}` : `Nova versão ${m.versionName}`}
      onClose={mandatory ? () => {} : onClose}
      actions={<>
        {!mandatory && <Button variant="ghost" onClick={onClose}>Agora não</Button>}
        <Button disabled={pct !== null} onClick={() => {
          if (auto && !falhou) { void comecar(); return; }
          openExternal(updateTarget(m)); if (!mandatory) (onDownload ?? onClose)();
        }}>{rotulo}</Button>
      </>}
    >
      {mandatory && <p><strong>Você precisa instalar esta versão para continuar usando o Metchess.</strong></p>}
      {m.notas.length > 0 && <ul class="upd-notas">{m.notas.map((n) => <li key={n}>{n}</li>)}</ul>}
      {(forcarNavegador || falhou) && <p class="upd-dica">Baixe pelo navegador, toque no arquivo e confirme a instalação. Seu progresso continua salvo.</p>}
      {CANAL !== 'play' && !auto && !forcarNavegador && !falhou && <p class="upd-dica">O download abre no navegador. Depois toque no arquivo e confirme a instalação. Seu progresso continua salvo.</p>}
      {auto && !falhou && <p class="upd-dica">O app baixa a versão nova e o Android só pede para confirmar a instalação. Seu progresso continua salvo.</p>}
    </Modal>
  );
}
