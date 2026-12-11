// Álbum de cartas e baú de estudo (Fases P5 e P6). Coleção sem dinheiro: as cartas vêm de estudar.
import { useState } from 'preact/hooks';
import { LICOES, TRILHAS } from '../../content/escola';
import { CARTAS_MESTRE } from '../../content/cartasMestre';
import { CHANCES, RARIDADE_NOME, abrirBau, bauDisponivel, cartasDeAbertura, lerAlbum, type CartaMestre, type Raridade } from '../../progress/album';
import { diaDe, lerAula } from '../../progress/aulaHoje';
import { Button, Icone } from '../../ui';
import { loadEscola } from './escola';
import { kv } from './logic';
import './album.css';
import { contarEvento } from '../../platform/metricas';

const ABERTURAS = cartasDeAbertura(LICOES);

export default function EscolaAlbum() {
  const [album, setAlbum] = useState(() => lerAlbum(kv()));
  const [nova, setNova] = useState<CartaMestre | null | undefined>(undefined);
  const prog = loadEscola(kv());
  const hoje = new Date();
  const dia = diaDe(hoje);
  const fechada = lerAula(kv(), hoje).comemorou;
  const pode = bauDisponivel(album, dia, fechada);
  const abrir = () => { const r = abrirBau(kv(), CARTAS_MESTRE, dia, fechada); if (r) { setAlbum(r.estado); setNova(r.carta); contarEvento('bau'); } };
  const abertas = ABERTURAS.filter((c) => (prog[c.licaoId] ?? 0) > 0).length;

  return (
    <div class="album">
      <section class="card album__bau" aria-labelledby="al-bau">
        <h2 id="al-bau" class="hub-sec__h"><Icone de="gift" size={20} class="ico-inline" /> Baú de estudo</h2>
        {nova !== undefined ? (
          nova ? <Carta c={nova} nova /> : <p role="status">Você já tem todas as cartas de mestre. Coleção completa!</p>
        ) : pode ? (
          <><p>Você fechou a aula de hoje. Abra o baú e ganhe uma carta de mestre que ainda não tem.</p><Button onClick={abrir}>Abrir o baú</Button></>
        ) : (
          <p class="muted">{album.ultimoBau === dia ? 'O baú de hoje já foi aberto. Amanhã tem outro, se você fechar a aula do dia.' : 'Feche a aula de hoje no Início para abrir o baú.'}</p>
        )}
        <p class="album__chances muted">Chances do baú: {(Object.keys(CHANCES) as Raridade[]).map((r) => `${RARIDADE_NOME[r]} ${CHANCES[r]}%`).join(' · ')}. Sem compra e sem moedas: só estudando.</p>
      </section>

      <section aria-labelledby="al-mestre">
        <h2 id="al-mestre" class="hub-sec__h">Cartas de mestre · {album.mestre.length}/{CARTAS_MESTRE.length}</h2>
        <ul class="album__grid">
          {CARTAS_MESTRE.map((c) => <li key={c.id}>{album.mestre.includes(c.id) ? <Carta c={c} /> : <Fechada raridade={c.raridade} />}</li>)}
        </ul>
      </section>

      <section aria-labelledby="al-ab">
        <h2 id="al-ab" class="hub-sec__h">Cartas de abertura · {abertas}/{ABERTURAS.length}</h2>
        <p class="hub-sec__sub">Cada lição de abertura, gambito ou armadilha concluída na Biblioteca vira uma carta.</p>
        <ul class="album__grid album__grid--mini">
          {ABERTURAS.map((c) => {
            const tem = (prog[c.licaoId] ?? 0) > 0;
            return (
              <li key={c.id}>
                <div class={`carta carta--${c.raridade}${tem ? '' : ' carta--fechada'}`} aria-label={tem ? `${c.titulo}, ${RARIDADE_NOME[c.raridade]}` : `Carta ainda fechada, ${RARIDADE_NOME[c.raridade]}`}>
                  <span class="carta__rar">{RARIDADE_NOME[c.raridade]}</span>
                  <strong>{tem ? c.titulo : '?'}</strong>
                  <small>{TRILHAS.find((t) => t.id === c.trilha)?.nome}</small>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Carta({ c, nova }: { c: CartaMestre; nova?: boolean }) {
  return (
    <div class={`carta carta--${c.raridade}${nova ? ' carta--nova' : ''}`} role={nova ? 'status' : undefined}>
      <span class="carta__rar">{nova ? 'Nova! · ' : ''}{RARIDADE_NOME[c.raridade]}</span>
      <strong>{c.titulo}</strong>
      <p>{c.texto}</p>
    </div>
  );
}

const Fechada = ({ raridade }: { raridade: Raridade }) => (
  <div class={`carta carta--${raridade} carta--fechada`} aria-label={`Carta de mestre ainda fechada, ${RARIDADE_NOME[raridade]}`}>
    <span class="carta__rar">{RARIDADE_NOME[raridade]}</span>
    <strong>?</strong>
  </div>
);
