import { render } from 'preact';
import '../../src/styles/tokens.css';
import './admin.css';
import { AppProvider } from './state';
import { Shell } from './Shell';

render(
  <AppProvider>
    <Shell />
  </AppProvider>,
  document.getElementById('app')!,
);
