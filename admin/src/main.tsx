import { render } from 'preact';
import '../../src/ui/tokens.css';
import './admin.css';
import { App } from './App';
import { capturarToken } from './api';

// Antes de qualquer coisa: tira o JWT do fragmento da URL (não fica no histórico nem em links copiados).
capturarToken();
render(<App />, document.getElementById('app')!);
