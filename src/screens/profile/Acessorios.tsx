import { useEffect, useMemo, useState } from 'preact/hooks';
import { Card } from '../../ui';
import { MascotPreview } from '../../ui/MascotPreview';
import {
  ACESSORIOS, ACESSORIOS_LOJA, ACESSORIOS_BAU, SLOTS,
  liberadosPorInventario, alternar, desbloqueados, gravarEquipados, lerEquipados, sanear,
  type Equipados, type Slot,
} from '../../platform/acessorios';
import { evaluateMedals, statsFrom } from '../../platform/achievements';
import { kv } from '../train/logic';
import type { Snapshot } from '../../platform';
import { usePosse } from '../loja/usePosse';

type Origem = 'conquista' | 'loja' | 'bau';
type Filtro = 'todos' | Slot;
interface ItemHans { id: string; nome: string; slot: Slot; origem: Origem; dica: string }

const ROTULO_SLOT: Record<Slot, string> = {
  cabeca: 'Cabeça',
  rosto: 'Rosto',
  pescoco: 'Pescoço',
  moldura: 'Moldura',
  efeito: 'Efeito',
};
const ROTULO_ORIGEM: Record<Origem, string> = {
  conquista: 'Conquista',
  loja: 'Loja',
  bau: 'Baú',
};

function catalogoHans(): ItemHans[] {
  return [
    ...ACESSORIOS.map((a): ItemHans => ({
      id: a.id, nome: a.nome, slot: a.slot, origem: 'conquista', dica: a.dica,
    })),
    ...ACESSORIOS_LOJA.map((a): ItemHans => ({
      id: a.id, nome: a.nome, slot: a.slot, origem: 'loja',
      dica: `${a.preco.toLocaleString('pt-BR')} moedas na Loja`,
    })),
    ...ACESSORIOS_BAU.map((a): ItemHans => ({
      id: a.id, nome: a.nome, slot: a.slot, origem: 'bau', dica: 'Disponível nos baús da Coleção',
    })),
  ];
}

/** Personalização visual do Clever Hans. Cada acessório é pré-visualizado no slot correto. */
export default function Acessorios({ snap }: { snap: Snapshot }) {
  const ganhas = evaluateMedals(statsFrom(snap, kv())).filter((m) => m.ganha).map((m) => m.medal.id);
  const { inventario } = usePosse();
  const livres = useMemo(
    () => [...desbloqueados(ganhas), ...liberadosPorInventario(inventario)],
    [ganhas.join('|'), inventario.join('|')],
  );
  const todos = useMemo(() => catalogoHans(), []);
  const [eq, setEq] = useState<Equipados>(() => sanear(lerEquipados(kv()), livres));
  const [filtro, setFiltro] = useState<Filtro>('todos');

  useEffect(() => {
    setEq((atual) => sanear(atual, livres));
  }, [livres.join('|')]);

  function toggle(id: string) {
    const n = alternar(eq, id, livres);
    setEq(n);
    gravarEquipados(kv(), n);
  }

  const lista = filtro === 'todos' ? todos : todos.filter((a) => a.slot === filtro);
  const equipados = Object.values(eq).filter(Boolean).length;
  const total = todos.length;
  const emUso = (a: ItemHans) => eq[a.slot] === a.id;

  return (
    <Card title="Acessórios do Clever Hans">
      <section class="ah-hero" aria-label="Prévia do Clever Hans">
        <div class="ah-hero__mascote">
          <MascotPreview size={144} acessorios={eq} />
        </div>
        <div class="ah-hero__info">
          <span class="ah-kicker">PERSONALIZE SEU PROFESSOR</span>
          <b>Seu Clever Hans</b>
          <span>{equipados} de {SLOTS.length} espaços personalizados</span>
          <small>Escolha um item para cada parte. Molduras e efeitos podem ser combinados com roupas e acessórios.</small>
        </div>
      </section>

      <div class="ah-toolbar">
        <div>
          <b>Peças e acessórios</b>
          <small>{livres.length} desbloqueados de {total}</small>
        </div>
        <a href="#/colecao?aba=itens">Ver coleção completa</a>
      </div>

      <div class="ah-filtros" role="group" aria-label="Filtrar acessórios por espaço">
        <button type="button" class="ah-filtro" aria-pressed={filtro === 'todos'} onClick={() => setFiltro('todos')}>Todos <small>{total}</small></button>
        {SLOTS.map((slot) => (
          <button key={slot} type="button" class="ah-filtro" aria-pressed={filtro === slot} onClick={() => setFiltro(slot)}>
            {ROTULO_SLOT[slot]} <small>{todos.filter((a) => a.slot === slot).length}</small>
          </button>
        ))}
      </div>

      <ul class="ah-grid" aria-label="Acessórios disponíveis para o Clever Hans">
        {lista.map((a) => {
          const livre = livres.includes(a.id);
          const on = emUso(a);
          return (
            <li key={a.id} class={`ah-item${livre ? ' ah-item--livre' : ' ah-item--bloqueado'}${on ? ' ah-item--uso' : ''}`}>
              <button type="button" class="ah-item__botao" disabled={!livre} aria-pressed={livre ? on : undefined}
                aria-label={`${a.nome}, espaço ${ROTULO_SLOT[a.slot]}, ${livre ? on ? 'equipado' : 'desbloqueado' : 'bloqueado'}`}
                onClick={() => toggle(a.id)}>
                <span class="ah-item__palco">
                  <MascotPreview size={78} acessorios={{ [a.slot]: a.id }} />
                  {on && <span class="ah-item__check" aria-hidden="true">✓</span>}
                </span>
                <span class="ah-item__nome">{a.nome}</span>
                <span class="ah-item__slot">{ROTULO_SLOT[a.slot]}</span>
                <span class="ah-item__meta">
                  <span class={`ah-origem ah-origem--${a.origem}`}>{ROTULO_ORIGEM[a.origem]}</span>
                  <small class={on ? 'ah-status ah-status--uso' : 'ah-status'}>
                    {on ? 'Em uso' : livre ? 'Equipar' : 'Bloqueado'}
                  </small>
                </span>
              </button>
              {!livre && (
                <div class="ah-item__dica">
                  {a.origem === 'conquista' ? a.dica : a.origem === 'loja'
                    ? <><span>{a.dica}</span> · <a href="#/loja">Abrir Loja</a></>
                    : <><span>{a.dica}</span> · <a href="#/colecao?aba=baus">Ver baús</a></>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p class="ah-nota">Um item por espaço. Trocar um acessório substitui apenas outro do mesmo espaço; os demais permanecem equipados.</p>
    </Card>
  );
}

[executed on device: Mateus-Pedro (35582f1b-200c-4dc9-aaee-1ba0f976d1da)]