/**
 * Reports how the app is running on this phone: from the Home Screen or a browser
 * tab, and whether everything it needs has been saved for offline use.
 */
import { useEffect, useState } from 'react';

/** True when opened from the Home Screen icon. Older iPhones only report it through `standalone`. */
export function isOnHomeScreen(): boolean {
  const legacy = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return legacy || window.matchMedia('(display-mode: standalone)').matches;
}

/** Becomes true once the offline copy is complete. Stays false where the browser has no offline support. */
export function useOfflineReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    // `ready` resolves only after every file has been stored.
    void navigator.serviceWorker?.ready.then(() => mounted && setReady(true));
    return () => {
      mounted = false;
    };
  }, []);
  return ready;
}
