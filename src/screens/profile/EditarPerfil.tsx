import { useState } from 'preact/hooks';
import { Button, Modal } from '../../ui';
import { Avatar } from '../social/ui';
import { api, ApiError, lerConta } from '../../online/api';
import { lerIdade } from '../../social/state';
import { base64DeDataUrl, CORES_AVATAR, fotoQuadrada, lerAvatarLocal, PRESETS_AVATAR, salvarAvatarLocal, salvarMarcaSync } from '../../social/avatar';

/** Manda o avatar do aparelho para a conta online. A foto exige 13+: quem decide é o servidor
 *  (o aparelho só bloqueia quando já sabe que é menor). Guarda a versão enviada para reenviar se faltar. */
export async function sincronizarAvatarOnline(av: string | null): Promise<string> {
  const conta = lerConta();
  if (!conta) return '';
  try {
    if (!av) { await api.removerAvatar(conta.token); salvarMarcaSync(null, conta.id); return ''; }
    if (av.startsWith('p:')) { await api.avatarPreset(conta.token, av.slice(2)); salvarMarcaSync(av, conta.id); return ''; }
    if (lerIdade() === false) return 'Para menores de 13 anos, a foto fica só neste aparelho.';
    await api.avatarFoto(conta.token, base64DeDataUrl(av.slice(2)));
    salvarMarcaSync(av, conta.id);
    return '';
  } catch (e) {
    if (e instanceof ApiError && e.codigo === 'foto_menor') return 'A foto fica só neste aparelho até você confirmar que tem 13 anos ou mais (aba Amigos).';
    return e instanceof ApiError ? e.message : 'Não deu para atualizar a foto no online. Vou tentar de novo depois.';
  }
}

interface Props {
  titulo: string;
  rotuloNome: string;
  nome: string;
  maxNome: number;
  dicaNome?: string;
  /** Salva o nome; devolve mensagem de erro ou ''. */
  salvarNome(n: string): Promise<string>;
  onClose(): void;
}

/** Editar perfil: nome (ou apelido online) e foto / avatar pronto. */
export default function EditarPerfil({ titulo, rotuloNome, nome, maxNome, dicaNome, salvarNome, onClose }: Props) {
  const [n, setN] = useState(nome);
  const [av, setAv] = useState<string | null>(lerAvatarLocal);
  const [msg, setMsg] = useState<{ t: string; erro?: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const menor = lerIdade() === false;

  async function trocarAvatar(v: string | null) {
    setAv(v);
    salvarAvatarLocal(v);
    const aviso = await sincronizarAvatarOnline(v);
    setMsg(aviso ? { t: aviso } : { t: v ? 'Foto de perfil atualizada.' : 'Foto removida.' });
  }
  async function escolherFoto(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    (e.target as HTMLInputElement).value = '';
    if (!f) return;
    try { await trocarAvatar(`f:${await fotoQuadrada(f)}`); } catch (x) { setMsg({ t: x instanceof Error ? x.message : 'Não deu para usar essa foto.', erro: true }); }
  }
  async function gravarNome(e: Event) {
    e.preventDefault();
    if (n.trim() === nome) return;
    setOcupado(true);
    const erro = await salvarNome(n.trim());
    setOcupado(false);
    setMsg(erro ? { t: erro, erro: true } : { t: `${rotuloNome} salvo.` });
  }

  return (
    <Modal title={titulo} onClose={onClose} actions={<Button onClick={onClose}>Pronto</Button>}>
      <div class="ep">
        <div class="ep__topo">
          <Avatar nome={n || nome} tam={88} avatar={av} />
          <div class="ep__fotobtns">
            {!menor && (
              <label class="btn btn--secondary btn--sm">
                Escolher foto
                <input type="file" accept="image/*" hidden onChange={(e) => void escolherFoto(e)} />
              </label>
            )}
            {av && <Button size="sm" variant="ghost" onClick={() => void trocarAvatar(null)}>Remover</Button>}
          </div>
        </div>

        <form class="ep__nome" onSubmit={(e) => void gravarNome(e)}>
          <label for="ep-nome">{rotuloNome}</label>
          <div class="ep__linha">
            <input id="ep-nome" class="ep__input" value={n} maxLength={maxNome} autoComplete="off" onInput={(e) => setN((e.target as HTMLInputElement).value)} />
            <Button type="submit" size="sm" disabled={ocupado || !n.trim() || n.trim() === nome}>Salvar</Button>
          </div>
          {dicaNome && <small class="ep__dica">{dicaNome}</small>}
        </form>

        <div class="ep__presets" role="radiogroup" aria-label="Avatares prontos">
          {PRESETS_AVATAR.map((p) => (
            <button key={p} type="button" role="radio" aria-checked={av === `p:${p}`} aria-label={`Avatar ${p.replace('-', ' ')}`} class="ep__preset" onClick={() => void trocarAvatar(`p:${p}`)}>
              <Avatar nome={p} tam={44} avatar={`p:${p}`} />
            </button>
          ))}
        </div>
        <small class="ep__dica">{menor ? 'Para menores de 13 anos, só os avatares prontos.' : `${Object.keys(CORES_AVATAR).length * 6} avatares prontos ou uma foto sua. No online, os outros jogadores veem a foto (amigos, partidas e ranking).`}</small>
        {msg && <p class={`ep__msg${msg.erro ? ' ep__msg--erro' : ''}`} role="status">{msg.t}</p>}
      </div>
    </Modal>
  );
}
