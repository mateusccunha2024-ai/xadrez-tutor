import type { Equipados } from '../platform/acessorios';
import { Acessorios as AcessoriosSvg, corteDoChapeu } from './MascotAcessorios';
import { HansSvg } from './HansSvg';

/**
 * Prévia estática do Clever Hans para vitrines e grades de itens.
 * Reutiliza a arte oficial e as mesmas camadas de acessórios, sem timers de piscar
 * nem animações por miniatura: dezenas de cards continuam leves em dispositivos móveis.
 */
export function MascotPreview({ size = 64, acessorios }: { size?: number; acessorios: Equipados }) {
  return (
    <span class="mascot-wrap mascot2 mascot-preview" style={{ width: size, height: size }} aria-hidden="true">
      <span class="mascot2__pose">
        <span class="mascot2__corpo">
          <HansSvg estado="parado" size={size} estatico corte={corteDoChapeu(acessorios.cabeca)} />
          {Object.values(acessorios).some(Boolean) && <AcessoriosSvg equipados={acessorios} />}
        </span>
      </span>
    </span>
  );
}
