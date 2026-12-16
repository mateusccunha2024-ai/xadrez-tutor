
import { describe, expect, it } from 'vitest';
import { IconHome, nomeIcone } from './icons';
import { MEDALS } from '../platform/achievements';
import { NIVEIS } from '../content/escola';

describe('ícones', () => {
  it('dimensiona os SVGs pelo percentual de layout', () => {
    const svg = IconHome({ width: 22, height: 22 });
    expect(svg.props.style).toEqual({
      '--ico-width': '22px',
      '--ico-height': '22px',
    });
  });
  it('traduz emojis e figuras antigas para o conjunto único', () => {
    expect(nomeIcone('🔥')).toBe('flame');
    expect(nomeIcone('🛡️')).toBe('shield');
    expect(nomeIcone('♞')).toBe('knight');
    expect(nomeIcone('mic')).toBe('mic');
    expect(nomeIcone('xyz')).toBeNull();
  });
  it('todas as medalhas e níveis têm ícone desenhado', () => {
    for (const m of MEDALS) expect(nomeIcone(m.icone), m.id).not.toBeNull();
    for (const n of NIVEIS) expect(nomeIcone(n.peca), n.id).not.toBeNull();
  });
});
