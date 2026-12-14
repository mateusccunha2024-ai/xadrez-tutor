import { describe, expect, it } from 'vitest';
import dados from '../../content/aberturas/dados.json';
import { indexar, type Bruto } from '../../content/aberturas/arvore';
import { familiaEm } from '../../content/aberturas/traducao';
import { buscador, familiasEmOrdem } from './busca';

const ind = indexar(dados as unknown as Bruto[]);
const buscar = buscador(ind);

describe('busca e ordem', () => {
  it('ignora acento e maiúscula e funciona nos dois idiomas', () => {
    expect(buscar('SICILIANA najdorf', 'pt').variantes.length).toBeGreaterThan(0);
    expect(buscar('sicilian najdorf', 'pt').variantes.length).toBeGreaterThan(0);
    expect(buscar('grunfeld', 'en').familias.map((f) => f.nome)).toContain('Grünfeld Defense');
    expect(buscar('  ', 'pt')).toEqual({ familias: [], variantes: [] });
  });
  it('famílias em ordem alfabética do idioma', () => {
    for (const i of ['pt', 'en'] as const) {
      const nomes = familiasEmOrdem(ind.familias.values(), i).map((f) => familiaEm(f.nome, i));
      expect(nomes).toEqual([...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base', numeric: true })));
    }
  });
});
