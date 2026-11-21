import { RefreshCw } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../ui/Button';

const CHECK_EVERY = 30 * 60 * 1000; // Look for a new deploy every 30 minutes while the app is open

// After a deploy, the app downloads the new version in the background and shows this bar. Tapping Update switches
// to it (the page can't be pulled down to refresh, as that would also let the header and navigation move).
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      setInterval(() => registration.update(), CHECK_EVERY);
      // Also look straight away when the app is opened again from the background
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update();
      });
    },
  });

  // Nothing waiting: no bar
  if (!needRefresh) return null;

  return (
    <div className="flex items-center gap-3 border-b border-accent-500 bg-brand-800/95 px-3 py-2 text-sm text-accent-100">
      <RefreshCw className="h-4 w-4 shrink-0 text-accent-300" />
      <span className="min-w-0 flex-1">A new version of the app is ready.</span>
      <Button icon={RefreshCw} onClick={() => updateServiceWorker(true)}>
        Update
      </Button>
    </div>
  );
}
