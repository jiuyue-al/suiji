import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ConfirmDialogHost } from './components/ConfirmDialog';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <ConfirmDialogHost />
  </React.StrictMode>
);

// Register offline PWA service worker on web / mobile browsers (skip inside Electron desktop)
if (
  typeof window !== 'undefined' &&
  !window.electronAPI &&
  'serviceWorker' in navigator &&
  /^https?:$/.test(window.location.protocol)
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
