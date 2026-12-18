// Trilha da semana: um passe gratuito. O XP das partidas, das missões e do baú diário sobe a trilha e o nível juntos.
// Público com menores: sem contagem regressiva e sem aviso de "prêmio esperando" fora desta tela.
import { useEffect, useState } from 'preact/hooks';
import { Button, Card, chuvaDeMoedas, melhorBau, premiosDaTrilha, RecompensaPalco, reservarGold, Skeleton, type GanhoGold, type PremioFx } from '../../ui';
import { ApiError, lerConta } from '../../online/api';
import { economia, normalizarPasse, temConta, type DegrauPasseSrv, type PasseSrv } from '../../online/economia';
import { atualizarCarteira } from '../../online/carteiraSync';
import { guardarPosse } from '../../online/posse';
import { BAUS } from '../../../server/src/economia/skins';
import BauArte from '../colecao/BauArte';
import { ContadorMoedas } from '../loja/ContadorMoedas';
import { avisoEntreguesNovo, faltaParaProximo, lerAvisoVisto, marcarAvisoVisto, resumoEntregas, textoEntregues, textoFim, textoPremio } from './trilha';
import '../loja/loja.css';
import './trilha.css';

function Degrau({ d, item, ocupado, onPegar, faltam }: { d: DegrauPasseSrv; item: string; ocupado: boolean; onPegar: () => void; faltam: number }) {
  const estado = d.coletado ? 'pego' : d.alcancado ? 'pronto' : 'bloqueado';
  const bau = d.premios.find((p) => p.tipo === 'bau');
  const premios = d.premios.map((p) => textoPremio(p, item)).join(' + ');
  return (
    <li class={`tr-degrau tr-degrau--${estado}`}>
      <span class="tr-degrau__n" aria-hidden="true">{d.n}</span>
      <span class="tr-degrau__arte" aria-hidden="true">
        {bau && bau.tipo === 'bau' ? <BauArte tipo={bau.bau} size={44} /> : <span class={`tr-icone tr-icone--${d.premios[0]?.tipo ?? 'gold'}`} />}
      </span>
      <span class="tr-degrau__txt">
        <span class="sr-only">Degrau {d.n}: </span>
        <b>{premios}</b>
        <small>{estado === 'pego' ? 'Já é seu' : estado === 'pronto' ? 'Pronto para pegar' : `Faltam ${faltam.toLocaleString('pt-BR')} XP`}</small>
      </span>
      {estado === 'pronto' && <Button size="sm" disabled={ocupado} onClick={onPegar} aria-label={`Pegar o degrau ${d.n}: ${premios}`}>Pegar</Button>}
      {estado === 'pego' && <span class="tr-degrau__ok" aria-hidden="true">✓</span>}
    </li>
  );
}

export default function Trilha() {
  const conta = temConta();
  const [passe, setPasse] = useState<PasseSrv | null>(null);
  const [carregando, setCarregando] = useState(conta);
  const [falhou, setFalhou] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState('');
  const [avisoEntregues, setAvisoEntregues] = useState(0);
  const [festa, setFesta] = useState<{ premios: PremioFx[]; degraus: number; ganho: GanhoGold } | null>(null);

  useEffect(() => {
    if (!conta) return;
    let vivo = true;
    void atualizarCarteira().then((c) => {
      if (!vivo) return;
      setCarregando(false);
      if (c?.passe) setPasse(c.passe); else setFalhou(true);
      const e = c?.passe?.entregues;
      if (e && e.degraus > 0 && avisoEntreguesNovo(e.semana, lerAvisoVisto())) {
        setAvisoEntregues(e.degraus); // mostra nesta visita e não de novo na mesma semana
        marcarAvisoVisto(e.semana);
      }
    });
    return () => { vivo = false; };
  }, [conta]);

  const pegar = async (degrau: number) => {
    const token = lerConta()?.token;
    if (!token || ocupado) return;
    setOcupado(true);
    try {
      const r = await economia.coletarPasse(token, degrau);
      const novo = normalizarPasse(r.passe);
      if (novo) setPasse(novo);
      const premios = premiosDaTrilha(r.entregas ?? []);
      const ganho = reservarGold(premios.find((p) => p.tipo === 'gold')?.qtd ?? 0); // o saldo sobe quando as moedas chegarem
      guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas, inventario: r.inventario });
      if (premios.length) setFesta({ premios, degraus: new Set((r.entregas ?? []).map((e) => e.degrau)).size, ganho });
      setMsg(`${resumoEntregas(r.entregas ?? [], novo?.itemSemana ?? passe?.itemSemana)} Baús, itens e fichas estão na Coleção.`);
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : 'Não deu para pegar agora. Tente de novo daqui a pouco.');
    } finally { setOcupado(false); }
  };

  if (!conta) {
    return (
      <div class="stack tr">
        <h1 class="screen-title">Trilha da semana</h1>
        <Card>
          <p>A trilha guarda Gold, baús, um item raro, fichas de troca e Fragmentos para quem joga durante a semana. Ela fica na sua conta online.</p>
          <Button href="#/online">Criar conta em Jogar online</Button>
        </Card>
      </div>
    );
  }

  const prox = passe ? faltaParaProximo(passe) : null;
  const pct = passe ? Math.round((Math.min(passe.xp, passe.total * passe.xpPorDegrau) / (passe.total * passe.xpPorDegrau)) * 100) : 0;

  return (
    <div class="stack tr">
      <div class="lj-topo">
        <h1 class="screen-title">Trilha da semana</h1>
        <ContadorMoedas semLink />
      </div>
      <div class="sr-only" role="status" aria-live="polite">{msg}</div>
      {msg && <p class="lj-msg" aria-hidden="true">{msg}</p>}
      {festa && <FestaTrilha {...festa} onFechar={() => { chuvaDeMoedas({ de: { x: window.innerWidth / 2, y: window.innerHeight / 2 }, ganho: festa.ganho }); setFesta(null); }} />}

      {carregando && <Skeleton height="160px" radius="var(--r-lg)" label="Carregando a trilha" />}
      {!carregando && falhou && <p class="lj-msg">Não deu para carregar a trilha agora. Confira a internet e abra esta tela de novo.</p>}

      {passe && (
        <>
          <Card tone="accent">
            <div class="tr-resumo">
              <p class="tr-resumo__t"><b>Degrau {passe.degrau} de {passe.total}</b><span>{passe.xp.toLocaleString('pt-BR')} XP nesta semana</span></p>
              <div class="tr-barra" role="progressbar" aria-label="Progresso na trilha" aria-valuemin={0} aria-valuemax={passe.total * passe.xpPorDegrau} aria-valuenow={passe.xp}>
                <span style={{ width: `${pct}%` }} />
              </div>
              <p class="tr-nota">{prox ? `Faltam ${prox.faltam.toLocaleString('pt-BR')} XP para o degrau ${prox.degrau}.` : 'Você chegou ao fim da trilha desta semana. Parabéns!'}</p>
              {passe.paraColetar > 1 && <Button full disabled={ocupado} onClick={() => void pegar(0)}>{ocupado ? 'Pegando…' : `Pegar tudo (${passe.paraColetar})`}</Button>}
            </div>
          </Card>

          {avisoEntregues && <p class="tr-nota">{textoEntregues(avisoEntregues)}</p>}

          <ol class="tr-lista" aria-label="Degraus da trilha">
            {passe.degraus.map((d) => (
              <Degrau key={d.n} d={d} item={passe.itemSemana} ocupado={ocupado} onPegar={() => void pegar(d.n)}
                faltam={Math.max(0, d.n * passe.xpPorDegrau - passe.xp)} />
            ))}
          </ol>

          <Card title="Como a trilha funciona">
            <ul class="tr-como">
              <li><b>Partida online:</b> +{passe.xpEvento.partida} XP, e +{passe.xpEvento.vitoria} XP se você vencer.</li>
              <li><b>Partida contra bot:</b> +{passe.xpEvento.bot} XP, e +{passe.xpEvento.botv} XP se você vencer.</li>
              <li><b>Limite das partidas:</b> até {passe.tetoPartidasDia} XP por dia. Hoje você já fez {passe.xpPartidasHoje} XP jogando.</li>
              <li><b>Missões e baú diário:</b> o XP deles também sobe a trilha, fora desse limite.</li>
              <li><b>Cada degrau:</b> {passe.xpPorDegrau} XP. O mesmo XP sobe o seu nível.</li>
              <li><b>Sem pressa:</b> {textoFim(passe.fimEm)} O que você alcançou e não pegou é entregue sozinho, e a nova trilha traz outro item raro.</li>
              <li><b>Fragmentos:</b> a trilha dá alguns por semana. Eles servem como os comprados na Play e não abrem baús.</li>
            </ul>
          </Card>

          <Card title="Baús por nível">
            <p>Cada nível novo dá um baú: Baú de Madeira; Baú de Prata nos níveis 5, 15, 25...; Baú Real nos níveis 10, 20, 30... Os baús vão para a Coleção.</p>
            {passe.proximoBauNivel && (
              <div class="tr-proximo">
                <BauArte tipo={passe.proximoBauNivel.bau} size={56} />
                <p>Você está no nível {passe.nivel}. No nível {passe.proximoBauNivel.nivel} você ganha um <b>{BAUS[passe.proximoBauNivel.bau].nome}</b>.</p>
              </div>
            )}
            {passe.bausNivel.length > 0 && (
              <p class="tr-nota">Últimos: {passe.bausNivel.slice(0, 3).map((b) => `nível ${b.nivel}, ${BAUS[b.bau].nome}`).join('; ')}.</p>
            )}
            <Button variant="secondary" href="#/colecao">Abrir meus baús</Button>
          </Card>
        </>
      )}
    </div>
  );
}

const FORCA_BAU = { madeira: 1, prata: 1, real: 2, mestre: 4 } as const;

/** Tela de recompensa ao pegar degraus: o melhor baú abre na frente e os prêmios aparecem um a um. */
function FestaTrilha({ premios, degraus, onFechar }: { premios: PremioFx[]; degraus: number; ganho?: GanhoGold; onFechar: () => void }) {
  const bau = melhorBau(premios);
  const temItem = premios.some((p) => p.tipo === 'item');
  const forca = Math.max(bau ? FORCA_BAU[bau] : 0, temItem ? 3 : 0);
  return (
    <RecompensaPalco titulo={degraus > 1 ? `${degraus} degraus pegos!` : 'Degrau pego!'} selo="Trilha da semana"
      detalhe="Baús, itens e fichas já estão na Coleção." bau={bau} icone="trophy" cor={forca >= 3 ? '#f0c14b' : '#b26eff'}
      forca={forca} premios={premios} onFechar={onFechar} />
  );
}
