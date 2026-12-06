import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Modal } from '../ui';
import { aoReceberImagens, imagensCompartilhadas, type ImagemRecebida } from '../platform/sistema';
import { salvarComoFigurinha } from '../figurinhas/Picker';

/** Imagem compartilhada pelo Android (ex.: WhatsApp -> Metchess): oferece "Salvar como figurinha". */
export function ReceberFigurinhas() {
  const [fila, setFila] = useState<ImagemRecebida[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const total = useRef(0);

  useEffect(() => {
    const puxar = () => void imagensCompartilhadas().then((l) => { if (l.length) { total.current += l.length; setFila((f) => [...f, ...l]); } });
    puxar();
    return aoReceberImagens(puxar);
  }, []);

  const atual = fila[0];
  if (!atual) return null;
  const url = `data:${atual.mime};base64,${atual.b64}`;
  async function salvar() {
    setBusy(true);
    const blob = await (await fetch(url)).blob();
    const erro = await salvarComoFigurinha(blob);
    setBusy(false);
    setMsg(erro);
    if (!erro) { setFila((f) => f.slice(1)); }
  }
  return (
    <Modal title="Salvar como figurinha?" onClose={() => { setMsg(''); setFila((f) => f.slice(1)); }}
      actions={<>
        <Button disabled={busy} onClick={() => void salvar()}>{busy ? 'Salvando…' : 'Salvar como figurinha'}</Button>
        <Button variant="ghost" onClick={() => { setMsg(''); setFila((f) => f.slice(1)); }}>Agora não</Button>
      </>}>
      <img src={url} alt="Imagem recebida" style={{ width: '128px', height: '128px', objectFit: 'cover', borderRadius: '12px', display: 'block', margin: '0 auto' }} />
      <p>Recebida de outro app. Ela será recortada em quadrado (256 px) e guardada só neste aparelho. Use no chat com amigos.</p>
      {fila.length > 1 && <p>Mais {fila.length - 1} {fila.length === 2 ? 'imagem' : 'imagens'} na fila.</p>}
      {msg && <p role="alert">{msg}</p>}
    </Modal>
  );
}
