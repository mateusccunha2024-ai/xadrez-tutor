import { lerConta } from '../../online/api';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Card, Modal } from '../../ui';
import { onlineConfigurado } from '../../online/api';
import { admin } from '../../social/api';
import type { DenunciaSocialRec, DuracaoSuspensao, Mensagem } from '../../social/protocol';
import { horaCurta, resumoMsg } from '../../social/state';
import { msgErro } from './index';
import './social.css';

/** Tela escondida (Perfil → 7 toques na versão). A senha fica só em memória (estado do componente), nunca em disco. */
export default function Moderacao() {
  const [senha, setSenha] = useState(() => (lerConta()?.admin ? lerConta()!.token : ''));
  const [entrada, setEntrada] = useState('');
  const [lista, setLista] = useState<DenunciaSocialRec[]>([]);
  const [det, setDet] = useState<DenunciaSocialRec | null>(null);
  const [todas, setTodas] = useState(false);
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');
  const [susp, setSusp] = useState<string | null>(null);
  const senhaRef = useRef('');
  senhaRef.current = senha;

  async function carregar(s = senhaRef.current, t = todas) {
    try { setLista((await admin.denuncias(s, t ? 'todas' : 'abertas')).denuncias); setErro(''); return true; }
    catch (x) { setErro(msgErro(x)); return false; }
  }
  useEffect(() => { if (senha) void carregar(senha, todas); }, [todas]);
  useEffect(() => () => { senhaRef.current = ''; }, []);

  if (!onlineConfigurado()) return <div class="so"><h1 class="so__h1">Moderação</h1><p class="so__note">Servidor não configurado.</p></div>;

  if (!senha) {
    return (
      <div class="so">
        <h1 class="so__h1">Moderação</h1>
        <Card>
          <form class="so__form" onSubmit={async (e) => { e.preventDefault(); if (await carregar(entrada)) setSenha(entrada); setEntrada(''); }}>
            <label class="so__label" for="mod-s">Senha de moderação</label>
            <input id="mod-s" class="so__input" type="password" name="senha" autoComplete="off" value={entrada} onInput={(e) => setEntrada((e.target as HTMLInputElement).value)} />
            {erro && <p class="so__error" role="alert">{erro}</p>}
            <Button type="submit" disabled={!entrada}>Entrar</Button>
            <p class="so__note">A senha fica só na memória desta tela e some ao sair.</p>
          </form>
        </Card>
      </div>
    );
  }

  async function abrir(id: string) { try { setDet(await admin.denuncia(senha, id)); } catch (x) { setErro(msgErro(x)); } }
  async function resolver(d: DenunciaSocialRec) {
    try { await admin.resolver(senha, d.id); setMsg('Denúncia resolvida.'); setDet(null); await carregar(); } catch (x) { setErro(msgErro(x)); }
  }
  async function suspender(apelido: string, d: DuracaoSuspensao) {
    setSusp(null);
    try { await admin.suspender(senha, apelido, d); setMsg(`${apelido} suspenso (${d}).`); } catch (x) { setErro(msgErro(x)); }
  }
  async function tirar(apelido: string) {
    try { await admin.removerSuspensao(senha, apelido); setMsg(`Suspensão de ${apelido} removida.`); } catch (x) { setErro(msgErro(x)); }
  }

  return (
    <div class="so">
      <h1 class="so__h1">Moderação</h1>
      <div class="so__row">
        <label class="so__check"><input type="checkbox" checked={todas} onChange={(e) => setTodas((e.target as HTMLInputElement).checked)} /> Mostrar resolvidas</label>
        <Button size="sm" variant="secondary" onClick={() => void carregar()}>Atualizar</Button>
        <Button size="sm" variant="ghost" onClick={() => { setSenha(''); setLista([]); setDet(null); }}>Sair</Button>
      </div>
      {erro && <p class="so__error" role="alert">{erro}</p>}
      {msg && <p class="so__note" role="status">{msg}</p>}
      {lista.length === 0 ? <p class="so__note">Nenhuma denúncia {todas ? '' : 'aberta'}.</p> : (
        <ul class="so__list" aria-label="Denúncias">
          {lista.map((d) => (
            <li key={d.id} class="so__item">
              <span class="so__who"><b>{d.motivo}{d.resolvida ? ' · resolvida' : ''}</b><span class="so__sub">{d.de} → {d.contra ?? '?'} · {horaCurta(d.em)}</span></span>
              <Button size="sm" onClick={() => void abrir(d.id)}>Ver conversa</Button>
            </li>
          ))}
        </ul>
      )}
      {det && (
        <Modal title={`Denúncia: ${det.motivo}`} onClose={() => setDet(null)}
          actions={<>
            <Button variant="secondary" onClick={() => setDet(null)}>Fechar</Button>
            {!det.resolvida && <Button variant="secondary" onClick={() => void resolver(det)}>Marcar resolvida</Button>}
            {det.contra && <Button onClick={() => setSusp(det.contra!)}>Suspender {det.contra}</Button>}
          </>}>
          <p class="so__note">Denunciante: {det.de}{det.contra ? ` · Denunciado: ${det.contra}` : ''}{det.texto ? ` · “${det.texto}”` : ''}</p>
          <div class="so__sec">
            {det.mensagens.map((m) => <Linha key={m.id} m={m} destaque={m.id === det.msgId} senha={senha} denId={det.id} />)}
          </div>
          {det.contra && <Button size="sm" variant="ghost" onClick={() => void tirar(det.contra!)}>Remover suspensão de {det.contra}</Button>}
        </Modal>
      )}
      {susp && (
        <Modal title={`Suspender ${susp}`} onClose={() => setSusp(null)} actions={<Button variant="secondary" onClick={() => setSusp(null)}>Cancelar</Button>}>
          <div class="so__form">
            {([['1d', '1 dia'], ['7d', '7 dias'], ['permanente', 'Permanente']] as [DuracaoSuspensao, string][]).map(([k, n]) => <Button key={k} full variant="secondary" onClick={() => void suspender(susp, k)}>{n}</Button>)}
          </div>
        </Modal>
      )}
    </div>
  );
}

function Linha({ m, destaque, senha, denId }: { m: Mensagem; destaque: boolean; senha: string; denId: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!m.midia || m.tipo !== 'imagem') return;
    let u = '', vivo = true;
    admin.midia(senha, denId, m.midia.id).then((b) => { if (vivo) { u = URL.createObjectURL(b); setUrl(u); } }).catch(() => {});
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); };
  }, [m.id]);
  return (
    <div class="so__mod-msg" style={destaque ? { border: '2px solid var(--danger)' } : undefined}>
      <b>{m.apelido}</b> <span class="so__sub">{horaCurta(m.em)}</span>
      <div>{resumoMsg(m)}{m.midia ? ` (mídia ${m.midia.id})` : ''}</div>
      {url && <img class="so__img" src={url} alt="Imagem denunciada" />}
    </div>
  );
}
