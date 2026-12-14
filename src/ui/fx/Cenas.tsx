// Cenas das celebrações (todas dentro do Palco). Visual próprio; só transform/opacity nas animações.
import { Icone } from '../icons';
import { PRIORIDADE } from './fila';
import { Palco } from './Palco';

type Estilo = Record<string, string>;

// ---------------------------------------------------------------- subiu de nível

const FAISCAS: [number, number, number][] = [[10, 0.5, 6], [22, 0.9, 4], [35, 0.6, 8], [48, 1.1, 5], [60, 0.7, 6], [72, 1.0, 4], [84, 0.55, 7], [92, 0.95, 5], [16, 1.3, 5], [66, 1.25, 6]];

export interface NivelFxProps {
  nivel: number;
  /** Níveis subidos de uma vez. */
  subiu: number;
  /** O que desbloqueou (omitido se vazio). */
  desbloqueou?: string[];
  onFechar: () => void;
  aoAbrir?: () => void;
}

export function NivelPalco({ nivel, subiu, desbloqueou = [], onFechar, aoAbrir }: NivelFxProps) {
  return (
    <Palco rotulo="Subiu de nível!" onFechar={onFechar} aoAbrir={aoAbrir} som="nivel" classe="fx-nivel">
      <div class="fx-nivel__palco">
        <div class="fx-nivel__luz" aria-hidden="true"><div class="fx-nivel__raios" /></div>
        {FAISCAS.map(([x, d, t], i) => <i key={i} class="fx-fa fx-some" aria-hidden="true" style={{ left: `${x}%`, animationDelay: `${d}s`, width: `${t}px`, height: `${t}px` }} />)}
        <div class="fx-nivel__corpo">
          <span class="fx-rot fx-in" style={{ animationDelay: '.2s' }}>Novo nível</span>
          <span class="fx-nivel__num" aria-hidden="true">{nivel}</span>
          <p class="fx-nivel__t fx-in" style={{ animationDelay: '1s' }}>Você chegou ao nível {nivel}{subiu > 1 ? ` (subiu ${subiu} de uma vez)` : ''}.</p>
          <p class="fx-nivel__s fx-in" style={{ animationDelay: '1.05s' }}>Bom trabalho! Continue no seu ritmo.</p>
          <div class="fx-segs fx-in" style={{ animationDelay: '1.1s' }} role="img" aria-label="Barra de XP cheia">
            {[0, 1, 2, 3, 4].map((i) => <i key={i} class={`fx-seg${i === 4 ? ' fx-seg--ouro' : ''}`} style={{ animationDelay: `${1.2 + i * 0.1}s` }} />)}
          </div>
          {desbloqueou.length > 0 && <p class="fx-nivel__s fx-in" style={{ animationDelay: '1.8s' }}>Desbloqueou: {desbloqueou.join(', ')}</p>}
        </div>
      </div>
    </Palco>
  );
}

// ---------------------------------------------------------------- baú

export type CorBau = 'comum' | 'boa' | 'rara' | 'lendaria' | 'liga';
/** Cor da luz por raridade: comum verde, boa azul, rara roxo, lendária (e liga) dourado. */
export const COR_BAU: Record<CorBau, string> = { comum: '#5fcf73', boa: '#5aa9ff', rara: '#b26eff', lendaria: '#f0c14b', liga: '#f0c14b' };
const ROT_BAU: Record<CorBau, string> = { comum: 'Comum', boa: 'Boa', rara: 'Rara', lendaria: 'Lendária', liga: 'Baú da liga' };

export interface BauFxProps {
  raridade: CorBau;
  moedas: number;
  xp?: number;
  titulo?: string;
  onFechar: () => void;
  aoAbrir?: () => void;
}

export function BauPalco({ raridade, moedas, xp = 0, titulo, onFechar, aoAbrir }: BauFxProps) {
  const cor = COR_BAU[raridade] ?? COR_BAU.comum;
  const nome = titulo ?? (raridade === 'liga' ? 'Baú da liga' : `Baú ${ROT_BAU[raridade].toLowerCase()}`);
  return (
    <Palco rotulo={`${nome} aberto`} onFechar={onFechar} aoAbrir={aoAbrir} som="bau" classe="fx-bau">
      <div class="fx-bau__palco" style={{ '--fx-cor': cor } as Estilo}>
        <div class="fx-bau__raios" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} class="fx-bau__raio" style={{ transform: `rotate(${i * 30}deg)` }} />)}</div>
        <div class="fx-bau__flash fx-some" aria-hidden="true" />
        <div class="fx-bau__bau fx-some" aria-hidden="true"><div class="fx-bau__treme"><i class="fx-bau__tampa" /><i class="fx-bau__caixa" /><i class="fx-bau__trava" /></div></div>
        <div class="fx-bau__carta">
          <span class="fx-rot fx-bau__rar">{ROT_BAU[raridade]}</span>
          <span class="fx-bau__ico" aria-hidden="true"><Icone de="star-fill" size={56} /></span>
          <span class="fx-bau__nome">{nome}</span>
          {moedas > 0 && <span class="fx-bau__val">+{moedas} moedas</span>}
          {xp > 0 && <span class="fx-bau__val">+{xp} XP</span>}
        </div>
      </div>
    </Palco>
  );
}

// ---------------------------------------------------------------- partida encontrada (VS)

export interface Jogador { nome: string; rating?: number }
/** `previsao`: ex. "Vitória +8 · Empate 0 · Derrota −7" (partida valendo rating). */
export interface VsFxProps { voce: Jogador; adversario: Jogador; ritmo?: string; previsao?: string; onFechar: () => void }

export const DURACAO_VS = 2200;

export function VsPalco({ voce, adversario, ritmo, previsao, onFechar }: VsFxProps) {
  return (
    <Palco rotulo={`Partida encontrada: você contra ${adversario.nome}`} onFechar={onFechar} duracao={DURACAO_VS} botao="Pular" som="vs" classe="fx-vs" prioridade={PRIORIDADE.partida}>
      <div class="fx-vs__cena">
        <div class="fx-vs__lado fx-vs__lado--eu">
          <span class="fx-vs__av fx-vs__av--eu" aria-hidden="true"><Icone de="knight" size={40} /></span>
          <span class="fx-vs__info"><b>{voce.nome}</b>{voce.rating ? <small>Rating {voce.rating}</small> : null}</span>
        </div>
        <div class="fx-vs__lado fx-vs__lado--ele">
          <span class="fx-vs__info fx-vs__info--dir"><b>{adversario.nome}</b>{adversario.rating ? <small>Rating {adversario.rating}</small> : null}</span>
          <span class="fx-vs__av fx-vs__av--ele" aria-hidden="true"><Icone de="knight" size={40} /></span>
        </div>
        <span class="fx-vs__vs" aria-hidden="true">VS</span>
        {ritmo && <span class="fx-vs__ritmo fx-in" style={{ animationDelay: '1s' }}>{ritmo}</span>}
        {previsao && <span class="fx-vs__ritmo fx-vs__previsao fx-in" style={{ animationDelay: '1.2s' }}>{previsao}</span>}
      </div>
    </Palco>
  );
}

// ---------------------------------------------------------------- fim da partida (faixa)

export type TipoResultado = 'vitoria' | 'empate' | 'derrota';
const TXT_RES: Record<TipoResultado, string> = { vitoria: 'Vitória', empate: 'Empate', derrota: 'Derrota' };

export interface ResultadoFxProps {
  tipo: TipoResultado;
  /** Ex.: "Xeque-mate". */
  motivo?: string;
  /** Rating antes e depois (se a partida valeu rating). */
  rating?: { de: number; para: number };
  onFechar: () => void;
}

export const DURACAO_RESULTADO = 2500;

/** "Rating 812 → 824 (+12)" ou null. */
export function textoRating(r?: { de: number; para: number }): string | null {
  if (!r || !Number.isFinite(r.de) || !Number.isFinite(r.para)) return null;
  const d = Math.round(r.para - r.de);
  return `Rating ${r.de} → ${r.para} (${d >= 0 ? '+' : ''}${d})`;
}

export function ResultadoPalco({ tipo, motivo, rating, onFechar }: ResultadoFxProps) {
  const sub = [motivo, textoRating(rating)].filter(Boolean).join(' · ');
  return (
    <Palco rotulo={`${TXT_RES[tipo]}${sub ? `. ${sub}` : ''}`} onFechar={onFechar} duracao={DURACAO_RESULTADO} botao="Pular" som={tipo === 'vitoria' ? 'vitoria' : undefined} classe={`fx-res fx-res--${tipo}`} prioridade={PRIORIDADE.partida}>
      <div class="fx-res__faixa">
        <div class="fx-res__fundo" aria-hidden="true" />
        <div class="fx-res__txt">
          <span class="fx-res__t">{TXT_RES[tipo]}</span>
          {sub && <span class="fx-res__s fx-in" style={{ animationDelay: '.6s' }}>{sub}</span>}
        </div>
      </div>
    </Palco>
  );
}

// ---------------------------------------------------------------- promoção de liga

const ICONE_LIGA = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];

export interface PromocaoFxProps {
  /** Índice da nova divisão (DIVISOES). */
  div: number;
  nome: string;
  /** "7º de 30 · baú da liga liberado" */
  detalhe?: string;
  onFechar: () => void;
  aoAbrir?: () => void;
}

export function PromocaoPalco({ div, nome, detalhe, onFechar, aoAbrir }: PromocaoFxProps) {
  return (
    <Palco rotulo={`Promovido para a liga ${nome}`} onFechar={onFechar} aoAbrir={aoAbrir} som="promocao" classe="fx-promo">
      <div class="fx-promo__luz" aria-hidden="true"><div class="fx-promo__raios" /></div>
      <div class="fx-promo__corpo">
        <div class="fx-promo__escudo" aria-hidden="true">
          <Icone de={ICONE_LIGA[div] ?? 'shield'} size={72} />
          <span class="fx-promo__holo fx-some" />
        </div>
        <span class="fx-rot fx-promo__rot fx-in" style={{ animationDelay: '.6s' }}>Promovido</span>
        <span class="fx-promo__nome fx-in" style={{ animationDelay: '.8s' }}>Liga {nome}</span>
        {detalhe && <span class="fx-promo__det fx-in" style={{ animationDelay: '1s' }}>{detalhe}</span>}
      </div>
    </Palco>
  );
}
