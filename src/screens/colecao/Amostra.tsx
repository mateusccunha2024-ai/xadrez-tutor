// Prévia de um item dos baús, desenhada com a mesma arte usada no app.
import { Mascot } from '../../ui';
import { boardCss } from '../../ui/boards';
import { FUNDOS } from '../../ui/fundos';
import { acessorioPorId } from '../../platform/acessorios';
import type { Skin } from '../../../server/src/economia/skins';

const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';

export default function Amostra({ s, size = 72 }: { s: Skin; size?: number }) {
  const caixa = { width: size, height: size };
  if (s.tipo === 'tabuleiro') return <span class="cl-amostra" aria-hidden="true" style={{ ...caixa, backgroundImage: boardCss(s.ref) ?? undefined }} />;
  if (s.tipo === 'fundo') {
    const f = FUNDOS.find((x) => x.id === s.ref);
    return <span class="cl-amostra" aria-hidden="true" style={{ ...caixa, backgroundImage: f && `url("data:image/svg+xml,${encodeURIComponent(f.svg())}")` }} />;
  }
  if (s.tipo === 'pecas') {
    return (
      <span class="cl-amostra cl-amostra--pecas" aria-hidden="true" style={caixa}>
        {['wK', 'wN', 'bQ', 'bN'].map((p) => <img key={p} src={`${base}pieces/${s.ref}/${p}.svg`} alt="" loading="lazy" />)}
      </span>
    );
  }
  const a = acessorioPorId(s.ref);
  return <span class="cl-amostra cl-amostra--hans" aria-hidden="true" style={caixa}>{a && <Mascot size={size - 8} acessorios={{ [a.slot]: a.id }} decorative />}</span>;
}
