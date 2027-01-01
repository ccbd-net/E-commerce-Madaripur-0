import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Service Worker management:
// - In dev preview, unregister any stale dev SW so it never causes reload loops / "Rate exceeded."
// - In production (installed PWAs on phones), enable background auto-updates with safe reload guard
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const isDevHost =
    import.meta.env.DEV || window.location.hostname.startsWith('ais-dev-');

  if (isDevHost) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => reg.unregister().catch(() => {}));
    });
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {});
    }
  } else {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      try {
        const last = Number(sessionStorage.getItem('pwa_last_reload') || 0);
        if (Date.now() - last < 60_000) return;
        sessionStorage.setItem('pwa_last_reload', String(Date.now()));
      } catch {
        // ignore storage errors
      }
      refreshing = true;
      window.location.reload();
    });

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        updateSW(true).catch(() => {
          window.location.reload();
        });
      },
      onRegisteredSW(_swUrl, reg) {
        if (!reg) return;
        const checkUpdate = () => {
          reg.update().catch(() => {
            // ignore network errors during background update check
          });
        };
        // Check immediately on cold launch so installed PWAs pick up new deploys fast
        checkUpdate();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkUpdate();
        });
        window.addEventListener('online', checkUpdate);
        setInterval(checkUpdate, 2 * 60 * 1000);
      },
      onRegisterError(err) {
        console.warn('Service worker registration skipped:', err);
      },
    });
  }
}

// Tier 1 Google Maps Platform quota & auth failure listener
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  origConsoleError(...args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

createRoot(document.getElementById('root')!).render(<App />);
