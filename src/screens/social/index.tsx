import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Card, EmptyState, Modal, Toast } from '../../ui';
import { lerConta, onlineConfigurado, type ContaLocal } from '../../online/api';
import { useLocation } from '../../app/router';
import { social, SocialError, conversasRecentes } from '../../social/api';
import { repetirVisivel } from '../../platform/intervalo';
import type { AmigoInfo, EstadoSocial, ResumoConversa } from '../../social/protocol';
import { MAX_GRUPO, MAX_NOME_GRUPO } from '../../social/protocol';
import { MAX_VALENDO_PAR_DIA, RITMOS } from '../../online/protocol';
import {
  addPendente, erroAmigavel, lerIdade, linkConvite, nomeConversa, normalizarCodigo, ordenarConversas, resumoMsg, salvarIdade, horaCurta,
} from '../../social/state';
import { podeAssistir, salvarOpcaoAtividade, textoAtividade } from '../../social/atividade';
import Chat from './Chat';
import { usePC } from '../../app/pc';
import '../../app/pc.css';
import Duelos from './Duelos';
import { Avatar } from './ui';
import './social.css';

export const msgErro = (e: unknown) => (e instanceof SocialError ? erroAmigavel(e.codigo, e.message) : 'Algo deu errado. Tente de novo.');

type Aba = 'amigos' | 'conversas' | 'duelos' | 'pedidos';

export default function Social() {
  if (!onlineConfigurado()) {
    return (
      <div class="so">
        <h1 class="so__h1">Amigos</h1>
        <EmptyState title="O social ainda não foi ativado" text="Amigos e conversas usam o servidor do Metchess, que ainda não foi publicado."
          action={<Button href="#/play">Voltar para Jogar</Button>} />
      </div>
    );
  }
  const conta = lerConta();
  if (!conta) {
    return (
      <div class="so">
        <h1 class="so__h1">Amigos</h1>
        <EmptyState title="Crie sua conta primeiro" text="Amigos usam a mesma conta do jogo online (só um apelido, sem e-mail)."
          action={<Button href="#/online">Criar conta em Jogar online</Button>} />
      </div>
    );
  }
  return <SocialAtivo conta={conta} />;
}

function SocialAtivo({ conta }: { conta: ContaLocal }) {
  const { query } = useLocation();
  const pc = usePC();
  const [desafiar, setDesafiar] = useState<AmigoInfo | null>(null);
  const [est, setEst] = useState<EstadoSocial | null>(null);
  const [convs, setConvs] = useState<ResumoConversa[]>([]);
  const [aba, setAba] = useState<Aba>(query.aba === 'duelos' ? 'duelos' : 'amigos');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [carregando, setCarregando] = useState(true);
  const vivo = useRef(true);
  const [precisaIdade, setPrecisaIdade] = useState(false);
  const [duelosVez, setDuelosVez] = useState(0);

  async function responderIdade(v: boolean) {
    try { await social.idade(v); salvarIdade(v); setPrecisaIdade(false); setCarregando(true); await recarregar(); } catch (x) { setErro(msgErro(x)); }
  }

  async function recarregar(tentouIdade = false, periodico = false): Promise<void> {
    try {
      // na repetição periódica aproveita a lista de conversas que o vigia acabou de buscar
      const [e, c] = await Promise.all([social.estado(), periodico ? conversasRecentes(9000) : social.conversas()]);
      if (!vivo.current) return;
      setEst(e); setConvs(ordenarConversas(c.conversas)); setErro('');
      if (e.maior13 !== null) salvarIdade(e.maior13);
    } catch (x) {
      if (!vivo.current) return;
      if ((x as { codigo?: string }).codigo === 'idade_nao_informada') {
        // o servidor ainda não sabe a idade: reenvia a resposta guardada ou pergunta
        const local = lerIdade();
        if (local !== null && !tentouIdade) {
          try { await social.idade(local); return await recarregar(true); } catch { /* cai na pergunta */ }
        }
        setErro(''); setPrecisaIdade(true);
      } else setErro(msgErro(x));
    }
    finally { if (vivo.current) setCarregando(false); }
  }
  useEffect(() => {
    vivo.current = true;
    void recarregar();
    const parar = repetirVisivel(() => { if (!query.c || pc) void recarregar(false, true); }, 15000, 0); // fora da tela: pausa
    return () => { vivo.current = false; parar(); };
  }, [query.c]);

  if (carregando) return <div class="so"><h1 class="so__h1">Amigos</h1><p class="so__note" aria-busy="true">Carregando…</p></div>;
  if (precisaIdade) return <PerguntaIdade onResp={(v) => void responderIdade(v)} erro={erro} />;
  if (!est) return <div class="so"><h1 class="so__h1">Amigos</h1><p class="so__error" role="alert">{erro || 'Não consegui carregar.'}</p><Button onClick={() => { setCarregando(true); void recarregar(); }}>Tentar de novo</Button></div>;

  if (est.maior13 === null && lerIdade() === null) {
    return <PerguntaIdade onResp={async (v) => { try { await social.idade(v); salvarIdade(v); await recarregar(); } catch (x) { setErro(msgErro(x)); } }} erro={erro} />;
  }
  const maior13 = est.maior13 ?? lerIdade() ?? false;

  if (query.c) {
    const chat = <Chat key={query.c} conta={conta} convId={query.c} maior13={maior13} amigos={est.amigos} onVoltar={() => { location.hash = '#/amigos'; void recarregar(); }} />;
    if (!pc) return chat;
    const conv = convs.find((c) => c.id === query.c);
    const outro = conv?.tipo === 'dm' ? est.amigos.find((a) => conv.membros.some((m) => m.id === a.id)) : undefined;
    return (
      <div class="sopc">
        <aside class="sopc__lista so" aria-label="Conversas">
          <Conversas convs={convs} conta={conta} amigos={est.amigos} maior13={maior13} onMudou={recarregar} onErro={setErro} />
        </aside>
        {chat}
        <aside class="sopc__perfil" aria-label="Perfil">
          {outro ? (
            <>
              <Avatar nome={outro.apelido} tam={84} online={outro.online} avatar={outro.avatar} contaId={outro.id} />
              <h2>{outro.apelido}</h2>
              <p class="so__sub">{outro.emPartida || outro.jogoId ? 'em partida' : outro.online ? 'online agora' : 'offline'} · rating {outro.rating}</p>
              <Button onClick={() => setDesafiar(outro)}>Desafiar</Button>
            </>
          ) : <p class="so__sub">{conv?.tipo === 'grupo' ? `Grupo com ${conv.membros.length} pessoas` : 'Conversa'}</p>}
          <Button variant="secondary" href="#/amigos">Todos os amigos</Button>
        </aside>
        {desafiar && <OpcoesAmigo amigo={desafiar} maior13={maior13} onClose={() => setDesafiar(null)} onMudou={recarregar} onAviso={setAviso} onErro={setErro} onConversar={() => setDesafiar(null)} />}
        {(erro || aviso) && <Toast tone={erro ? 'error' : undefined} message={erro || aviso} onClose={() => { setErro(''); setAviso(''); }} />}
      </div>
    );
  }

  const pendentes = est.recebidos.length;
  return (
    <div class="so">
      <h1 class="so__h1">Amigos</h1>
      <div class="so__tabs" role="tablist" aria-label="Seções">
        {([['amigos', 'Amigos'], ['conversas', 'Conversas'], ['duelos', `Duelos${duelosVez ? ` (${duelosVez})` : ''}`], ['pedidos', `Pedidos${pendentes ? ` (${pendentes})` : ''}`]] as [Aba, string][]).map(([k, n]) => (
          <button key={k} type="button" role="tab" aria-selected={aba === k} class="so__tab" onClick={() => setAba(k)}>{n}</button>
        ))}
      </div>
      {erro && <p class="so__error" role="alert">{erro}</p>}
      {aba === 'amigos' && <Amigos est={est} conta={conta} maior13={maior13} onMudou={recarregar} onAviso={setAviso} onErro={setErro} />}
      {aba === 'conversas' && <Conversas convs={convs} conta={conta} amigos={est.amigos} maior13={maior13} onMudou={recarregar} onErro={setErro} />}
      {aba === 'duelos' && <Duelos amigos={est.amigos} onErro={setErro} onAviso={setAviso} onBadge={setDuelosVez} />}
      {aba === 'pedidos' && <Pedidos est={est} onMudou={recarregar} onErro={setErro} />}
      <Privacidade maior13={maior13} mostrar={est.mostrarAtividade !== false} onMudou={recarregar} onErro={setErro} />
      {aviso && <Toast message={aviso} onClose={() => setAviso('')} />}
    </div>
  );
}

function PerguntaIdade({ onResp, erro }: { onResp(v: boolean): void; erro: string }) {
  return (
    <div class="so">
      <h1 class="so__h1">Amigos</h1>
      <Card title="Você tem 13 anos ou mais?">
        <div class="so__form">
          <p class="so__note">Guardamos só “sim” ou “não”. Quem tem menos de 13 anos usa só amigos aceitos, frases prontas e desafios, sem texto livre, áudio, imagem, ligação nem grupos.</p>
          {erro && <p class="so__error" role="alert">{erro}</p>}
          <Button full onClick={() => onResp(true)}>Sim, tenho 13 anos ou mais</Button>
          <Button full variant="secondary" onClick={() => onResp(false)}>Não, tenho menos de 13</Button>
        </div>
      </Card>
    </div>
  );
}

function Amigos({ est, conta, maior13, onMudou, onAviso, onErro }: {
  est: EstadoSocial; conta: ContaLocal; maior13: boolean; onMudou(): Promise<void>; onAviso(t: string): void; onErro(t: string): void;
}) {
  const { query } = useLocation();
  const [codigo, setCodigo] = useState(query.amigo ?? '');
  const [busy, setBusy] = useState(false);
  const [meu, setMeu] = useState(est.codigo ?? '');
  const [alvo, setAlvo] = useState<AmigoInfo | null>(null);

  async function pedir(e: Event) {
    e.preventDefault();
    const c = normalizarCodigo(codigo);
    if (!c) { onErro('Digite o apelido do amigo ou um código como #ABC234.'); return; }
    setBusy(true); onErro('');
    try {
      const r = await social.pedir(c);
      onAviso(r.estado === 'amigos' ? 'Vocês agora são amigos!' : 'Pedido enviado.');
      setCodigo(''); await onMudou();
    } catch (x) { onErro(msgErro(x)); } finally { setBusy(false); }
  }
  async function gerar() {
    try { setMeu((await social.codigo()).codigo); } catch (x) { onErro(msgErro(x)); }
  }
  async function convidar() {
    const link = linkConvite(location.href, meu || conta.apelido);
    try {
      if (navigator.share) await navigator.share({ title: 'Metchess', text: 'Vem jogar xadrez comigo!', url: link });
      else { await navigator.clipboard.writeText(link); onAviso('Link copiado.'); }
    } catch { /* cancelou */ }
  }
  async function conversar(a: AmigoInfo) {
    try { location.hash = `#/amigos?c=${encodeURIComponent((await social.abrirDm(a.id)).conversa.id)}`; } catch (x) { onErro(msgErro(x)); }
  }

  return (
    <div class="so__sec">
      <Card title="Adicionar amigo">
        <form class="so__form" onSubmit={pedir}>
          <label class="so__label" for="so-cod">Apelido ou código do amigo</label>
          <input id="so-cod" class="so__input" name="codigo" value={codigo} autoComplete="off" maxLength={16} placeholder="Ex.: Maria ou #ABC234"
            onInput={(e) => setCodigo((e.target as HTMLInputElement).value)} />
          <Button type="submit" disabled={busy}>Enviar pedido</Button>
        </form>
        <div class="so__form so__mt">
          <p class="so__note">Seu código: <strong>{meu || conta.apelido}</strong></p>
          <div class="so__row">
            <Button size="sm" variant="secondary" onClick={() => void gerar()}>Gerar código curto</Button>
            <Button size="sm" variant="secondary" onClick={() => void convidar()}>Convidar por link</Button>
          </div>
        </div>
      </Card>
      {est.amigos.length === 0
        ? <EmptyState title="Nenhum amigo ainda" text="Mande seu código ou link para alguém. Só amigos aceitos podem conversar com você." />
        : (
          <ul class="so__list" aria-label="Lista de amigos">
            {est.amigos.map((a) => (
              <li key={a.id} class="so__item">
                <Avatar nome={a.apelido} tam={46} online={a.online} avatar={a.avatar} contaId={a.id} />
                <button type="button" class="so__who" onClick={() => void conversar(a)}>
                  <b>{a.apelido}</b>
                  <span class="so__sub">{a.emPartida || a.jogoId ? 'em partida' : a.online ? 'online agora' : 'offline'} · rating {a.rating}</span>
                  {a.atividade && <span class="so__sub" data-testid="atividade">{textoAtividade(a.atividade)}</span>}
                </button>
                {podeAssistir(a) && <Button size="sm" aria-label={`Assistir a partida de ${a.apelido}`} onClick={() => { location.hash = `#/assistir?j=${podeAssistir(a)}`; }}>Assistir</Button>}
                <Button size="sm" variant="secondary" aria-label={`Opções de ${a.apelido}`} onClick={() => setAlvo(a)}>Opções</Button>
              </li>
            ))}
          </ul>
        )}
      {alvo && <OpcoesAmigo amigo={alvo} maior13={maior13} onClose={() => setAlvo(null)} onMudou={onMudou} onAviso={onAviso} onErro={onErro} onConversar={() => void conversar(alvo)} />}
    </div>
  );
}

function OpcoesAmigo({ amigo, onClose, onMudou, onAviso, onErro, onConversar }: {
  amigo: AmigoInfo; maior13: boolean; onClose(): void; onMudou(): Promise<void>; onAviso(t: string): void; onErro(t: string): void; onConversar(): void;
}) {
  const [ritmo, setRitmo] = useState<string>('5+0');
  const [valendo, setValendo] = useState(true);
  const [conf, setConf] = useState<'remover' | 'bloquear' | null>(null);
  async function rodar(f: () => Promise<unknown>, ok: string) {
    try { await f(); onAviso(ok); onClose(); await onMudou(); } catch (x) { onErro(msgErro(x)); onClose(); }
  }
  if (conf) {
    const rem = conf === 'remover';
    return (
      <Modal title={rem ? `Desfazer amizade com ${amigo.apelido}?` : `Bloquear ${amigo.apelido}?`} onClose={() => setConf(null)}
        actions={<><Button variant="secondary" onClick={() => setConf(null)}>Cancelar</Button>
          <Button onClick={() => void rodar(() => (rem ? social.remover(amigo.id) : social.bloquear(amigo.id)), rem ? 'Amizade desfeita.' : 'Bloqueado.')}>{rem ? 'Desfazer' : 'Bloquear'}</Button></>}>
        <p>{rem ? 'Vocês deixam de ser amigos e a conversa é encerrada.' : 'Essa pessoa não vê você nem consegue falar com você. A amizade também é desfeita.'}</p>
      </Modal>
    );
  }
  return (
    <Modal title={amigo.apelido} onClose={onClose} actions={<Button variant="secondary" onClick={onClose}>Fechar</Button>}>
      <div class="so__form">
        <Button full onClick={() => { onClose(); onConversar(); }}>Conversar</Button>
        {amigo.emPartida || amigo.jogoId ? (
          <>
            <p class="so__sub" role="status">{amigo.apelido} já está em uma partida agora. Dá para desafiar quando terminar.</p>
            {podeAssistir(amigo) && <Button full onClick={() => { onClose(); location.hash = `#/assistir?j=${podeAssistir(amigo)}`; }}>Assistir partida</Button>}
          </>
        ) : (
          <>
            <label class="so__label" for="so-rit">Desafiar para uma partida (ritmo)</label>
            <select id="so-rit" class="so__input" value={ritmo} onChange={(e) => setRitmo((e.target as HTMLSelectElement).value)}>
              {RITMOS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <label class="so__check"><input type="checkbox" checked={valendo} onChange={(e) => setValendo((e.target as HTMLInputElement).checked)} /> Valendo rating</label>
            <p class="so__sub">{valendo ? `Ganhou, sobe. Até ${MAX_VALENDO_PAR_DIA} partidas valendo com o mesmo amigo por dia.` : 'Amistosa: o rating não muda.'}</p>
            <Button full variant="secondary" onClick={() => void rodar(async () => { const r = await social.desafiar(amigo.id, ritmo, valendo); if (r?.codigo) addPendente({ codigo: r.codigo, ritmo, valendo, em: Date.now() }); }, 'Desafio enviado! Quando seu amigo aceitar, a partida abre sozinha.')}>{valendo ? 'Desafiar valendo rating' : 'Desafiar para amistosa'}</Button>
          </>
        )}
        <Button full variant="ghost" onClick={() => setConf('remover')}>Desfazer amizade</Button>
        <Button full variant="ghost" onClick={() => setConf('bloquear')}>Bloquear</Button>
      </div>
    </Modal>
  );
}

function Conversas({ convs, conta, amigos, maior13, onMudou, onErro }: {
  convs: ResumoConversa[]; conta: ContaLocal; amigos: AmigoInfo[]; maior13: boolean; onMudou(): Promise<void>; onErro(t: string): void;
}) {
  const [novo, setNovo] = useState(false);
  const meuId = conta.id;
  return (
    <div class="so__sec">
      {maior13 && amigos.length > 0 && <Button variant="secondary" onClick={() => setNovo(true)}>Novo grupo</Button>}
      {convs.length === 0
        ? <EmptyState title="Nenhuma conversa ainda" text="Toque em um amigo na aba Amigos para começar a conversar." />
        : (
          <ul class="so__list" aria-label="Conversas">
            {convs.map((c) => (
              <li key={c.id}>
                <a class={`so__item so__link so__conv${c.naoLidas > 0 ? ' so__conv--new' : ''}`} href={`#/amigos?c=${encodeURIComponent(c.id)}`}>
                  <Avatar nome={nomeConversa(c, meuId)} tam={52} online={c.tipo === 'dm' ? !!amigos.find((x) => x.id === c.membros.find((m) => m.id !== meuId)?.id)?.online : undefined}
                    {...(c.tipo === 'dm' ? (() => { const a = amigos.find((x) => x.id === c.membros.find((m) => m.id !== meuId)?.id); return a ? { avatar: a.avatar, contaId: a.id } : {}; })() : {})} />
                  <span class="so__who">
                    <b>{nomeConversa(c, meuId)}{c.tipo === 'grupo' ? ` · ${c.membros.length}` : ''}</b>
                    <span class="so__sub so__prev">{c.ultima?.de === meuId ? 'Você: ' : ''}{resumoMsg(c.ultima)}</span>
                  </span>
                  <span class="so__meta">
                    {c.ultima && <span class="so__sub">{horaCurta(c.ultima.em)}</span>}
                    {c.naoLidas > 0 && <span class="so__udot" role="img" aria-label={`${c.naoLidas} não lidas`} />}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      {novo && <NovoGrupo amigos={amigos} onClose={() => setNovo(false)} onMudou={onMudou} onErro={onErro} />}
    </div>
  );
}

function NovoGrupo({ amigos, onClose, onMudou, onErro }: { amigos: AmigoInfo[]; onClose(): void; onMudou(): Promise<void>; onErro(t: string): void }) {
  const [nome, setNome] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  async function criar() {
    if (!nome.trim() || sel.length === 0) return;
    try {
      const r = await social.criarGrupo(nome.trim().slice(0, MAX_NOME_GRUPO), sel);
      onClose(); await onMudou(); location.hash = `#/amigos?c=${encodeURIComponent(r.conversa.id)}`;
    } catch (x) { onErro(msgErro(x)); onClose(); }
  }
  return (
    <Modal title="Novo grupo" onClose={onClose}
      actions={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button disabled={!nome.trim() || sel.length === 0} onClick={() => void criar()}>Criar</Button></>}>
      <div class="so__form">
        <label class="so__label" for="so-gn">Nome do grupo</label>
        <input id="so-gn" class="so__input" value={nome} maxLength={MAX_NOME_GRUPO} onInput={(e) => setNome((e.target as HTMLInputElement).value)} />
        <p class="so__note">Escolha os amigos (até {MAX_GRUPO - 1}). Só seus amigos podem entrar.</p>
        {amigos.map((a) => (
          <label key={a.id} class="so__check">
            <input type="checkbox" checked={sel.includes(a.id)} onChange={(e) => setSel((s) => (e.target as HTMLInputElement).checked ? [...s, a.id] : s.filter((x) => x !== a.id))} />
            {a.apelido}
          </label>
        ))}
      </div>
    </Modal>
  );
}

function Pedidos({ est, onMudou, onErro }: { est: EstadoSocial; onMudou(): Promise<void>; onErro(t: string): void }) {
  async function acao(f: () => Promise<unknown>) { try { await f(); await onMudou(); } catch (x) { onErro(msgErro(x)); } }
  return (
    <div class="so__sec">
      <h2 class="so__h2">Recebidos</h2>
      {est.recebidos.length === 0 ? <p class="so__note">Nenhum pedido novo.</p> : (
        <ul class="so__list" aria-label="Pedidos recebidos">
          {est.recebidos.map((p) => (
            <li key={p.id} class="so__item">
              <span class="so__who"><b>{p.apelido}</b><span class="so__sub">quer ser seu amigo</span></span>
              <Button size="sm" onClick={() => void acao(() => social.aceitar(p.id))}>Aceitar</Button>
              <Button size="sm" variant="secondary" onClick={() => void acao(() => social.recusar(p.id))}>Recusar</Button>
            </li>
          ))}
        </ul>
      )}
      <h2 class="so__h2">Enviados</h2>
      {est.enviados.length === 0 ? <p class="so__note">Nenhum pedido pendente.</p> : (
        <ul class="so__list" aria-label="Pedidos enviados">
          {est.enviados.map((p) => (<li key={p.id} class="so__item"><span class="so__who"><b>{p.apelido}</b><span class="so__sub">aguardando resposta</span></span></li>))}
        </ul>
      )}
    </div>
  );
}

function Privacidade({ maior13, mostrar, onMudou, onErro }: { maior13: boolean; mostrar: boolean; onMudou(): Promise<void>; onErro(t: string): void }) {
  useEffect(() => { salvarOpcaoAtividade(mostrar); }, [mostrar]);
  return (
    <div class="so__sec">
      <p class="so__note">Só amigos aceitos falam com você. Veja a <a href="https://github.com/mateusccunha2024-ai/xadrez-tutor/blob/main/docs/PRIVACIDADE.md" target="_blank" rel="noreferrer">política de privacidade</a>.</p>
      <label class="so__row" style={{ gap: 'var(--s-2)' }}>
        <input type="checkbox" checked={mostrar} onChange={(e) => {
          const v = (e.target as HTMLInputElement).checked;
          salvarOpcaoAtividade(v);
          void social.atividadeOpcao(v).then(() => onMudou()).catch((x) => onErro(msgErro(x)));
        }} />
        <span>Mostrar para amigos o que estou fazendo</span>
      </label>
      {!maior13 && <p class="so__note">Fez 13 anos? Peça a um responsável para falar com o suporte do Metchess e liberar o chat completo.</p>}
    </div>
  );
}
