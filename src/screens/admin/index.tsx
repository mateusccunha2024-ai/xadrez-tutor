import { useEffect, useState } from 'preact/hooks';
import { Button, Card } from '../../ui';
import { adm, lerConta, salvarConta, type UsuarioAdm } from '../../online/api';
import { admin as moderacao } from '../../social/api';
import { TITULOS, tituloPorId } from '../../progress/titulos';
import { MEDALS } from '../../platform/achievements';
import '../profile/profile.css';
import './admin.css';

const msgErro = (x: unknown) => (x as Error)?.message || 'Algo deu errado.';
function quando(t: number | null): string {
  if (!t) return 'nunca';
  const m = Math.round((Date.now() - t) / 60_000);
  return m < 2 ? 'online agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`;
}
const nomeItem = (x: string) => (x.startsWith('t:') ? `Título: ${tituloPorId(x.slice(2))?.nome ?? x}` : `Conquista: ${MEDALS.find((m) => m.id === x.slice(2))?.nome ?? x}`);

/** Painel de administrador: usuários, atividade, dar títulos e conquistas, suspender, senha, ADM extra. O servidor confere tudo. */
export default function Admin() {
  const conta = lerConta();
  const [lista, setLista] = useState<UsuarioAdm[] | null>(null);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<UsuarioAdm | null>(null);
  const [aviso, setAviso] = useState('');
  const [codigo, setCodigo] = useState('');
  const [item, setItem] = useState(`t:${TITULOS[0].id}`);
  const [novaSenha, setNovaSenha] = useState('');

  async function carregar() {
    if (!conta) return;
    try { const r = await adm.usuarios(conta.token, q.trim()); setLista(r.usuarios); setTotal(r.total); setSel((s) => (s ? r.usuarios.find((u) => u.id === s.id) ?? null : null)); }
    catch (x) { setAviso(msgErro(x)); }
  }
  useEffect(() => { if (conta?.admin) void carregar(); }, []);
  async function acao(f: () => Promise<string>) { setAviso(''); try { setAviso(await f()); await carregar(); } catch (x) { setAviso(msgErro(x)); } }

  if (!conta) return <Card title="Administrador"><p class="pf-note">Crie ou entre na sua conta no Perfil primeiro.</p></Card>;
  if (!conta.admin) {
    return (
      <Card title="Ativar administrador">
        <p class="pf-note">Digite o código de administrador (o ADMIN_SECRET do servidor). Só precisa uma vez: depois sua conta fica ADM.</p>
        <input class="so__input" type="password" aria-label="Código de administrador" autoComplete="off" value={codigo} onInput={(e) => setCodigo((e.target as HTMLInputElement).value)} />
        <Button full disabled={codigo.length < 8} onClick={() => void acao(async () => {
          await adm.virar(conta.token, codigo); setCodigo('');
          salvarConta({ ...conta, admin: 'dono' }); setTimeout(() => location.reload(), 600); return 'Pronto: você é administrador.';
        })}>Ativar</Button>
        {aviso && <p class="pf-note" role="status">{aviso}</p>}
      </Card>
    );
  }

  return (
    <div class="adm">
      <Card title={`Painel de administrador · ${total} contas`}>
        <div class="adm-busca">
          <input class="so__input" aria-label="Buscar usuário" placeholder="Buscar usuário" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === 'Enter') void carregar(); }} />
          <Button size="sm" onClick={() => void carregar()}>Buscar</Button>
        </div>
        <Button size="sm" variant="ghost" onClick={() => { location.hash = '#/moderacao'; }}>Denúncias e moderação</Button>
        {aviso && <p class="pf-note" role="status">{aviso}</p>}
        {!lista ? <p class="pf-note">Carregando…</p> : (
          <ul class="adm-lista">
            {lista.map((u) => (
              <li key={u.id}>
                <button type="button" class={`adm-u${sel?.id === u.id ? ' adm-u--on' : ''}`} onClick={() => setSel(u)}>
                  <b>{u.apelido}{u.admin ? ' · ADM' : ''}{u.suspensao ? ' · suspenso' : ''}</b>
                  <small>{quando(u.visto)}{u.jogoId ? ' · em partida' : ''}{u.atividade ? ` · Escola: ${u.atividade.licao}` : ''}</small>
                  <small>Rating {u.rating} · {u.partidas} partidas · {u.denuncias} denúncias{u.temSenha ? '' : ' · sem senha'}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {sel && (
        <Card title={`Usuário · ${sel.apelido}`}>
          <p class="pf-note">Conta criada em {new Date(sel.criadoEm).toLocaleDateString('pt-BR')} · progresso guardado: {sel.progEm ? new Date(sel.progEm).toLocaleString('pt-BR') : 'nunca'}</p>
          <h3 class="pf-sub">Dar título ou conquista</h3>
          <select class="so__input" aria-label="Título ou conquista" value={item} onChange={(e) => setItem((e.target as HTMLSelectElement).value)}>
            <optgroup label="Títulos">{TITULOS.map((t) => <option key={t.id} value={`t:${t.id}`}>{t.nome}</option>)}</optgroup>
            <optgroup label="Conquistas">{MEDALS.map((m) => <option key={m.id} value={`m:${m.id}`}>{m.nome}</option>)}</optgroup>
          </select>
          <Button full onClick={() => void acao(async () => { await adm.dar(conta.token, sel.apelido, item); return `${nomeItem(item)} dado a ${sel.apelido}.`; })}>Dar</Button>
          {sel.dados.length > 0 && (
            <ul class="adm-dados">
              {sel.dados.map((x) => (
                <li key={x}>{nomeItem(x)} <Button size="sm" variant="ghost" aria-label={`Tirar ${nomeItem(x)}`} onClick={() => void acao(async () => { await adm.dar(conta.token, sel.apelido, x, false); return 'Tirado.'; })}>Tirar</Button></li>
              ))}
            </ul>
          )}
          <h3 class="pf-sub">Moderar</h3>
          <div class="adm-linha">
            {(['1d', '7d', 'permanente'] as const).map((d) => (
              <Button key={d} size="sm" variant="secondary" onClick={() => void acao(async () => { await moderacao.suspender(conta.token, sel.apelido, d); return `${sel.apelido} suspenso (${d}).`; })}>Suspender {d}</Button>
            ))}
            {sel.suspensao && <Button size="sm" variant="ghost" onClick={() => void acao(async () => { await moderacao.removerSuspensao(conta.token, sel.apelido); return 'Suspensão removida.'; })}>Tirar suspensão</Button>}
          </div>
          <Button size="sm" variant="ghost" onClick={() => void acao(async () => `E-mail: ${(await adm.email(conta.token, sel.apelido)).email ?? 'não informado'}`)}>Ver e-mail</Button>
          <div class="adm-linha">
            <input class="so__input" type="password" aria-label="Nova senha para o usuário" placeholder="Nova senha (esqueceu a dele)" autoComplete="new-password" value={novaSenha} onInput={(e) => setNovaSenha((e.target as HTMLInputElement).value)} />
            <Button size="sm" disabled={novaSenha.length < 6} onClick={() => void acao(async () => { await adm.senha(conta.token, sel.apelido, novaSenha); setNovaSenha(''); return 'Senha redefinida. Passe a nova senha para a pessoa.'; })}>Redefinir</Button>
          </div>
          {conta.admin === 'dono' && sel.id !== conta.id && (
            <Button full variant="secondary" onClick={() => void acao(async () => {
              const tirar = sel.admin === 'extra';
              if (!tirar && !confirm(`Fazer ${sel.apelido} administrador? Só pode haver 1 ADM além de você: o anterior perde o acesso.`)) return '';
              await adm.promover(conta.token, sel.apelido, tirar);
              return tirar ? 'ADM retirado.' : `${sel.apelido} agora é administrador.`;
            })}>{sel.admin === 'extra' ? 'Tirar administrador' : 'Tornar administrador'}</Button>
          )}
        </Card>
      )}
    </div>
  );
}
