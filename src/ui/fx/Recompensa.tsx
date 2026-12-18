// Tela de recompensa (baú do dia, baú da liga, missão, Trilha): mostra que o esforço valeu.
// Com baú: ele cai e quica, treme cada vez mais forte acendendo na cor da raridade, estoura (clarão, tampa voando,
// faíscas, onda) e os prêmios saltam um por um, com os números contando. Sem baú (missão): a medalha estoura e os
// prêmios saltam. Tocar no palco antes do fim adianta para o fim; depois, fecha. Animação e sons próprios.
// Com "menos animação" (configuração ou sistema), aparece direto o estado final.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { TipoBau } from '../../../server/src/economia/skins';
import BauArte from '../../screens/colecao/BauArte';
import { somBauAbre, somBauToque, somMoedas } from '../../platform/sound';
import { Contador } from '../Contador';
import { Icone } from '../icons';
import { efeitosPermitidos } from '../motion';
import { Palco } from './Palco';
import { tempos, type PremioFx } from './recompensa';

type Fase = 'cai' | 'carga' | 'estouro' | 'premios';
const RARIDADE_SOM = ['comum', 'raro', 'epico', 'mitico', 'lendario'] as const;
const ICONE: Record<PremioFx['tipo'], string> = { gold: 'star-fill', xp: 'bolt', fragmentos: 'diamond', bau: 'gift', item: 'gift', ficha: 'handshake' };

export interface RecompensaFxProps {
  /** "Baú comum", "Missão concluída", "Trilha da semana". */
  titulo: string;
  /** Selo acima do título ("Comum", "Rara", "Missão do dia"). */
  selo?: string;
  /** Linha abaixo do título (o nome da missão, por exemplo). */
  detalhe?: string;
  /** Baú a desenhar. Sem baú, a cena começa direto no estouro com uma medalha. */
  bau?: TipoBau;
  /** Cor do brilho (raridade). */
  cor?: string;
  /** 0 a 4: quanto mais, mais treme, mais faíscas e som mais longo. */
  forca?: number;
  premios: PremioFx[];
  /** Ícone da medalha quando não há baú. */
  icone?: string;
  /** Carimbo que bate por cima da medalha no estouro ("VENDIDO"). */
  carimbo?: string;
  onFechar: () => void;
  aoAbrir?: () => void;
}

function Faiscas({ n }: { n: number }) {
  return (
    <span class="fx-rc__faiscas" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ '--a': `${(360 / n) * i + (i % 2) * 9}deg`, '--d': `${120 + (i % 3) * 40}px`, '--t': `${(i % 4) * 0.05}s` }} />
      ))}
    </span>
  );
}

function Premio({ p, i }: { p: PremioFx; i: number }) {
  const [valor, setValor] = useState(0);
  useEffect(() => { const t = setTimeout(() => setValor(p.qtd ?? 0), 80); return () => clearTimeout(t); }, [p.qtd]);
  const conta = p.qtd !== undefined && (p.tipo === 'gold' || p.tipo === 'xp' || p.tipo === 'fragmentos' || p.qtd > 1);
  return (
    <li class={`fx-rc__premio fx-rc__premio--${p.tipo}`} style={{ '--i': i, ...(p.cor ? { '--rc-item': p.cor } : {}) }}>
      <span class="fx-rc__ico" aria-hidden="true">
        {p.tipo === 'bau' && p.bau ? <BauArte tipo={p.bau} size={46} /> : <Icone de={ICONE[p.tipo]} size={30} />}
      </span>
      {conta && <b class="fx-rc__num">+<Contador valor={valor} /></b>}
      <span class="fx-rc__txt">{p.texto}</span>
      {p.nota && <small class="fx-rc__nota">{p.nota}</small>}
    </li>
  );
}

/** Texto para leitor de tela: "Baú comum: 30 Gold e 20 XP". */
function textoLeitor(titulo: string, ps: PremioFx[]): string {
  const l = ps.map((p) => (p.qtd !== undefined && p.tipo !== 'item' ? `${p.qtd.toLocaleString('pt-BR')} ${p.texto}` : p.texto));
  return l.length ? `${titulo}: ${l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l[0]}` : titulo;
}

export function RecompensaPalco(p: RecompensaFxProps) {
  return (
    <Palco rotulo={textoLeitor(p.titulo, p.premios)} onFechar={p.onFechar} aoAbrir={p.aoAbrir} classe="fx-rc">
      <CenaRecompensa {...p} />
    </Palco>
  );
}

function CenaRecompensa({ titulo, selo, detalhe, bau, cor = '#f0c14b', forca = 0, premios, icone = 'trophy', carimbo }: RecompensaFxProps) {
  const anima = useRef(efeitosPermitidos()).current;
  const t = tempos(forca, !!bau);
  const [fase, setFase] = useState<Fase>(!anima ? 'premios' : bau ? 'cai' : 'estouro');
  const [vistos, setVistos] = useState(anima ? 0 : premios.length);
  const timers = useRef<number[]>([]);
  const limpar = () => { timers.current.forEach((x) => clearTimeout(x)); timers.current = []; };
  const depois = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)); };
  const somEstouro = () => somBauAbre(RARIDADE_SOM[Math.max(0, Math.min(4, forca))]);
  const somPremio = (x: PremioFx) => (x.tipo === 'gold' ? somMoedas(4) : somBauToque(0.5));

  useEffect(() => {
    if (!anima) { somEstouro(); return limpar; }
    if (bau) {
      depois(t.cai, () => setFase('carga'));
      [0, 0.45, 0.8].forEach((q, i) => depois(t.cai + t.carga * q, () => somBauToque(i + 1)));
      depois(t.cai + t.carga, () => { setFase('estouro'); somEstouro(); });
    } else somEstouro();
    depois(t.inicioPremios, () => setFase('premios'));
    premios.forEach((x, i) => depois(t.inicioPremios + 150 + i * t.porPremio, () => { setVistos(i + 1); somPremio(x); }));
    return limpar;
  }, []);

  const acabou = fase === 'premios' && vistos >= premios.length;
  const adiantar = (e: MouseEvent) => {
    if (acabou) return; // deixa o toque fechar o Palco
    e.stopPropagation();
    limpar();
    if (fase !== 'premios') somEstouro();
    setFase('premios');
    setVistos(premios.length);
  };

  return (
    <div class={`fx-rc__palco fx-rc--${fase}`} style={{ '--fx-cor': cor, '--rc-carga': `${t.carga}ms` }} onClick={adiantar}>
      <span class="fx-rc__luz" aria-hidden="true"><span class="fx-rc__raios" /></span>
      {fase === 'estouro' && <span class="fx-rc__clarao" aria-hidden="true" />}
      {fase === 'estouro' && <span class="fx-rc__onda" aria-hidden="true" />}
      {fase === 'estouro' && <Faiscas n={14 + forca * 6} />}
      <span class="fx-rc__centro" aria-hidden="true">
        {bau ? <span class="fx-rc__bau"><BauArte tipo={bau} size={fase === 'premios' ? 112 : 180} /></span>
          : <span class="fx-rc__medalha"><Icone de={icone} size={64} /></span>}
        {carimbo && fase !== 'carga' && <span class="fx-rc__carimbo">{carimbo}</span>}
      </span>
      <div class="fx-rc__corpo">
        {selo && <span class="fx-rot fx-rc__selo">{selo}</span>}
        <span class="fx-rc__titulo">{titulo}</span>
        {detalhe && <span class="fx-rc__detalhe">{detalhe}</span>}
        <ul class="fx-rc__premios" data-n={premios.length}>
          {premios.slice(0, vistos).map((x, i) => <Premio key={i} p={x} i={i} />)}
        </ul>
      </div>
    </div>
  );
}
