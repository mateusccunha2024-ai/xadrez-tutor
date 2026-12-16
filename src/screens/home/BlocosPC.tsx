// Início no computador: os três jeitos de jogar e os atalhos de estudo, em cartões.
import { useState } from 'preact/hooks';
import { Icone } from '../../ui';
import './inicio-pc.css';

const RITMOS = [['10+0', '10 min'], ['3+2', '3 min'], ['1+0', '1 min']] as const;

export function JogarPC() {
  const [ritmo, setRitmo] = useState<string>('10+0');
  return (
    <section class="hp-jogar" aria-label="Jogar">
      <div class="card hp-card hp-card--forte">
        <h2 class="hp-h"><Icone de="globe" size={20} /> Jogar online</h2>
        <p class="hp-s">Contra pessoas de verdade, com relógio.</p>
        <div class="hp-ritmos" role="radiogroup" aria-label="Ritmo">
          {RITMOS.map(([v, n]) => <button key={v} type="button" role="radio" aria-checked={ritmo === v} onClick={() => setRitmo(v)}>{n}</button>)}
        </div>
        <a class="hp-btn" href={`#/online?ritmo=${encodeURIComponent(ritmo)}`}>Começar partida</a>
        <a class="hp-link" href="#/online">Todos os ritmos</a>
      </div>
      <div class="card hp-card">
        <h2 class="hp-h"><Icone de="bot" size={20} /> Jogar contra bot</h2>
        <p class="hp-s">Personagens do iniciante ao impossível, ou o computador por nível.</p>
        <a class="hp-btn hp-btn--2" href="#/bots">Escolher um bot</a>
        <a class="hp-link" href="#/play">Jogar contra o computador</a>
      </div>
      <div class="card hp-card">
        <h2 class="hp-h"><Icone de="handshake" size={20} /> Desafiar amigo</h2>
        <p class="hp-s">À distância, com convite, ou os dois no mesmo aparelho.</p>
        <a class="hp-btn hp-btn--2" href="#/amigos">Chamar um amigo</a>
        <a class="hp-link" href="#/play?opp=amigo">Jogar no mesmo aparelho</a>
      </div>
    </section>
  );
}

export function AtalhosPC() {
  return (
    <>
      <a class="card hp-card hp-atalho" href="#/train?aba=escola">
        <span class="hp-atalho__ico" aria-hidden="true"><Icone de="graduation" size={24} /></span>
        <span class="hp-h">Escola</span>
        <span class="hp-s">Lições em faixas, do primeiro lance ao exame.</span>
      </a>
      <a class="card hp-card hp-atalho" href="#/aberturas">
        <span class="hp-atalho__ico" aria-hidden="true"><Icone de="book" size={24} /></span>
        <span class="hp-h">Aberturas</span>
        <span class="hp-s">Aprenda os primeiros lances e as ideias por trás deles.</span>
      </a>
      <a class="card hp-card hp-atalho" href="#/train">
        <span class="hp-atalho__ico" aria-hidden="true"><Icone de="target" size={24} /></span>
        <span class="hp-h">Treinamento</span>
        <span class="hp-s">Puzzles por tema, finais e revisão dos seus erros.</span>
      </a>
    </>
  );
}
