import { render } from 'preact';
import './ui/tokens.css';
import './ui/ui.css';
import { App } from './app/App';
import { applyTheme } from './ui/themes';
import { getSettings } from './platform/settings';
import { reagendarLembrete } from './platform/reminder';

const settings = getSettings();
applyTheme(settings.get().tema);
settings.subscribe(() => applyTheme(settings.get().tema));

render(<App />, document.getElementById('app')!);

void reagendarLembrete(settings.get().lembrete);
