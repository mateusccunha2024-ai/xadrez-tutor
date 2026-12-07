// Liga semanal (aversão à perda + prova social + fluxo): seu grupo de até 30, zonas de subida/queda e o resultado da semana passada.
import { useEffect, useState } from 'preact/hooks';
import { BauPalco, Button, Card, Icone, Modal, PromocaoPalco } from '../../ui';
import { dispararConfete } from '../../ui/Confete';
import { textoResultadoCompartilhar, quemTePassou, metaDaSemana, progressoSubida, avisoFechamento, DIVISOES, fraseLiga, ranking, rivalDaLiga, textoCompartilhar, textoResultado, zonaLiga, type Liga } from '../../online/ranking';
import { Avatar } from '../social/ui';

export const VISTO = 'xt.liga.visto';
const ULT = 'xt.liga.ult';

export function LigaCard({ token }: { token: string }) {
  const [l, setL] = useState<Liga | null>(null);
  const [aberto, setAberto] = useState(false);
  const [bau, setBau] = useState<number | null>(null);
  const [bauAberto, setBauAberto] = useState(false);
  const [promo, setPromo] = useState(false);
  const [todos, setTodos] = useState(false);
  const [passou, setPassou] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    void ranking.liga(token).then((x) => {
      if (!vivo) return;
      setL(x);
      if (x.grupo?.pos) {
        let antes: { pos: number; semana: string } | null = null;
        try { antes = JSON.parse(localStorage.getItem(ULT) ?? 'null'); } catch { /* ok */ }
        setPassou(quemTePassou(antes && antes.semana === x.semana ? antes : null, { pos: x.grupo.pos, rival: rivalDaLiga(x) }));
        localStorage.setItem(ULT, JSON.stringify({ pos: x.grupo.pos, semana: x.semana }));
      }
      if (x.ultimo && localStorage.getItem(VISTO) !== x.ultimo.semana) {
        setAberto(true);
        // subiu: antes do resultado, a cena "PROMOVIDO" (o confete vem quando ela abre); caiu/escudo/ficou: sem celebração grande
        if (x.ultimo.mov === 'subiu') setPromo(true);
        else if (x.ultimo.bau) dispararConfete();
      }
    }).catch(() => {});
    return () => { vivo = false; };
  }, [token]);
  if (!l) return null;

  const fechar = () => { if (l.ultimo) localStorage.setItem(VISTO, l.ultimo.semana); setAberto(false); window.dispatchEvent(new Event('xt:liga-vista')); };
  const abrirBau = async () => {
    try { const r = await ranking.bauLiga(token); setBau(r.moedas); setBauAberto(true); window.dispatchEvent(new Event('xt:liga-vista')); setL({ ...l, ultimo: l.ultimo && { ...l.ultimo, bauPego: true } }); } catch { /* já aberto */ }
  };
  const res = l.ultimo ? textoResultado(l.ultimo) : null;
  const g = l.grupo;
  const z = zonaLiga(l);
  const linhas = g ? (todos ? g.linhas : g.linhas.filter((x) => x.pos <= 3 || Math.abs(x.pos - (g.pos ?? 0)) <= 2)) : [];

  return (
    <>
      <Card title={`Liga ${l.nome}`}>
        <div class="rk-liga">
          <ol class="rk-divs" aria-label="Divisões">
            {DIVISOES.map((d, i) => <li key={d} class={i === l.div ? 'is-on' : i < l.div ? 'is-feito' : ''} aria-current={i === l.div ? 'true' : undefined}>{d}</li>)}
          </ol>
          {passou && <p class="rk-quase rk-quase--queda" role="status">{passou}</p>}
          {!l.ultimo && l.div === 0 && <p class="rk-nota">Sua primeira liga! Termine a semana entre os {l.sobem} primeiros para subir para Cavalo.</p>}
          {l.melhor !== l.nome && <p class="rk-nota">Sua melhor liga: {l.melhor}. Dá para voltar lá!</p>}
          {l.voltou && <p class="rk-quase">Bem-vindo de volta! Você ganhou um escudo: nesta semana não tem como cair.</p>}
          <p class={`rk-quase${z === 'queda' ? ' rk-quase--queda' : ''}`}>{fraseLiga(l)}</p>
          {g && g.pos !== null && (
            <div class="rk-barra" role="progressbar" aria-label="Caminho até a zona de subida" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progressoSubida(l) * 100)}>
              <span style={{ width: `${Math.round(progressoSubida(l) * 100)}%` }} />
            </div>
          )}
          {metaDaSemana(l) && <p class="rk-nota">{metaDaSemana(l)} <a href="#/train?aba=escola">Ir para a Escola</a></p>}
          {(() => { const a = avisoFechamento(l.semana); return a && g ? <p class="rk-urg" role="status"><Icone de="clock" size={14} class="ico-inline" /> {a}</p> : null; })()}
          {(() => { const r = rivalDaLiga(l); return r ? <p class="rk-nota">Seu rival: <strong>{r.apelido}</strong>, {r.diferenca} ponto{r.diferenca === 1 ? '' : 's'} à frente.</p> : null; })()}
          {!g && (
            <details class="rk-como-liga">
              <summary>Como funciona a liga</summary>
              <p class="rk-nota">Toda semana você disputa com até 30 pessoas da sua divisão. No domingo, os {l.sobem} primeiros sobem e os {l.descem} últimos descem. Na liga Peão ninguém cai, e quem não jogou na semana também não cai.</p>
            </details>
          )}
          {g && g.pos !== null && <p class="rk-nota">Você: {g.pos}º de {g.total} · {g.valor} pontos · {l.escudos ? <><Icone de="shield" size={14} class="ico-inline" /> {l.escudos} escudo{l.escudos > 1 ? 's' : ''}</> : 'sem escudo (estude em 3 dias da semana para ganhar um)'}</p>}
          {g && (
            <ol class="rk-lista" aria-label={`Grupo da liga ${l.nome}`}>
              {linhas.map((x) => (
                <li key={x.apelido} aria-label={`${x.pos}º ${x.apelido}, ${x.valor} pontos${x.pos <= l.sobem ? ', zona de subida' : g.zonaQueda !== null && x.pos > g.zonaQueda ? ', zona de queda' : ''}`} class={`rk-linha${x.eu ? ' rk-linha--eu' : ''}${x.pos <= l.sobem ? ' rk-linha--sobe' : g.zonaQueda !== null && x.pos > g.zonaQueda ? ' rk-linha--desce' : ''}`} aria-current={x.eu ? 'true' : undefined}>
                  <span class="rk-pos">{x.pos}</span>
                  <Avatar nome={x.apelido} avatar={x.avatar ?? null} contaId={x.id} tam={32} />
                  <span class="rk-nome">{x.apelido}{x.eu && <small class="rk-voce"> (você)</small>}</span>
                  <span class="rk-valor">{x.valor} pts</span>
                </li>
              ))}
            </ol>
          )}
          {g && g.linhas.length > linhas.length && <button type="button" class="jx-link" onClick={() => setTodos(true)}>Ver o grupo todo ({g.total})</button>}
          {textoCompartilhar(l) && typeof navigator !== 'undefined' && 'share' in navigator && (
            <button type="button" class="jx-link" onClick={() => void navigator.share({ text: textoCompartilhar(l)! }).catch(() => {})}>Compartilhar minha posição</button>
          )}
          {l.ultimo?.bau && !l.ultimo.bauPego && <Button onClick={() => void abrirBau()}><Icone de="trophy" size={18} /> Abrir baú da liga ({l.ultimo.pos}º lugar)</Button>}
          {bau !== null && <p class="rk-quase" role="status">+{bau} moedas do baú da liga!</p>}
        </div>
      </Card>
      {aberto && promo && l.ultimo && (
        <PromocaoPalco div={l.ultimo.para} nome={DIVISOES[l.ultimo.para] ?? l.nome}
          detalhe={`${l.ultimo.pos}º de ${l.ultimo.total}${l.ultimo.bau && !l.ultimo.bauPego ? ' · baú da liga liberado' : ''}`}
          aoAbrir={() => dispararConfete()} onFechar={() => setPromo(false)} />
      )}
      {bauAberto && bau !== null && <BauPalco raridade="liga" moedas={bau} onFechar={() => { setBauAberto(false); dispararConfete(); }} />}
      {aberto && !promo && res && (
        <Modal title={res.titulo} onClose={fechar} actions={<Button onClick={fechar}>Bora pra semana</Button>}>
          <p>{res.texto}</p>
          {l.ultimo?.mov === 'subiu' && l.ultimo.para === l.div && l.melhor === l.nome && l.div > 0 && <p class="rk-quase">Recorde! Esta é a sua melhor liga até hoje.</p>}
          {l.ultimo && typeof navigator !== 'undefined' && 'share' in navigator && <p><button type="button" class="jx-link" onClick={() => void navigator.share({ text: textoResultadoCompartilhar(l.ultimo!) }).catch(() => {})}>Compartilhar resultado</button></p>}
          {l.ultimo && <p class="rk-nota">Sua semana: <strong>{l.ultimo.pontos} pontos</strong>. Sua melhor liga até hoje: {l.melhor}.</p>}
          {l.ultimo && l.ultimo.mov !== 'subiu' && <p>Dica para esta semana: <a href="#/train?aba=seuserros" onClick={fechar}>revise seus erros</a>. Quem treina os próprios erros sobe mais rápido.</p>}
          {l.ultimo?.bau && !l.ultimo.bauPego && <p>Você ficou no top 3 e ganhou um <strong>baú da liga</strong>. Abra na aba Ranking.</p>}
        </Modal>
      )}
    </>
  );
}
