// Voz na partida contra o bot (nunca em partida online): falar o lance e "pensar alto".
// O reconhecimento de fala é do aparelho; o app não guarda nem envia áudio.
import { useEffect, useState } from 'preact/hooks';
import { Button, Card, Icone } from '../../ui';
import type { PromoPiece } from '../../ui/board-logic';
import { getEngine } from '../../services';
import { HINT_DEPTH } from '../../chess/levels';
import { interpretarLance } from '../../chess/falaLance';
import { cancelarFala, erroFalaDe, falaDisponivel, ouvirFala, TEXTO_ERRO_FALA } from '../../platform/fala';
import { comentarExplicacao, temasDoLance } from './pensarAlto';

/** Estado compartilhado "o aparelho entende fala?" (some o botão se não). */
export function useFalaDisponivel(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => { let vivo = true; void falaDisponivel().then((v) => { if (vivo) setOk(v); }); return () => { vivo = false; }; }, []);
  return ok;
}

export function BotaoFalarLance({ fen, onLance, onMsg, desligado }: {
  fen: string; desligado?: boolean;
  onLance: (from: string, to: string, promo?: PromoPiece) => void;
  onMsg: (t: string) => void;
}) {
  const [ouvindo, setOuvindo] = useState(false);
  useEffect(() => () => { void cancelarFala(); }, []);
  async function falar() {
    if (ouvindo) { void cancelarFala(); return; }
    setOuvindo(true);
    try {
      const frases = await ouvirFala(true);
      if (!frases.length) { onMsg('Não ouvi nada. Fale perto do microfone, por exemplo "cavalo f3".'); return; }
      let falha = interpretarLance(frases[0]!, fen);
      for (const f of frases) {
        const r = interpretarLance(f, fen);
        if (r.ok) { onLance(r.from, r.to, r.promotion as PromoPiece | undefined); return; }
        if (r.motivo === 'ambiguo') falha = r;
      }
      if (!falha.ok && falha.motivo === 'ambiguo') onMsg(`Entendi "${frases[0]}", mas há mais de um lance possível (${(falha.opcoes ?? []).join(', ')}). Diga também a casa de origem.`);
      else if (!falha.ok && falha.motivo === 'ilegal') onMsg(`Entendi "${frases[0]}", mas esse lance não é possível agora.`);
      else onMsg(`Não entendi "${frases[0]}". Tente "cavalo f3", "bispo toma c4" ou "roque pequeno".`);
    } catch (e) {
      const m = TEXTO_ERRO_FALA[erroFalaDe(e)];
      if (m) onMsg(m);
    } finally { setOuvindo(false); }
  }
  return <Button variant="secondary" onClick={() => void falar()} disabled={desligado && !ouvindo} aria-label={ouvindo ? 'Parar de ouvir' : 'Falar o lance'}>{ouvindo ? 'Ouvindo… (toque p/ parar)' : <><Icone de="mic" size={18} class="ico-inline" />Falar lance</>}</Button>;
}

export function PensarAlto({ fen, comFala, onComentario, onFechar }: {
  fen: string; comFala: boolean; onComentario: (t: string) => void; onFechar: () => void;
}) {
  const [texto, setTexto] = useState('');
  const [ouvindo, setOuvindo] = useState(false);
  const [msg, setMsg] = useState('');
  const [calc, setCalc] = useState(false);
  useEffect(() => () => { void cancelarFala(); }, []);
  async function falar() {
    if (ouvindo) { void cancelarFala(); return; }
    setOuvindo(true); setMsg('');
    try {
      const f = await ouvirFala(true);
      if (f[0]) setTexto((t) => (t ? `${t} ${f[0]}` : f[0]!)); else setMsg('Não ouvi nada. Tente de novo ou escreva.');
    } catch (e) { setMsg(TEXTO_ERRO_FALA[erroFalaDe(e)]); } finally { setOuvindo(false); }
  }
  async function enviar() {
    setCalc(true); setMsg('');
    try {
      const r = await (await getEngine()).analyze(fen, { depth: HINT_DEPTH, skill: 20 });
      const temasMotor = r.bestMove ? temasDoLance(fen, r.bestMove) : [];
      onComentario(comentarExplicacao({ texto, temasMotor, cp: r.scoreCp, mate: r.mate }));
      onFechar();
    } catch { setMsg('O motor não respondeu. Tente de novo.'); } finally { setCalc(false); }
  }
  return (
    <Card title="Pensar alto">
      <div class="stack">
        <p class="muted">Explique o plano antes de jogar: o que você quer atacar, defender ou ocupar. O professor compara com o que o motor enxerga.{comFala ? ' O reconhecimento de voz é do seu aparelho e o app não guarda o áudio.' : ''}</p>
        <textarea rows={3} value={texto} aria-label="Sua explicação" placeholder="Ex.: quero controlar o centro e atacar o cavalo" onInput={(e) => setTexto((e.target as HTMLTextAreaElement).value)} style={{ width: '100%' }} />
        {msg && <p class="muted" role="status">{msg}</p>}
        <div class="row">
          {comFala && <Button variant="secondary" onClick={() => void falar()}>{ouvindo ? 'Ouvindo…' : <><Icone de="mic" size={18} class="ico-inline" />Falar</>}</Button>}
          <Button onClick={() => void enviar()} disabled={calc || ouvindo || !texto.trim()}>{calc ? 'Pensando…' : 'Enviar ao professor'}</Button>
          <Button variant="ghost" onClick={onFechar}>Fechar</Button>
        </div>
      </div>
    </Card>
  );
}
