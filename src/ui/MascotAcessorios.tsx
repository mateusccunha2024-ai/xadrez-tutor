import type { Equipados } from '../platform/acessorios';

/** Desenhos originais em SVG (caixa 256x256, a mesma do mascote). */
export function Peca({ id }: { id: string }) {
  switch (id) {
    case 'fita':
      return (<g><path d="M100 80 Q122 70 146 76" stroke="#e03a3a" stroke-width="8" fill="none" stroke-linecap="round" /><path d="M146 76 l14 -8 m-14 8 l12 10" stroke="#e03a3a" stroke-width="6" stroke-linecap="round" /></g>);
    case 'cartola':
      return (<g transform="rotate(-8 122 62)"><rect x="100" y="22" width="44" height="42" rx="4" fill="#23232b" /><rect x="100" y="48" width="44" height="9" fill="#c0392b" /><ellipse cx="122" cy="64" rx="36" ry="7" fill="#23232b" /></g>);
    case 'capelo':
      return (<g transform="rotate(-6 125 60)"><path d="M103 62 v16 q22 10 44 0 v-16 z" fill="#2c3e73" /><polygon points="84,58 125,42 168,58 125,74" fill="#33447f" stroke="#1d2a55" stroke-width="2" /><path d="M125 58 L158 66 v22" stroke="#f1c40f" stroke-width="3" fill="none" /><circle cx="158" cy="90" r="4" fill="#f1c40f" /></g>);
    case 'coroa':
      return (<g transform="rotate(-6 124 58)"><polygon points="98,72 102,42 114,58 124,36 134,58 146,42 150,72" fill="#f5c542" stroke="#b8860b" stroke-width="2" /><circle cx="102" cy="42" r="3.5" fill="#e74c3c" /><circle cx="124" cy="36" r="3.5" fill="#3498db" /><circle cx="146" cy="42" r="3.5" fill="#e74c3c" /></g>);
    case 'oculos-sol':
      return (<g><rect x="86" y="91" width="30" height="20" rx="8" fill="#14141a" stroke="#000" stroke-width="2" /><rect x="118" y="88" width="30" height="20" rx="8" fill="#14141a" stroke="#000" stroke-width="2" /><path d="M116 98 h2 M148 96 l14 -4" stroke="#000" stroke-width="3" fill="none" stroke-linecap="round" /><path d="M92 97 l8 -3 M124 94 l8 -3" stroke="#6b6b80" stroke-width="2" stroke-linecap="round" /></g>);
    case 'cachecol':
      return (<g><path d="M92 158 Q130 176 176 156" stroke="#d33" stroke-width="18" fill="none" stroke-linecap="round" /><path d="M110 164 l4 -10 M128 168 l4 -10 M146 168 l4 -10 M164 162 l4 -10" stroke="#fff" stroke-width="4" stroke-linecap="round" /><path d="M150 168 l8 34" stroke="#d33" stroke-width="14" stroke-linecap="round" /><path d="M152 182 l6 -2 M155 192 l6 -2" stroke="#fff" stroke-width="3" /></g>);
    case 'borboleta':
      return (<g><polygon points="126,166 100,152 100,180" fill="#2a6fdb" /><polygon points="126,166 152,152 152,180" fill="#2a6fdb" /><circle cx="126" cy="166" r="7" fill="#1b4fa3" /></g>);
    case 'faixa':
      return (<g><path d="M84 150 L180 192" stroke="#f5c542" stroke-width="16" stroke-linecap="round" /><path d="M84 150 L180 192" stroke="#c0392b" stroke-width="4" stroke-linecap="round" /></g>);
    case 'gorro':
      return (<g transform="rotate(-5 122 62)"><path d="M92 76 Q96 36 122 34 Q148 36 152 76 z" fill="#2f7d5b" /><rect x="90" y="68" width="64" height="12" rx="6" fill="#256249" /><circle cx="122" cy="32" r="7" fill="#f1f1f1" /></g>);
    case 'monoculo':
      return (<g><circle cx="132" cy="99" r="13" fill="none" stroke="#b8860b" stroke-width="3" /><path d="M141 108 q10 18 4 40" stroke="#b8860b" stroke-width="2" fill="none" stroke-linecap="round" /></g>);
    case 'capa':
      return (<g><path d="M86 154 Q126 176 170 154 L184 232 Q128 214 72 232 z" fill="#8e1b2e" /><circle cx="126" cy="164" r="6" fill="#f5c542" /></g>);
    default:
      return null;
  }
}

export function Acessorios({ equipados }: { equipados: Equipados }) {
  const ordem = [equipados.pescoco, equipados.cabeca, equipados.rosto].filter((x): x is string => !!x);
  return (
    <svg class="mascot__acc" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
      {ordem.map((id) => <Peca key={id} id={id} />)}
    </svg>
  );
}
