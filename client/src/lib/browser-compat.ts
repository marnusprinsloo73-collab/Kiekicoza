// Lightweight Browser Compatibility for Kieki Photo Marketplace

// Object.assign polyfill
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

// Array.from polyfill
if (!Array.from) {
  Array.from = function(arrayLike: any, mapFn?: Function, thisArg?: any) {
    const items = Object(arrayLike);
    const len = parseInt(items.length) || 0;
    const result = new Array(len);
    let k = 0;
    while (k < len) {
      if (mapFn) {
        result[k] = mapFn.call(thisArg, items[k], k);
      } else {
        result[k] = items[k];
      }
      k++;
    }
    return result;
  };
}

// Array.includes polyfill
if (!Array.prototype.includes) {
  Array.prototype.includes = function(searchElement: any, fromIndex?: number) {
    if (this == null) {
      throw new TypeError('Array.prototype.includes called on null or undefined');
    }
    const O = Object(this);
    const len = parseInt(O.length) || 0;
    if (len === 0) return false;
    const n = fromIndex || 0;
    let k = Math.max(n >= 0 ? n : len + n, 0);
    while (k < len) {
      if (O[k] === searchElement) return true;
      k++;
    }
    return false;
  };
}

// String.includes polyfill
if (!String.prototype.includes) {
  String.prototype.includes = function(search: string, start?: number) {
    if (typeof start !== 'number') {
      start = 0;
    }
    if (start + search.length > this.length) {
      return false;
    } else {
      return this.indexOf(search, start) !== -1;
    }
  };
}

// Element.closest polyfill
if (!Element.prototype.closest) {
  Element.prototype.closest = function(selector: string) {
    let el: Element | null = this;
    while (el) {
      if (el.matches && el.matches(selector)) {
        return el;
      }
      el = el.parentElement;
    }
    return null;
  };
}

// Element.matches polyfill
if (!Element.prototype.matches) {
  Element.prototype.matches = 
    (Element.prototype as any).msMatchesSelector || 
    Element.prototype.webkitMatchesSelector ||
    function(this: Element, selector: string) {
      const matches = (this.document || this.ownerDocument).querySelectorAll(selector);
      let i = matches.length;
      while (--i >= 0 && matches.item(i) !== this) {}
      return i > -1;
    };
}

// Object.entries polyfill
if (!Object.entries) {
  Object.entries = function(obj: any) {
    const ownProps = Object.keys(obj);
    let i = ownProps.length;
    const resArray = new Array(i);
    while (i--) {
      resArray[i] = [ownProps[i], obj[ownProps[i]]];
    }
    return resArray;
  };
}

// Object.values polyfill
if (!Object.values) {
  Object.values = function(obj: any) {
    return Object.keys(obj).map(key => obj[key]);
  };
}

// Promise.finally polyfill
if (typeof Promise !== 'undefined' && !Promise.prototype.finally) {
  Promise.prototype.finally = function(callback?: (() => void) | null) {
    const P = this.constructor;
    return this.then(
      (value: any) => (P as any).resolve(callback && callback()).then(() => value),
      (reason: any) => (P as any).resolve(callback && callback()).then(() => { throw reason; })
    );
  };
}

// Intersection Observer simple polyfill
if (!('IntersectionObserver' in window)) {
  (window as any).IntersectionObserver = class {
    constructor(private callback: Function) {}
    
    observe(element: Element) {
      // Simple fallback: immediately call callback
      setTimeout(() => {
        this.callback([{ isIntersecting: true, target: element }]);
      }, 0);
    }
    
    unobserve() {}
    disconnect() {}
  };
}

// ResizeObserver simple polyfill
if (!('ResizeObserver' in window)) {
  (window as any).ResizeObserver = class {
    private elements = new Set<Element>();
    
    constructor(private callback: Function) {
      // Use window resize as fallback
      window.addEventListener('resize', this.handleResize.bind(this));
    }
    
    observe(element: Element) {
      this.elements.add(element);
      // Trigger initial callback
      setTimeout(() => {
        this.callback([{ target: element }]);
      }, 0);
    }
    
    unobserve(element: Element) {
      this.elements.delete(element);
    }
    
    disconnect() {
      this.elements.clear();
    }
    
    private handleResize() {
      if (this.elements.size > 0) {
        const entries = Array.from(this.elements).map(target => ({ target }));
        this.callback(entries);
      }
    }
  };
}

// CustomEvent polyfill for IE
if (!('CustomEvent' in window)) {
  (window as any).CustomEvent = function(event: string, params?: any) {
    params = params || { bubbles: false, cancelable: false, detail: null };
    const evt = document.createEvent('CustomEvent');
    evt.initCustomEvent(event, params.bubbles, params.cancelable, params.detail);
    return evt;
  };
}

// Performance API polyfill
if (!('performance' in window)) {
  (window as any).performance = {
    now: function() {
      return Date.now();
    },
    timing: {
      navigationStart: Date.now()
    }
  };
} else if (!window.performance.now) {
  window.performance.now = function() {
    return Date.now() - window.performance.timing.navigationStart;
  };
}

// requestAnimationFrame polyfill
if (!window.requestAnimationFrame) {
  window.requestAnimationFrame = function(callback: FrameRequestCallback) {
    return window.setTimeout(callback, 1000 / 60);
  };
}

if (!window.cancelAnimationFrame) {
  window.cancelAnimationFrame = function(id: number) {
    window.clearTimeout(id);
  };
}

// Console polyfill for IE
if (!window.console) {
  (window as any).console = {
    log: () => {},
    warn: () => {},
    error: () => {},
    info: () => {},
    debug: () => {}
  };
}

// AbortController polyfill
if (!('AbortController' in window)) {
  (window as any).AbortController = class {
    public signal: { aborted: boolean };
    
    constructor() {
      this.signal = { aborted: false };
    }
    
    abort() {
      this.signal.aborted = true;
    }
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
  sessionStorage: (() => {
    try {
      sessionStorage.setItem('test', 'test');
      sessionStorage.removeItem('test');
      return true;
    } catch {
      return false;
    }
  })(),
  indexedDB: 'indexedDB' in window,
  touchScreen: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
  geolocation: 'geolocation' in navigator,
  camera: 'mediaDevices' in navigator && 'getUserMedia' in navigator.mediaDevices,
  online: 'onLine' in navigator,
  connection: 'connection' in navigator,
  webp: (() => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      return canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0;
    } catch {
      return false;
    }
  })(),
  fullscreen: 'requestFullscreen' in document.documentElement ||
              'webkitRequestFullscreen' in document.documentElement ||
              'msRequestFullscreen' in document.documentElement,
  fileAPI: 'File' in window && 'FileReader' in window && 'FileList' in window && 'Blob' in window
};

// CSS feature detection
export const cssSupport = {
  customProperties: (() => {
    try {
      return CSS.supports('color', 'var(--test)');
    } catch {
      return false;
    }
  })(),
  grid: (() => {
    try {
      return CSS.supports('display', 'grid');
    } catch {
      return false;
    }
  })(),
  flexbox: (() => {
    try {
      return CSS.supports('display', 'flex');
    } catch {
      return false;
    }
  })(),
  transforms: (() => {
    try {
      return CSS.supports('transform', 'translateX(0)');
    } catch {
      return false;
    }
  })()
};

// Initialize browser compatibility
document.addEventListener('DOMContentLoaded', () => {
  // Add browser capability classes to body
  const classes = [];
  
  if (!browserSupport.serviceWorker) classes.push('no-sw');
  if (!browserSupport.touchScreen) classes.push('no-touch');
  if (!browserSupport.localStorage) classes.push('no-localstorage');
  if (!browserSupport.webp) classes.push('no-webp');
  if (!cssSupport.customProperties) classes.push('no-css-vars');
  if (!cssSupport.grid) classes.push('no-css-grid');
  if (!cssSupport.flexbox) classes.push('no-flexbox');
  
  document.body.classList.add(...classes);
  
  // Log browser capabilities in development
  if (process.env.NODE_ENV === 'development') {
    console.log('Browser Support:', browserSupport);
    console.log('CSS Support:', cssSupport);
  }
});

// Export utilities for components to use
export const isMobile = () => {
  return browserSupport.touchScreen || window.innerWidth < 768;
};

export const supportsCamera = () => {
  return browserSupport.camera;
};

export const supportsOffline = () => {
  return browserSupport.serviceWorker && browserSupport.localStorage;
};

export const supportsNotifications = () => {
  return browserSupport.pushNotifications;
};