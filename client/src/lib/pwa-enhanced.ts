// Enhanced PWA capabilities with advanced error recovery and offline sync
import { errorLogger } from './error-logger';

interface SyncTask {
  id: string;
  type: 'upload' | 'cart' | 'order' | 'notification';
  data: any;
  attempts: number;
  timestamp: number;
  maxRetries: number;
}

interface NetworkStatus {
  online: boolean;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
}

export class EnhancedPWA {
  private syncQueue: SyncTask[] = [];
  private maxRetries = 3;
  private retryDelay = 5000;
  private networkStatus: NetworkStatus = { online: navigator.onLine };
  private db: IDBDatabase | null = null;

  constructor() {
    this.initIndexedDB();
    this.setupNetworkMonitoring();
    this.setupSyncQueue();
    this.registerMessageHandlers();
  }

  private async initIndexedDB(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('kieki-enhanced-pwa', 2);

      request.onerror = () => {
        errorLogger.log({
          type: 'javascript',
          message: 'Failed to open IndexedDB',
          stack: request.error?.toString()
        });
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Sync queue store
        if (!db.objectStoreNames.contains('sync-queue')) {
          const syncStore = db.createObjectStore('sync-queue', { keyPath: 'id' });
          syncStore.createIndex('type', 'type', { unique: false });
          syncStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        // Error logs store
        if (!db.objectStoreNames.contains('error-logs')) {
          const errorStore = db.createObjectStore('error-logs', { keyPath: 'id', autoIncrement: true });
          errorStore.createIndex('timestamp', 'timestamp', { unique: false });
          errorStore.createIndex('type', 'type', { unique: false });
        }

        // Offline cache metadata
        if (!db.objectStoreNames.contains('cache-metadata')) {
          const cacheStore = db.createObjectStore('cache-metadata', { keyPath: 'key' });
          cacheStore.createIndex('lastAccessed', 'lastAccessed', { unique: false });
        }

        // User preferences and settings
        if (!db.objectStoreNames.contains('user-settings')) {
          db.createObjectStore('user-settings', { keyPath: 'key' });
        }
      };
    });
  }

  private setupNetworkMonitoring(): void {
    const updateNetworkStatus = () => {
      const connection = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
      
      this.networkStatus = {
        online: navigator.onLine,
        effectiveType: connection?.effectiveType,
        downlink: connection?.downlink,
        rtt: connection?.rtt
      };

      if (this.networkStatus.online) {
        this.processSyncQueue();
      }

      // Dispatch custom event for components to listen
      window.dispatchEvent(new CustomEvent('network-status-change', {
        detail: this.networkStatus
      }));
    };

    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);
    
    // Listen for connection changes
    const connection = (navigator as any).connection;
    if (connection) {
      connection.addEventListener('change', updateNetworkStatus);
    }

    updateNetworkStatus();
  }

  private setupSyncQueue(): void {
    // Process sync queue every 30 seconds when online
    setInterval(() => {
      if (this.networkStatus.online) {
        this.processSyncQueue();
      }
    }, 30000);

    // Load existing sync tasks from IndexedDB
    this.loadSyncQueue();
  }

  private registerMessageHandlers(): void {
    navigator.serviceWorker?.addEventListener('message', (event) => {
      const { type, data } = event.data;

      switch (type) {
        case 'SYNC_FAILED':
          this.handleSyncFailure(data);
          break;
        case 'SYNC_SUCCESS':
          this.handleSyncSuccess(data);
          break;
        case 'CACHE_UPDATED':
          this.updateCacheMetadata(data);
          break;
        case 'NETWORK_ERROR':
          this.handleNetworkError(data);
          break;
      }
    });
  }

  private async loadSyncQueue(): Promise<void> {
    if (!this.db) return;

    const transaction = this.db.transaction(['sync-queue'], 'readonly');
    const store = transaction.objectStore('sync-queue');
    const request = store.getAll();

    request.onsuccess = () => {
      this.syncQueue = request.result;
      console.log(`Loaded ${this.syncQueue.length} sync tasks from storage`);
    };
  }

  async addToSyncQueue(task: Omit<SyncTask, 'id' | 'attempts' | 'timestamp'>): Promise<void> {
    const maxRetries = task.maxRetries || this.maxRetries;
    const syncTask: SyncTask = {
      id: `${task.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      attempts: 0,
      timestamp: Date.now(),
      type: task.type,
      data: task.data,
      maxRetries
    };

    this.syncQueue.push(syncTask);
    await this.saveSyncTask(syncTask);

    if (this.networkStatus.online) {
      this.processSyncQueue();
    }
  }

  private async saveSyncTask(task: SyncTask): Promise<void> {
    if (!this.db) return;

    const transaction = this.db.transaction(['sync-queue'], 'readwrite');
    const store = transaction.objectStore('sync-queue');
    await store.put(task);
  }

  private async removeSyncTask(taskId: string): Promise<void> {
    if (!this.db) return;

    this.syncQueue = this.syncQueue.filter(task => task.id !== taskId);
    
    const transaction = this.db.transaction(['sync-queue'], 'readwrite');
    const store = transaction.objectStore('sync-queue');
    await store.delete(taskId);
  }

  private async processSyncQueue(): Promise<void> {
    if (!this.networkStatus.online || this.syncQueue.length === 0) {
      return;
    }

    const tasksToProcess = this.syncQueue.filter(task => 
      task.attempts < task.maxRetries
    );

    for (const task of tasksToProcess) {
      try {
        await this.executeSync(task);
        await this.removeSyncTask(task.id);
        
        // Notify success
        window.dispatchEvent(new CustomEvent('sync-success', {
          detail: { task }
        }));

      } catch (error) {
        task.attempts++;
        await this.saveSyncTask(task);

        errorLogger.log({
          type: 'network',
          message: `Sync failed for task ${task.type}: ${(error as Error).message}`,
          stack: (error as Error).stack
        });

        if (task.attempts >= task.maxRetries) {
          // Max retries reached
          window.dispatchEvent(new CustomEvent('sync-failed', {
            detail: { task, error }
          }));
          await this.removeSyncTask(task.id);
        } else {
          // Schedule retry
          setTimeout(() => {
            this.processSyncQueue();
          }, this.retryDelay * task.attempts);
        }
      }
    }
  }

  private async executeSync(task: SyncTask): Promise<void> {
    switch (task.type) {
      case 'upload':
        await this.syncPhotoUpload(task.data);
        break;
      case 'cart':
        await this.syncCartAction(task.data);
        break;
      case 'order':
        await this.syncOrder(task.data);
        break;
      case 'notification':
        await this.syncNotification(task.data);
        break;
      default:
        throw new Error(`Unknown sync task type: ${task.type}`);
    }
  }

  private async syncPhotoUpload(data: any): Promise<void> {
    const formData = new FormData();
    
    // Reconstruct the upload data
    if (data.files) {
      data.files.forEach((file: any, index: number) => {
        formData.append('photos', file);
      });
    }
    
    formData.append('eventId', data.eventId);
    if (data.folderId) formData.append('folderId', data.folderId);

    const response = await fetch('/api/photos/upload', {
      method: 'POST',
      body: formData,
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
    }
  }

  private async syncCartAction(data: any): Promise<void> {
    const { action, photoId, sessionId } = data;
    
    const endpoint = action === 'add' ? 
      `/api/cart/${sessionId}/add` : 
      `/api/cart/${sessionId}/remove`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoId }),
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error(`Cart sync failed: ${response.status} ${response.statusText}`);
    }
  }

  private async syncOrder(data: any): Promise<void> {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error(`Order sync failed: ${response.status} ${response.statusText}`);
    }
  }

  private async syncNotification(data: any): Promise<void> {
    const response = await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error(`Notification sync failed: ${response.status} ${response.statusText}`);
    }
  }

  private handleSyncFailure(data: any): void {
    errorLogger.log({
      type: 'network',
      message: `Background sync failed: ${data.error}`,
      stack: data.stack
    });

    // Show user notification about sync failure
    window.dispatchEvent(new CustomEvent('sync-error', {
      detail: { message: 'Some changes could not be synced. They will retry automatically.' }
    }));
  }

  private handleSyncSuccess(data: any): void {
    console.log('Background sync successful:', data);
  }

  private async updateCacheMetadata(data: any): Promise<void> {
    if (!this.db) return;

    const transaction = this.db.transaction(['cache-metadata'], 'readwrite');
    const store = transaction.objectStore('cache-metadata');
    
    await store.put({
      key: data.url,
      lastAccessed: Date.now(),
      size: data.size,
      type: data.type
    });
  }

  private handleNetworkError(data: any): void {
    errorLogger.log({
      type: 'network',
      message: `Network error: ${data.message}`,
      url: data.url
    });
  }

  // Public methods for components to use
  async enableOfflineMode(): Promise<void> {
    // Cache critical resources
    await this.cacheEssentialResources();
    
    // Store user preference
    await this.setUserSetting('offline-mode-enabled', true);
  }

  async disableOfflineMode(): Promise<void> {
    await this.setUserSetting('offline-mode-enabled', false);
  }

  private async cacheEssentialResources(): Promise<void> {
    const resourcesToCache = [
      '/api/events',
      '/api/auth/me',
      // Add more critical API endpoints
    ];

    for (const resource of resourcesToCache) {
      try {
        const response = await fetch(resource);
        if (response.ok) {
          // Cache is handled by service worker
          console.log(`Cached: ${resource}`);
        }
      } catch (error) {
        console.warn(`Failed to cache: ${resource}`, error);
      }
    }
  }

  private async setUserSetting(key: string, value: any): Promise<void> {
    if (!this.db) return;

    const transaction = this.db.transaction(['user-settings'], 'readwrite');
    const store = transaction.objectStore('user-settings');
    await store.put({ key, value });
  }

  async getUserSetting(key: string): Promise<any> {
    if (!this.db) return null;

    const transaction = this.db.transaction(['user-settings'], 'readonly');
    const store = transaction.objectStore('user-settings');
    const request = store.get(key);

    return new Promise((resolve) => {
      request.onsuccess = () => resolve(request.result?.value);
      request.onerror = () => resolve(null);
    });
  }

  getNetworkStatus(): NetworkStatus {
    return this.networkStatus;
  }

  getSyncQueueStatus(): { pending: number; failed: number } {
    const pending = this.syncQueue.filter(task => task.attempts < task.maxRetries).length;
    const failed = this.syncQueue.filter(task => task.attempts >= task.maxRetries).length;
    return { pending, failed };
  }

  async clearSyncQueue(): Promise<void> {
    this.syncQueue = [];
    
    if (this.db) {
      const transaction = this.db.transaction(['sync-queue'], 'readwrite');
      const store = transaction.objectStore('sync-queue');
      await store.clear();
    }
  }

  async exportDiagnostics(): Promise<string> {
    const diagnostics = {
      networkStatus: this.networkStatus,
      syncQueue: this.getSyncQueueStatus(),
      errorLogs: errorLogger.getLogs().slice(-50), // Last 50 errors
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString(),
      isOnline: navigator.onLine,
      serviceWorkerReady: !!(await navigator.serviceWorker?.ready)
    };

    return JSON.stringify(diagnostics, null, 2);
  }
}

export const enhancedPWA = new EnhancedPWA();