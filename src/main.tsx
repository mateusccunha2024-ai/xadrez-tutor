import { render } from 'preact';
import './ui/tokens.css';
import './ui/ui.css';
import { App } from './app/App';

render(<App />, document.getElementById('app')!);
