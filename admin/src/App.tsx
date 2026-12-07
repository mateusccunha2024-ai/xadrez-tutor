import { useEffect, useState } from 'preact/hooks';
import { apiFixa, apiUrl, aoSair, definirApi, expiraEm, irParaLogin, lerToken, req, sair } from './api';
import { Aviso, Botao, Campo } from './ui';
import { Usuarios } from './pages/Usuarios';
import { Ficha } from './pages/Ficha';
import { Economia } from './pages/Economia';
import { Avisos } from './pages/Avisos';
import { Moderacao } from './pages/Moderacao';
import { Revisao } from './pages/Revisao';
import { Auditoria } from './pages/Auditoria';
import { Ligas } from './pages/Ligas';
import { Massa } from './pages/Massa';
import { Sequencias } from './pages/Sequencias';
import { Retencao } from './pages/Retencao';
import { Presentes } from './pages/Presentes';

const ABAS = [
  ['usuarios', 'Usuários'], ['presentes', 'Presentes'], ['massa', 'Em massa'], ['economia', 'Economia e loja'], ['avisos', 'Avisos'], ['moderacao', 'Moderação'], ['revisao', 'Fair play'], ['ligas', 'Ligas'], ['retencao', 'Retenção'], ['sequencias', 'Sequências'], ['auditoria', 'Auditoria'],
] as const;

function rotaAtual(): string[] { return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent); }

function Login({ motivo }: { motivo?: string }) {
  const [api, setApi] = useState(apiUrl());
  return (
    <main class="login" id="conteudo">
      <h1>Metchess · Administração</h1>
      <p>Acesso só para administradores. Entre com a sua conta do GitHub.</p>
      {motivo && <Aviso erro={motivo} />}
      {!apiFixa() && (
        <Campo rotulo="Endereço do servidor" dica="Ex.: https://xadrez-tutor-server.seu-usuario.workers.dev (ou defina VITE_API_URL no build).">
          <input type="url" value={api} onInput={(e) => setApi((e.target as HTMLInputElement).value)} placeholder="https://…" autoComplete="off" />
        </Campo>
      )}
      <Botao desabilitado={!api.trim()} onClick={() => { definirApi(api.trim()); irParaLogin(); }}>Entrar com GitHub</Botao>
    </main>
  );
}

export function App() {
  const [logado, setLogado] = useState(!!lerToken());
  const [motivo, setMotivo] = useState('');
  const [login, setLogin] = useState('');
  const [rota, setRota] = useState(rotaAtual());
  const [restante, setRestante] = useState('');

  useEffect(() => aoSair(() => { setLogado(false); setLogin(''); setMotivo('Sua sessão acabou (o acesso dura 30 minutos). Entre de novo.'); }), []);
  useEffect(() => { const f = () => setRota(rotaAtual()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    if (!logado) return;
    req<{ login: string }>('GET', '/eu').then((r) => setLogin(r.login)).catch(() => { /* api.ts já volta ao login se o token não vale */ });
    const tique = () => {
      const e = expiraEm();
      if (e === null) return setRestante('');
      const m = Math.ceil((e - Date.now()) / 60_000);
      if (m <= 0) { sair(); return; }
      setRestante(`${m} min`);
    };
    tique();
    const t = setInterval(tique, 5_000);
    return () => clearInterval(t);
  }, [logado]);
  // login recém-concluído (token acabou de chegar no fragmento)
  useEffect(() => { if (lerToken() && !logado) { setLogado(true); setMotivo(''); } }, []);

  if (!logado) return <Login motivo={motivo} />;

  const [aba, id] = rota;
  let tela;
  if (aba === 'usuarios' && id) tela = <Ficha key={id} id={id} />;
  else if (aba === 'presentes') tela = <Presentes />;
  else if (aba === 'economia') tela = <Economia />;
  else if (aba === 'avisos') tela = <Avisos />;
  else if (aba === 'moderacao') tela = <Moderacao />;
  else if (aba === 'revisao') tela = <Revisao />;
  else if (aba === 'ligas') tela = <Ligas />;
  else if (aba === 'massa') tela = <Massa />;
  else if (aba === 'retencao') tela = <Retencao />;
  else if (aba === 'sequencias') tela = <Sequencias />;
  else if (aba === 'auditoria') tela = <Auditoria />;
  else tela = <Usuarios />;
  const ativa = aba && ABAS.some(([k]) => k === aba) ? aba : 'usuarios';

  return (
    <>
      <a class="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus(); }}>Pular para o conteúdo</a>
      <header class="topo">
        <strong class="marca">Metchess ADM</strong>
        <nav aria-label="Seções">
          <ul>
            {ABAS.map(([k, nome]) => <li key={k}><a href={`#/${k}`} aria-current={ativa === k ? 'page' : undefined}>{nome}</a></li>)}
          </ul>
        </nav>
        <span class="quem">{login && <>@{login}</>}{restante && <small> · sessão: {restante}</small>}</span>
        <Botao variante="sec" onClick={() => { sair(); setMotivo(''); }}>Sair</Botao>
      </header>
      <main id="conteudo" tabIndex={-1}>{tela}</main>
    </>
  );
}
