import { useEffect, useState } from 'preact/hooks';
import { animacoesLigadas, definirFoco, focoLigado, tocarSom } from './escolaFx';

export interface PassoDef { id: string; nome: string }

/** Cabeçalho da lição: Aprender → Exercícios → Partida como barra de progresso; o passo atual fica em destaque. */
export function PassosLicao({ passos, atual, onPick }: { passos: PassoDef[]; atual: string; onPick: (id: string) => void }) {
  const i = Math.max(0, passos.findIndex((p) => p.id === atual));
  return (
    <div class="passos">
      <div class="tabs escola-lesson__steps passos__tabs" role="tablist" aria-label="Passos da lição">
        {passos.map((s, k) => (
          <button key={s.id} type="button" role="tab" class={`tabs__tab passos__tab${k < i ? ' passos__tab--feito' : ''}`} aria-selected={atual === s.id} onClick={() => onPick(s.id)}>{s.nome}</button>
        ))}
      </div>
      <div class="passos__barra" role="progressbar" aria-valuemin={0} aria-valuemax={passos.length} aria-valuenow={i + 1} aria-label={`Passo ${i + 1} de ${passos.length}`}>
        <i style={{ transform: `scaleX(${(i + 1) / passos.length})` }} />
      </div>
    </div>
  );
}

const CORES = ['#ffd24a', '#ff7a59', '#4bc0a0', '#6aa6ff', '#c58bff', '#ff8fb1'];

/** Explosão de confete leve: CSS puro (transform/opacity). Não aparece sem animações. */
export function Confete({ ativo, chave = 0 }: { ativo: boolean; chave?: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!ativo) return;
    tocarSom('conclusao');
    if (!animacoesLigadas()) return; // sem animações: nenhum confete nem temporizador
    setOn(true);
    const t = window.setTimeout(() => setOn(false), 2200);
    return () => window.clearTimeout(t);
  }, [ativo, chave]);
  if (!on || !animacoesLigadas()) return null;
  return (
    <div class="confete" aria-hidden="true">
      {Array.from({ length: 28 }, (_, k) => {
        const ang = (k / 28) * Math.PI * 2;
        const dist = 90 + ((k * 37) % 70);
        return <i key={k} style={{ '--dx': `${Math.round(Math.cos(ang) * dist)}px`, '--dy': `${Math.round(Math.sin(ang) * dist - 40)}px`, '--rot': `${(k * 53) % 360}deg`, background: CORES[k % CORES.length], animationDelay: `${(k % 5) * 20}ms` } as never} />;
      })}
    </div>
  );
}

/** Botão do modo foco (tablet): esconde abas e barra inferior. Sai sozinho ao fechar a lição. */
export function BotaoFoco() {
  const [on, setOn] = useState(focoLigado());
  useEffect(() => () => definirFoco(false), []);
  return (
    <button type="button" class={`chip escola-foco-btn${on ? ' escola-foco-btn--sair' : ''}`} aria-pressed={on} onClick={() => { definirFoco(!on); setOn(!on); }}>
      {on ? 'Sair do modo foco' : 'Modo foco'}
    </button>
  );
}
