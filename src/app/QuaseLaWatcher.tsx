// "Quase lá" (efeito de quase-acerto + progresso visível): depois que pontos de estudo/partida chegam ao servidor,
// confere a posição na semana e avisa quando subiu ou quando falta pouco para passar alguém. No máximo 1 aviso a cada 10 min.
import { registrar } from '../platform/sino';
import { useEffect, useState } from 'preact/hooks';
import { Toast } from '../ui';
import { lerConta, onlineConfigurado } from '../online/api';
import { temBonusDoDia, categoriaDosTipos, DIVISOES, mensagemQuaseLa, novoRecorde, ranking, zonaLiga, type Categoria } from '../online/ranking';
import { EVENTO_PONTOS } from '../progress/jornadaServico';

const CHAVE = 'xt.quasela';
const INTERVALO_MS = 10 * 60_000;

interface Memoria { semana: string; pos: Partial<Record<Categoria, number>>; ultimo: number; zona?: string; recorde?: number; recordeAvisado?: string }
function ler(): Memoria {
  try { const m = JSON.parse(localStorage.getItem(CHAVE) ?? '') as Memoria; if (m && typeof m.semana === 'string' && m.pos) return m; } catch { /* vazio */ }
  return { semana: '', pos: {}, ultimo: 0 };
}

export function QuaseLaWatcher() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const on = async (e: Event) => {
      const tipos = ((e as CustomEvent).detail as string[]) ?? [];
      const cat = categoriaDosTipos(tipos);
      const token = onlineConfigurado() ? lerConta()?.token : undefined;
      if (!cat || !token) return;
      try {
        const v = await ranking.ver(token, cat, 'semana', 'todos');
        if (!v.voce.aparece || !v.eu) return;
        const m = ler();
        const mem = m.semana === v.semana ? m : { semana: v.semana, pos: {}, ultimo: m.ultimo, recorde: m.recorde, recordeAvisado: m.recordeAvisado } as Memoria;
        // liga: entrar na zona de subida vale mais que qualquer outro aviso
        const liga = await ranking.liga(token).catch(() => null);
        const zona = liga ? zonaLiga(liga) : null;
        const entrouSubida = !!liga && zona === 'subida' && mem.zona !== 'subida' && liga.div < DIVISOES.length - 1;
        if (zona) mem.zona = zona;
        // recorde pessoal de pontos numa semana: avisa 1 vez por semana quando passa
        const pts = liga?.grupo?.valor ?? 0;
        const rec = mem.recordeAvisado !== v.semana ? novoRecorde(pts, mem.recorde ?? 0) : null;
        if (pts > (mem.recorde ?? 0)) mem.recorde = pts;
        if (rec) mem.recordeAvisado = v.semana;
        const bonus = temBonusDoDia(tipos) && !!liga?.grupo;
        const texto = bonus ? `Bônus do dia: +5 pontos na liga ${liga!.nome}! Volte amanhã para mais 5.` : rec ? `Novo recorde: ${rec} pontos numa semana! Sua melhor semana até hoje.` : entrouSubida ? `Zona de subida! Você está em ${liga!.grupo!.pos}º na liga ${liga!.nome}.` : mensagemQuaseLa(v, mem.pos[cat] ?? null);
        const agora = Date.now();
        const subiu = mem.pos[cat] === undefined || v.eu.pos < (mem.pos[cat] as number);
        mem.pos = { ...mem.pos, [cat]: v.eu.pos };
        if (texto && (subiu || entrouSubida || rec || bonus || agora - mem.ultimo > INTERVALO_MS)) { mem.ultimo = agora; setMsg(texto); registrar({ id: 'liga-semana', v: texto, titulo: 'Liga', corpo: texto, rota: '#/rankings' }); }
        localStorage.setItem(CHAVE, JSON.stringify(mem));
      } catch { /* sem rede: sem aviso */ }
    };
    window.addEventListener(EVENTO_PONTOS, on);
    return () => window.removeEventListener(EVENTO_PONTOS, on);
  }, []);
  if (!msg) return null;
  return <Toast message={msg} autoCloseMs={6000} onClose={() => setMsg('')} />;
}
