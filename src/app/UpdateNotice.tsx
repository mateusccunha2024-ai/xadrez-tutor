import { useEffect, useState } from 'preact/hooks';
import { Button, Modal } from '../ui';
import { checkForUpdates, skipVersion, updateTarget, CANAL, type Manifest } from '../platform/update';
import { openExternal } from '../platform/inappbrowser';
import { resetPuzzles } from '../services';

const kv = () => localStorage;

/** Procura atualização uns segundos depois de abrir o app e avisa se houver versão nova. */
export function UpdateNotice() {
  const [m, setM] = useState<Manifest | null>(null);
  useEffect(() => {
    const checar = async () => {
      const r = await checkForUpdates(kv());
      if (r.contentUpdated) resetPuzzles();
      if (r.notify && r.manifest) setM(r.manifest);
    };
    const t = window.setTimeout(() => void checar(), 4000);
    // confere de novo quando o app volta para a tela (respeita o intervalo entre consultas)
    const vis = () => { if (!document.hidden) void checar(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', vis); };
  }, []);
  if (!m) return null;
  return <UpdateDialog manifest={m} onClose={() => { skipVersion(kv(), m.versionCode); setM(null); }} onDownload={() => setM(null)} />;
}

export function UpdateDialog({ manifest: m, onClose, onDownload }: { manifest: Manifest; onClose: () => void; onDownload?: () => void }) {
  return (
    <Modal
      title={`Nova versão ${m.versionName}`}
      onClose={onClose}
      actions={<>
        <Button variant="ghost" onClick={onClose}>Agora não</Button>
        <Button onClick={() => { openExternal(updateTarget(m)); (onDownload ?? onClose)(); }}>{CANAL === 'play' ? 'Abrir a Play Store' : 'Baixar e instalar'}</Button>
      </>}
    >
      {m.notas.length > 0 && <ul class="upd-notas">{m.notas.map((n) => <li key={n}>{n}</li>)}</ul>}
      {CANAL !== 'play' && <p class="upd-dica">O download abre no navegador. Depois toque no arquivo e confirme a instalação. Seu progresso continua salvo.</p>}
    </Modal>
  );
}
