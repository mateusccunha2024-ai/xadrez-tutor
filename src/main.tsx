import { sincronizarAoVoltar, sincronizarConta } from './platform/contaProgresso';
import { render } from 'preact';
import './ui/tokens.css';
import './ui/ui.css';
import './ui/icons.css';
import './ui/motion.css';
import { aplicarAnimacoes, aplicarEscala } from './ui/motion';
import { App } from './app/App';
import { applyTheme } from './ui/themes';
import { applyCollection } from './ui/collection';
import { getSettings } from './platform/settings';
import { reagendarLembrete } from './platform/reminder';
import { ajusteAoAbrir } from './platform/horarioInteligente';
import { aoAbrir as metricasAoAbrir, enviar as enviarMetricas } from './platform/metricas';
import { SERVER_URL } from './platform/config';
import { getProgress } from './services';
import { ouvirAberturaWidget } from './platform/widget';
import { iniciarPush } from './platform/push';
import { pushServidor } from './app/PushPrompt';
import { escutarPosse, inventarioLocal, temaEfetivo } from './online/posse';

const settings = getSettings();
const aplicar = () => { const st = settings.get(); applyTheme(temaEfetivo(st.tema, inventarioLocal())); applyCollection(st); aplicarAnimacoes(st.animacoes); aplicarEscala(st.fonte, st.layout); };
aplicar();
settings.subscribe(aplicar);
escutarPosse(aplicar); // comprou (ou entrou em outra conta): o tema liberado vale na hora

render(<App />, document.getElementById('app')!);

// Lembrete inteligente: anota a abertura e, com o modo ligado, ajusta o horário (só local).
const ajuste = ajusteAoAbrir(localStorage, settings.get().lembrete);
if (ajuste) settings.update({ lembrete: { ...settings.get().lembrete, ...ajuste } });
void reagendarLembrete(settings.get().lembrete);
// Toque no widget do puzzle do dia (Android): abre a rota enviada pelo widget.
void ouvirAberturaWidget((rota) => { window.location.hash = rota; });
void iniciarPush(pushServidor);
void sincronizarConta();
sincronizarAoVoltar();

// Métricas anônimas de retenção (sem id): conta a abertura e os eventos da sequência de ontem, depois envia a fila.
async function abrirMetricas(): Promise<void> {
  try {
    const { days } = await getProgress().habito();
    metricasAoAbrir(localStorage, Date.now(), days, { minutes: settings.get().metaMin, exercises: 0 });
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
