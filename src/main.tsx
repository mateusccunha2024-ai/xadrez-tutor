import { render } from 'preact';
import './ui/tokens.css';
import './ui/ui.css';
import './ui/icons.css';
import './ui/motion.css';
import { aplicarAnimacoes, aplicarTamanho } from './ui/motion';
import { App } from './app/App';
import { applyTheme } from './ui/themes';
import { applyCollection } from './ui/collection';
import { getSettings } from './platform/settings';
import { reagendarLembrete } from './platform/reminder';
import { iniciarPush } from './platform/push';
import { pushServidor } from './app/PushPrompt';

const settings = getSettings();
const aplicar = () => { const st = settings.get(); applyTheme(st.tema); applyCollection(st); aplicarAnimacoes(st.animacoes); aplicarTamanho(st.tamanho); };
aplicar();
settings.subscribe(aplicar);

render(<App />, document.getElementById('app')!);

void reagendarLembrete(settings.get().lembrete);
void iniciarPush(pushServidor);
