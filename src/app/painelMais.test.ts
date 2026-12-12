import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseHash } from './router';
import { routes } from './routes';
import { LINKS_PERFIL, SECOES_PAINEL } from './PainelMais';

const aparencia = readFileSync(new URL('../screens/aparencia/index.tsx', import.meta.url), 'utf-8');

describe('painel Mais da barra', () => {
  it('tem Aparência e Tabuleiro e peças', () => {
    expect(SECOES_PAINEL.map((s) => s.titulo)).toEqual(['Aparência', 'Tabuleiro e peças']);
  });

  it('todo atalho leva a uma rota que existe', () => {
    const links = [...SECOES_PAINEL.flatMap((s) => s.links), ...LINKS_PERFIL];
    for (const l of links) expect(routes.some((r) => r.path === parseHash(l.href).path), l.href).toBe(true);
  });

  it('cada ?sec= aponta para uma seção com id na tela de Aparência', () => {
    for (const l of SECOES_PAINEL.flatMap((s) => s.links)) {
      const sec = parseHash(l.href).query.sec;
      expect(aparencia, sec).toContain(`id="ap-${sec}"`);
    }
  });
});
