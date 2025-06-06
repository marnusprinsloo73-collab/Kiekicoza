// PWA Service Worker Registration and Management
export interface PWAInstallPrompt {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export class PWAManager {
  private deferredPrompt: PWAInstallPrompt | null = null;
  private isInstalled = false;
  private swRegistration: ServiceWorkerRegistration | null = null;

  constructor() {
    this.init();
  }

  private async init() {
    // Check if app is already installed
    this.checkInstallStatus();
    
    // Listen for install prompt
    this.setupInstallPrompt();
    
    // Register service worker
    await this.registerServiceWorker();
    
    // Setup update notifications
    this.setupUpdateNotifications();
    
    // Monitor network status
    this.setupNetworkMonitoring();
  }

  private checkInstallStatus() {
    // Check if running in standalone mode (installed)
    this.isInstalled = window.matchMedia('(display-mode: standalone)').matches ||
                      (window.navigator as any).standalone === true;
    
    // Dispatch custom event
    window.dispatchEvent(new CustomEvent('pwa-install-status', {
      detail: { installed: this.isInstalled }
    }));
  }

  private setupInstallPrompt() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e as any;
      
      // Dispatch custom event for install button
      window.dispatchEvent(new CustomEvent('pwa-install-available'));
    });

    // iOS Safari install detection
    if (this.isIOS() && !this.isInstalled) {
      window.dispatchEvent(new CustomEvent('pwa-ios-install-available'));
    }
  }

  private async registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      console.log('Service Worker not supported');
      return;
    }

    try {
      // Check if service worker file exists first
      const swResponse = await fetch('/sw.js', { method: 'HEAD' });
      if (!swResponse.ok) {
        console.warn('Service Worker file not found, skipping registration');
        return;
      }

      this.swRegistration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      });

      console.log('Service Worker registered successfully');

      // Listen for messages from service worker
      navigator.serviceWorker.addEventListener('message', this.handleSWMessage.bind(this));

      // Check for updates
      this.swRegistration.addEventListener('updatefound', () => {
        const newWorker = this.swRegistration?.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // New update available
              window.dispatchEvent(new CustomEvent('pwa-update-available'));
            }
          });
        }
      });

    } catch (error) {
      console.warn('Service Worker registration failed:', error);
    }
  }

  private setupUpdateNotifications() {
    // Listen for controlling service worker change
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.location.reload();
    });
  }

  private setupNetworkMonitoring() {
    const updateOnlineStatus = () => {
      const event = navigator.onLine ? 'pwa-online' : 'pwa-offline';
      window.dispatchEvent(new CustomEvent(event));
    };

    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    
    // Initial status
    updateOnlineStatus();
  }

  private handleSWMessage(event: MessageEvent) {
    const { type, data } = event.data;

    switch (type) {
      case 'UPLOAD_SYNCED':
        window.dispatchEvent(new CustomEvent('pwa-upload-synced', { detail: data }));
        break;
      case 'CACHE_UPDATED':
        window.dispatchEvent(new CustomEvent('pwa-cache-updated', { detail: data }));
        break;
      case 'NOTIFICATION_RECEIVED':
        window.dispatchEvent(new CustomEvent('pwa-notification', { detail: data }));
        break;
    }
  }

  // Public methods
  async showInstallPrompt(): Promise<boolean> {
    if (!this.deferredPrompt) {
      return false;
    }

    try {
      await this.deferredPrompt.prompt();
      const { outcome } = await this.deferredPrompt.userChoice;
      
      this.deferredPrompt = null;
      
      return outcome === 'accepted';
    } catch (error) {
      console.error('Install prompt failed:', error);
      return false;
    }
  }

  isInstallable(): boolean {
    return !!this.deferredPrompt || (this.isIOS() && !this.isInstalled);
  }

  isAppInstalled(): boolean {
    return this.isInstalled;
  }

  async skipWaiting(): Promise<void> {
    if (this.swRegistration?.waiting) {
      this.swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
  }

  async cachePhoto(url: string): Promise<void> {
    if (this.swRegistration?.active) {
      this.swRegistration.active.postMessage({
        type: 'CACHE_PHOTO',
        url
      });
    }
  }

  async prefetchEvent(eventId: number): Promise<void> {
    if (this.swRegistration?.active) {
      this.swRegistration.active.postMessage({
        type: 'PREFETCH_EVENT',
        eventId
      });
    }
  }

  async requestNotificationPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      return 'denied';
    }

    if (Notification.permission === 'default') {
      return await Notification.requestPermission();
    }

    return Notification.permission;
  }

  async subscribeToPushNotifications(): Promise<PushSubscription | null> {
    if (!this.swRegistration) {
      return null;
    }

    try {
      const subscription = await this.swRegistration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(
          // VAPID public key - you would need to generate this
          'BEl62iUYgUivxIkv69yViEuiBIa40HI0DLb6GRDWN7eTdv6Hj0QqJk-M2-HWp3xEkBVCz9F3PTSQTrJ_FQ4dJ5I'
        )
      });

      // Send subscription to server
      await fetch('/api/push-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription),
        credentials: 'include'
      });

      return subscription;
    } catch (error) {
      console.error('Push subscription failed:', error);
      return null;
    }
  }

  private isIOS(): boolean {
    return /iPad|iPhone|iPod/.test(navigator.userAgent);
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }
}

// Offline storage utilities
export class OfflineStorage {
  private dbName = 'kieki-offline';
  private version = 1;
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create object stores
        if (!db.objectStoreNames.contains('pending-uploads')) {
          const uploadStore = db.createObjectStore('pending-uploads', { keyPath: 'id', autoIncrement: true });
          uploadStore.createIndex('eventId', 'eventId', { unique: false });
        }

        if (!db.objectStoreNames.contains('pending-cart')) {
          db.createObjectStore('pending-cart', { keyPath: 'id', autoIncrement: true });
        }

        if (!db.objectStoreNames.contains('cached-events')) {
          const eventStore = db.createObjectStore('cached-events', { keyPath: 'id' });
          eventStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
      };
    });
  }

  async addPendingUpload(upload: any): Promise<void> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['pending-uploads'], 'readwrite');
      const store = transaction.objectStore('pending-uploads');
      
      const request = store.add({
        ...upload,
        timestamp: Date.now()
      });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getPendingUploads(): Promise<any[]> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['pending-uploads'], 'readonly');
      const store = transaction.objectStore('pending-uploads');
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async removePendingUpload(id: number): Promise<void> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['pending-uploads'], 'readwrite');
      const store = transaction.objectStore('pending-uploads');
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async cacheEvent(event: any): Promise<void> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cached-events'], 'readwrite');
      const store = transaction.objectStore('cached-events');
      
      const request = store.put({
        ...event,
        timestamp: Date.now()
      });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

// Background sync utilities
export class BackgroundSync {
  static async registerPhotoUpload(): Promise<void> {
    if ('serviceWorker' in navigator && 'sync' in (window as any).ServiceWorkerRegistration.prototype) {
      const registration = await navigator.serviceWorker.ready;
      await (registration as any).sync.register('photo-upload');
    }
  }

  static async registerCartSync(): Promise<void> {
    if ('serviceWorker' in navigator && 'sync' in (window as any).ServiceWorkerRegistration.prototype) {
      const registration = await navigator.serviceWorker.ready;
      await (registration as any).sync.register('cart-sync');
    }
  }
}

// Initialize PWA
export const pwaManager = new PWAManager();
export const offlineStorage = new OfflineStorage();