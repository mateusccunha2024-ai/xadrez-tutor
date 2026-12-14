import { useVoltar } from '../platform/voltar';
import { useRef, useState } from 'preact/hooks';
import { Button, Icone } from '../ui';
// o gerador de GIF (gifenc) só baixa quando a pessoa cria uma figurinha
const criarFigurinha = async (f: Blob) => (await import('./criar')).criarFigurinha(f);
import './figurinhas.css';
import { adicionar, base64ParaBytes, bytesParaBase64, dataUrl, figurinhaTemAudio, juntarAudio, lerColecao, MAX_AUDIO_FIG_S, MAX_COLECAO, remover, salvarColecao, textoMotivo, type Figurinha } from './logica';
import { gravacaoSuportada, gravarAudio, type Gravacao } from '../social/media';

/** Salva uma imagem (arquivo) como figurinha na coleção do aparelho. Devolve o texto de erro ('' = ok). */
export async function salvarComoFigurinha(arq: Blob): Promise<string> {
  try {
    const b64 = await criarFigurinha(arq);
    const r = adicionar(lerColecao(), b64);
    if (!r.ok) return textoMotivo(r.motivo);
    return salvarColecao(r.lista) ? '' : 'Sem espaço no aparelho para guardar a figurinha.';
  } catch (x) { return x instanceof Error ? x.message : 'Não consegui criar a figurinha.'; }
}

interface Props {
  /** Se informado, tocar numa figurinha a envia. Sem isso, o painel só gerencia a coleção. */
  onEscolher?(f: Figurinha): void;
  onFechar(): void;
}

/** Painel da coleção de figurinhas: enviar, adicionar do aparelho e apagar. */
export default function PickerFigurinhas({ onEscolher, onFechar }: Props) {
  useVoltar(onFechar);
  const [lista, setLista] = useState<Figurinha[]>(() => lerColecao());
  const [editar, setEditar] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const arq = useRef<HTMLInputElement>(null);
  const arqSom = useRef<HTMLInputElement>(null);
  /** Figurinha com áudio em criação: a imagem já pronta (base64), esperando o som. */
  const [rascunho, setRascunho] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  const grav = useRef<Gravacao | null>(null);

  async function escolherImagemSom(e: Event) {
    const el = e.target as HTMLInputElement;
    const f = el.files?.[0];
    el.value = '';
    if (!f) return;
    setBusy(true); setMsg('');
    try { setRascunho(await criarFigurinha(f)); } catch (x) { setMsg(x instanceof Error ? x.message : 'Não consegui criar a figurinha.'); }
    setBusy(false);
  }
  async function gravarSom() {
    if (gravando) { void pararSom(); return; }
    try {
      grav.current = await gravarAudio();
      setGravando(true);
      window.setTimeout(() => { if (grav.current) void pararSom(); }, MAX_AUDIO_FIG_S * 1000);
    } catch { setMsg('Sem acesso ao microfone.'); }
  }
  async function pararSom() {
    const g = grav.current; grav.current = null; setGravando(false);
    const r = g ? await g.parar() : null;
    const img = rascunho ? base64ParaBytes(rascunho) : null;
    if (!r || !img) return;
    const junto = juntarAudio(img, new Uint8Array(await r.blob.arrayBuffer()));
    if (!junto) { setMsg('O som ficou grande demais. Grave algo mais curto.'); return; }
    const res = adicionar(lerColecao(), bytesParaBase64(junto));
    if (!res.ok) { setMsg(textoMotivo(res.motivo)); return; }
    if (!salvarColecao(res.lista)) { setMsg('Sem espaço no aparelho para guardar a figurinha.'); return; }
    setLista(res.lista); setRascunho(null); setMsg('Figurinha com áudio criada!');
  }

  async function importar(e: Event) {
    const el = e.target as HTMLInputElement;
    const fs = [...(el.files ?? [])];
    el.value = '';
    if (!fs.length) return;
    setBusy(true); setMsg('');
    let ok = 0, ultimo = '';
    for (const f of fs.slice(0, 20)) {
      const r = await salvarComoFigurinha(f);
      if (r) ultimo = r; else ok++;
    }
    setLista(lerColecao());
    setBusy(false);
    setMsg(ok ? `${ok} ${ok === 1 ? 'figurinha adicionada' : 'figurinhas adicionadas'}.${ultimo ? ` ${ultimo}` : ''}` : ultimo);
  }
  function apagar(id: string) {
    const nova = remover(lista, id);
    salvarColecao(nova);
    setLista(nova);
  }

  return (
    <section class="fg" aria-label="Figurinhas">
      <div class="fg__topo">
        <strong>Figurinhas ({lista.length}/{MAX_COLECAO})</strong>
        <span class="fg__acoes">
          {lista.length > 0 && <Button size="sm" variant="ghost" onClick={() => setEditar(!editar)}>{editar ? 'Pronto' : 'Apagar'}</Button>}
          <Button size="sm" variant="ghost" onClick={onFechar} aria-label="Fechar figurinhas"><Icone de="close" size={16} /></Button>
        </span>
      </div>
      {lista.length === 0
        ? <p class="fg__dica">Você ainda não tem figurinhas. Adicione fotos ou vídeos do aparelho (vídeo vira figurinha animada de até 3 s). Elas ficam guardadas só aqui.</p>
        : (
          <ul class="fg__grade">
            {lista.map((f) => (
              <li key={f.id}>
                <button type="button" class="fg__item" aria-label={editar ? 'Apagar figurinha' : onEscolher ? 'Enviar figurinha' : 'Figurinha'}
                  onClick={() => (editar ? apagar(f.id) : onEscolher?.(f))}>
                  <img src={dataUrl(f)} alt="" width={64} height={64} loading="lazy" />
                  {figurinhaTemAudio(f.b64) && <span class="fg__som" aria-label="com áudio"><Icone de="mic" size={12} /></span>}
                  {editar && <span class="fg__x" aria-hidden="true"><Icone de="trash" size={14} /></span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      <input ref={arq} type="file" accept="image/*,video/*,.webp,.gif" multiple hidden onChange={importar} />
      <Button size="sm" variant="secondary" disabled={busy || lista.length >= MAX_COLECAO} onClick={() => arq.current?.click()}>
        <Icone de="image" size={16} /> {busy ? 'Processando…' : 'Foto ou vídeo do aparelho'}
      </Button>
      {gravacaoSuportada() && !rascunho && (
        <Button size="sm" variant="secondary" disabled={busy || lista.length >= MAX_COLECAO} onClick={() => arqSom.current?.click()}>
          <Icone de="mic" size={16} /> Figurinha com áudio
        </Button>
      )}
      <input ref={arqSom} type="file" accept="image/*,.webp,.gif" hidden onChange={escolherImagemSom} />
      {rascunho && (
        <div class="fg__rascunho">
          <img src={`data:image/webp;base64,${rascunho}`} alt="Nova figurinha" width={72} height={72} />
          <span class="fg__dica">{gravando ? `Gravando… (até ${MAX_AUDIO_FIG_S} s)` : `Grave o som da figurinha (até ${MAX_AUDIO_FIG_S} s).`}</span>
          <Button size="sm" onClick={() => void gravarSom()}><Icone de={gravando ? 'check' : 'mic'} size={16} /> {gravando ? 'Parar' : 'Gravar'}</Button>
          {!gravando && <Button size="sm" variant="ghost" onClick={() => setRascunho(null)}>Cancelar</Button>}
        </div>
      )}
      {msg && <p class="fg__dica" role="status">{msg}</p>}
      <details class="fg__ajuda">
        <summary>Como trazer figurinhas do WhatsApp</summary>
        <p>O app não lê a pasta do WhatsApp sozinho: você escolhe ou compartilha. Dois jeitos:</p>
        <ul>
          <li>No WhatsApp, abra a figurinha ou imagem, toque em compartilhar e escolha Metchess. Aí é só tocar em salvar.</li>
          <li>Ou toque em "Foto ou vídeo do aparelho" e escolha arquivos .webp (as animadas continuam animadas). As figurinhas do WhatsApp ficam em Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Stickers (o Android pode esconder essa pasta; nesse caso use o jeito acima).</li>
        </ul>
        <p>Só envie figurinhas que você pode usar. Elas só vão para amigos (13+), nunca para desconhecidos.</p>
      </details>
    </section>
  );
}
