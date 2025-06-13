// Data Persistence and Migration Management for PWA
export interface DataMigration {
  version: number;
  description: string;
  migrate: (data: any) => any;
}

export class DataPersistenceManager {
  private static readonly STORAGE_KEY = 'kieki_app_data';
  private static readonly VERSION_KEY = 'kieki_data_version';
  private static readonly CURRENT_VERSION = 1;

  private static migrations: DataMigration[] = [
    {
      version: 1,
      description: 'Initial data structure',
      migrate: (data: any) => ({
        cart: data?.cart || [],
        userPreferences: data?.userPreferences || {},
        offlineQueue: data?.offlineQueue || [],
        lastSync: data?.lastSync || null,
        ...data
      })
    }
  ];

  // Save data with versioning
  static saveData(key: string, data: any): void {
    try {
      const currentData = this.getAllData();
      currentData[key] = {
        data,
        timestamp: Date.now(),
        version: this.CURRENT_VERSION
      };

      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(currentData));
      localStorage.setItem(this.VERSION_KEY, this.CURRENT_VERSION.toString());
    } catch (error) {
      console.error('Failed to save data:', error);
      this.handleStorageError(error);
    }
  }

  // Load data with automatic migration
  static loadData(key: string): any {
    try {
      const allData = this.getAllData();
      const item = allData[key];
      
      if (!item) return null;

      // Check if migration is needed
      const currentVersion = parseInt(localStorage.getItem(this.VERSION_KEY) || '0');
      if (currentVersion < this.CURRENT_VERSION) {
        return this.migrateData(item.data, currentVersion);
      }

      return item.data;
    } catch (error) {
      console.error('Failed to load data:', error);
      return null;
    }
  }

  // Migrate data across versions
  private static migrateData(data: any, fromVersion: number): any {
    let migratedData = data;

    for (const migration of this.migrations) {
      if (migration.version > fromVersion) {
        console.log(`Migrating data to version ${migration.version}: ${migration.description}`);
        migratedData = migration.migrate(migratedData);
      }
    }

    return migratedData;
  }

  // Get all stored data
  private static getAllData(): any {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch (error) {
      console.error('Failed to parse stored data:', error);
      return {};
    }
  }

  // Backup data to IndexedDB for better reliability
  static async backupToIndexedDB(): Promise<void> {
    if (!('indexedDB' in window)) return;

    try {
      const db = await this.openIndexedDB();
      const transaction = db.transaction(['backups'], 'readwrite');
      const store = transaction.objectStore('backups');

      const backup = {
        id: 'main_backup',
        data: this.getAllData(),
        timestamp: Date.now(),
        version: this.CURRENT_VERSION
      };

      await store.put(backup);
    } catch (error) {
      console.error('Failed to backup to IndexedDB:', error);
    }
  }

  // Restore data from IndexedDB
  static async restoreFromIndexedDB(): Promise<boolean> {
    if (!('indexedDB' in window)) return false;

    try {
      const db = await this.openIndexedDB();
      const transaction = db.transaction(['backups'], 'readonly');
      const store = transaction.objectStore('backups');
      
      const request = store.get('main_backup');
      const backup = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });

      if (backup && (backup as any).data) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify((backup as any).data));
        localStorage.setItem(this.VERSION_KEY, (backup as any).version.toString());
        return true;
      }
    } catch (error) {
      console.error('Failed to restore from IndexedDB:', error);
    }

    return false;
  }

  // Open IndexedDB connection
  private static openIndexedDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('KiekiBackup', 1);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains('backups')) {
          db.createObjectStore('backups', { keyPath: 'id' });
        }
      };
    });
  }

  // Handle storage errors gracefully
  private static handleStorageError(error: any): void {
    if (error.name === 'QuotaExceededError') {
      // Clear old data to make space
      this.clearOldData();
    }
  }

  // Clear old data when storage is full
  private static clearOldData(): void {
    const data = this.getAllData();
    const now = Date.now();
    const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;

    // Remove data older than a week
    for (const key in data) {
      if (data[key].timestamp < oneWeekAgo) {
        delete data[key];
      }
    }

    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
  }

  // Export data for manual backup
  static exportData(): string {
    const data = {
      ...this.getAllData(),
      exportDate: new Date().toISOString(),
      version: this.CURRENT_VERSION
    };
    return JSON.stringify(data, null, 2);
  }

  // Import data from backup
  static importData(jsonData: string): boolean {
    try {
      const data = JSON.parse(jsonData);
      if (data.version <= this.CURRENT_VERSION) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
        return true;
      }
    } catch (error) {
      console.error('Failed to import data:', error);
    }
    return false;
  }

  // Sync data with server when online
  static async syncWithServer(): Promise<void> {
    if (!navigator.onLine) return;

    try {
      const localData = this.loadData('pendingSync') || [];
      
      for (const item of localData) {
        await fetch(item.endpoint, {
          method: item.method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item.data),
          credentials: 'include'
        });
      }

      // Clear synced data
      this.saveData('pendingSync', []);
      this.saveData('lastSync', Date.now());
    } catch (error) {
      console.error('Sync failed:', error);
    }
  }

  // Initialize persistence manager
  static init(): void {
    // Backup data periodically
    setInterval(() => {
      this.backupToIndexedDB();
    }, 5 * 60 * 1000); // Every 5 minutes

    // Sync when online
    window.addEventListener('online', () => {
      this.syncWithServer();
    });

    // Handle app updates
    window.addEventListener('beforeunload', () => {
      this.backupToIndexedDB();
    });
  }
}