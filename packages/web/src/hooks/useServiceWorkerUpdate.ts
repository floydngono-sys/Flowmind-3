import { useEffect, useState } from 'react';

interface ServiceWorkerUpdate {
  isUpdateAvailable: boolean;
  updateServiceWorker: () => void;
}

export function useServiceWorkerUpdate(): ServiceWorkerUpdate {
  const [isUpdateAvailable, setIsUpdateAvailable] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorkerContainer | null>(null);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then((registration) => {
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setIsUpdateAvailable(true);
                setWaitingWorker(registration);
              }
            });
          }
        });

        if (registration.waiting) {
          setIsUpdateAvailable(true);
          setWaitingWorker(registration);
        }
      });
    }
  }, []);

  const updateServiceWorker = () => {
    if (waitingWorker?.waiting) {
      waitingWorker.waiting.postMessage({ type: 'SKIP_WAITING' });
      setIsUpdateAvailable(false);
    }
  };

  return {
    isUpdateAvailable,
    updateServiceWorker,
  };
}
