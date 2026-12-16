// Prévia dos itens com a mesma arte usada no app, em molduras próprias para cada categoria.
import { boardCss } from '../../ui/boards';
import { FUNDOS } from '../../ui/fundos';
import { acessorioPorId } from '../../platform/acessorios';
import { MascotPreview } from '../../ui/MascotPreview';
import type { Skin } from '../../../server/src/economia/skins';

const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';

export default function Amostra({ s, size = 84 }: { s: Skin; size?: number }) {
  if (s.tipo === 'tabuleiro') {
    return (
      <span
        class="cl-amostra cl-amostra--tabuleiro"
        aria-hidden="true"
        style={{ width: size, height: size, backgroundImage: boardCss(s.ref) ?? undefined }}
      >
        <i />
      </span>
    );
  }

  if (s.tipo === 'fundo') {
    const f = FUNDOS.find((x) => x.id === s.ref);
    return (
      <span
        class="cl-amostra cl-amostra--fundo"
        aria-hidden="true"
        style={{
          width: size,
          height: size * 1.16,
          backgroundImage: f ? `url("data:image/svg+xml,${encodeURIComponent(f.svg())}")` : undefined,
        }}
      />
    );
  }

  if (s.tipo === 'pecas') {
    return (
      <span class="cl-amostra cl-amostra--pecas" aria-hidden="true" style={{ width: size, height: size }}>
        {['wK', 'wQ', 'bN', 'bP'].map((p) => (
          <span key={p}>
            <img src={`${base}pieces/${s.ref}/${p}.svg`} alt="" loading="lazy" decoding="async" />
          </span>
        ))}
      </span>
    );
  }

  const a = acessorioPorId(s.ref);
  return (
    <span class="cl-amostra cl-amostra--hans" aria-hidden="true" style={{ width: size, height: size }}>
      {a && <MascotPreview size={size - 8} acessorios={{ [a.slot]: a.id }} />}
    </span>
  );
}

[executed on device: Mateus-Pedro (35582f1b-200c-4dc9-aaee-1ba0f976d1da)]