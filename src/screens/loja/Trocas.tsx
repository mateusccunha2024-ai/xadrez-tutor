// Trocas com amigos: item por item, sem moedas. Os dois lados precisam valer o mesmo (3 Comuns = 1 Raro...).
// Quem propõe entrega os itens ao servidor até o amigo responder; cada lado gasta 1 ficha de troca.
// Sem contagem regressiva: a proposta mostra só até quando vale, como data.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, Card, Modal, Skeleton, dispararConfete } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import { economia, normalizarTrocaveis, normalizarTrocas, temConta, type AmigoTrocaveisSrv, type PropostaSrv, type TrocasSrv } from '../../online/economia';
import { guardarPosse } from '../../online/posse';
import { somCompra } from '../../platform/sound';
import { NOME_RARIDADE, RARIDADES_SKIN, skinPorId } from '../../../server/src/economia/skins';
import Amostra from '../colecao/Amostra';
import '../colecao/colecao.css';

const dataHora = (ms: number) => {
  const d = new Date(ms);
  return Number.isFinite(d.getTime()) ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
};

/** Pontos de um lado: Comum vale 1 e cada raridade vale `proporcao` vezes a de baixo (mesma conta do servidor). */
export function pontos(itens: readonly string[], proporcao: number): number {
  return itens.reduce((t, id) => t + proporcao ** Math.max(0, RARIDADES_SKIN.indexOf(skinPorId(id)?.r ?? 'comum')), 0);
}

/** Lista com repetição para mostrar ("Fogo x2"). */
export function resumoItens(itens: readonly string[]): string {
  const n = new Map<string, number>();
  for (const id of itens) n.set(id, (n.get(id) ?? 0) + 1);
  return [...n].map(([id, q]) => `${skinPorId(id)?.nome ?? id}${q > 1 ? ` x${q}` : ''}`).join(', ');
}

/** Texto de quem ainda não pode trocar. */
export function requisitosTroca(t: Pick<TrocasSrv, 'regras'>): string {
  const r = t.regras;
  return `Para trocar: 13 anos ou mais, nível ${r.nivelMin}, conta com ${r.diasMin} dias${r.partidasMin ? `, ${r.partidasMin} partidas online` : ''}${r.exigeEmail ? ', e-mail cadastrado' : ''} e amizade de ${r.amizadeDias} dias.`;
}

const NOME_ESTADO: Record<PropostaSrv['estado'], string> = {
  aberta: 'Esperando resposta', fechando: 'Sendo concluída', feita: 'Troca feita', recusada: 'Recusada', cancelada: 'Cancelada', expirada: 'Venceu',
};

/** Escolha de itens de um lado: toque soma uma cópia, o botão de menos tira. */
function Escolha({ titulo, disponiveis, escolhidos, max, onMudar }: { titulo: string; disponiveis: Record<string, number>; escolhidos: string[]; max: number; onMudar: (l: string[]) => void }) {
  const ids = Object.keys(disponiveis).filter((id) => skinPorId(id)).sort((a, b) => RARIDADES_SKIN.indexOf(skinPorId(a)!.r) - RARIDADES_SKIN.indexOf(skinPorId(b)!.r));
  const qtd = (id: string) => escolhidos.filter((x) => x === id).length;
  return (
    <fieldset class="lj-tr__lado">
      <legend>{titulo} ({escolhidos.length}/{max})</legend>
      {ids.length === 0 ? <p class="lj-nota">Nenhum item disponível para troca.</p> : (
        <ul class="lj-tr__itens">
          {ids.map((id) => {
            const s = skinPorId(id)!;
            const q = qtd(id);
            const pode = q < disponiveis[id] && escolhidos.length < max;
            return (
              <li key={id} class={`lj-tr__item cl-r-${s.r}${q ? ' lj-tr__item--on' : ''}`}>
                <button type="button" class="lj-tr__mais" disabled={!pode} onClick={() => onMudar([...escolhidos, id])} aria-label={`Adicionar ${s.nome} (${NOME_RARIDADE[s.r]})`}>
                  <Amostra s={s} size={48} />
                  <span>{s.nome}</span>
                  <small>{NOME_RARIDADE[s.r]}{q ? ` · ${q} de ${disponiveis[id]}` : ''}</small>
                </button>
                {q > 0 && <button type="button" class="lj-tr__menos" onClick={() => { const i = escolhidos.lastIndexOf(id); onMudar(escolhidos.filter((_, k) => k !== i)); }} aria-label={`Tirar um ${s.nome}`}>−</button>}
              </li>
            );
          })}
        </ul>
      )}
    </fieldset>
  );
}

export default function Trocas({ avisar }: { avisar: (t: string) => void }) {
  const [t, setT] = useState<TrocasSrv | null>(null);
  const [carregando, setCarregando] = useState(temConta());
  const [amigoId, setAmigoId] = useState('');
  const [amigo, setAmigo] = useState<AmigoTrocaveisSrv | null>(null);
  const [da, setDa] = useState<string[]>([]);
  const [pede, setPede] = useState<string[]>([]);
  const [conf, setConf] = useState<PropostaSrv | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const vivo = useRef(true);

  const carregar = async () => {
    const token = lerConta()?.token;
    if (!temConta() || !token) { setCarregando(false); return; }
    setCarregando(true);
    try {
      const r = normalizarTrocas(await economia.trocas(token));
      if (vivo.current) setT(r);
    } catch {
      if (vivo.current) setT(null);
    }
    if (vivo.current) setCarregando(false);
  };
  useEffect(() => { vivo.current = true; void carregar(); return () => { vivo.current = false; }; }, []);

  const escolherAmigo = async (id: string) => {
    setAmigoId(id); setAmigo(null); setDa([]); setPede([]);
    const token = lerConta()?.token;
    if (!id || !token) return;
    try {
      const r = await economia.trocasAmigo(token, id);
      if (vivo.current) setAmigo({ ...r, trocaveis: normalizarTrocaveis(r.trocaveis) });
    } catch (e) {
      if (vivo.current) avisar(e instanceof ApiError && e.codigo ? e.message : 'Não deu para ver os itens do seu amigo agora.');
    }
  };

  const agir = async (fazer: (token: string) => Promise<{ inventario?: string[]; saldo?: number; moedasGanhas?: number }>, ok: string, festa = false) => {
    const token = lerConta()?.token;
    if (!token || ocupado) return false;
    setOcupado(true);
    try {
      const r = await fazer(token);
      if (r.inventario) guardarPosse({ ...(typeof r.saldo === 'number' ? { moedas: r.saldo, moedasGanhas: r.moedasGanhas } : {}), inventario: r.inventario });
      if (vivo.current) {
        avisar(ok);
        if (festa) { somCompra(); dispararConfete({ quantidade: 22 }); }
      }
      return true;
    } catch (e) {
      const recusado = e instanceof ApiError && e.status >= 400 && e.status < 500 && !!e.codigo;
      if (vivo.current) avisar(recusado ? `${(e as ApiError).message} Nada mudou na sua Coleção.` : 'Não deu para confirmar agora. Confira a lista de trocas daqui a pouco antes de tentar de novo.');
      return false;
    } finally {
      if (vivo.current) { setOcupado(false); setConf(null); void carregar(); }
    }
  };

  if (!temConta()) return null;
  if (carregando && !t) return <Skeleton height="120px" label="Carregando as trocas" />;
  if (!t || !t.aberto) return null;

  const r = t.regras;
  const agora = Date.now();
  const pa = pontos(da, r.proporcao);
  const pp = pontos(pede, r.proporcao);
  const amigoInfo = t.amigos.find((a) => a.id === amigoId);
  const liberado = !!amigoInfo && amigoInfo.liberadoEm <= agora;
  const podePropor = t.podeUsar && liberado && !!amigo?.podeTrocar && da.length > 0 && pede.length > 0 && pa === pp && t.fichas > 0;
  const recebidas = t.propostas.filter((p) => !p.minha && p.estado === 'aberta');
  const outras = t.propostas.filter((p) => !(p.minha === false && p.estado === 'aberta'));

  return (
    <Card title="Trocas com amigos">
      <p class="lj-nota">Troque itens da Coleção com amigos, item por item. Os dois lados precisam valer o mesmo: {r.proporcao} Comuns valem 1 Raro, {r.proporcao} Raros valem 1 Épico, e assim por diante.</p>
      <p class="lj-tr__fichas"><b>Fichas de troca: {t.fichas}</b> <small>Cada troca usa 1 ficha de cada lado. Ganhe fichas nas missões da semana, no prêmio da Liga e ao abrir um Baú Real.</small></p>
      {!t.podeUsar && <p class="lj-msg" role="status">{t.mensagem ?? 'As trocas ainda não estão liberadas para você.'} {requisitosTroca(t)}</p>}

      {recebidas.length > 0 && (
        <section aria-label="Propostas para você">
          <h3 class="lj-mc__titulo">Propostas para você</h3>
          <ul class="lj-tr__props">
            {recebidas.map((p) => (
              <li key={p.id} class="lj-mc__meu">
                <span class="lj-mc__meu-txt">
                  <b>{p.deApelido}</b> oferece {resumoItens(p.da)} e pede {resumoItens(p.pede)}.
                  <small>Vale até {dataHora(p.expira)}.</small>
                </span>
                <button type="button" class="lj-btn lj-btn--comprar" disabled={ocupado || !t.podeUsar} onClick={() => setConf(p)}>Ver</button>
                <button type="button" class="lj-btn" disabled={ocupado} onClick={() => void agir((tk) => economia.responderTroca(tk, 'recusar', p.id), `Proposta de ${p.deApelido} recusada.`)}>Recusar</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {t.podeUsar && (
        <section aria-label="Nova proposta">
          <h3 class="lj-mc__titulo">Nova proposta</h3>
          {t.amigos.length === 0 ? <p class="lj-nota">Adicione amigos na aba Social para trocar.</p> : (
            <label class="lj-mc__preco">
              Trocar com
              <select value={amigoId} onChange={(e) => void escolherAmigo((e.target as HTMLSelectElement).value)}>
                <option value="">Escolha um amigo</option>
                {t.amigos.map((a) => <option key={a.id} value={a.id}>{a.apelido}{a.liberadoEm > agora ? ` (libera em ${dataHora(a.liberadoEm)})` : ''}</option>)}
              </select>
            </label>
          )}
          {amigoInfo && !liberado && <p class="lj-msg" role="status">Vocês podem trocar a partir de {dataHora(amigoInfo.liberadoEm)}.</p>}
          {amigo && liberado && !amigo.podeTrocar && <p class="lj-msg" role="status">{amigo.mensagem ?? 'Esse amigo ainda não pode trocar.'}</p>}
          {amigo && liberado && amigo.podeTrocar && (
            <>
              <Escolha titulo="Você dá" disponiveis={t.trocaveis} escolhidos={da} max={r.maxItens} onMudar={setDa} />
              <Escolha titulo={`Você pede a ${amigo.apelido}`} disponiveis={amigo.trocaveis} escolhidos={pede} max={r.maxItens} onMudar={setPede} />
              <p class={`lj-tr__placar${da.length && pede.length && pa === pp ? ' lj-tr__placar--ok' : ''}`} role="status">
                Você dá {pa} {pa === 1 ? 'ponto' : 'pontos'} e pede {pp}. {!da.length || !pede.length ? 'Escolha os dois lados.' : pa === pp ? 'Troca equilibrada.' : pa < pp ? `Falta você dar mais ${pp - pa}.` : `Falta você pedir mais ${pa - pp}.`}
              </p>
              {t.fichas < 1 && <p class="lj-msg">Você está sem fichas de troca agora.</p>}
              <Button disabled={!podePropor || ocupado} onClick={() => void agir(
                (tk) => economia.propor(tk, amigo.id, da, pede),
                `Proposta enviada para ${amigo.apelido}. Seus itens ficam guardados até ele responder; se não aceitar, voltam para você.`,
              ).then((ok) => { if (ok && vivo.current) { setDa([]); setPede([]); } })}>{ocupado ? 'Enviando…' : 'Propor troca'}</Button>
            </>
          )}
        </section>
      )}

      {outras.length > 0 && (
        <section class="lj-mc__meus" aria-label="Suas trocas">
          <h3 class="lj-mc__titulo">Suas trocas</h3>
          <ul>
            {outras.map((p) => (
              <li key={p.id} class="lj-mc__meu">
                <span class="lj-mc__meu-txt">
                  <b>{p.minha ? `Para ${p.paraApelido}` : `De ${p.deApelido}`}</b> · {NOME_ESTADO[p.estado]}
                  <small>{p.minha ? 'Você deu' : 'Ofereceu'} {resumoItens(p.da)}; {p.minha ? 'pediu' : 'pediu de você'} {resumoItens(p.pede)}.{p.minha && p.estado === 'aberta' ? ` Vale até ${dataHora(p.expira)}.` : ''}</small>
                </span>
                {p.minha && p.estado === 'aberta' && <button type="button" class="lj-btn" disabled={ocupado} onClick={() => void agir((tk) => economia.responderTroca(tk, 'cancelar', p.id), 'Proposta cancelada. Seus itens e a ficha voltaram.')}>Cancelar</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p class="lj-nota">Até {r.maxItens} itens de cada lado e {r.maxAbertas} propostas abertas. Uma proposta vale {r.duracaoH} horas; se ninguém responder, tudo volta. Itens recebidos podem ser trocados ou anunciados de novo {r.esperaH} horas depois.</p>

      {conf && (
        <Modal title={`Troca com ${conf.deApelido}`} onClose={() => { if (!ocupado) setConf(null); }}
          actions={<>
            <Button variant="ghost" disabled={ocupado} onClick={() => setConf(null)}>Voltar</Button>
            <Button disabled={ocupado || t.fichas < 1} onClick={() => void agir((tk) => economia.responderTroca(tk, 'aceitar', conf.id), `Troca feita com ${conf.deApelido}! Os itens já estão na sua Coleção.`, true)}>{ocupado ? 'Trocando…' : 'Aceitar troca'}</Button>
          </>}>
          <div class="lj-conf">
            <p><b>Você recebe:</b> {resumoItens(conf.da)}</p>
            <div class="lj-tr__previa">{conf.da.map((id, i) => { const s = skinPorId(id); return s ? <Amostra key={`${id}${i}`} s={s} size={56} /> : null; })}</div>
            <p><b>Você dá:</b> {resumoItens(conf.pede)}</p>
            <div class="lj-tr__previa">{conf.pede.map((id, i) => { const s = skinPorId(id); return s ? <Amostra key={`${id}${i}`} s={s} size={56} /> : null; })}</div>
            <p class="lj-nota">Usa 1 ficha de troca (você tem {t.fichas}). Os itens que você recebe podem sair da sua conta de novo {r.esperaH} horas depois.</p>
          </div>
        </Modal>
      )}
    </Card>
  );
}
