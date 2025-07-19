// Mobile-specific optimizations and responsive enhancements
export class MobileOptimizationManager {
  private static viewport: HTMLMetaElement | null = null;
  private static isInitialized = false;

  // Initialize mobile optimizations
  static init(): void {
    if (this.isInitialized) return;
    
    this.setupViewport();
    this.setupTouchOptimizations();
    this.setupKeyboardHandling();
    this.setupOrientationHandling();
    this.setupPerformanceOptimizations();
    this.setupAccessibilityEnhancements();
    this.setupEnhancedGestureSupport();
    
    this.isInitialized = true;
  }

  // Setup optimal viewport for mobile
  private static setupViewport(): void {
    this.viewport = document.querySelector('meta[name="viewport"]');
    if (!this.viewport) {
      this.viewport = document.createElement('meta');
      this.viewport.name = 'viewport';
      document.head.appendChild(this.viewport);
    }
    
    // Optimal viewport for PWA mobile experience
    this.viewport.content = 'width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes, viewport-fit=cover';
  }

  // Optimize touch interactions
  private static setupTouchOptimizations(): void {
    // Improve touch response time
    document.addEventListener('touchstart', () => {}, { passive: true });
    
    // Add touch feedback to interactive elements
    const style = document.createElement('style');
    style.textContent = `
      .touch-feedback {
        transition: transform 0.1s ease-out, background-color 0.1s ease-out;
      }
      
      .touch-feedback:active {
        transform: scale(0.98);
        background-color: rgba(0, 0, 0, 0.05);
      }
      
      /* Better touch targets */
      button, a, [role="button"] {
        min-height: 44px;
        min-width: 44px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      
      /* Improve form inputs on mobile */
      input, textarea, select {
        font-size: 16px; /* Prevent zoom on iOS */
        border-radius: 8px;
        padding: 12px 16px;
      }
      
      /* Optimize scroll performance */
      .scroll-container {
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain;
        scroll-behavior: smooth;
      }
    `;
    document.head.appendChild(style);
    
    // Add touch feedback class to interactive elements
    this.addTouchFeedback();
  }

  // Add touch feedback to buttons and links
  private static addTouchFeedback(): void {
    const selectors = 'button, a, [role="button"], .clickable';
    const elements = document.querySelectorAll(selectors);
    
    elements.forEach(element => {
      if (!element.classList.contains('touch-feedback')) {
        element.classList.add('touch-feedback');
      }
    });
    
    // Observer for dynamically added elements
    const observer = new MutationObserver(mutations => {
      mutations.forEach(mutation => {
        mutation.addedNodes.forEach(node => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const element = node as Element;
            if (element.matches && element.matches(selectors)) {
              element.classList.add('touch-feedback');
            }
            // Check children too
            element.querySelectorAll?.(selectors).forEach(child => {
              child.classList.add('touch-feedback');
            });
          }
        });
      });
    });
    
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // Handle virtual keyboard on mobile
  private static setupKeyboardHandling(): void {
    let initialViewportHeight = window.innerHeight;
    
    const handleResize = () => {
      const currentHeight = window.innerHeight;
      const heightDifference = initialViewportHeight - currentHeight;
      
      // Virtual keyboard is likely open if height decreased significantly
      if (heightDifference > 150) {
        document.body.classList.add('keyboard-open');
        
        // Scroll active input into view
        const activeElement = document.activeElement as HTMLElement;
        if (activeElement && ['INPUT', 'TEXTAREA'].includes(activeElement.tagName)) {
          setTimeout(() => {
            activeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 300);
        }
      } else {
        document.body.classList.remove('keyboard-open');
      }
    };
    
    window.addEventListener('resize', handleResize);
    
    // Add keyboard-specific styles
    const keyboardStyle = document.createElement('style');
    keyboardStyle.textContent = `
      .keyboard-open {
        /* Adjust layout when keyboard is open */
      }
      
      .keyboard-open .fixed-bottom {
        display: none; /* Hide bottom navigation when keyboard is open */
      }
      
      .keyboard-open .pull-to-refresh-container {
        padding-bottom: 0; /* Reduce padding when keyboard is open */
      }
    `;
    document.head.appendChild(keyboardStyle);
  }

  // Handle device orientation changes
  private static setupOrientationHandling(): void {
    const handleOrientationChange = () => {
      // Force viewport recalculation
      if (this.viewport) {
        const content = this.viewport.content;
        this.viewport.content = 'width=1';
        setTimeout(() => {
          this.viewport!.content = content;
        }, 100);
      }
      
      // Dispatch custom event for components to react
      window.dispatchEvent(new CustomEvent('orientationchange-handled'));
    };
    
    window.addEventListener('orientationchange', handleOrientationChange);
    screen.orientation?.addEventListener('change', handleOrientationChange);
  }

  // Performance optimizations for mobile
  private static setupPerformanceOptimizations(): void {
    // Lazy load images when they come into view
    if ('IntersectionObserver' in window) {
      const imageObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const img = entry.target as HTMLImageElement;
            if (img.dataset.src) {
              img.src = img.dataset.src;
              img.removeAttribute('data-src');
              imageObserver.unobserve(img);
            }
          }
        });
      });
      
      // Observe all images with data-src
      document.querySelectorAll('img[data-src]').forEach(img => {
        imageObserver.observe(img);
      });
    }
    
    // Optimize animations for mobile
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (prefersReducedMotion.matches) {
      document.body.classList.add('reduce-motion');
    }
    
    prefersReducedMotion.addEventListener('change', (e) => {
      if (e.matches) {
        document.body.classList.add('reduce-motion');
      } else {
        document.body.classList.remove('reduce-motion');
      }
    });
  }

  // Accessibility enhancements for mobile
  private static setupAccessibilityEnhancements(): void {
    // Improve focus visibility on mobile
    const focusStyle = document.createElement('style');
    focusStyle.textContent = `
      /* Enhanced focus indicators for mobile */
      :focus-visible {
        outline: 3px solid #F39C12;
        outline-offset: 2px;
        border-radius: 4px;
      }
      
      /* High contrast mode support */
      @media (prefers-contrast: high) {
        button, a, input, textarea, select {
          border: 2px solid currentColor;
        }
      }
      
      /* Reduce motion for animations */
      .reduce-motion * {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
      }
    `;
    document.head.appendChild(focusStyle);
    
    // Announce page changes to screen readers
    this.setupScreenReaderAnnouncements();
  }

  // Setup screen reader announcements
  private static setupScreenReaderAnnouncements(): void {
    // Create aria-live region for announcements
    const announcer = document.createElement('div');
    announcer.id = 'mobile-announcer';
    announcer.setAttribute('aria-live', 'polite');
    announcer.setAttribute('aria-atomic', 'true');
    announcer.style.cssText = `
      position: absolute;
      left: -10000px;
      width: 1px;
      height: 1px;
      overflow: hidden;
    `;
    document.body.appendChild(announcer);
  }

  // Announce messages to screen readers
  static announce(message: string): void {
    const announcer = document.getElementById('mobile-announcer');
    if (announcer) {
      announcer.textContent = message;
      setTimeout(() => {
        announcer.textContent = '';
      }, 1000);
    }
  }

  // Optimize layout for current screen size
  static optimizeForScreen(): void {
    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;
    
    // Add screen size classes for responsive design
    document.body.classList.remove('screen-xs', 'screen-sm', 'screen-md', 'screen-lg');
    
    if (screenWidth < 480) {
      document.body.classList.add('screen-xs');
    } else if (screenWidth < 768) {
      document.body.classList.add('screen-sm');
    } else if (screenWidth < 1024) {
      document.body.classList.add('screen-md');
    } else {
      document.body.classList.add('screen-lg');
    }
    
    // Optimize for very small screens
    if (screenHeight < 600) {
      document.body.classList.add('screen-short');
    } else {
      document.body.classList.remove('screen-short');
    }
  }

  // Check if device is mobile
  static isMobile(): boolean {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           window.innerWidth <= 768;
  }

  // Check if device supports touch
  static isTouchDevice(): boolean {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }

  // Enhanced gesture support setup
  private static setupEnhancedGestureSupport(): void {
    // Add global gesture optimization styles
    const gestureStyle = document.createElement('style');
    gestureStyle.textContent = `
      /* Enhanced gesture responsiveness */
      * {
        -webkit-tap-highlight-color: transparent;
        tap-highlight-color: transparent;
      }
      
      /* Improved touch target sizes */
      button, [role="button"], .clickable, .touch-target {
        min-height: 44px;
        min-width: 44px;
        padding: 8px 12px;
        touch-action: manipulation;
      }
      
      /* Gesture feedback */
      .gesture-active {
        transform: scale(0.98);
        transition: transform 0.1s ease-out;
      }
      
      /* Photo gallery touch improvements */
      .photo-grid {
        touch-action: pan-y;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain;
      }
      
      .photo-grid > * {
        touch-action: manipulation;
        user-select: none;
        -webkit-user-select: none;
      }
      
      /* Mobile modal optimizations */
      .mobile-modal {
        touch-action: none;
        -webkit-user-select: none;
        user-select: none;
        overscroll-behavior: contain;
      }
    `;
    document.head.appendChild(gestureStyle);
    
    // Auto-enhance touch targets on page
    this.enhanceAllTouchTargets();
    
    // Setup mutation observer for dynamic content
    this.setupDynamicTouchTargetEnhancement();
  }
  
  // Enhance all existing touch targets
  private static enhanceAllTouchTargets(): void {
    const targets = document.querySelectorAll('button, a, [role="button"], .clickable, input[type="button"], input[type="submit"]');
    targets.forEach(target => {
      if (!target.classList.contains('touch-feedback')) {
        target.classList.add('touch-feedback');
      }
    });
  }
  
  // Setup observer for dynamically added elements
  private static setupDynamicTouchTargetEnhancement(): void {
    const observer = new MutationObserver(mutations => {
      mutations.forEach(mutation => {
        mutation.addedNodes.forEach(node => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const element = node as Element;
            
            // Check if the element itself is a touch target
            if (this.isTouchTarget(element)) {
              element.classList.add('touch-feedback');
            }
            
            // Check children
            const touchTargets = element.querySelectorAll?.('button, a, [role="button"], .clickable, input[type="button"], input[type="submit"]');
            touchTargets?.forEach(target => {
              if (!target.classList.contains('touch-feedback')) {
                target.classList.add('touch-feedback');
              }
            });
          }
        });
      });
    });
    
    observer.observe(document.body, { childList: true, subtree: true });
  }
  
  // Check if element is a touch target
  private static isTouchTarget(element: Element): boolean {
    const touchTargetSelectors = ['button', 'a', '[role="button"]', '.clickable', 'input[type="button"]', 'input[type="submit"]'];
    return touchTargetSelectors.some(selector => element.matches(selector));
  }

  // Get safe area insets for notched devices
  static getSafeAreaInsets(): { top: number; bottom: number; left: number; right: number } {
    const style = getComputedStyle(document.documentElement);
    return {
      top: parseInt(style.getPropertyValue('--safe-area-inset-top') || '0'),
      bottom: parseInt(style.getPropertyValue('--safe-area-inset-bottom') || '0'),
      left: parseInt(style.getPropertyValue('--safe-area-inset-left') || '0'),
      right: parseInt(style.getPropertyValue('--safe-area-inset-right') || '0')
    };
  }
  
  // Global gesture feedback utility
  static addGestureFeedback(element: HTMLElement): void {
    element.addEventListener('touchstart', () => {
      element.classList.add('gesture-active');
    }, { passive: true });
    
    element.addEventListener('touchend', () => {
      element.classList.remove('gesture-active');
    }, { passive: true });
    
    element.addEventListener('touchcancel', () => {
      element.classList.remove('gesture-active');
    }, { passive: true });
  }
}