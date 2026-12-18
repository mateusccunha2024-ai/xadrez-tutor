// Torneio relâmpago de fim de semana: entrar, ver os pontos e pegar o baú dos 3 primeiros.
// Público com menores: nada de contagem regressiva, só o horário.
import { useEffect, useState } from 'preact/hooks';
import { Button, Card, Icone } from '../../ui';
import { dispararConfete } from '../../ui/Confete';
import { somCompra } from '../../platform/sound';
import { ApiError } from '../../online/api';
import { fraseFase, MIN_PARTIDAS_PREMIO, nomeBau, quando, textoPontos, torneioApi, type RespTorneio, type VisaoTorneio } from '../../online/torneio';
import './torneio.css';

function Lista({ v, max }: { v: VisaoTorneio; max?: number }) {
  const linhas = max ? v.top.slice(0, max) : v.top;
  if (!linhas.length) return null;
  return (
    <ol class="tz-rank">
      {linhas.map((l) => (
        <li key={`${l.pos}-${l.apelido}`} class={`tz-rank__linha${l.eu ? ' tz-rank__linha--eu' : ''}${l.pos <= 3 ? ` tz-rank__linha--p${l.pos}` : ''}`}>
          <span class="tz-rank__pos">{l.pos}º</span>
          <span class="tz-rank__nome">{l.apelido}{l.eu && <small> (você)</small>}</span>
          <span class="tz-rank__pts">{textoPontos(l.pts)}</span>
        </li>
      ))}
    </ol>
  );
}

export function TorneioCard({ token, compacto = false }: { token: string; compacto?: boolean }) {
  const [r, setR] = useState<RespTorneio | null>(null);
  const [aviso, setAviso] = useState('');
  const [ganhou, setGanhou] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vivo = true;
    void torneioApi.ver(token).then((x) => { if (vivo) setR(x); }).catch(() => {});
    return () => { vivo = false; };
  }, [token]);
  if (!r) return null;

  const a = r.atual;
  const ant = r.anterior;
  const premioPendente = ant && ant.eu.premio && !ant.eu.pego ? ant.eu.premio : null;
  // no compacto (tela de jogar online), só aparece perto do torneio ou com baú para pegar
  if (compacto && !premioPendente && a.fase === 'antes' && quando(a.torneio.id) !== 'hoje') return null;

  const entrar = async () => {
    setOcupado(true);
    try { setR(await torneioApi.entrar(token)); setAviso(''); }
    catch (e) { setAviso(e instanceof ApiError ? e.message : 'Não deu para entrar agora.'); }
    finally { setOcupado(false); }
  };
  const pegar = async () => {
    setOcupado(true);
    try {
      const x = await torneioApi.bau(token);
      setGanhou(nomeBau(x.bau));
      somCompra();
      dispararConfete();
      setR({ ...r, anterior: ant && { ...ant, eu: { ...ant.eu, pego: true } } });
    } catch (e) { setAviso(e instanceof ApiError ? e.message : 'Não deu para pegar agora.'); }
    finally { setOcupado(false); }
  };
  const podeEntrar = a.fase === 'antes' || a.fase === 'aberto';

  return (
    <Card title="Torneio relâmpago">
      <div class={`tz${a.fase === 'aberto' ? ' tz--aberto' : ''}`}>
        {premioPendente && (
          <div class="tz-premio" role="status">
            <p><Icone de="trophy" size={18} /> Você ficou em {ant!.eu.pos}º no torneio de {quando(ant!.torneio.id)} e ganhou um <strong>{nomeBau(premioPendente)}</strong>.</p>
            <Button full disabled={ocupado} onClick={() => void pegar()}>Pegar o {nomeBau(premioPendente)}</Button>
          </div>
        )}
        {ganhou && (
          <p class="tz-ganhou" role="status">{ganhou} guardado! <a href="#/colecao?aba=baus">Abrir na Coleção</a></p>
        )}

        <p class="tz-fase">{fraseFase(a.fase, a.torneio.id)}</p>
        {podeEntrar && !a.eu.entrou && (
          <>
            {!compacto && <p class="muted tz-regras">Partidas online de 1 a 5 minutos, valendo rating. Vitória vale 2 pontos e empate, 1. Contra o mesmo adversário, contam 2 partidas. Os 3 primeiros ganham baú (Real, Prata e Madeira), com pelo menos {MIN_PARTIDAS_PREMIO} partidas.</p>}
            <Button full disabled={ocupado} onClick={() => void entrar()}>Entrar no torneio</Button>
          </>
        )}
        {a.eu.entrou && (
          <p class="tz-eu">
            {a.eu.j === 0
              ? (a.fase === 'antes' ? 'Você já está no torneio. Na hora, jogue partidas de 1 a 5 minutos valendo rating.' : 'Você está no torneio. Jogue uma partida de 1 a 5 minutos valendo rating para pontuar.')
              : <>Você: <strong>{textoPontos(a.eu.pts)}</strong> em {a.eu.j === 1 ? '1 partida' : `${a.eu.j} partidas`}{a.eu.pos ? `, ${a.eu.pos}º lugar` : ''}.</>}
          </p>
        )}
        {a.eu.entrou && a.fase === 'aberto' && compacto === false && <Button full variant="secondary" href="#/online">Jogar uma partida</Button>}
        {a.eu.entrou && a.eu.j > 0 && a.eu.j < MIN_PARTIDAS_PREMIO && a.fase !== 'final' && (
          <p class="muted">Faltam {MIN_PARTIDAS_PREMIO - a.eu.j === 1 ? '1 partida' : `${MIN_PARTIDAS_PREMIO - a.eu.j} partidas`} para poder ganhar baú.</p>
        )}
        {aviso && <p class="tz-aviso" role="alert">{aviso}</p>}

        {a.fase !== 'antes' && <Lista v={a} max={compacto ? 3 : undefined} />}
        {a.fase !== 'antes' && a.inscritos > 0 && !compacto && <p class="muted">{a.inscritos === 1 ? '1 pessoa no torneio.' : `${a.inscritos} pessoas no torneio.`}</p>}
        {a.fase === 'antes' && ant && ant.top.length > 0 && !compacto && (
          <>
            <p class="tz-sub">Resultado de {quando(ant.torneio.id)}</p>
            <Lista v={ant} max={3} />
          </>
        )}
      </div>
    </Card>
  );
}
