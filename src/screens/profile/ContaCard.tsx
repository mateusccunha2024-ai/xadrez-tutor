import { useEffect, useState } from 'preact/hooks';
import { Button, Card } from '../../ui';
import { api, ApiError, lerConta, salvarConta, type ContaLocal } from '../../online/api';
import { sairDaConta, sincronizar, sincronizarConta } from '../../platform/contaProgresso';

const msgErro = (x: unknown) => (x as Error)?.message || 'Algo deu errado.';

function Campo({ id, rotulo, tipo = 'text', valor, mudar, auto }: { id: string; rotulo: string; tipo?: 'text' | 'password' | 'email'; valor: string; mudar(v: string): void; auto?: string }) {
  return (
    <label class="pf-campo" for={id}>
      <span>{rotulo}</span>
      <input id={id} class="so__input" type={tipo as "text"} value={valor} autoComplete={auto} onInput={(e) => mudar((e.target as HTMLInputElement).value)} />
    </label>
  );
}

/** Conta: criar com usuário, senha e e-mail; entrar em outro aparelho. O progresso deste aparelho se junta ao da conta (nunca apaga). */
export default function ContaCard() {
  const [conta, setConta] = useState<ContaLocal | null>(() => lerConta());
  const [modo, setModo] = useState<'entrar' | 'criar' | 'recuperar'>('criar');
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [senhaNova, setSenhaNova] = useState('');
  const [enviadoFinalidade, setEnviadoFinalidade] = useState<'cadastro' | 'recuperacao' | ''>('');
  /** e-mail para o qual o código foi enviado ('' = ainda não enviou) */
  const [enviadoPara, setEnviadoPara] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [excluir, setExcluir] = useState<{ apelido: string; senha: string } | null>(null);
  useEffect(() => { void sincronizarConta().then(() => setConta(lerConta())); }, []);

  async function fazer(f: () => Promise<string>) {
    setAviso(''); setOcupado(true);
    try { setAviso(await f()); } catch (x) { setAviso(msgErro(x)); } finally { setOcupado(false); setConta(lerConta()); }
  }
  const okSenha = senha.length >= 6;
  const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const finalidadeAtual = modo === 'recuperar' ? 'recuperacao' : 'cadastro';
  const aguardando = !!enviadoPara && enviadoPara === email.trim().toLowerCase() && enviadoFinalidade === finalidadeAtual;
  /** 1º passo: manda o código. Devolve true se o servidor não exige verificação (pode concluir direto). */
  async function pedirCodigo(finalidade: 'cadastro' | 'recuperacao' = 'cadastro'): Promise<boolean> {
    const r = await api.codigoEmail(email.trim(), finalidade);
    if (!r.exige) {
      if (finalidade === 'recuperacao') throw new ApiError(503, 'A recuperação por e-mail está temporariamente indisponível.');
      return true;
    }
    setEnviadoPara(email.trim().toLowerCase()); setEnviadoFinalidade(finalidade); setCodigo('');
    return false;
  }
  const campoCodigo = aguardando && (
    <>
      <p class="pf-note" role="status">Enviamos um código de 6 dígitos para <b>{email.trim()}</b>. Olhe também a caixa de spam.</p>
      <Campo id="ct-cod" rotulo="Código do e-mail" valor={codigo} mudar={(v) => setCodigo(v.replace(/\D/g, '').slice(0, 6))} auto="one-time-code" />
      <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => void fazer(async () => { await pedirCodigo(finalidadeAtual); return 'Código reenviado.'; })}>Reenviar código</Button>
    </>
  );

  if (!conta) {
    return (
      <Card title="Conta">
        {modo === 'recuperar' ? (
          <>
            <p class="pf-note">Informe seu nome de usuário e o e-mail cadastrado. Vamos enviar um código para confirmar que a conta é sua.</p>
            <Campo id="ct-rec-u" rotulo="Nome de usuário" valor={usuario} mudar={setUsuario} auto="username" />
            <Campo id="ct-rec-e" rotulo="E-mail cadastrado" tipo="email" valor={email} mudar={setEmail} auto="email" />
            <Button full variant="secondary" disabled={ocupado || usuario.trim().length < 3 || !okEmail} onClick={() => void fazer(async () => {
              const enviado = await pedirCodigo('recuperacao');
              return enviado ? 'A recuperação por e-mail não está disponível.' : 'Código enviado! Confira sua caixa de entrada e o spam.';
            })}>{aguardando ? 'Reenviar código' : 'Enviar código por e-mail'}</Button>
            {campoCodigo}
            <Campo id="ct-rec-s" rotulo="Nova senha (mínimo 6)" tipo="password" valor={senhaNova} mudar={setSenhaNova} auto="new-password" />
            <Button full disabled={ocupado || !aguardando || codigo.length !== 6 || senhaNova.length < 6} onClick={() => void fazer(async () => {
              await api.recuperarSenha(usuario.trim(), email.trim(), codigo, senhaNova);
              setModo('entrar'); setSenha(''); setSenhaNova(''); setCodigo(''); setEnviadoPara(''); setEnviadoFinalidade('');
              return 'Senha redefinida! Agora entre com sua nova senha.';
            })}>Redefinir senha</Button>
            <Button full variant="ghost" disabled={ocupado} onClick={() => { setModo('entrar'); setCodigo(''); setSenhaNova(''); setAviso(''); }}>Voltar ao login</Button>
          </>
        ) : (
          <>
            <div class="tt-filtros" role="group" aria-label="Entrar ou criar conta">
              <button type="button" class={`tt-f${modo === 'criar' ? ' tt-f--on' : ''}`} aria-pressed={modo === 'criar'} onClick={() => setModo('criar')}>Criar conta</button>
              <button type="button" class={`tt-f${modo === 'entrar' ? ' tt-f--on' : ''}`} aria-pressed={modo === 'entrar'} onClick={() => setModo('entrar')}>Já tenho conta</button>
            </div>
            <Campo id="ct-u" rotulo="Nome de usuário" valor={usuario} mudar={setUsuario} auto="username" />
            <Campo id="ct-s" rotulo="Senha (mínimo 6)" tipo="password" valor={senha} mudar={setSenha} auto={modo === 'criar' ? 'new-password' : 'current-password'} />
            {modo === 'criar' && <Campo id="ct-e" rotulo="E-mail (seu ou de um responsável)" tipo="email" valor={email} mudar={setEmail} auto="email" />}
            {modo === 'criar' && campoCodigo}
            <Button full disabled={ocupado || usuario.trim().length < 3 || !okSenha || (modo === 'criar' && (!okEmail || (aguardando && codigo.length !== 6)))} onClick={() => void fazer(async () => {
              if (modo === 'criar') {
                if (!aguardando && !(await pedirCodigo('cadastro'))) return 'Código enviado! Digite-o abaixo para concluir o cadastro.';
                const c = await api.criarConta(usuario.trim(), senha, email.trim(), aguardando ? codigo : undefined);
                setEnviadoPara(''); setEnviadoFinalidade('');
                salvarConta({ ...c, temSenha: true });
                try { await sincronizar(c, { puxar: true }); } catch { return 'Conta criada e conectada! A sincronização do progresso ficou pendente; tente sincronizar novamente quando a conexão estiver estável.'; }
                return 'Conta criada e progresso guardado nela.';
              }
              const c = await api.login(usuario.trim(), senha);
              // O login é concluído assim que o servidor entrega o token. Falha na sincronização não deve parecer falha de autenticação.
              salvarConta({ ...c, temSenha: true });
              try {
                const r = await sincronizar(c, { puxar: true });
                if (r.mudouLocal) { setTimeout(() => location.reload(), 900); return 'Entrou! Juntando seu progresso…'; }
                return r.contaTinha ? 'Entrou! Progresso em dia.' : 'Entrou! O progresso deste aparelho foi guardado na conta.';
              } catch {
                return 'Login realizado! Sua conta já está conectada. A sincronização do progresso ficou pendente; use “Sincronizar agora” quando a conexão estiver estável.';
              }
            })}>{modo === 'criar' ? (aguardando ? 'Confirmar e criar conta' : 'Verificar e-mail') : 'Entrar'}</Button>
            {modo === 'entrar' && <Button full variant="ghost" disabled={ocupado} onClick={() => { setModo('recuperar'); setEmail(''); setCodigo(''); setEnviadoPara(''); setEnviadoFinalidade(''); setSenhaNova(''); setAviso(''); }}>Esqueci minha senha</Button>}
          </>
        )}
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
          <Button full disabled={ocupado || !okSenha || !okEmail || (aguardando && codigo.length !== 6)} onClick={() => void fazer(async () => {
            if (!aguardando && !(await pedirCodigo())) return 'Código enviado! Digite-o acima para concluir.';
            await api.senha(conta.token, senha, email.trim(), undefined, aguardando ? codigo : undefined);
            setEnviadoPara('');
            salvarConta({ ...conta, temSenha: true });
            await sincronizar({ ...conta, temSenha: true }, { puxar: true });
            return 'Pronto: conta protegida com senha e progresso guardado.';
          })}>{aguardando ? 'Confirmar e salvar senha' : 'Verificar e-mail e salvar'}</Button>
        </>
      ) : (
        <>
          <p class="pf-note">Protegida com senha. Em outro aparelho, use "Já tenho conta". O progresso vai para a conta sozinho e se junta ao dos outros aparelhos.</p>
          <Button full variant="secondary" disabled={ocupado} onClick={() => void fazer(async () => {
            const r = await sincronizar(conta, { puxar: true });
            if (r.mudouLocal) { setTimeout(() => location.reload(), 900); return 'Progresso juntado com o da conta. Reabrindo…'; }
            return 'Progresso guardado na conta.';
          })}>Sincronizar agora</Button>
          <Button full variant="ghost" disabled={ocupado} onClick={() => {
            if (!confirm('Sair desta conta neste aparelho? Para voltar, entre com usuário e senha.')) return;
            setOcupado(true);
            void sairDaConta().finally(() => location.reload());
          }}>Sair da conta</Button>
        </>
      )}
      {!excluir ? (
        <Button full variant="ghost" disabled={ocupado} onClick={() => { setAviso(''); setExcluir({ apelido: '', senha: '' }); }}>Excluir minha conta</Button>
      ) : (
        <>
          <p class="pf-note">Excluir apaga de vez a conta: perfil, foto, amigos, Gold, Fragmentos, itens e o progresso guardado nela. Não dá para desfazer. O progresso deste aparelho continua aqui.</p>
          <Campo id="ct-ex-ap" rotulo={`Digite seu apelido (${conta.apelido}) para confirmar`} valor={excluir.apelido} mudar={(v) => setExcluir({ ...excluir, apelido: v })} auto="off" />
          {conta.temSenha && <Campo id="ct-ex-s" rotulo="Sua senha" tipo="password" valor={excluir.senha} mudar={(v) => setExcluir({ ...excluir, senha: v })} auto="current-password" />}
          <Button full variant="secondary" disabled={ocupado || excluir.apelido !== conta.apelido || (!!conta.temSenha && !excluir.senha)} onClick={() => void fazer(async () => {
            await api.excluirConta(conta.token, excluir.apelido, conta.temSenha ? excluir.senha : undefined);
            await sairDaConta();
            setTimeout(() => location.reload(), 1200);
            return 'Conta excluída.';
          })}>Excluir de vez</Button>
          <Button full variant="ghost" disabled={ocupado} onClick={() => setExcluir(null)}>Cancelar</Button>
        </>
      )}
      {aviso && <p class="pf-note" role="status">{aviso}</p>}
    </Card>
  );
}
