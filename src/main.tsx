import { render } from 'preact';
import './styles/tokens.css';
import './styles/layout.css';
import './styles/landing.css';
import './styles/panels.css';
import './styles/miniapp.css';
import './styles/components.css';
import './styles/customer.css';
import './styles/commerce.css';
import './styles/brand.css';
import './styles/theme-controls.css';
import { App } from './App';
import { installMouseHScroll } from './hooks/mouseHScroll';

installMouseHScroll();

render(<App />, document.getElementById('app')!);

