// Jornada (Fase M3): barra de XP, "+XP" voando, tela "Subiu de nível!", missões diárias/semanais e baú diário grátis.
// Moedas e XP de missões vêm do servidor (só mostramos). Sem conta/offline nada trava: avisamos com calma e seguimos.
import { useEffect, useRef, useState } from 'preact/hooks';
import { BauPalco, chuvaDeMoedas, Contador, dispararConfete, Icone, NivelPalco, premiosBasicos, RecompensaPalco, reservarGold, soltarGold, useGoldPendente, voarAte, type GanhoGold } from '../../ui';
import BauArte from '../colecao/BauArte';
import type { RespBau } from '../../online/economia';
import { JORNADA_KEY, metaCurta, nivelPorXp, textoCombo, type SubiuNivel } from '../../progress/jornada';
import {
  creditarXpServidor, emAtividade, escutarFimAtividade, escutarJornada, gravarXpServidor, lerJornada, lerXpServidor, marcarVisto, missoesPermitidas, SRV_XP_KEY, sincronizar, sincronizarNoBoot, type EventoJornada,
} from '../../progress/jornadaServico';
import { economia, motivoResgate, normalizarCarteira, podeResgatar, progressoDe, resgatada, temConta, type Carteira, type MissaoServidor, type RaridadeBau } from '../../online/economia';
import { ApiError, lerConta } from '../../online/api';
import './jornada.css';

export const ID_BARRA_XP = 'xt-xp-barra';
import { ContadorMoedas, ID_MOEDAS } from '../loja/ContadorMoedas';
import { guardarPosse } from '../../online/posse';
export { ID_MOEDAS };
const ID_MOEDAS_BAU = 'xt-moedas-bau';

/** XP total mostrado: o local (estudo) mais o que o servidor creditou por missões e baú. Acompanha outras abas via evento 'storage'. */
export function useXpTotal(): { xp: number; combo: number } {
  const ler = () => { const e = lerJornada(); return { xp: e.xp + lerXpServidor(), combo: e.combo }; };
  const [v, setV] = useState(ler);
  useEffect(() => {
    setV(ler());
    const off = escutarJornada(() => setV(ler()));
    const st = (e: StorageEvent) => { if (e.key === JORNADA_KEY || e.key === SRV_XP_KEY || e.key === null) setV(ler()); };
    window.addEventListener('storage', st);
    return () => { off(); window.removeEventListener('storage', st); };
  }, []);
  return v;
}

/** Barra de XP animada com nível, meta curta ("Faltam 40 XP para o nível 7") e a recompensa que vem junto. */
export function BarraXp({ compacta = false }: { compacta?: boolean }) {
  const { xp, combo } = useXpTotal();
  const info = nivelPorXp(xp);
  const meta = metaCurta(xp);
  const c = textoCombo(combo);
  return (
    <section class={`jx-barra${compacta ? ' jx-barra--compacta' : ''}`} id={ID_BARRA_XP} aria-label="Seu nível e XP">
      <div class="jx-barra__topo">
        <span class="jx-barra__nivel"><Icone de="star-fill" size={16} class="ico-inline" /> Nível <Contador valor={info.nivel} /></span>
        <span class="jx-barra__xp"><Contador valor={xp} /> XP</span>
      </div>
      <div class="jx-barra__trilho" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={info.pct} aria-label={meta.texto}><i style={{ width: `${info.pct}%` }} /></div>
      <p class="jx-barra__meta">{meta.texto}{c ? <span class="jx-barra__combo"> · {c}</span> : null}</p>
    </section>
  );
}

/** Meta de nível no mapa da Escola (sem prometer prêmio que não existe). */
export function ProximaRecompensa() {
  const { xp } = useXpTotal();
  const m = metaCurta(xp);
  return <p class="jx-prox"><Icone de="star" size={16} class="ico-inline" /> {m.texto}.</p>;
}

// ---------------------------------------------------------------- efeitos (montar uma vez por tela)

/** Ouve os ganhos de XP: "+XP" voa até a barra, resumo curto em aria-live e tela de nível (adiada durante exercícios). */
export function JornadaFx() {
  const [sobe, setSobe] = useState<SubiuNivel | null>(null);
  const [aviso, setAviso] = useState('');
  const ponto = useRef({ x: 0, y: 0 });
  const acum = useRef({ xp: 0, t: 0 as ReturnType<typeof setTimeout> | 0, n: 0 });
  const pend = useRef<{ de: number; para: number } | null>(null);

  useEffect(() => {
    ponto.current = { x: window.innerWidth / 2, y: window.innerHeight * 0.65 };
    sincronizarNoBoot();
    // comemoração perdida (nível subiu e a tela não chegou a abrir): mostra agora
    const total = nivelPorXp(lerJornada().xp + lerXpServidor()).nivel;
    const visto = lerJornada().nivelVisto;
    if (total > visto && visto > 1) pend.current = { de: visto, para: total };
    else if (total > visto) marcarVisto(total);
    const mostrar = () => {
      const p = pend.current;
      if (!p || emAtividade()) return;
      pend.current = null;
      setSobe((atual) => (atual ? { ...atual, para: Math.max(atual.para, p.para) } : { de: p.de, para: p.para, recompensas: [] }));
      marcarVisto(p.para);
    };
    mostrar();
    const marca = (e: PointerEvent) => { ponto.current = { x: e.clientX, y: e.clientY }; };
    document.addEventListener('pointerdown', marca, true);
    const offFim = escutarFimAtividade(mostrar);
    const off = escutarJornada((e: EventoJornada) => {
      if (e.xp > 0) {
        voarAte({ texto: `+${e.xp} XP`, de: ponto.current, para: `#${ID_BARRA_XP}`, tom: 'xp' });
        acum.current.xp += e.xp;
        if (acum.current.t) clearTimeout(acum.current.t);
        acum.current.t = setTimeout(() => {
          acum.current.n += 1;
          // alterna um caractere invisível para o leitor repetir frases iguais; limpa depois
          setAviso(`Você ganhou ${acum.current.xp} XP.${acum.current.n % 2 ? '\u200b' : ''}`);
          acum.current.xp = 0; acum.current.t = 0;
          setTimeout(() => setAviso(''), 3000);
        }, 2000);
      }
      if (e.subiu) {
        pend.current = { de: pend.current ? pend.current.de : e.subiu.de, para: e.subiu.para }; // acumula: primeiro nível de origem, último de destino
        mostrar();
      }
    });
    return () => { off(); offFim(); document.removeEventListener('pointerdown', marca, true); if (acum.current.t) clearTimeout(acum.current.t); };
  }, []);

  return (
    <>
      <div class="sr-only" role="status" aria-live="polite">{aviso}</div>
      {sobe && <SubiuNivelModal subiu={sobe} onClose={() => setSobe(null)} />}
    </>
  );
}

/** Tela cheia "Subiu de nível": raios, número caindo com impacto, faíscas e barra em segmentos. Sempre pulável. */
export function SubiuNivelModal({ subiu, onClose }: { subiu: SubiuNivel; onClose: () => void }) {
  // o que o nível dá ainda não é creditado de verdade: não mostramos "Desbloqueou" para não prometer prêmio que não existe
  // confete só quando a tela aparece de fato (pode esperar outra celebração na fila)
  return <NivelPalco nivel={subiu.para} subiu={subiu.para - subiu.de} onFechar={onClose} aoAbrir={() => dispararConfete({ quantidade: 24 })} />;
}

// ---------------------------------------------------------------- baú diário (servidor)

const ROTULO_RARIDADE: Record<RaridadeBau, string> = { comum: 'comum', boa: 'boa', rara: 'rara', lendaria: 'lendária' };
const BAU_DO_DIA = { comum: 'madeira', boa: 'prata', rara: 'real', lendaria: 'mestre' } as const;

/** Baú grátis do dia: o servidor sorteia e credita. Sem conta, só convida a entrar. */
export function BauDiario() {
  const conta = temConta();
  const [aberto, setAberto] = useState(false);
  const [carregado, setCarregado] = useState(!conta);
  const [abrindo, setAbrindo] = useState(false);
  const [saldo, setSaldo] = useState<number | null>(null);
  const [msg, setMsgRaw] = useState('');
  const nMsg = useRef(0);
  const setMsg = (t: string) => setMsgRaw(t + (nMsg.current++ % 2 ? '​' : '')); // texto igual de novo ainda é anunciado
  const [rar, setRar] = useState<RaridadeBau | null>(null);
  const [premio, setPremio] = useState<RespBau | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const ganhoBau = useRef<GanhoGold | null>(null);
  const voando = useGoldPendente();
  const timer = useRef<ReturnType<typeof setTimeout> | 0>(0);
  const vivo = useRef(true);

  useEffect(() => {
    vivo.current = true;
    if (conta) {
      void (async () => {
        try {
          const c = normalizarCarteira(await economia.carteira(lerConta()!.token));
          if (!vivo.current || !c) return;
          setAberto(!!c.bau?.abertoHoje);
          setSaldo(c.moedasGanhas ?? c.moedas);
        } catch { /* offline: o botão tenta na hora */ }
        if (vivo.current) setCarregado(true);
      })();
    }
    return () => { vivo.current = false; if (timer.current) clearTimeout(timer.current); };
  }, []);

  const abrir = () => {
    const token = lerConta()?.token;
    if (!token || aberto || abrindo) return;
    setAbrindo(true);
    timer.current = setTimeout(async () => {
      timer.current = 0;
      try {
        const r = await economia.bau(token);
        if (!vivo.current) return;
        setAberto(true);
        ganhoBau.current = reservarGold(r.ganhou.moedas); // o saldo só sobe quando as moedas chegarem voando
        setSaldo(r.moedasGanhas ?? r.saldo);
        guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas });
        setRar(r.ganhou.raridade);
        setMsg(`Baú ${ROTULO_RARIDADE[r.ganhou.raridade] ?? ''}: você ganhou ${r.ganhou.moedas} Gold e ${r.ganhou.xp} XP!`);
        setPremio(r); // o baú abre no Palco; confete e "+N" voando vêm ao fechar
        creditarXpServidor(r.xp, r.ganhou.xp); // se subir de nível, a tela de nível espera o baú na fila
      } catch (e) {
        if (!vivo.current) return;
        if (e instanceof ApiError && e.status === 409) { setAberto(true); setMsg('O baú de hoje já foi aberto. Tem outro amanhã.'); }
        else setMsg('Não deu para abrir o baú agora. Tente de novo daqui a pouco.');
      } finally { if (vivo.current) setAbrindo(false); }
    }, 600);
  };
  const fecharPremio = () => {
    const r = premio;
    setPremio(null);
    if (!r) return;
    dispararConfete({ origem: btn.current ?? undefined, quantidade: r.ganhou.raridade === 'lendaria' ? 24 : r.ganhou.raridade === 'rara' ? 20 : 14 });
    const alvoGold = document.querySelector(`#${ID_MOEDAS}`) ?? document.querySelector(`#${ID_MOEDAS_BAU}`);
    if (btn.current && alvoGold && ganhoBau.current) chuvaDeMoedas({ de: btn.current, ganho: ganhoBau.current, para: alvoGold });
    else soltarGold(ganhoBau.current); // sem alvo: o saldo fica certo na hora
    ganhoBau.current = null;
    if (btn.current && alvoGold && r.ganhou.moedas > 0) voarAte({ texto: `+${r.ganhou.moedas}`, de: btn.current, para: alvoGold, tom: 'moeda' });
    if (btn.current && r.ganhou.xp > 0) voarAte({ texto: `+${r.ganhou.xp} XP`, de: btn.current, para: `#${ID_BARRA_XP}`, tom: 'xp' });
  };
  const texto = msg || (!conta ? 'Entre na conta para abrir o baú.' : aberto ? 'Já aberto hoje. Tem outro amanhã, sem pressa.' : 'Grátis, uma vez por dia: Gold, XP e um baú de skins (até 3 grátis por dia).');
  return (
    <section class="jx-bau" aria-labelledby="jx-bau-t">
      <button ref={btn} type="button" class={`jx-bau__btn${abrindo ? ' jx-bau__btn--abrindo' : ''}${aberto ? ' jx-bau__btn--aberto' : ''}${rar ? ` jx-bau__btn--${rar}` : ''}`} onClick={abrir} disabled={!conta || aberto || abrindo || !carregado}
        aria-label={!conta ? 'Baú diário: entre na conta para abrir' : aberto ? 'Baú de hoje já aberto' : 'Abrir o baú grátis de hoje'}>
        <BauArte tipo={rar ? BAU_DO_DIA[rar] : 'madeira'} size={52} />
        {!aberto && conta && carregado && <span class="jx-bau__brilho" aria-hidden="true" />}
      </button>
      <div>
        <h3 id="jx-bau-t" class="jx-bau__t">Baú de hoje</h3>
        <p class="jx-bau__s" role="status">{texto}</p>
        {conta && aberto && <a class="jx-bau__s" href="#/colecao">Ver seus baús na Coleção</a>}
      </div>
      {premio && <BauPalco raridade={premio.ganhou.raridade} moedas={premio.ganhou.moedas} xp={premio.ganhou.xp} onFechar={fecharPremio} />}
      {saldo !== null && <span class="jx-moedas" id={ID_MOEDAS_BAU} aria-label={`${saldo} Gold`}><Icone de="star-fill" size={16} class="ico-inline" /> <Contador valor={Math.max(0, saldo - voando)} /></span>}
    </section>
  );
}

// ---------------------------------------------------------------- missões

type Estado = { t: 'carregando' } | { t: 'sem-conta' } | { t: 'offline' } | { t: 'ok'; c: Carteira };

function Cartao({ m, ocupada, onResgatar }: { m: MissaoServidor; ocupada: boolean; onResgatar: (m: MissaoServidor, el: HTMLElement) => void }) {
  const p = progressoDe(m);
  const pct = Math.round((p / m.meta) * 100);
  const pronta = podeResgatar(m);
  return (
    <li class={`jx-missao${pronta ? ' jx-missao--pronta' : ''}${resgatada(m) ? ' jx-missao--feita' : ''}`}>
      <div class="jx-missao__corpo">
        <span class="jx-missao__t">{m.texto}</span>
        <div class="jx-barra__trilho jx-missao__trilho" role="progressbar" aria-valuemin={0} aria-valuemax={m.meta} aria-valuenow={p} aria-label={`${m.texto}: ${p} de ${m.meta}`}><i style={{ width: `${pct}%` }} /></div>
        <span class="jx-missao__s">{p}/{m.meta} · {m.recompensa.moedas} Gold e {m.recompensa.xp} XP</span>
      </div>
      <button type="button" class="jx-missao__btn" disabled={!pronta || ocupada} onClick={(e) => onResgatar(m, e.currentTarget as HTMLElement)}
        aria-label={resgatada(m) ? `${m.texto}: já resgatada` : `Resgatar: ${m.texto}`}>
        {resgatada(m) ? 'Resgatada' : 'Resgatar'}
      </button>
    </li>
  );
}

/** 3 missões diárias e 3 semanais do servidor, com progresso e botão Resgatar. */
export function PainelMissoes() {
  const [est, setEst] = useState<Estado>({ t: 'carregando' });
  const [ocupada, setOcupada] = useState(false);
  const [msg, setMsgRaw] = useState('');
  const nMsg = useRef(0);
  const setMsg = (t: string) => setMsgRaw(t + (nMsg.current++ % 2 ? '​' : '')); // texto igual de novo ainda é anunciado
  const vivo = useRef(true);
  const permitido = missoesPermitidas();
  // missão resgatada: a tela de recompensa abre primeiro; o "+N" voando para o saldo e a barra vem ao fechar
  const [festa, setFesta] = useState<{ texto: string; semanal: boolean; moedas: number; xp: number; el: HTMLElement; ganho: GanhoGold } | null>(null);
  const fecharFesta = () => {
    const f = festa;
    setFesta(null);
    if (!f) return;
    if (!f.el.isConnected) { soltarGold(f.ganho); return; }
    chuvaDeMoedas({ de: f.el, ganho: f.ganho, para: `#${ID_MOEDAS}` });
    if (f.moedas > 0) voarAte({ texto: `+${f.moedas}`, de: f.el, para: `#${ID_MOEDAS}`, tom: 'moeda' });
    if (f.xp > 0) voarAte({ texto: `+${f.xp} XP`, de: f.el, para: `#${ID_BARRA_XP}`, tom: 'xp' });
  };

  const carregar = async () => {
    const token = lerConta()?.token;
    if (!temConta() || !token) { setEst({ t: 'sem-conta' }); return; }
    try {
      await sincronizar(); // manda antes o que ficou na fila
      const c = normalizarCarteira(await economia.carteira(token));
      if (!vivo.current) return;
      if (!c) { setEst({ t: 'offline' }); return; }
      gravarXpServidor(c.xp);
      guardarPosse({ moedas: c.moedas, moedasGanhas: c.moedasGanhas, inventario: c.inventario });
      setEst({ t: 'ok', c });
    } catch { if (vivo.current) setEst({ t: 'offline' }); }
  };
  useEffect(() => { vivo.current = true; if (permitido) void carregar(); return () => { vivo.current = false; }; }, [permitido]);

  if (!permitido) {
    return <section class="jx-missoes" aria-labelledby="jx-m-t"><h2 id="jx-m-t" class="hub-sec__h">Missões</h2><p class="muted">Hoje as metas ficam de lado. Faça uma pausa ou um treino leve; as missões voltam quando você quiser.</p></section>;
  }

  const resgatar = async (m: MissaoServidor, el: HTMLElement) => {
    const token = lerConta()?.token;
    if (!token || ocupada) return;
    setOcupada(true);
    try {
      const r = await economia.resgatar(token, m.id);
      if (!vivo.current) return;
      const ganho = reservarGold(r.ganhou.moedas); // o saldo sobe quando as moedas chegarem, depois da tela de recompensa
      setEst((e) => (e.t === 'ok' ? { t: 'ok', c: { ...e.c, moedas: r.saldo, xp: r.xp, nivel: r.nivel, missoes: normalizarCarteira({ ...e.c, missoes: r.missoes })!.missoes } } : e));
      guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas });
      const semanal = est.t === 'ok' && est.c.missoes.semanais.some((x) => x.id === m.id);
      setFesta({ texto: m.texto, semanal, moedas: r.ganhou.moedas, xp: r.ganhou.xp, el, ganho });
      setMsg(`Missão resgatada: ${r.ganhou.moedas} Gold e ${r.ganhou.xp} XP.`);
      creditarXpServidor(r.xp, r.ganhou.xp); // atualiza a barra e abre a tela de nível, se subiu
    } catch (e) {
      const mot = motivoResgate(e);
      setMsg(mot === 'ja_resgatada' ? 'Essa missão já foi resgatada.' : mot === 'incompleta' ? 'Ainda falta um pouco para concluir essa missão.' : 'Não deu para resgatar agora. Tente de novo daqui a pouco.');
      void carregar(); // o servidor é a verdade: recarrega o estado em qualquer erro
    } finally { if (vivo.current) setOcupada(false); }
  };

  const lista = (titulo: string, itens: MissaoServidor[]) => (
    <div class="jx-missoes__grupo">
      <h3 class="jx-missoes__h">{titulo}</h3>
      {itens.length ? <ul class="jx-missoes__lista">{itens.slice(0, 3).map((m) => <Cartao key={m.id} m={m} ocupada={ocupada} onResgatar={resgatar} />)}</ul> : <p class="muted">Sem missões por enquanto.</p>}
    </div>
  );
  return (
    <section class="jx-missoes" aria-labelledby="jx-m-t">
      <div class="jx-missoes__topo">
        <h2 id="jx-m-t" class="hub-sec__h">Missões</h2>
        {est.t === 'ok' && <ContadorMoedas />}
      </div>
      {est.t === 'carregando' && <p class="muted" aria-busy="true">Carregando missões…</p>}
      {est.t === 'sem-conta' && <p class="muted">Entre na sua conta (Perfil) para ver as missões e ganhar Gold. Seu estudo continua valendo XP e fica guardado.</p>}
      {est.t === 'offline' && <p class="muted">Sem conexão com o servidor agora. Seu progresso fica guardado e é enviado depois. <button type="button" class="jx-link" onClick={() => void carregar()}>Tentar de novo</button></p>}
      {est.t === 'ok' && (<>
        {est.c.evento && <p class="jx-evento">Evento: {est.c.evento.nome} (Gold x{est.c.evento.multiplicador})</p>}
        {lista('Do dia', est.c.missoes.diarias)}
        {lista('Da semana', est.c.missoes.semanais)}
      </>)}
      <div class="sr-only" role="status" aria-live="polite">{msg}</div>
      {msg && <p class="jx-missoes__msg" aria-hidden="true">{msg}</p>}
      {festa && (
        <RecompensaPalco titulo="Missão concluída!" selo={festa.semanal ? 'Missão da semana' : 'Missão do dia'} detalhe={festa.texto}
          icone={festa.semanal ? 'trophy' : 'target'} cor={festa.semanal ? '#f0c14b' : '#5fcf73'} forca={festa.semanal ? 2 : 0}
          premios={premiosBasicos(festa.moedas, festa.xp)} onFechar={fecharFesta} />
      )}
    </section>
  );
}
