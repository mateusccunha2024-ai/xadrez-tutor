import { useEffect, useState } from 'preact/hooks';
import { req, msgErro } from '../api';
import { TITULOS, TITULOS_ADM, tituloPorId } from '../../../src/progress/titulos';
import { MEDALS } from '../../../src/platform/achievements';
import { Aviso, Botao, Campo, Cartao, Confirmacao, dataHora, deInputData, paraInputData, useCarga, type PedidoConfirmacao } from '../ui';

interface Ficha {
  id: string; apelido: string; email: string | null; maior13: boolean | null; aparelhosPush: number; criadoEm: number; visto?: number | null; rating: number; partidas: number;
  moedas?: number; xp?: number; titulo?: string | null; dados?: string[]; inventario?: string[]; permissoes?: Record<string, boolean | number | null>;
  rankOcultoAdm?: boolean;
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
  useEffect(() => { req<{ efetiva: { itens: ItemLoja[] } }>('GET', '/economia').then((r) => setItens(r.efetiva.itens)).catch(() => {}); }, []);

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
      <h1>{u.apelido} {u.suspensa && <span class="selo selo--perigo">suspenso</span>}</h1>
      <Aviso erro={erro || f.erro} ok={ok} />
      <div class="grade">
        <Cartao titulo="Resumo" id="resumo">
          <dl class="dl">
            <dt>ID</dt><dd><code>{u.id}</code></dd>
            <dt>Criada em</dt><dd>{dataHora(u.criadoEm)}</dd>
            <dt>Visto por último</dt><dd>{dataHora(u.visto)}</dd>
            <dt>Rating / partidas</dt><dd>{Math.round(u.rating)} / {u.partidas}</dd>
            <dt>Moedas</dt><dd>{u.moedas ?? 0}</dd>
            <dt>XP / nível</dt><dd>{u.xp ?? 0} / {u.nivel.nivel}{u.nivel.faltam !== null ? ` (faltam ${u.nivel.faltam})` : ''}</dd>
            <dt>E-mail</dt><dd>{u.email ?? 'não informado'}</dd>
            <dt>Senha</dt><dd>{u.temSenha ? 'definida' : 'sem senha'}</dd>
            <dt>Idade</dt><dd>{u.maior13 === null ? 'não informada' : u.maior13 ? '13 anos ou mais' : 'menor de 13'}</dd>
            <dt>Denúncias</dt><dd>{u.denuncias}</dd>
            <dt>Aparelhos com aviso (push)</dt><dd>{u.aparelhosPush}</dd>
            <dt>Título equipado</dt><dd>{u.titulo ? (tituloPorId(u.titulo)?.nome ?? u.titulo) : 'nenhum'}</dd>
            <dt>Premium</dt><dd>{u.permissoesEfetivas.premium ? `até ${dataHora(u.permissoesEfetivas.premiumAte)}` : 'não'}{u.permissoesEfetivas.ilimitado ? ' · ilimitado' : ''}{u.permissoesEfetivas.flags.length ? ` · flags: ${u.permissoesEfetivas.flags.join(', ')}` : ''}</dd>
            {u.suspensa && <><dt>Suspensão</dt><dd>{u.suspensao?.ate ? `até ${dataHora(u.suspensao.ate)}` : 'permanente'}{u.suspensao?.motivo ? ` · ${u.suspensao.motivo}` : ''}</dd></>}
          </dl>
        </Cartao>

        <Moedas onEnviar={(delta, motivo) => {
          const enviar = () => fazer('moedas', { delta, motivo }, `Moedas ajustadas (${delta > 0 ? '+' : ''}${delta}).`);
          if (delta < 0) pedir({ titulo: 'Tirar moedas', texto: `Tirar ${-delta} moedas de ${u.apelido}? Motivo: ${motivo}`, confirmar: 'Tirar moedas', acao: async () => { await enviar(); } });
          else void enviar();
        }} />
        <Xp onEnviar={(delta, motivo) => {
          const enviar = () => fazer('xp', { delta, motivo }, `XP ajustado (${delta > 0 ? '+' : ''}${delta}).`);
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

        <Cartao titulo="Suspensão" id="susp">
          <Suspensao suspensa={u.suspensa} onEnviar={(duracao, motivo) => {
            if (duracao === 'remover') { void fazer('suspensao', { duracao }, 'Suspensão removida.'); return; }
            pedir({ titulo: 'Suspender conta', texto: `Suspender ${u.apelido} (${duracao === 'permanente' ? 'permanente' : duracao === '1d' ? '1 dia' : '7 dias'})? Ele sai de partidas, conversas e ligações abertas.`, confirmar: 'Suspender', acao: async () => { await fazer('suspensao', { duracao, motivo: motivo || undefined }, 'Conta suspensa.'); } });
          }} />
        </Cartao>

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

function Moedas({ onEnviar }: { onEnviar(delta: number, motivo: string): void }) {
  const [d, setD] = useState(''); const [m, setM] = useState('');
  const delta = Number(d); const valido = Number.isInteger(delta) && delta !== 0 && m.trim().length >= 3;
  return (
    <Cartao titulo="Moedas" id="moedas">
      <form onSubmit={(e) => { e.preventDefault(); if (valido) { onEnviar(delta, m.trim()); setD(''); setM(''); } }}>
        <Campo rotulo="Quantidade (negativa tira)"><input type="number" step="1" value={d} onInput={(e) => setD((e.target as HTMLInputElement).value)} /></Campo>
        <Campo rotulo="Motivo (3 a 200 letras)"><input type="text" maxLength={200} value={m} onInput={(e) => setM((e.target as HTMLInputElement).value)} /></Campo>
        <Botao tipo="submit" desabilitado={!valido}>Ajustar moedas</Botao>
      </form>
    </Cartao>
  );
}
function Xp({ onEnviar }: { onEnviar(delta: number, motivo: string): void }) {
  const [d, setD] = useState(''); const [m, setM] = useState('');
  const delta = Number(d); const valido = Number.isInteger(delta) && delta !== 0 && m.trim().length >= 3;
  return (
    <Cartao titulo="XP" id="xp">
      <form onSubmit={(e) => { e.preventDefault(); if (valido) { onEnviar(delta, m.trim()); setD(''); setM(''); } }}>
        <Campo rotulo="Quantidade (negativa tira)"><input type="number" step="1" value={d} onInput={(e) => setD((e.target as HTMLInputElement).value)} /></Campo>
        <Campo rotulo="Motivo (3 a 200 letras)"><input type="text" maxLength={200} value={m} onInput={(e) => setM((e.target as HTMLInputElement).value)} /></Campo>
        <Botao tipo="submit" desabilitado={!valido}>Ajustar XP</Botao>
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
      <p class="mudo">Títulos exclusivos (Primeira Dama, Tirano): aba <a href="#/presentes">Presentes</a>.</p>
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
          <Campo rotulo="Nova flag" dica="Letras, números e _; começa com letra."><input type="text" value={novaFlag} onInput={(e) => setNovaFlag((e.target as HTMLInputElement).value)} /></Campo>
          <Botao variante="sec" desabilitado={!flagOk || flags.includes(novaFlag)} onClick={() => { setFlags([...flags, novaFlag]); setNovaFlag(''); }}>Adicionar</Botao>
        </div>
      </fieldset>
      <Botao tipo="submit">Salvar permissões</Botao>
    </form>
  );
}

function Suspensao({ suspensa, onEnviar }: { suspensa: boolean; onEnviar(d: '1d' | '7d' | 'permanente' | 'remover', motivo: string): void }) {
  const [d, setD] = useState<'1d' | '7d' | 'permanente'>('1d');
  const [m, setM] = useState('');
  return (
    <>
      <Campo rotulo="Duração">
        <select value={d} onChange={(e) => setD((e.target as HTMLSelectElement).value as typeof d)}>
          <option value="1d">1 dia</option><option value="7d">7 dias</option><option value="permanente">Permanente</option>
        </select>
      </Campo>
      <Campo rotulo="Motivo (opcional)"><input type="text" maxLength={200} value={m} onInput={(e) => setM((e.target as HTMLInputElement).value)} /></Campo>
      <div class="linha">
        <Botao variante="perigo" onClick={() => onEnviar(d, m.trim())}>Suspender…</Botao>
        {suspensa && <Botao variante="sec" onClick={() => onEnviar('remover', '')}>Remover suspensão</Botao>}
      </div>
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
            <Botao variante="perigo" desabilitado={!txt || !jsonOk} onClick={() => onSubstituir(txt)}>Substituir…</Botao>
            <Botao variante="perigo" onClick={onApagar}>Apagar progresso…</Botao>
          </div>
        </>
      )}
    </>
  );
}
