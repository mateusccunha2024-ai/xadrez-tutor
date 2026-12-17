import { useEffect, useState } from 'preact/hooks';
import { req, msgErro } from '../api';
import { TITULOS, TITULOS_ADM, tituloPorId } from '../../../src/progress/titulos';
import { MEDALS } from '../../../src/platform/achievements';
import { Aviso, Botao, Campo, Cartao, Confirmacao, dataHora, deInputData, paraInputData, useCarga, type PedidoConfirmacao } from '../ui';
import { DarBaus, ExcluirConta } from './Acoes';

interface Ficha {
  id: string; apelido: string; email: string | null; maior13: boolean | null; aparelhosPush: number; criadoEm: number; visto?: number | null; rating: number; partidas: number; ratings?: { bullet: number; blitz: number; rapida: number; diaria: number };
  moedas?: number; xp?: number; titulo?: string | null; dados?: string[]; inventario?: string[]; permissoes?: Record<string, boolean | number | null>;
  rankOcultoAdm?: boolean;
  fichas?: number; trocas?: { bloqueado?: boolean };
  suspensa: boolean; suspensao?: { ate: number | null; em?: number; motivo?: string } | null; temSenha?: boolean; progEm?: number | null; denuncias: number;
  nivel: { nivel: number; xp: number; faltam: number | null };
  permissoesEfetivas: { ilimitado: boolean; premium: boolean; premiumAte: number | null; flags: string[] };
}
interface ItemLoja { id: string; nome: string; tipo: string }

const nomeDado = (x: string) => (x.startsWith('t:') ? `Título: ${tituloPorId(x.slice(2))?.nome ?? x.slice(2)}` : `Conquista: ${MEDALS.find((m) => m.id === x.slice(2))?.nome ?? x.slice(2)}`);

export function Ficha({ id }: { id: string }) {
  const f = useCarga(() => req<Ficha>('GET', `/usuarios/${id}`), [id]);
  const [ok, setOk] = useState('');
  const [erro, setErro] = useState('');
  const [conf, setConf] = useState<PedidoConfirmacao | null>(null);
  const [itens, setItens] = useState<ItemLoja[]>([]);
  useEffect(() => { req<{ efetiva: { itens: ItemLoja[] } }>('GET', '/economia').then((r) => setItens(r.efetiva.itens)).catch((x) => setErro(`Não deu para carregar a lista de itens da loja: ${msgErro(x)}`)); }, []);

  /** Roda uma edição; mostra o resultado e recarrega a ficha. */
  async function fazer(rota: string, corpo: unknown, sucesso: string): Promise<boolean> {
    setOk(''); setErro('');
    try { await req('POST', `/usuarios/${id}/${rota}`, corpo); setOk(sucesso); f.recarregar(); return true; }
    catch (x) { setErro(msgErro(x)); return false; }
  }
  const pedir = (p: PedidoConfirmacao) => setConf(p);

  if (f.carregando && !f.dados) return <p class="mudo" role="status">Carregando…</p>;
  if (!f.dados) return <div><p><a href="#/usuarios">← Usuários</a></p><Aviso erro={f.erro || 'Usuário não encontrado.'} /></div>;
  const u = f.dados;

  return (
    <div>
      <p><a href="#/usuarios">← Usuários</a></p>
      <h1>{u.apelido} {u.suspensa && <span class="selo selo--perigo">banido</span>}</h1>
      <Aviso erro={erro || f.erro} ok={ok} />
      <div class="grade">
        <Cartao titulo="Resumo" id="resumo">
          <dl class="dl">
            <dt>ID</dt><dd><code>{u.id}</code></dd>
            <dt>Criada em</dt><dd>{dataHora(u.criadoEm)}</dd>
            <dt>Visto por último</dt><dd>{dataHora(u.visto)}</dd>
            <dt>Rating / partidas</dt><dd>{u.ratings ? `Bullet ${u.ratings.bullet} · Blitz ${u.ratings.blitz} · Rápida ${u.ratings.rapida} · Diária ${u.ratings.diaria}` : Math.round(u.rating)} / {u.partidas}</dd>
            <dt>Moedas</dt><dd>{u.moedas ?? 0}</dd>
            <dt>XP / nível</dt><dd>{u.xp ?? 0} / {u.nivel.nivel}{u.nivel.faltam !== null ? ` (faltam ${u.nivel.faltam})` : ''}</dd>
            <dt>E-mail</dt><dd>{u.email ?? 'não informado'}</dd>
            <dt>Senha</dt><dd>{u.temSenha ? 'definida' : 'sem senha'}</dd>
            <dt>Idade</dt><dd>
              {u.maior13 === null ? 'não informada' : u.maior13 ? '13 anos ou mais' : 'menor de 13'}{' '}
              {u.maior13 !== null && (
                <Botao variante="sec" onClick={() => {
                  const vira = !u.maior13;
                  pedir({
                    titulo: 'Mudar idade',
                    texto: vira
                      ? `Marcar ${u.apelido} como 13 anos ou mais? Faça isso só a pedido do responsável. O chat livre (texto, foto e áudio) passa a valer.`
                      : `Marcar ${u.apelido} como menor de 13? O chat dele fica só com frases prontas.`,
                    confirmar: vira ? 'Marcar 13+' : 'Marcar menor de 13',
                    acao: async () => { await fazer('idade', { maior13: vira }, 'Idade alterada.'); },
                  });
                }}>{u.maior13 ? 'Marcar menor de 13' : 'Marcar 13+'}</Botao>
              )}
            </dd>
            <dt>Denúncias</dt><dd>{u.denuncias}</dd>
            <dt>Aparelhos com aviso (push)</dt><dd>{u.aparelhosPush}</dd>
            <dt>Título equipado</dt><dd>{u.titulo ? (tituloPorId(u.titulo)?.nome ?? u.titulo) : 'nenhum'}</dd>
            <dt>Premium</dt><dd>{u.permissoesEfetivas.premium ? `até ${dataHora(u.permissoesEfetivas.premiumAte)}` : 'não'}{u.permissoesEfetivas.ilimitado ? ' · ilimitado' : ''}{u.permissoesEfetivas.flags.length ? ` · flags: ${u.permissoesEfetivas.flags.join(', ')}` : ''}</dd>
            {u.suspensa && <><dt>Banimento</dt><dd>{u.suspensao?.ate ? `até ${dataHora(u.suspensao.ate)}` : 'permanente'}{u.suspensao?.motivo ? ` · ${u.suspensao.motivo}` : ''}</dd></>}
          </dl>
        </Cartao>

        <Ajuste titulo="Moedas" id="moedas" botao="Ajustar moedas" onEnviar={(delta, motivo, limpar) => {
          const enviar = async () => { if (await fazer('moedas', { delta, motivo }, `Moedas ajustadas (${delta > 0 ? '+' : ''}${delta}).`)) limpar(); };
          if (delta < 0) pedir({ titulo: 'Tirar moedas', texto: `Tirar ${-delta} moedas de ${u.apelido}? Motivo: ${motivo}`, confirmar: 'Tirar moedas', acao: async () => { await enviar(); } });
          else void enviar();
        }} />
        <Ajuste titulo="XP" id="xp" botao="Ajustar XP" onEnviar={(delta, motivo, limpar) => {
          const enviar = async () => { if (await fazer('xp', { delta, motivo }, `XP ajustado (${delta > 0 ? '+' : ''}${delta}).`)) limpar(); };
          if (delta < 0) pedir({ titulo: 'Tirar XP', texto: `Tirar ${-delta} XP de ${u.apelido}? Motivo: ${motivo}`, confirmar: 'Tirar XP', acao: async () => { await enviar(); } });
          else void enviar();
        }} />

        <Cartao titulo="Títulos e conquistas dados" id="dados">
          <DarDado atuais={u.dados ?? []} onMudar={(item, dar) => void fazer('dados', { item, dar }, dar ? 'Dado.' : 'Tirado.')} />
        </Cartao>

        <Cartao titulo="Título equipado" id="titulo">
          <TituloEquipado atual={u.titulo ?? null} onSalvar={(t) => void fazer('titulo', { id: t }, t ? 'Título equipado.' : 'Título removido.')} />
        </Cartao>

        <Cartao titulo="Inventário da loja" id="inv">
          <Inventario atuais={u.inventario ?? []} itens={itens} onMudar={(itemId, dar) => void fazer('inventario', { itemId, dar }, dar ? 'Item dado.' : 'Item tirado.')} />
        </Cartao>

        <Cartao titulo="Permissões e premium" id="perm">
          <Permissoes atuais={u.permissoes ?? {}} onSalvar={(p) => void fazer('permissoes', { permissoes: p }, 'Permissões salvas.')} />
        </Cartao>

        <Cartao titulo="Baús" id="baus">
          <DarBaus ids={[u.id]} onFeito={f.recarregar} />
        </Cartao>

        <Cartao titulo="Trocas e envio de moedas" id="trocas">
          <TrocasBloqueio u={u} onEnviar={(bloquear, motivo) => {
            if (!bloquear) { void fazer('trocas', { bloquear, motivo }, 'Trocas e envio liberados.'); return; }
            pedir({ titulo: 'Bloquear trocas', texto: `Bloquear trocas com amigos e envio de moedas de ${u.apelido}? Motivo: ${motivo}. Propostas abertas continuam até vencer.`, confirmar: 'Bloquear', acao: async () => { await fazer('trocas', { bloquear, motivo }, 'Trocas e envio bloqueados.'); } });
          }} />
        </Cartao>

        <Cartao titulo="Banimento" id="susp">
          <Suspensao suspensa={u.suspensa} onEnviar={(duracao, motivo) => {
            if (duracao === 'remover') { void fazer('suspensao', { duracao }, 'Conta desbanida.'); return; }
            pedir({ titulo: 'Banir conta', texto: `Banir ${u.apelido} (${NOME_DUR[duracao]}), motivo “${motivo}”? Ele sai da fila, das conversas, das ligações e dos rankings.`, confirmar: 'Banir', acao: async () => { await fazer('suspensao', { duracao, motivo }, 'Conta banida.'); } });
          }} />
        </Cartao>

        <Cartao titulo="Excluir conta" id="excluir">
          <ExcluirConta apelido={u.apelido} onPedir={(motivo) => pedir({
            titulo: 'Excluir conta para sempre', texto: `Última confirmação: apagar ${u.apelido} e todos os dados dele? Não dá para desfazer.`, confirmar: 'Excluir para sempre',
            acao: async () => { if (await fazer('excluir', { confirmar: u.apelido, motivo }, 'Conta excluída.')) location.hash = '#/usuarios'; },
          })} />
        </Cartao>

        <Cartao titulo="Liga semanal" id="liga"><Liga id={id} onAjustar={(corpo, msg, conf) => {
          const ir = async () => { await fazer('liga', corpo, msg); };
          if (conf) pedir({ titulo: conf, texto: `${conf}: ${u.apelido}?`, confirmar: conf, acao: ir }); else void ir();
        }} versao={f.dados} /></Cartao>
        <Cartao titulo="Rankings" id="rank">
          <p>{u.rankOcultoAdm ? 'Fora dos rankings públicos (pela administração).' : 'Aparece nos rankings se a própria pessoa permitir.'}</p>
          <button type="button" onClick={() => void fazer('ranking', { oculto: !u.rankOcultoAdm }, u.rankOcultoAdm ? 'Voltou aos rankings.' : 'Tirada dos rankings.')}>
            {u.rankOcultoAdm ? 'Devolver aos rankings' : 'Tirar dos rankings'}
          </button>
        </Cartao>

        <Cartao titulo="Conta" id="conta">
          <Conta u={u}
            onApelido={(a) => void fazer('apelido', { apelido: a }, 'Apelido alterado.')}
            onEmail={(email) => pedir({ titulo: 'Trocar e-mail', texto: `Trocar o e-mail de ${u.apelido} para ${email}? Quem tem o e-mail antigo perde o acesso por ele.`, confirmar: 'Trocar e-mail', acao: async () => { await fazer('email', { email }, 'E-mail alterado.'); } })}
            onSenha={(senha) => pedir({ titulo: 'Redefinir senha', texto: `Definir uma nova senha para ${u.apelido}? A senha atual deixa de valer e a pessoa precisa receber a nova por outro canal.`, confirmar: 'Redefinir senha', acao: async () => { await fazer('senha', { senha }, 'Senha redefinida.'); } })} />
        </Cartao>

        <Cartao titulo="Carteira" id="carteira"><Carteira id={id} versao={f.dados} /></Cartao>
        <Cartao titulo="Progresso da Escola" id="progresso">
          <Progresso id={id} atualizadoEm={u.progEm ?? null}
            onSubstituir={(dados) => pedir({ titulo: 'Substituir progresso', texto: `Substituir TODO o progresso guardado de ${u.apelido} pelo JSON informado? O anterior é perdido.`, confirmar: 'Substituir', acao: async () => { await fazer('progresso', { dados }, 'Progresso substituído.'); } })}
            onApagar={() => pedir({ titulo: 'Apagar progresso', texto: `Apagar o progresso guardado de ${u.apelido} no servidor? Não dá para desfazer.`, confirmar: 'Apagar progresso', acao: async () => { await fazer('progresso', { apagar: true }, 'Progresso apagado.'); } })} />
        </Cartao>
      </div>
      <Confirmacao pedido={conf} onFechar={() => setConf(null)} />
    </div>
  );
}

const MAX_AJUSTE = 10_000_000;
/** Formulário de ajuste (moedas ou XP). Só limpa os campos quando o servidor confirma. */
function Ajuste({ titulo, id, botao, onEnviar }: { titulo: string; id: string; botao: string; onEnviar(delta: number, motivo: string, limpar: () => void): void }) {
  const [d, setD] = useState(''); const [m, setM] = useState('');
  const delta = Number(d);
  const grande = Number.isFinite(delta) && Math.abs(delta) > MAX_AJUSTE;
  const valido = Number.isInteger(delta) && delta !== 0 && !grande && m.trim().length >= 3;
  return (
    <Cartao titulo={titulo} id={id}>
      <form onSubmit={(e) => { e.preventDefault(); if (valido) onEnviar(delta, m.trim(), () => { setD(''); setM(''); }); }}>
        <Campo rotulo="Quantidade (negativa tira)" dica={grande ? 'Máximo de 10.000.000 por ajuste.' : undefined}><input type="number" step="1" min={-MAX_AJUSTE} max={MAX_AJUSTE} value={d} onInput={(e) => setD((e.target as HTMLInputElement).value)} /></Campo>
        <Campo rotulo="Motivo (3 a 200 letras)"><input type="text" maxLength={200} value={m} onInput={(e) => setM((e.target as HTMLInputElement).value)} /></Campo>
        <Botao tipo="submit" desabilitado={!valido}>{botao}</Botao>
      </form>
    </Cartao>
  );
}

function DarDado({ atuais, onMudar }: { atuais: string[]; onMudar(item: string, dar: boolean): void }) {
  const [item, setItem] = useState(`t:${TITULOS[0].id}`);
  return (
    <>
      <Campo rotulo="Título ou conquista">
        <select value={item} onChange={(e) => setItem((e.target as HTMLSelectElement).value)}>
          <optgroup label="Títulos">{TITULOS.map((t) => <option key={t.id} value={`t:${t.id}`}>{t.nome}</option>)}</optgroup>
          <optgroup label="Conquistas">{MEDALS.map((m) => <option key={m.id} value={`m:${m.id}`}>{m.nome}</option>)}</optgroup>
        </select>
      </Campo>
      <Botao onClick={() => onMudar(item, true)}>Dar</Botao>
      <p class="mudo">Títulos exclusivos (Primeira Dama, Tirano, Lucas Demolidor, Destruidor De Betas): aba <a href="#/presentes">Presentes</a>.</p>
      {atuais.length === 0 ? <p class="mudo">Nada dado pela administração.</p> : (
        <ul class="lista">{atuais.map((x) => <li key={x}><span>{nomeDado(x)}</span> <Botao variante="sec" rotulo={`Tirar ${nomeDado(x)}`} onClick={() => onMudar(x, false)}>Tirar</Botao></li>)}</ul>
      )}
    </>
  );
}

function TituloEquipado({ atual, onSalvar }: { atual: string | null; onSalvar(id: string | null): void }) {
  const [t, setT] = useState(atual ?? '');
  return (
    <>
      <Campo rotulo="Título">
        <select value={t} onChange={(e) => setT((e.target as HTMLSelectElement).value)}>
          <option value="">Nenhum</option>
          {[...TITULOS_ADM, ...TITULOS].map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select>
      </Campo>
      <Botao onClick={() => onSalvar(t || null)}>Salvar título</Botao>
    </>
  );
}

function Inventario({ atuais, itens, onMudar }: { atuais: string[]; itens: ItemLoja[]; onMudar(id: string, dar: boolean): void }) {
  const [sel, setSel] = useState('');
  const nome = (id: string) => itens.find((i) => i.id === id)?.nome ?? id;
  return (
    <>
      <Campo rotulo="Item da loja">
        <select value={sel} onChange={(e) => setSel((e.target as HTMLSelectElement).value)}>
          <option value="">Escolha…</option>
          {itens.map((i) => <option key={i.id} value={i.id}>{i.nome} ({i.tipo})</option>)}
        </select>
      </Campo>
      <Botao desabilitado={!sel} onClick={() => onMudar(sel, true)}>Dar item</Botao>
      {atuais.length === 0 ? <p class="mudo">Inventário vazio.</p> : (
        <ul class="lista">{atuais.map((x) => <li key={x}><span>{nome(x)}</span> <Botao variante="sec" rotulo={`Tirar ${nome(x)}`} onClick={() => onMudar(x, false)}>Tirar</Botao></li>)}</ul>
      )}
    </>
  );
}

function Permissoes({ atuais, onSalvar }: { atuais: Record<string, boolean | number | null>; onSalvar(p: Record<string, boolean | number | null>): void }) {
  const flagsAtuais = Object.entries(atuais).filter(([k, v]) => k !== 'premiumAte' && k !== 'ilimitado' && v === true).map(([k]) => k);
  const [ilimitado, setIlimitado] = useState(atuais.ilimitado === true);
  const [ate, setAte] = useState(typeof atuais.premiumAte === 'number' ? paraInputData(atuais.premiumAte) : '');
  const [novaFlag, setNovaFlag] = useState('');
  const [flags, setFlags] = useState<string[]>(flagsAtuais);
  const flagOk = /^[a-zA-Z][a-zA-Z0-9_]{0,29}$/.test(novaFlag) && novaFlag !== 'ilimitado' && novaFlag !== 'premiumAte';
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const p: Record<string, boolean | number | null> = { ilimitado, premiumAte: ate ? deInputData(ate) : null };
      for (const k of flagsAtuais) if (!flags.includes(k)) p[k] = false;
      for (const k of flags) p[k] = true;
      onSalvar(p);
    }}>
      <label class="check"><input type="checkbox" checked={ilimitado} onChange={(e) => setIlimitado((e.target as HTMLInputElement).checked)} /> Ilimitado (sem cotas nem limites do plano grátis)</label>
      <Campo rotulo="Premium manual até" dica="Vazio = sem premium manual."><input type="datetime-local" value={ate} onInput={(e) => setAte((e.target as HTMLInputElement).value)} /></Campo>
      <fieldset>
        <legend>Outras permissões (flags)</legend>
        {flags.length === 0 && <p class="mudo">Nenhuma.</p>}
        <ul class="lista">{flags.map((k) => <li key={k}><span>{k}</span> <Botao variante="sec" rotulo={`Remover flag ${k}`} onClick={() => setFlags(flags.filter((x) => x !== k))}>Remover</Botao></li>)}</ul>
        <div class="linha">
          <Campo rotulo="Nova flag" dica="Letras, números e _; começa com letra."><input type="text" value={novaFlag} onInput={(e) => setNovaFlag((e.target as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (flagOk && !flags.includes(novaFlag)) { setFlags([...flags, novaFlag]); setNovaFlag(''); } } }} /></Campo>
          <Botao variante="sec" desabilitado={!flagOk || flags.includes(novaFlag)} onClick={() => { setFlags([...flags, novaFlag]); setNovaFlag(''); }}>Adicionar</Botao>
        </div>
      </fieldset>
      <Botao tipo="submit">Salvar permissões</Botao>
    </form>
  );
}

const NOME_DUR = { '1d': '1 dia', '7d': '7 dias', '30d': '30 dias', permanente: 'permanente' } as const;
type Dur = keyof typeof NOME_DUR;

function Suspensao({ suspensa, onEnviar }: { suspensa: boolean; onEnviar(d: Dur | 'remover', motivo: string): void }) {
  const [d, setD] = useState<Dur>('1d');
  const [m, setM] = useState('');
  return (
    <>
      <Campo rotulo="Duração">
        <select value={d} onChange={(e) => setD((e.target as HTMLSelectElement).value as Dur)}>
          <option value="1d">1 dia</option><option value="7d">7 dias</option><option value="30d">30 dias</option><option value="permanente">Permanente</option>
        </select>
      </Campo>
      <Campo rotulo="Motivo (obrigatório; o jogador vê)"><input type="text" maxLength={200} value={m} onInput={(e) => setM((e.target as HTMLInputElement).value)} /></Campo>
      <div class="linha">
        <Botao variante="perigo" desabilitado={m.trim().length < 3} onClick={() => onEnviar(d, m.trim())}>Banir…</Botao>
        {suspensa && <Botao variante="sec" onClick={() => onEnviar('remover', '')}>Desbanir</Botao>}
      </div>
    </>
  );
}

/** Bloqueio de trocas e envio (fraude). Para desfazer um envio, use o ajuste de moedas das duas contas. */
function TrocasBloqueio({ u, onEnviar }: { u: Ficha; onEnviar(bloquear: boolean, motivo: string): void }) {
  const [m, setM] = useState('');
  const bloq = !!u.trocas?.bloqueado;
  return (
    <>
      <p>{bloq ? 'Bloqueado: esta conta não troca nem envia ou recebe moedas.' : 'Liberado (se a conta cumprir as regras).'} Fichas de troca: {u.fichas ?? 0}.</p>
      <Campo rotulo="Motivo (obrigatório; fica na auditoria)"><input type="text" maxLength={200} value={m} onInput={(e) => setM((e.target as HTMLInputElement).value)} /></Campo>
      <Botao variante={bloq ? 'sec' : 'perigo'} desabilitado={m.trim().length < 3} onClick={() => onEnviar(!bloq, m.trim())}>{bloq ? 'Liberar' : 'Bloquear…'}</Botao>
      <p class="mudo">Para desfazer um envio de moedas, ajuste as moedas das duas contas no cartão Moedas.</p>
    </>
  );
}

function Conta({ u, onApelido, onEmail, onSenha }: { u: Ficha; onApelido(a: string): void; onEmail(e: string): void; onSenha(s: string): void }) {
  const [ap, setAp] = useState(u.apelido);
  const [em, setEm] = useState('');
  const [sn, setSn] = useState('');
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); onApelido(ap.trim()); }}>
        <Campo rotulo="Apelido"><input type="text" value={ap} maxLength={40} onInput={(e) => setAp((e.target as HTMLInputElement).value)} /></Campo>
        <Botao tipo="submit" desabilitado={ap.trim().length < 3 || ap.trim() === u.apelido}>Trocar apelido</Botao>
      </form>
      <form onSubmit={(e) => { e.preventDefault(); onEmail(em.trim()); setEm(''); }}>
        <Campo rotulo="Novo e-mail"><input type="email" autoComplete="off" value={em} onInput={(e) => setEm((e.target as HTMLInputElement).value)} /></Campo>
        <Botao tipo="submit" variante="perigo" desabilitado={!em.includes('@')}>Trocar e-mail…</Botao>
      </form>
      <form onSubmit={(e) => { e.preventDefault(); onSenha(sn); setSn(''); }}>
        <Campo rotulo="Nova senha (6 a 100 caracteres)"><input type="password" autoComplete="new-password" value={sn} onInput={(e) => setSn((e.target as HTMLInputElement).value)} /></Campo>
        <Botao tipo="submit" variante="perigo" desabilitado={sn.length < 6 || sn.length > 100}>Redefinir senha…</Botao>
      </form>
    </>
  );
}

function Carteira({ id, versao }: { id: string; versao: unknown }) {
  const c = useCarga(() => req<Record<string, unknown>>('GET', `/usuarios/${id}/carteira`), [id, versao]);
  if (c.erro) return <Aviso erro={c.erro} />;
  if (!c.dados) return <p class="mudo" role="status">Carregando…</p>;
  return <details><summary>Ver carteira (moedas, inventário, missões, histórico)</summary><pre class="json">{JSON.stringify(c.dados, null, 2)}</pre></details>;
}

function Progresso({ id, atualizadoEm, onSubstituir, onApagar }: { id: string; atualizadoEm: number | null; onSubstituir(d: string): void; onApagar(): void }) {
  const [aberto, setAberto] = useState(false);
  const p = useCarga(() => (aberto ? req<{ dados: string | null }>('GET', `/usuarios/${id}/progresso`) : Promise.resolve(null)), [id, aberto, atualizadoEm]);
  const [txt, setTxt] = useState('');
  useEffect(() => { if (p.dados?.dados != null) { try { setTxt(JSON.stringify(JSON.parse(p.dados.dados), null, 2)); } catch { setTxt(p.dados.dados); } } else setTxt(''); }, [p.dados]);
  let jsonOk = true;
  try { JSON.parse(txt); } catch { jsonOk = false; }
  return (
    <>
      <p class="mudo">Guardado em: {dataHora(atualizadoEm)}</p>
      {!aberto ? <Botao variante="sec" onClick={() => setAberto(true)}>Carregar progresso</Botao> : (
        <>
          <Aviso erro={p.erro} />
          <Campo rotulo="Progresso (JSON)" dica={txt && !jsonOk ? 'JSON inválido.' : undefined}>
            <textarea rows={10} spellcheck={false} value={txt} onInput={(e) => setTxt((e.target as HTMLTextAreaElement).value)} />
          </Campo>
          <div class="linha">
            <Botao variante="perigo" desabilitado={!txt || !jsonOk} onClick={() => onSubstituir(JSON.stringify(JSON.parse(txt)))}>Substituir…</Botao>
            <Botao variante="perigo" onClick={onApagar}>Apagar progresso…</Botao>
          </div>
        </>
      )}
    </>
  );
}

interface LigaConta { semana: string; div: number; nome: string; melhor: number; escudos: number; maxEscudos: number; grupo: string | null; divisoes: string[];
  ultimo: { semana: string; pos: number; total: number; mov: string; pontos: number } | null }
const MOV: Record<string, string> = { subiu: 'subiu', caiu: 'caiu', ficou: 'ficou', escudo: 'o escudo segurou a queda' };

/** Liga da conta: divisão, escudos e grupo da semana; ajustes vão para a auditoria. */
function Liga({ id, versao, onAjustar }: { id: string; versao: unknown; onAjustar(corpo: Record<string, unknown>, msg: string, confirmar?: string): void }) {
  const c = useCarga(() => req<LigaConta>('GET', `/usuarios/${id}/liga`), [id, versao]);
  const [div, setDiv] = useState<string>('');
  const [esc, setEsc] = useState<string>('');
  const [motivo, setMotivo] = useState('');
  const motivoOk = motivo.trim().length >= 3;
  if (c.carregando && !c.dados) return <p class="mudo" role="status">Carregando…</p>;
  if (!c.dados) return <Aviso erro={c.erro} />;
  const l = c.dados;
  const novaDiv = div === '' ? l.div : Number(div);
  const novoEsc = esc === '' ? l.escudos : Number(esc);
  const mudou = novaDiv !== l.div || novoEsc !== l.escudos;
  return (
    <>
      <dl class="dl">
        <dt>Divisão</dt><dd>{l.nome} (melhor: {l.divisoes[l.melhor]})</dd>
        <dt>Escudos</dt><dd>{l.escudos} de {l.maxEscudos}</dd>
        <dt>Nesta semana</dt><dd>{l.grupo ? `grupo ${Number(l.grupo.split(':')[1]) + 1} de ${l.divisoes[Number(l.grupo.split(':')[0])]}` : 'fora de grupo'}</dd>
        {l.ultimo && <><dt>Semana passada</dt><dd>{l.ultimo.pos}º de {l.ultimo.total}, {l.ultimo.pontos} pts, {MOV[l.ultimo.mov] ?? l.ultimo.mov}</dd></>}
      </dl>
      <Campo rotulo="Motivo (3 a 200 letras, vai para a Auditoria)"><input type="text" maxLength={200} value={motivo} onInput={(e) => setMotivo((e.target as HTMLInputElement).value)} /></Campo>
      {l.grupo && <Botao variante="perigo" desabilitado={!motivoOk} onClick={() => onAjustar({ tirarDoGrupo: true, motivo: motivo.trim() }, 'Tirada do grupo desta semana.', 'Tirar do grupo da semana')}>Tirar do grupo desta semana…</Botao>}
      <form class="linha" onSubmit={(e) => { e.preventDefault(); if (mudou && motivoOk) { onAjustar({ ...(novaDiv !== l.div ? { div: novaDiv } : {}), ...(novoEsc !== l.escudos ? { escudos: novoEsc } : {}), motivo: motivo.trim() }, 'Liga ajustada.'); setDiv(''); setEsc(''); } }}>
        <Campo rotulo="Divisão" dica={l.grupo ? 'Para mudar a divisão, tire do grupo da semana antes.' : undefined}>
          <select value={String(novaDiv)} disabled={!!l.grupo} onChange={(e) => setDiv((e.target as HTMLSelectElement).value)}>
            {l.divisoes.map((n, i) => <option key={n} value={String(i)}>{n}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Escudos">
          <select value={String(novoEsc)} onChange={(e) => setEsc((e.target as HTMLSelectElement).value)}>
            {Array.from({ length: l.maxEscudos + 1 }, (_, i) => <option key={i} value={String(i)}>{i}</option>)}
          </select>
        </Campo>
        <Botao tipo="submit" desabilitado={!mudou || !motivoOk}>Salvar liga</Botao>
      </form>
    </>
  );
}
