import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource-variable/fraunces/opsz-italic.css';
import '@fontsource-variable/inter/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import './styles/index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

// A crash before React mounts must not leave a blank page.
window.addEventListener('error', (event) => {
  const boot = document.getElementById('boot');
  if (boot) boot.textContent = `Handback could not start: ${event.message}`;
});

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
