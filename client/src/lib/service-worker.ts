// Simplified Service Worker Registration
export class ServiceWorkerManager {
  private static instance: ServiceWorkerManager;
  private registration: ServiceWorkerRegistration | null = null;

  private constructor() {}

  static getInstance(): ServiceWorkerManager {
    if (!ServiceWorkerManager.instance) {
      ServiceWorkerManager.instance = new ServiceWorkerManager();
    }
    return ServiceWorkerManager.instance;
  }

  async register(): Promise<boolean> {
    // Enhanced service worker detection
    if (!('serviceWorker' in navigator)) {
      console.log('Service Worker not supported in this browser');
      return false;
    }

    // Check if we're in a secure context (required for service workers)
    if (!window.isSecureContext) {
      console.log('Service Worker requires secure context (HTTPS)');
      return false;
    }

    try {
      console.log('Registering Service Worker...');
      
      // Wait for page to be fully loaded
      if (document.readyState !== 'complete') {
        await new Promise(resolve => window.addEventListener('load', resolve));
      }
      
      this.registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
        updateViaCache: 'none',
        type: 'classic'
      });

      console.log('Service Worker registered successfully:', this.registration.scope);

      // Handle updates
      this.registration.addEventListener('updatefound', () => {
        const newWorker = this.registration?.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('New Service Worker available');
              window.dispatchEvent(new CustomEvent('sw-updated'));
            }
          });
        }
      });

      // Handle controller changes
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        console.log('Service Worker controller changed');
        window.dispatchEvent(new CustomEvent('sw-updated'));
      });

      return true;
    } catch (error) {
      console.error('Service Worker registration failed:', error);
      return false;
    }
  }

  async update(): Promise<boolean> {
    if (this.registration) {
      try {
        await this.registration.update();
        return true;
      } catch (error) {
        console.error('Service Worker update failed:', error);
        return false;
      }
    }
    return false;
  }

  async unregister(): Promise<boolean> {
    if (this.registration) {
      try {
        const unregistered = await this.registration.unregister();
        if (unregistered) {
          console.log('Service Worker unregistered successfully');
          this.registration = null;
        }
        return unregistered;
      } catch (error) {
        console.error('Service Worker unregistration failed:', error);
        return false;
      }
    }
    return false;
  }

  getRegistration(): ServiceWorkerRegistration | null {
    return this.registration;
  }

  isRegistered(): boolean {
    return !!this.registration;
  }
}

// Auto-initialize on module load
const swManager = ServiceWorkerManager.getInstance();

// Register when page loads
window.addEventListener('load', () => {
  swManager.register();
});

export default swManager;