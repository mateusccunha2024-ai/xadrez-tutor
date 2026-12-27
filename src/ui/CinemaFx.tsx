// Cinema do tabuleiro: luz, partículas e câmera para cada lance (lógica em cinema.ts, visual em cinema.css).
// Só transform/opacity; nada recebe toque (pointer-events: none); some sozinho ao fim da cena.
// CinemaFx fica dentro da câmera (.board__cam); CinemaMoldura fica fora, parada.
// Sem animação (setting ou "reduzir movimento"), o Board nem monta este componente.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { DURACAO_CENA, enquadrar, gerarEstilhacos, gerarFaiscas, gerarPoeira, intensidadeEmissao, rotuloCena, sementeCena, vibracao, type Cena } from './cinema';
import { origemNaCasa, squarePos } from './board-logic';
import { geradorAleatorio, limiteParticulas } from './motion';
import './cinema.css';

export interface CinemaFxProps {
  cena: Cena;
  /** Contador do evento: diferencia repetições da mesma jogada na mesma sessão. */
  sequencia?: number;
  orientation: 'white' | 'black';
  /** Elemento que recebe as classes de câmera (.board) e onde estão as peças. */
  palco: HTMLElement | null;
  onFim: () => void;
  /** Chamado ao montar e ao desmontar: a câmera mexe no tamanho aparente do tabuleiro (cache de medidas do chessground). */
  onMedidas?: () => void;
}

const centro = (sq: string, o: 'white' | 'black') => { const p = squarePos(sq, o); return { x: p.left + 6.25, y: p.top + 6.25 }; };

/** Peça do chessground numa casa (o chessground guarda a casa em `cgKey`). */
function pecaEm(palco: HTMLElement, sq: string): HTMLElement | undefined {
  return [...palco.querySelectorAll('piece')].find((p) => (p as unknown as { cgKey?: string }).cgKey === sq) as HTMLElement | undefined;
}

/** Rastro de luz entre duas casas (linhas de velocidade). */
export function Rastro({ de, para, o, tom }: { de: string; para: string; o: 'white' | 'black'; tom: 'luz' | 'xeque' | 'mira' }) {
  const a = centro(de, o);
  const b = centro(para, o);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const comp = Math.hypot(dx, dy);
  if (comp < 1) return null;
  const ang = Math.atan2(dy, dx) * 180 / Math.PI;
  return <i class={`cine-rastro cine-rastro--${tom}`} style={{ left: `${a.x}%`, top: `${a.y}%`, width: `${comp}%`, transform: `rotate(${ang}deg)` }} />;
}

export function CinemaFx({ cena, sequencia = 0, orientation: o, palco, onFim, onMedidas }: CinemaFxProps) {
  const dur = DURACAO_CENA[cena.tipo];
  const alvo = centro(cena.para, o);
  const rei = cena.rei ? centro(cena.rei, o) : null;
  const seed = sementeCena(cena, sequencia);
  const emissao = intensidadeEmissao(cena);
  const estilhacos = useMemo(() => (cena.captura && !cena.promocao ? gerarEstilhacos(limiteParticulas(cena.tipo === 'captura' ? 16 : 10), geradorAleatorio(seed ^ 0x9e3779b9)) : []), [cena, seed]);
  const fios = useMemo(() => (cena.promocao ? gerarEstilhacos(limiteParticulas(16), geradorAleatorio(seed ^ 0x85ebca6b)) : []), [cena, seed]);
  const faiscas = useMemo(() => (cena.promocao ? gerarFaiscas(limiteParticulas(14), geradorAleatorio(seed ^ 0xc2b2ae35)) : []), [cena, seed]);
  // a poeira só começa depois de 300 ms: monta depois, para não pesar no quadro do lance
  const [comPoeira, setComPoeira] = useState(false);
  useEffect(() => { if (cena.tipo !== 'mate') return; const t = setTimeout(() => setComPoeira(true), 250); return () => clearTimeout(t); }, [cena]);
  const poeira = useMemo(() => (comPoeira ? gerarPoeira(limiteParticulas(14), geradorAleatorio(seed ^ 0x27d4eb2d)) : []), [comPoeira, seed]);
  const rotulo = rotuloCena(cena);

  useEffect(() => {
    if (!palco) return;
    onMedidas?.();
    // câmera: classe no .board, com o ponto de foco em variáveis CSS
    const foco = cena.tipo === 'mate' && rei ? rei : alvo;
    palco.style.setProperty('--cine-x', `${foco.x}%`);
    palco.style.setProperty('--cine-y', `${foco.y}%`);
    const q = enquadrar(foco.x, foco.y, 1.15); // zoom de entrada; o "segurar" (1.18) só aproxima mais, sem mostrar fundo
    palco.style.setProperty('--cine-tx', `${q.tx}%`);
    palco.style.setProperty('--cine-ty', `${q.ty}%`);
    const cam = cena.tipo === 'mate' ? 'cine--mate' : cena.captura ? 'cine--impacto' : cena.tipo === 'xeque' ? 'cine--xeque' : '';
    // só força o reinício (layout síncrono) se a mesma câmera ainda estiver ligada; senão basta pôr a classe
    if (cam) { if (palco.classList.contains(cam)) { palco.classList.remove(cam); void palco.offsetWidth; } palco.classList.add(cam); }

    // peças atuando: rei mateado tomba, rei vencedor brilha, peça promovida acende
    const marcadas: [HTMLElement, string][] = [];
    const marcar = (sq: string | undefined, cls: string, oy = 50) => { if (!sq) return; const p = pecaEm(palco, sq); if (p) { p.style.transformOrigin = origemNaCasa(sq, o, 50, oy); p.classList.add(cls); marcadas.push([p, cls]); } };
    const tMarca = setTimeout(() => {
      if (cena.tipo === 'mate') { marcar(cena.rei, 'cine-tomba', 88); marcar(cena.reiVencedor, 'cine-coroa'); }
      if (cena.promocao) marcar(cena.para, 'cine-acende');
    }, 240); // depois do chessground pousar a peça

    const v = vibracao(cena.tipo);
    if (v.length && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') { try { navigator.vibrate(v); } catch { /* sem vibração */ } }

    const t = setTimeout(onFim, dur);
    return () => {
      clearTimeout(t);
      clearTimeout(tMarca);
      if (cam) palco.classList.remove(cam);
      onMedidas?.();
      // o rei tombado fica tombado até a posição mudar (o Board limpa); as outras marcas saem
      for (const [p, cls] of marcadas) if (cls !== 'cine-tomba') { p.classList.remove(cls); p.style.transformOrigin = ''; }
    };
  }, [cena]);

  const pos = (p: { x: number; y: number }) => ({ left: `${p.x}%`, top: `${p.y}%` });

  return (
    <div class={`cine cine--${cena.tipo}`} style={{ '--cine-emissao': String(emissao) } as Record<string, string>} aria-hidden="true">
      {cena.tipo === 'lance' && <Rastro de={cena.de} para={cena.para} o={o} tom="luz" />}
      {(cena.tipo === 'xeque' || cena.tipo === 'mate') && cena.rei && <Rastro de={cena.para} para={cena.rei} o={o} tom="xeque" />}
      {cena.captura && (
        <span class="cine-ponto" style={pos(alvo)}>
          <i class="cine-flash" />
          <i class="cine-anel" />
          <i class="cine-anel cine-anel--2" />
          {estilhacos.map((e, i) => (
            <i key={i} class={`cine-caco cine-caco--${cena.corCapturada ?? 'b'}`} style={{ '--ang': `${e.ang}deg`, '--dist': `${e.dist}%`, '--tam': `${e.tam * 3}%`, animationDelay: `${e.atraso}ms` } as Record<string, string>} />
          ))}
        </span>
      )}
      {(cena.tipo === 'xeque' || cena.tipo === 'mate') && rei && (
        <span class="cine-ponto" style={pos(rei)}>
          <i class="cine-pulso" />
          <i class="cine-pulso cine-pulso--2" />
        </span>
      )}
      {cena.promocao && (
        <>
          <i class="cine-feixe" style={{ left: `${alvo.x - 6.25}%` }} />
          <span class="cine-ponto" style={pos(alvo)}>
            {fios.map((e, i) => <i key={i} class="cine-caco cine-caco--junta" style={{ '--ang': `${e.ang}deg`, '--dist': `${e.dist * 1.4}%`, '--tam': `${e.tam * 3}%`, animationDelay: `${e.atraso}ms` } as Record<string, string>} />)}
            <i class="cine-nucleo" />
            {faiscas.map((f, i) => (
              <i key={i} class="cine-faisca" style={{ '--x': `${f.x - 50}%`, '--sobe': `-${f.sobe}%`, '--tam': `${f.tam}%`, animationDelay: `${f.atraso}ms` } as Record<string, string>} />
            ))}
          </span>
        </>
      )}
      {cena.tipo === 'mate' && rei && <i class="cine-foco" style={{ '--fx': `${rei.x}%`, '--fy': `${rei.y}%` } as Record<string, string>} />}
      {cena.tipo === 'mate' && rei && (
        <span class="cine-ponto" style={pos(rei)}>
          {[0, 1, 2].map((i) => <i key={i} class="cine-onda" style={{ animationDelay: `${250 + i * 280}ms` }} />)}
        </span>
      )}
      {poeira.map((p, i) => <i key={i} class="cine-poeira" style={{ left: `${p.x}%`, top: `${p.y}%`, '--dx': `${p.dx}%`, '--dy': `${p.dy}%`, animationDelay: `${Math.max(0, p.atraso - 250)}ms` } as Record<string, string>} />)}
      {(cena.tipo !== 'lance' || cena.roque) && cena.tipo !== 'mate' && (
        <span class="cine-ponto" style={pos(alvo)}><i class="cine-orbita" /></span>
      )}
      {rotulo && (
        <span class="cine-ponto" style={pos(cena.tipo === 'xeque' && rei ? rei : alvo)}>
          <b class={`cine-rotulo${(cena.tipo === 'xeque' && rei ? rei : alvo).x > 55 ? ' cine-rotulo--esq' : ''}${cena.tipo === 'xeque' ? ' cine-rotulo--xeque' : ''}`}>{rotulo}</b>
        </span>
      )}
    </div>
  );
}

/** Moldura da cena: fica parada enquanto a câmera se move (fora do .board__cam). */
export function CinemaMoldura({ cena }: { cena: Cena }) {
  if (cena.tipo !== 'xeque' && cena.tipo !== 'mate') return null;
  return (
    <div class={`cine cine-moldura cine--${cena.tipo}`} aria-hidden="true">
      {cena.tipo === 'xeque' && <i class="cine-vinheta" />}
      {cena.tipo === 'mate' && (
        <>
          <i class="cine-barra cine-barra--cima" />
          <i class="cine-barra cine-barra--baixo" />
          <b class="cine-titulo">Xeque-mate<small>fim de partida</small></b>
        </>
      )}
    </div>
  );
}

/** Puzzle resolvido: fios chegam de fora, se juntam no centro e viram um ✓ (por cima do tabuleiro). */
export function ResolvidoFx({ seed = 1 }: { seed?: number }) {
  const fios = useMemo(() => gerarEstilhacos(limiteParticulas(18), geradorAleatorio(seed ^ 0x165667b1)), [seed]);
  // some do DOM ao terminar (a tela pode ficar parada no "resolvido" por muito tempo)
  const [vivo, setVivo] = useState(true);
  useEffect(() => { const t = setTimeout(() => setVivo(false), 2300); return () => clearTimeout(t); }, []);
  if (!vivo) return null;
  return (
    <div class="cine cine-resolvido" style={{ '--cine-emissao': '0.9' }} aria-hidden="true">
      <span class="cine-ponto" style={{ left: '50%', top: '50%' }}>
        {fios.map((e, i) => <i key={i} class="cine-caco cine-caco--junta" style={{ '--ang': `${e.ang}deg`, '--dist': `${e.dist * 2.4}%`, '--tam': `${e.tam * 4}%`, animationDelay: `${e.atraso}ms` } as Record<string, string>} />)}
        <i class="cine-nucleo" />
        <i class="cine-ok"><b class="cine-ok__a" /><b class="cine-ok__b" /></i>
      </span>
    </div>
  );
}
