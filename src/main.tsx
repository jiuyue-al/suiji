import React, { Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { applyGlobalDomLanguage } from './utils/domI18n';
import type { AppLanguage } from './types';

// Route lightweight auxiliary Electron windows directly via React.lazy so each popup window
// only parses its own tiny chunk (~30KB) instead of the entire main app (Excalidraw/Mermaid/D3).
const mode =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('mode') : null;
if (typeof document !== 'undefined' && mode) {
  document.documentElement.dataset.windowMode = mode;
}

// Keep ALL auxiliary windows (Spotlight, QuickNote, RefBoard, LayerNav, etc.) synced with UI language
if (typeof window !== 'undefined' && mode) {
  const syncPopupLanguage = () => {
    try {
      const saved = (localStorage.getItem('suiji-ui-language') as AppLanguage | null) || 'zh-CN';
      applyGlobalDomLanguage(saved);
    } catch {
      // ignore
    }
  };
  window.addEventListener('DOMContentLoaded', syncPopupLanguage);
  window.addEventListener('focus', syncPopupLanguage);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncPopupLanguage();
  });
  window.addEventListener('storage', (e) => {
    if (e.key === 'suiji-ui-language') syncPopupLanguage();
  });
  setTimeout(syncPopupLanguage, 80);
}

const LazyMainApp = React.lazy(() =>
  Promise.all([import('./App'), import('./components/ConfirmDialog')]).then(([appMod, dlgMod]) => ({
    default: () => (
      <>
        <appMod.default />
        <dlgMod.ConfirmDialogHost />
      </>
    ),
  }))
);

const LazyQuickNote = React.lazy(() =>
  import('./components/QuickNotePopup').then((m) => ({ default: m.QuickNotePopup }))
);
const LazySpotlight = React.lazy(() =>
  import('./components/SpotlightPopup').then((m) => ({ default: m.SpotlightPopup }))
);
const LazyLayerNav = React.lazy(() =>
  import('./components/LayerNavPopup').then((m) => ({ default: m.LayerNavPopup }))
);
const LazySnipOverlay = React.lazy(() =>
  import('./components/SnipOverlay').then((m) => ({ default: m.SnipOverlay }))
);
const LazyPinImage = React.lazy(() =>
  import('./components/PinImageWindow').then((m) => ({ default: m.PinImageWindow }))
);
const LazyRefBoard = React.lazy(() =>
  import('./components/RefBoardView').then((m) => ({
    default: () => <m.RefBoardView detached />,
  }))
);

function renderRootByMode() {
  switch (mode) {
    case 'quicknote':
      return <LazyQuickNote />;
    case 'spotlight':
      return <LazySpotlight />;
    case 'layer-nav':
      return <LazyLayerNav />;
    case 'snip-overlay':
      return <LazySnipOverlay />;
    case 'pin-image':
      return <LazyPinImage />;
    case 'ref-board':
      return <LazyRefBoard />;
    default:
      return <LazyMainApp />;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Suspense fallback={null}>{renderRootByMode()}</Suspense>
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
