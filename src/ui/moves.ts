// Classificação de lance: cor + ícone + rótulo (nunca só cor).
export type MoveClass = 'brilhante' | 'otimo' | 'bom' | 'imprecisao' | 'erro' | 'capivarada';

export interface MoveClassMeta {
  icon: string;
  label: string;
  color: string; // var CSS
  hex: string;
}

export const MOVE_CLASS: Record<MoveClass, MoveClassMeta> = {
  brilhante: { icon: '!!', label: 'Brilhante', color: 'var(--mv-brilhante, #1aa7b8)', hex: '#1aa7b8' },
  otimo: { icon: '★', label: 'Ótimo', color: 'var(--mv-otimo)', hex: '#2fd6c4' },
  bom: { icon: '✓', label: 'Bom', color: 'var(--mv-bom)', hex: '#6fcf6f' },
  imprecisao: { icon: '?!', label: 'Imprecisão', color: 'var(--mv-imprecisao)', hex: '#f2d541' },
  erro: { icon: '?', label: 'Erro', color: 'var(--mv-erro)', hex: '#f29a3a' },
  capivarada: { icon: '??', label: 'Capivarada', color: 'var(--mv-capivarada)', hex: '#f2564f' },
};

export const MOVE_CLASS_ORDER: MoveClass[] = ['brilhante', 'otimo', 'bom', 'imprecisao', 'erro', 'capivarada'];

export function moveClassA11y(c: MoveClass): string {
  const m = MOVE_CLASS[c];
  return `${m.label} (${m.icon})`;
}
