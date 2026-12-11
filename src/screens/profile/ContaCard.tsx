import { useEffect, useState } from 'preact/hooks';
import { Button, Card } from '../../ui';
import { api, lerConta, salvarConta, type ContaLocal } from '../../online/api';
import { baixarProgresso, enviarProgresso, pausarEnvio, sairDaConta, sincronizarConta } from '../../platform/contaProgresso';

const msgErro = (x: unknown) => (x as Error)?.message || 'Algo deu errado.';

function Campo({ id, rotulo, tipo = 'text', valor, mudar, auto }: { id: string; rotulo: string; tipo?: 'text' | 'password' | 'email'; valor: string; mudar(v: string): void; auto?: string }) {
  return (
    <label class="pf-campo" for={id}>
      <span>{rotulo}</span>
      <input id={id} class="so__input" type={tipo as "text"} value={valor} autoComplete={auto} onInput={(e) => mudar((e.target as HTMLInputElement).value)} />
    </label>
  );
}

/** Conta: criar com usuário, senha e e-mail; entrar em outro aparelho; passar o progresso deste aparelho para a conta. */
export default function ContaCard() {
  const [conta, setConta] = useState<ContaLocal | null>(() => lerConta());
  const [modo, setModo] = useState<'entrar' | 'criar'>('criar');
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  /** e-mail para o qual o código foi enviado ('' = ainda não enviou) */
  const [enviadoPara, setEnviadoPara] = useState('');
  const [passar, setPassar] = useState(true);
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { void sincronizarConta().then(() => setConta(lerConta())); }, []);

  async function fazer(f: () => Promise<string>) {
    setAviso(''); setOcupado(true);
    try { setAviso(await f()); } catch (x) { setAviso(msgErro(x)); } finally { setOcupado(false); setConta(lerConta()); }
  }
  const okSenha = senha.length >= 6;
  const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const aguardando = !!enviadoPara && enviadoPara === email.trim().toLowerCase();
  /** 1º passo: manda o código. Devolve true se o servidor não exige verificação (pode concluir direto). */
  async function pedirCodigo(): Promise<boolean> {
    const r = await api.codigoEmail(email.trim());
    if (!r.exige) return true;
    setEnviadoPara(email.trim().toLowerCase()); setCodigo('');
    return false;
  }
  const campoCodigo = aguardando && (
    <>
      <p class="pf-note" role="status">Enviamos um código de 6 dígitos para <b>{email.trim()}</b>. Olhe também a caixa de spam.</p>
      <Campo id="ct-cod" rotulo="Código do e-mail" valor={codigo} mudar={(v) => setCodigo(v.replace(/\D/g, '').slice(0, 6))} auto="one-time-code" />
      <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => void fazer(async () => { await pedirCodigo(); return 'Código reenviado.'; })}>Reenviar código</Button>
    </>
  );

  if (!conta) {
    return (
      <Card title="Conta">
        <div class="tt-filtros" role="group" aria-label="Entrar ou criar conta">
          <button type="button" class={`tt-f${modo === 'criar' ? ' tt-f--on' : ''}`} aria-pressed={modo === 'criar'} onClick={() => setModo('criar')}>Criar conta</button>
          <button type="button" class={`tt-f${modo === 'entrar' ? ' tt-f--on' : ''}`} aria-pressed={modo === 'entrar'} onClick={() => setModo('entrar')}>Já tenho conta</button>
        </div>
        <Campo id="ct-u" rotulo="Nome de usuário" valor={usuario} mudar={setUsuario} auto="username" />
        <Campo id="ct-s" rotulo="Senha (mínimo 6)" tipo="password" valor={senha} mudar={setSenha} auto={modo === 'criar' ? 'new-password' : 'current-password'} />
        {modo === 'criar' && <Campo id="ct-e" rotulo="E-mail (seu ou de um responsável)" tipo="email" valor={email} mudar={setEmail} auto="email" />}
        {modo === 'criar' && campoCodigo}
        {modo === 'criar' && (
          <label class="pf-check"><input type="checkbox" checked={passar} onChange={(e) => setPassar((e.target as HTMLInputElement).checked)} /> Passar o progresso deste aparelho (Escola, títulos, conquistas, partidas) para a conta</label>
        )}
        <Button full disabled={ocupado || usuario.trim().length < 3 || !okSenha || (modo === 'criar' && (!okEmail || (aguardando && codigo.length !== 6)))} onClick={() => void fazer(async () => {
          if (modo === 'criar') {
            if (!aguardando && !(await pedirCodigo())) return 'Código enviado! Digite-o abaixo para concluir o cadastro.';
            const c = await api.criarConta(usuario.trim(), senha, email.trim(), aguardando ? codigo : undefined);
            setEnviadoPara('');
            salvarConta({ ...c, temSenha: true });
            if (passar) await enviarProgresso(c, { forcar: true }); else pausarEnvio(c.id);
            return passar ? 'Conta criada e progresso guardado nela.' : 'Conta criada.';
          }
          const c = await api.login(usuario.trim(), senha);
          salvarConta({ ...c, temSenha: true });
          if (await baixarProgresso(c)) { setTimeout(() => location.reload(), 900); return 'Entrou! Trazendo seu progresso…'; }
          // conta sem progresso: o deste aparelho pode ser de outra conta; só sobe se a pessoa pedir
          pausarEnvio(c.id);
          return 'Entrou! A conta ainda não tem progresso guardado. Para passar o deste aparelho, toque em "Guardar progresso agora".';
        })}>{modo === 'criar' ? (aguardando ? 'Confirmar e criar conta' : 'Verificar e-mail') : 'Entrar'}</Button>
        {aviso && <p class="pf-note" role="status">{aviso}</p>}
      </Card>
    );
  }

  return (
    <Card title={`Conta · ${conta.apelido}`}>
      {!conta.temSenha ? (
        <>
          <p class="pf-note">Sua conta ainda não tem senha. Crie uma para entrar em outro aparelho sem perder nada.</p>
          <Campo id="ct-s2" rotulo="Senha (mínimo 6)" tipo="password" valor={senha} mudar={setSenha} auto="new-password" />
          <Campo id="ct-e2" rotulo="E-mail (seu ou de um responsável)" tipo="email" valor={email} mudar={setEmail} auto="email" />
          {campoCodigo}
          <label class="pf-check"><input type="checkbox" checked={passar} onChange={(e) => setPassar((e.target as HTMLInputElement).checked)} /> Passar o progresso deste aparelho para a conta</label>
          <Button full disabled={ocupado || !okSenha || !okEmail || (aguardando && codigo.length !== 6)} onClick={() => void fazer(async () => {
            if (!aguardando && !(await pedirCodigo())) return 'Código enviado! Digite-o acima para concluir.';
            await api.senha(conta.token, senha, email.trim(), undefined, aguardando ? codigo : undefined);
            setEnviadoPara('');
            salvarConta({ ...conta, temSenha: true });
            if (passar) await enviarProgresso(conta, { forcar: true });
            return 'Pronto: conta protegida com senha' + (passar ? ' e progresso guardado.' : '.');
          })}>{aguardando ? 'Confirmar e salvar senha' : 'Verificar e-mail e salvar'}</Button>
        </>
      ) : (
        <>
          <p class="pf-note">Protegida com senha. Em outro aparelho, use "Já tenho conta". O progresso vai para a conta sozinho a cada 6 h.</p>
          <Button full variant="secondary" disabled={ocupado} onClick={() => void fazer(async () => {
            if ((await enviarProgresso(conta, { aoConflito: 'avisar' })) === 'enviado') return 'Progresso guardado na conta.';
            if (!confirm('A conta tem progresso mais novo, guardado em outro aparelho. Substituir pelo deste aparelho?')) return 'Nada mudou. Use "Trazer progresso da conta" para ficar com o mais novo.';
            await enviarProgresso(conta, { forcar: true });
            return 'Progresso guardado na conta.';
          })}>Guardar progresso agora</Button>
          <Button full variant="ghost" disabled={ocupado} onClick={() => void fazer(async () => {
            if (!confirm('Trazer o progresso da conta? Ele substitui o deste aparelho.')) return '';
            if (!(await baixarProgresso(conta))) return 'A conta ainda não tem progresso guardado.';
            setTimeout(() => location.reload(), 900);
            return 'Progresso trazido. Reabrindo…';
          })}>Trazer progresso da conta</Button>
          <Button full variant="ghost" disabled={ocupado} onClick={() => {
            if (!confirm('Sair desta conta neste aparelho? Para voltar, entre com usuário e senha.')) return;
            setOcupado(true);
            void sairDaConta().finally(() => location.reload());
          }}>Sair da conta</Button>
        </>
      )}
      {aviso && <p class="pf-note" role="status">{aviso}</p>}
    </Card>
  );
}
