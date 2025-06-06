// Simple Browser Compatibility for Kieki Photo Marketplace

// Basic polyfills for essential functionality
if (!Object.assign) {
  Object.assign = function(target: any, ...sources: any[]) {
    if (target == null) {
      throw new TypeError('Cannot convert undefined or null to object');
    }
    const to = Object(target);
    for (let index = 0; index < sources.length; index++) {
      const nextSource = sources[index];
      if (nextSource != null) {
        for (const nextKey in nextSource) {
          if (Object.prototype.hasOwnProperty.call(nextSource, nextKey)) {
            to[nextKey] = nextSource[nextKey];
          }
        }
      }
    }
    return to;
  };
}

if (!Array.from) {
  Array.from = function(arrayLike: any) {
    const items = Object(arrayLike);
    const len = parseInt(items.length) || 0;
    const result = new Array(len);
    for (let k = 0; k < len; k++) {
      result[k] = items[k];
    }
    return result;
  };
}

if (!Array.prototype.includes) {
  Array.prototype.includes = function(searchElement: any) {
    return this.indexOf(searchElement) !== -1;
  };
}

// Browser feature detection
export const browserSupport = {
  serviceWorker: 'serviceWorker' in navigator,
  pushNotifications: 'PushManager' in window && 'Notification' in window,
  localStorage: (() => {
    try {
      localStorage.setItem('test', 'test');
      localStorage.removeItem('test');
      return true;
    } catch {
      return false;
    }
  })(),
  touchScreen: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
  geolocation: 'geolocation' in navigator,
  camera: 'mediaDevices' in navigator,
  online: 'onLine' in navigator,
  fileAPI: 'File' in window && 'FileReader' in window,
  webp: (() => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      return canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0;
    } catch {
      return false;
    }
  })()
};

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
  const classes = [];
  
  if (!browserSupport.serviceWorker) classes.push('no-sw');
  if (!browserSupport.touchScreen) classes.push('no-touch');
  if (!browserSupport.localStorage) classes.push('no-localstorage');
  if (!browserSupport.webp) classes.push('no-webp');
  
  document.body.classList.add(...classes);
});

// Utility functions
export const isMobile = () => browserSupport.touchScreen || window.innerWidth < 768;
export const supportsCamera = () => browserSupport.camera;
export const supportsOffline = () => browserSupport.serviceWorker && browserSupport.localStorage;