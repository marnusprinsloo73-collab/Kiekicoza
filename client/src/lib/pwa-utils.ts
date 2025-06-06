// PWA utility functions for enhanced functionality

// Install prompt handling
let deferredPrompt: any = null;

export const PWAManager = {
  // Check if app is installed
  isInstalled: () => {
    return window.matchMedia('(display-mode: standalone)').matches ||
           (window.navigator as any).standalone ||
           document.referrer.includes('android-app://');
  },

  // Check if installation is available
  canInstall: () => {
    return !!deferredPrompt;
  },

  // Install the app
  install: async () => {
    if (!deferredPrompt) {
      throw new Error('Installation not available');
    }

    const choiceResult = await deferredPrompt.prompt();
    const outcome = await choiceResult.outcome;
    
    if (outcome === 'accepted') {
      deferredPrompt = null;
      return true;
    }
    
    return false;
  },

  // Update handling
  updateAvailable: false,
  registration: null as ServiceWorkerRegistration | null,

  checkForUpdates: async () => {
    if ('serviceWorker' in navigator && PWAManager.registration) {
      await PWAManager.registration.update();
    }
  },

  applyUpdate: async () => {
    if (PWAManager.registration?.waiting) {
      PWAManager.registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    }
  },

  // Offline status
  isOnline: () => navigator.onLine,

  // Background sync for photo uploads
  syncPhotos: async () => {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      // Check if background sync is supported
      if ('sync' in registration) {
        await (registration as any).sync.register('photo-sync');
      }
    }
  },

  // Push notifications
  requestNotificationPermission: async () => {
    if (!('Notification' in window)) {
      return false;
    }

    if (Notification.permission === 'granted') {
      return true;
    }

    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }

    return false;
  },

  showNotification: async (title: string, options: NotificationOptions = {}) => {
    if (await PWAManager.requestNotificationPermission()) {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification(title, {
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-72.png',
          ...options
        });
      } else {
        new Notification(title, options);
      }
    }
  }
};

// Event listeners for PWA functionality
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  
  // Dispatch custom event for components
  window.dispatchEvent(new CustomEvent('pwa-install-available'));
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  window.dispatchEvent(new CustomEvent('pwa-installed'));
});

// Service worker update handling
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.ready.then((registration) => {
    PWAManager.registration = registration;
    
    registration.addEventListener('updatefound', () => {
      const newWorker = registration.installing;
      if (newWorker) {
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            PWAManager.updateAvailable = true;
            window.dispatchEvent(new CustomEvent('pwa-update-available'));
          }
        });
      }
    });
  });

  // Handle service worker messages
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'PHOTO_SYNC_COMPLETE') {
      window.dispatchEvent(new CustomEvent('photo-sync-complete', { 
        detail: event.data.photos 
      }));
    }
  });
}

// Offline/online status
window.addEventListener('online', () => {
  window.dispatchEvent(new CustomEvent('network-status-change', { 
    detail: { online: true } 
  }));
});

window.addEventListener('offline', () => {
  window.dispatchEvent(new CustomEvent('network-status-change', { 
    detail: { online: false } 
  }));
});

export default PWAManager;