import { useEffect, useState } from 'preact/hooks';
import type { DenunciaSocialRec, DuracaoSuspensao, Mensagem } from '../../../src/social/protocol';
import { req, reqBlob, msgErro } from '../api';
import { Aviso, Botao, Campo, Cartao, Confirmacao, dataHora, useCarga, type PedidoConfirmacao } from '../ui';

type Lista = DenunciaSocialRec & { totalMensagens?: number };
const NOME_DUR: Record<DuracaoSuspensao, string> = { '1d': '1 dia', '7d': '7 dias', '30d': '30 dias', permanente: 'permanente' };

function resumo(m: Mensagem): string {
  if (m.apagada) return '(mensagem apagada)';
  switch (m.tipo) {
    case 'texto': case 'sistema': case 'frase': return m.texto ?? m.frase ?? '';
    case 'imagem': return '(imagem)';
    case 'audio': return '(áudio)';
    case 'figurinha': return '(figurinha)';
    default: return `(${m.tipo})`;
  }
}

export function Moderacao() {
  const [todas, setTodas] = useState(false);
  const lista = useCarga(() => req<{ denuncias: Lista[] }>('GET', `/moderacao/denuncias?estado=${todas ? 'todas' : 'abertas'}`), [todas]);
  const [det, setDet] = useState<DenunciaSocialRec | null>(null);
  const [ok, setOk] = useState('');
  const [erro, setErro] = useState('');
  const [conf, setConf] = useState<PedidoConfirmacao | null>(null);

  async function abrir(id: string) {
    setErro('');
    try { setDet(await req<DenunciaSocialRec>('GET', `/moderacao/denuncias/${encodeURIComponent(id)}`)); } catch (x) { setErro(msgErro(x)); }
  }
  async function resolver(d: DenunciaSocialRec, nota: string) {
    setErro(''); setOk('');
    try { await req('POST', `/moderacao/denuncias/${encodeURIComponent(d.id)}/resolver`, { nota: nota || undefined }); setOk('Denúncia resolvida.'); setDet(null); lista.recarregar(); } catch (x) { setErro(msgErro(x)); }
  }
  async function suspender(apelido: string, duracao: DuracaoSuspensao, motivo: string) {
    setErro(''); setOk('');
    try { await req('POST', '/moderacao/suspender', { apelido, duracao, motivo: motivo || undefined }); setOk(`${apelido} banido (${NOME_DUR[duracao]}).`); } catch (x) { setErro(msgErro(x)); }
  }
  async function tirar(apelido: string) {
    setErro(''); setOk('');
    try { await req('POST', '/moderacao/suspensao/remover', { apelido }); setOk(`Suspensão de ${apelido} removida.`); } catch (x) { setErro(msgErro(x)); }
  }

  return (
    <div>
      <h1>Moderação</h1>
      <Aviso erro={erro || lista.erro} ok={ok} />
      <div class="linha">
        <label class="check"><input type="checkbox" checked={todas} onChange={(e) => setTodas((e.target as HTMLInputElement).checked)} /> Mostrar resolvidas</label>
        <Botao variante="sec" onClick={lista.recarregar}>Atualizar</Botao>
      </div>
      {lista.carregando && <p class="mudo" role="status">Carregando…</p>}
      {!lista.carregando && lista.dados && lista.dados.denuncias.length === 0 && <p class="mudo">Nenhuma denúncia {todas ? '' : 'aberta'}.</p>}
      <ul class="lista lista--cards" aria-label="Denúncias">
        {lista.dados?.denuncias.map((d) => (
          <li key={d.id}>
            <span><strong>{d.motivo}{d.resolvida ? ' · resolvida' : ''}</strong><br /><small>{d.de} → {d.contra ?? '?'} · {dataHora(d.em)} · {d.conversaTipo}</small></span>
            <Botao rotulo={`Ver denúncia de ${d.de} contra ${d.contra ?? 'desconhecido'}`} onClick={() => void abrir(d.id)}>Ver conversa</Botao>
          </li>
        ))}
      </ul>
      {det && <Detalhe d={det} onFechar={() => setDet(null)} onResolver={resolver} onTirar={tirar}
        onSuspender={(ap, dur, motivo) => setConf({ titulo: 'Banir conta', texto: `Banir ${ap} (${NOME_DUR[dur]})? Ele sai de partidas, conversas e ligações abertas.`, confirmar: 'Banir', acao: () => suspender(ap, dur, motivo) })} />}
      <ConsultaConta />
      <LimparConversa />

      <Confirmacao pedido={conf} onFechar={() => setConf(null)} />
    </div>
  );
}

function Detalhe({ d, onFechar, onResolver, onSuspender, onTirar }: {
  d: DenunciaSocialRec; onFechar(): void; onResolver(d: DenunciaSocialRec, nota: string): void; onSuspender(ap: string, dur: DuracaoSuspensao, motivo: string): void; onTirar(ap: string): void;
}) {
  const [nota, setNota] = useState('');
  const [dur, setDur] = useState<DuracaoSuspensao>('1d');
  const [motivo, setMotivo] = useState('');
  return (
    <Cartao titulo={`Denúncia: ${d.motivo}`} id="det">
      <p>Denunciante: <b>{d.de}</b>{d.contra ? <> · Denunciado: <b>{d.contra}</b></> : ''}{d.texto ? <> · “{d.texto}”</> : ''}</p>
      <div class="conversa" role="log" aria-label="Últimas mensagens da conversa">
        {d.mensagens.map((m) => <Linha key={m.id} m={m} destaque={m.id === d.msgId} denId={d.id} />)}
      </div>
      {!d.resolvida && <Campo rotulo="Nota ao resolver (opcional)"><input type="text" maxLength={500} value={nota} onInput={(e) => setNota((e.target as HTMLInputElement).value)} /></Campo>}
      <div class="linha">
        {!d.resolvida && <Botao onClick={() => onResolver(d, nota)}>Marcar resolvida</Botao>}
        <Botao variante="sec" onClick={onFechar}>Fechar</Botao>
      </div>
      {d.contra && (
        <fieldset>
          <legend>Ação contra {d.contra}</legend>
          <Campo rotulo="Duração"><select value={dur} onChange={(e) => setDur((e.target as HTMLSelectElement).value as DuracaoSuspensao)}><option value="1d">1 dia</option><option value="7d">7 dias</option><option value="30d">30 dias</option><option value="permanente">Permanente</option></select></Campo>
          <Campo rotulo="Motivo (obrigatório para banir)"><input type="text" maxLength={200} value={motivo} onInput={(e) => setMotivo((e.target as HTMLInputElement).value)} /></Campo>
          <div class="linha">
            <Botao variante="perigo" desabilitado={motivo.trim().length < 3} onClick={() => onSuspender(d.contra!, dur, motivo.trim())}>Banir {d.contra}…</Botao>
            <Botao variante="sec" onClick={() => onTirar(d.contra!)}>Remover suspensão</Botao>
          </div>
        </fieldset>
      )}
    </Cartao>
  );
}

function Linha({ m, destaque, denId }: { m: Mensagem; destaque: boolean; denId: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!m.midia || m.tipo !== 'imagem') return;
    let u = ''; let vivo = true;
    reqBlob(`/moderacao/denuncias/${encodeURIComponent(denId)}/midia/${encodeURIComponent(m.midia.id)}`).then((b) => { if (vivo) { u = URL.createObjectURL(b); setUrl(u); } }).catch(() => {});
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); };
  }, [m.id]);
  return (
    <div class={`msgc${destaque ? ' msgc--alvo' : ''}`}>
      <b>{m.apelido}</b> <small>{dataHora(m.em)}{destaque ? ' · mensagem denunciada' : ''}</small>
      <div>{resumo(m)}</div>
      {url && <img src={url} alt="Imagem denunciada" />}
    </div>
  );
}

function ConsultaConta() {
  const [ap, setAp] = useState('');
  const [r, setR] = useState<{ apelido: string; suspensao: { ate: number | null; em: number } | null; maior13: boolean | null } | null>(null);
  const [erro, setErro] = useState('');
  return (
    <Cartao titulo="Consultar conta por apelido" id="conta">
      <form class="linha" onSubmit={async (e) => { e.preventDefault(); setErro(''); setR(null); try { setR(await req('GET', `/moderacao/conta?apelido=${encodeURIComponent(ap.trim())}`)); } catch (x) { setErro(msgErro(x)); } }}>
        <Campo rotulo="Apelido"><input value={ap} onInput={(e) => setAp((e.target as HTMLInputElement).value)} /></Campo>
        <Botao tipo="submit" desabilitado={ap.trim().length < 3}>Consultar</Botao>
      </form>
      <Aviso erro={erro} />
      {r && <p><b>{r.apelido}</b>: {r.suspensao ? `suspenso ${r.suspensao.ate ? `até ${dataHora(r.suspensao.ate)}` : '(permanente)'}` : 'sem suspensão'} · idade: {r.maior13 === null ? 'não informada' : r.maior13 ? '13 anos ou mais' : 'menor de 13'}</p>}
    </Cartao>
  );
}

function LimparConversa() {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [conf, setConf] = useState<PedidoConfirmacao | null>(null);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  function pedir(e: Event) {
    e.preventDefault();
    const A = a.trim(); const B = b.trim();
    if (A.length < 3 || B.length < 3 || A.toLowerCase() === B.toLowerCase()) { setErro('Informe dois apelidos diferentes.'); return; }
    setErro(''); setOk('');
    setConf({ titulo: 'Limpar conversa entre os usuários', texto: `Apagar permanentemente todas as mensagens e mídias da conversa direta entre ${A} (A) e ${B} (B)? As conversas deles com outras pessoas não serão alteradas. Esta ação não pode ser desfeita.`, confirmar: 'Apagar conversa', acao: async () => {
      try {
        const r = await req<{ a: string; b: string; mensagensRemovidas: number }>('POST', '/conversas/limpar', { apelidoA: A, apelidoB: B });
        setOk(`Conversa entre ${r.a} e ${r.b} limpa. ${r.mensagensRemovidas} mensagens removidas.`);
        setA(''); setB('');
      } catch (x) { setErro(msgErro(x)); }
    } });
  }
  return (
    <Cartao titulo="Limpar conversa entre dois usuários" id="limpar-conversa">
      <p>Apaga o histórico e as mídias somente da conversa direta entre A e B. Não remove amizade nem outras conversas.</p>
      <form class="linha" onSubmit={pedir}>
        <Campo rotulo="Usuário A (apelido)"><input value={a} onInput={(e) => setA((e.target as HTMLInputElement).value)} maxLength={40} /></Campo>
        <Campo rotulo="Usuário B (apelido)"><input value={b} onInput={(e) => setB((e.target as HTMLInputElement).value)} maxLength={40} /></Campo>
        <Botao tipo="submit" variante="perigo" desabilitado={a.trim().length < 3 || b.trim().length < 3 || a.trim().toLowerCase() === b.trim().toLowerCase()}>Limpar conversa…</Botao>
      </form>
      <Aviso erro={erro} ok={ok} />
      <Confirmacao pedido={conf} onFechar={() => setConf(null)} />
    </Cartao>
  );
}
