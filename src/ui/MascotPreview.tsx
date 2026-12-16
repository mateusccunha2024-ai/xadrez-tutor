import type { Equipados } from '../platform/acessorios';
import { Acessorios as AcessoriosSvg } from './MascotAcessorios';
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
          <HansSvg estado="parado" />
          {Object.values(acessorios).some(Boolean) && <AcessoriosSvg equipados={acessorios} />}
        </span>
      </span>
    </span>
  );
}

[executed on device: Mateus-Pedro (35582f1b-200c-4dc9-aaee-1ba0f976d1da)]