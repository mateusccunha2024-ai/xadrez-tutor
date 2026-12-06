import { describe, expect, it } from 'vitest';
import { base64DeDataUrl, lerAvatarLocal, lerPreset, PRESETS_AVATAR, presetValido, salvarAvatarLocal } from './avatar';
import { lerTemaChat, salvarTemaChat, TEMAS_CHAT, temaDe } from './temas';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };

describe('avatares prontos', () => {
  it('36 avatares, todos aceitos pelo formato do servidor', () => {
    expect(PRESETS_AVATAR).toHaveLength(36);
    for (const p of PRESETS_AVATAR) expect(p).toMatch(/^[a-z]{2,10}-[a-z]{2,10}$/);
    expect(presetValido('rei-azul')).toBe(true);
    expect(presetValido('rei-dourado')).toBe(false);
  });
  it('lê peça e cores; foto e lixo não são preset', () => {
    expect(lerPreset('p:cavalo-verde')?.icone).toBe('knight');
    expect(lerPreset('f:abc')).toBeNull();
    expect(lerPreset('p:xx-yy')).toBeNull();
    expect(lerPreset(undefined)).toBeNull();
  });
  it('guarda no aparelho só formatos válidos', () => {
    const s = mem();
    salvarAvatarLocal('p:dama-rosa', s);
    expect(lerAvatarLocal(s)).toBe('p:dama-rosa');
    salvarAvatarLocal('f:data:image/jpeg;base64,AAAA', s);
    expect(lerAvatarLocal(s)).toBe('f:data:image/jpeg;base64,AAAA');
    s.setItem('xt.perfil.avatar', 'javascript:alert(1)');
    expect(lerAvatarLocal(s)).toBeNull();
    salvarAvatarLocal(null, s);
    expect(lerAvatarLocal(s)).toBeNull();
    expect(base64DeDataUrl('data:image/jpeg;base64,QUJD')).toBe('QUJD');
  });
});

describe('temas da conversa', () => {
  it('padrão, escolha por conversa e id desconhecido', () => {
    const s = mem();
    expect(TEMAS_CHAT.length).toBeGreaterThanOrEqual(12);
    expect(lerTemaChat('c1', s).id).toBe(TEMAS_CHAT[0].id);
    salvarTemaChat('c1', 'oceano', s);
    expect(lerTemaChat('c1', s).id).toBe('oceano');
    expect(lerTemaChat('c2', s).id).toBe(TEMAS_CHAT[0].id);
    expect(temaDe('nao-existe').id).toBe(TEMAS_CHAT[0].id);
  });
});
