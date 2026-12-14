import { useState } from 'preact/hooks';
import { req, msgErro } from '../api';
import { Aviso, Botao, Campo, Cartao, Confirmacao, type PedidoConfirmacao } from '../ui';
import { ReiniciarRatings } from './ReiniciarRatings';

type Estado = 'ok' | 'ja_feito' | 'nao_encontrado' | 'falhou' | 'encontrado';
interface Res { apelido: string; id?: string; estado: Estado; saldo?: number }
interface RespLigas { divisoes: { div: number; nome: string; grupos: number }[]; grupos: { grupo: number; linhas: { apelido: string | null }[] }[] }

/** Contas por pedido (o servidor recusa mais). */
const LOTE = 10;
const MAX_LISTA = 500;
const MAX_MOEDAS = 100_000;
const ROTULO: Record<Estado, string> = { ok: 'creditado', ja_feito: 'já recebeu neste lote', nao_encontrado: 'não encontrado', falhou: 'falhou', encontrado: 'encontrado' };

/** Separa por linha, vírgula, ponto e vírgula ou espaço; tira @ e repetidos (sem diferenciar maiúsculas). */
export function lerApelidos(txt: string): string[] {
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const p of txt.split(/[\s,;]+/)) {
    const a = p.replace(/^@/, '').trim();
    if (a.length < 2 || a.length > 40 || vistos.has(a.toLowerCase())) continue;
    vistos.add(a.toLowerCase());
    out.push(a);
  }
  return out;
}

/** Moedas para várias contas de uma vez (ex.: compensar uma falha do app ou premiar um grupo da liga). */
export function Massa() {
  const [txt, setTxt] = useState('');
  const [d, setD] = useState('');
  const [m, setM] = useState('');
  const [res, setRes] = useState<Res[]>([]);
  const [conferido, setConferido] = useState('');
  /** Id do lote: o mesmo enquanto a lista conferida não muda, então repetir depois de uma falha não credita duas vezes. */
  const [lote, setLote] = useState('');
  /** Apelidos encontrados na última conferência (quem vai receber). */
  const [alvos, setAlvos] = useState<string[]>([]);
  const [rodando, setRodando] = useState('');
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const [conf, setConf] = useState<PedidoConfirmacao | null>(null);
  const apelidos = lerApelidos(txt);
  const delta = Number(d);
  const deltaOk = Number.isInteger(delta) && delta > 0 && delta <= MAX_MOEDAS;
  const motivoOk = m.trim().length >= 3;
  const chave = apelidos.join('\n').toLowerCase();
  const achados = alvos;
  const podeDar = conferido === chave && !!lote && achados.length > 0 && deltaOk && motivoOk && !rodando;

  async function emLotes(lista: string[], corpo: Record<string, unknown>, rotulo: string): Promise<Res[]> {
    const out: Res[] = [];
    for (let i = 0; i < lista.length; i += LOTE) {
      setRodando(`${rotulo}: ${Math.min(i + LOTE, lista.length)} de ${lista.length}…`);
      const r = await req<{ resultados: Res[] }>('POST', '/massa/moedas', { ...corpo, apelidos: lista.slice(i, i + LOTE) });
      out.push(...r.resultados);
      setRes([...out]);
    }
    return out;
  }
  async function conferir() {
    setErro(''); setOk(''); setRes([]);
    try { const r = await emLotes(apelidos, { simular: true }, 'Conferindo'); setAlvos(r.filter((x) => x.estado === 'encontrado').map((x) => x.apelido)); setConferido(chave); setLote(`m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`); }
    catch (x) { setErro(msgErro(x)); } finally { setRodando(''); }
  }
  async function dar() {
    setErro(''); setOk('');
    try {
      const out = await emLotes(achados, { delta, motivo: m.trim(), lote }, 'Creditando');
      const n = out.filter((r) => r.estado === 'ok').length;
      const falhas = out.filter((r) => r.estado === 'falhou').length;
      const ja = out.filter((r) => r.estado === 'ja_feito').length;
      setOk(`${n} conta(s) receberam ${delta} moedas.${ja ? ` ${ja} já tinham recebido neste lote.` : ''}${falhas ? ` ${falhas} falharam: clique em "Dar moedas" de novo (quem já recebeu é pulado).` : ''}`);
      if (!falhas) { setConferido(''); setLote(''); setAlvos([]); }
    } catch (x) { setErro(`${msgErro(x)} O que já foi creditado aparece na lista e na Auditoria; clicar em "Dar moedas" de novo pula quem já recebeu.`); } finally { setRodando(''); }
  }

  return (
    <div>
      <h1>Ações em massa</h1>
      <p class="mudo">Dê moedas a várias contas de uma vez: compensar uma falha do app, premiar um grupo da liga ou quem participou de um evento. Cada conta fica na Auditoria.</p>
      <Aviso erro={erro} ok={ok} />
      <Cartao titulo="1. Quem recebe" id="quem">
        <Campo rotulo={`Apelidos (um por linha, ou separados por vírgula; até ${MAX_LISTA})`} dica={`${apelidos.length} apelido(s) na lista.`}>
          <textarea rows={8} spellcheck={false} value={txt} onInput={(e) => { setTxt((e.target as HTMLTextAreaElement).value); setRes([]); setConferido(''); }} />
        </Campo>
        <DoGrupo onLista={(l) => { setTxt(l.join('\n')); setRes([]); setConferido(''); }} />
        <Botao variante="sec" desabilitado={apelidos.length === 0 || apelidos.length > MAX_LISTA || !!rodando} onClick={() => void conferir()}>Conferir apelidos</Botao>
        {apelidos.length > MAX_LISTA && <p class="msg msg--erro" role="alert">Lista grande demais: no máximo {MAX_LISTA} por vez.</p>}
      </Cartao>
      <Cartao titulo="2. Quanto e por quê" id="quanto">
        <form onSubmit={(e) => { e.preventDefault(); if (podeDar) setConf({ titulo: 'Dar moedas em massa', texto: `Dar ${delta} moedas a ${achados.length} conta(s)? Motivo: ${m.trim()}`, confirmar: `Dar a ${achados.length}`, acao: dar }); }}>
          <Campo rotulo={`Moedas por conta (1 a ${MAX_MOEDAS.toLocaleString('pt-BR')})`}><input type="number" min={1} max={MAX_MOEDAS} step="1" value={d} onInput={(e) => setD((e.target as HTMLInputElement).value)} /></Campo>
          <Campo rotulo="Motivo (vai para a Auditoria; o jogador vê só “Ajuste da administração”)"><input type="text" maxLength={200} value={m} onInput={(e) => setM((e.target as HTMLInputElement).value)} /></Campo>
          <Botao tipo="submit" desabilitado={!podeDar}>Dar moedas…</Botao>
          {conferido !== chave && apelidos.length > 0 && <p class="mudo">Confira os apelidos antes de dar.</p>}
        </form>
      </Cartao>
      {rodando && <p class="mudo" role="status">{rodando}</p>}
      {res.length > 0 && (
        <Cartao titulo={`Resultado (${res.length})`} id="res">
          <div class="rolagem"><table>
            <caption class="sr-only">Resultado por conta</caption>
            <thead><tr><th scope="col">Apelido</th><th scope="col">Situação</th><th scope="col">Saldo</th></tr></thead>
            <tbody>{res.map((r) => (
              <tr key={r.id ?? r.apelido}>
                <th scope="row">{r.id ? <a href={`#/usuarios/${r.id}`}>{r.apelido}</a> : r.apelido}</th>
                <td><span class={`selo ${r.estado === 'ok' || r.estado === 'encontrado' ? 'selo--ok' : r.estado === 'ja_feito' ? '' : 'selo--perigo'}`}>{ROTULO[r.estado]}</span></td>
                <td>{r.saldo ?? '—'}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </Cartao>
      )}
      <Confirmacao pedido={conf} onFechar={() => setConf(null)} />
      <ReiniciarRatings />
    </div>
  );
}

/** Puxa os apelidos de um grupo da liga desta semana. */
function DoGrupo({ onLista }: { onLista(l: string[]): void }) {
  const [dados, setDados] = useState<RespLigas | null>(null);
  const [div, setDiv] = useState('');
  const [erro, setErro] = useState('');
  async function carregar(d: string) {
    setDiv(d); setErro('');
    try { setDados(await req<RespLigas>('GET', d === '' ? '/ligas' : `/ligas?div=${d}`)); } catch (x) { setErro(msgErro(x)); }
  }
  if (!dados) return <p><Botao variante="sec" onClick={() => void carregar('')}>Puxar de um grupo da liga…</Botao>{erro && <Aviso erro={erro} />}</p>;
  return (
    <div class="linha">
      <Campo rotulo="Divisão">
        <select value={div} onChange={(e) => void carregar((e.target as HTMLSelectElement).value)}>
          <option value="">Escolha…</option>
          {dados.divisoes.filter((x) => x.grupos > 0).map((x) => <option key={x.div} value={String(x.div)}>{x.nome} ({x.grupos} grupo{x.grupos > 1 ? 's' : ''})</option>)}
        </select>
      </Campo>
      {div !== '' && dados.grupos.map((g) => (
        <Botao key={g.grupo} variante="sec" onClick={() => onLista(g.linhas.map((l) => l.apelido).filter((a): a is string => !!a))}>Grupo {g.grupo + 1} ({g.linhas.length})</Botao>
      ))}
      <Aviso erro={erro} />
    </div>
  );
}
