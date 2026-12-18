import { sincronizarAoVoltar, sincronizarConta } from './platform/contaProgresso';
import { iniciarAutoSalvar } from './platform/autoSalvar';
import { render } from 'preact';
import './ui/tokens.css';
import './ui/ui.css';
import './ui/icons.css';
import './ui/motion.css';
import './ui/estilos.css';
import './ui/mdb.css';
import './ui/compacto.css';
import './app/teclado';
import { aplicarAnimacoes, aplicarEscala } from './ui/motion';
import { App } from './app/App';
import { applyTheme } from './ui/themes';
import { aplicarFundo } from './platform/fundo';
import { aplicarFundoDoApp } from './ui/fundos';
import { aplicarEstilo } from './ui/estilos';
import { applyCollection } from './ui/collection';
import { getSettings } from './platform/settings';
import { reagendarLembrete } from './platform/reminder';
import { ajusteAoAbrir } from './platform/horarioInteligente';
import { ouvirAberturaWidget } from './platform/widget';
import { iniciarPush } from './platform/push';
import { pushServidor } from './app/PushPrompt';
import { escutarPosse, inventarioLocal, temaEfetivo } from './online/posse';
import { aoAbrir as metricasAoAbrir, enviar as enviarMetricas } from './platform/metricas';
import { SERVER_URL } from './platform/config';
import { getProgress } from './services';
import { escalaFonteSistema } from './platform/sistema';
import { confirmarAbertura } from './platform/atualizacaoWeb';

const settings = getSettings();
// Fonte do sistema (Android): vem do plugin nativo e fica guardada para a próxima abertura já nascer no tamanho certo.
const CHAVE_FONTE_SIS = 'xt.fonteSistema';
let fonteSistema = (() => { try { const v = Number(localStorage.getItem(CHAVE_FONTE_SIS)); return v >= 0.85 && v <= 2 ? v : 1; } catch { return 1; } })();
const aplicar = () => { const st = settings.get(); const inv = inventarioLocal(); const t = applyTheme(temaEfetivo(st.tema, inv), document, temaEfetivo(st.destaque, inv)); aplicarFundoDoApp(st.papel, t.scheme); aplicarFundo(); document.documentElement.toggleAttribute('data-vidro', st.caixasVidro); aplicarEstilo(st.estilo); applyCollection(st); aplicarAnimacoes(st.animacoes); aplicarEscala(Math.min(200, Math.round(st.fonte * fonteSistema)), st.layout); };
aplicar();
settings.subscribe(aplicar);
void escalaFonteSistema().then((v) => {
  if (v === null || v === fonteSistema) return;
  fonteSistema = v;
  try { localStorage.setItem(CHAVE_FONTE_SIS, String(v)); } catch { /* sem armazenamento: vale só nesta abertura */ }
  aplicar();
});
escutarPosse(aplicar); // comprou (ou entrou em outra conta): o tema liberado vale na hora

render(<App />, document.getElementById('app')!);
// versão web baixada sem APK: avisa o Android que abriu direito (senão ele volta para a anterior)
confirmarAbertura();

// Lembrete inteligente: anota a abertura e, com o modo ligado, ajusta o horário (só local).
const ajuste = ajusteAoAbrir(localStorage, settings.get().lembrete);
if (ajuste) settings.update({ lembrete: { ...settings.get().lembrete, ...ajuste } });
void reagendarLembrete(settings.get().lembrete);
// Toque no widget do puzzle do dia (Android): abre a rota enviada pelo widget.
void ouvirAberturaWidget((rota) => { window.location.hash = rota; });
void iniciarPush(pushServidor);
iniciarAutoSalvar(); // progresso sobe sozinho para a conta (em lote, com fila sem rede)
void sincronizarConta();
sincronizarAoVoltar();

// Métricas anônimas de retenção (sem id): conta a abertura e a sequência de ontem, depois envia a fila.
async function abrirMetricas(): Promise<void> {
  try {
    const { days, goal } = await getProgress().habito();
    metricasAoAbrir(localStorage, Date.now(), days, goal);
  } catch {
    metricasAoAbrir(localStorage);
  }
  void enviarMetricas(localStorage, SERVER_URL);
}
void abrirMetricas();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void abrirMetricas();
  else void enviarMetricas(localStorage, SERVER_URL);
});
