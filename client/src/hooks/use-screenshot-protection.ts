import { useEffect } from 'react';

export const useScreenshotProtection = (enabled: boolean = true) => {
  useEffect(() => {
    if (!enabled) return;

    // Detect developer tools (but allow browser zoom)
    let devtools = {
      open: false,
      orientation: null as string | null
    };

    const threshold = 160;

    // Enhanced screenshot detection
    const preventScreenCapture = () => {
      // Add CSS to make content unselectable and prevent highlighting
      const style = document.createElement('style');
      style.textContent = `
        .screenshot-protected * {
          -webkit-user-select: none !important;
          -moz-user-select: none !important;
          -ms-user-select: none !important;
          user-select: none !important;
          -webkit-touch-callout: none !important;
          -webkit-tap-highlight-color: transparent !important;
          pointer-events: none !important;
        }
        .screenshot-protected img {
          -webkit-user-drag: none !important;
          -khtml-user-drag: none !important;
          -moz-user-drag: none !important;
          -o-user-drag: none !important;
          user-drag: none !important;
          drag: none !important;
        }
        @media print {
          .screenshot-protected {
            display: none !important;
          }
        }
      `;
      document.head.appendChild(style);
      
      // Apply protection class to body
      document.body.classList.add('screenshot-protected');
    };

    const detectDevTools = () => {
      // Multiple methods to detect dev tools
      const widthThreshold = window.outerWidth - window.innerWidth > threshold;
      const heightThreshold = window.outerHeight - window.innerHeight > threshold;
      
      // Console detection
      let consoleOpen = false;
      const element = new Image();
      Object.defineProperty(element, 'id', {
        get: function() {
          consoleOpen = true;
          return 'detect';
        }
      });
      console.log(element);
      
      if ((widthThreshold || heightThreshold || consoleOpen) && !devtools.open) {
        devtools.open = true;
        showDevToolsWarning();
        // Blur the entire page content
        document.body.style.filter = 'blur(10px)';
        document.body.style.pointerEvents = 'none';
      } else if (!widthThreshold && !heightThreshold && !consoleOpen && devtools.open) {
        devtools.open = false;
        document.body.style.filter = '';
        document.body.style.pointerEvents = '';
      }
    };

    // Check for common screenshot tools
    const detectScreenshotTools = () => {
      // Check for common screenshot extensions
      const scripts = document.querySelectorAll('script');
      for (let script of scripts) {
        const src = script.src;
        if (src.includes('screenshot') || src.includes('capture') || src.includes('record')) {
          showProtectionWarning();
          break;
        }
      }
    };

    const showDevToolsWarning = () => {
      const warning = document.createElement('div');
      warning.innerHTML = `
        <div style="
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.95);
          z-index: 999999;
          display: flex;
          justify-content: center;
          align-items: center;
          font-family: Arial, sans-serif;
          color: white;
        ">
          <div style="text-align: center; padding: 40px;">
            <div style="font-size: 48px; margin-bottom: 20px;">🚫</div>
            <h1 style="font-size: 32px; margin-bottom: 20px;">Developer Tools Detected</h1>
            <p style="font-size: 18px; margin-bottom: 30px;">
              This content is protected by copyright.<br>
              Please close developer tools to continue.
            </p>
            <button onclick="this.parentElement.parentElement.parentElement.remove()" style="
              background: #ff6b35;
              color: white;
              border: none;
              padding: 12px 24px;
              font-size: 16px;
              border-radius: 8px;
              cursor: pointer;
            ">
              I Understand
            </button>
          </div>
        </div>
      `;
      
      document.body.appendChild(warning);
    };

    const showProtectionWarning = () => {
      const warning = document.createElement('div');
      warning.innerHTML = `
        <div style="
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: rgba(0, 0, 0, 0.9);
          color: white;
          padding: 30px;
          border-radius: 15px;
          z-index: 10000;
          text-align: center;
          font-family: Arial, sans-serif;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
          max-width: 400px;
        ">
          <div style="color: #ff6b35; font-size: 32px; margin-bottom: 15px;">⚠️</div>
          <div style="font-size: 20px; font-weight: bold; margin-bottom: 15px;">Content Protected</div>
          <div style="font-size: 16px; opacity: 0.9; line-height: 1.4;">
            This image is protected by copyright.<br>
            Screenshots and downloads are not permitted.<br>
            Please purchase to obtain full resolution.
          </div>
        </div>
      `;
      
      document.body.appendChild(warning);
      
      setTimeout(() => {
        if (warning.parentNode) {
          warning.parentNode.removeChild(warning);
        }
      }, 4000);
    };

    // Enhanced screenshot monitoring
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // User might be taking a screenshot or switching apps
        setTimeout(() => {
          if (!document.hidden) {
            showProtectionWarning();
          }
        }, 100);
      }
    };

    // Comprehensive keyboard blocking
    const handleKeyDown = (e: KeyboardEvent) => {
      // Allow Ctrl/Cmd + Plus/Minus/0 for zoom
      if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '-' || e.key === '0')) {
        return;
      }
      
      // Block screenshot shortcuts
      const blocked = [
        'PrintScreen',
        'F12', // Developer tools
        'F11', // Full screen (can be used for screenshots)
      ];
      
      // Block common screenshot combinations
      if (e.key === 's' && (e.ctrlKey || e.metaKey) && e.shiftKey) {
        e.preventDefault();
        showProtectionWarning();
        return;
      }
      
      // Block developer tools shortcuts
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'I' || e.key === 'J' || e.key === 'C')) {
        e.preventDefault();
        showDevToolsWarning();
        return;
      }
      
      if (blocked.includes(e.key)) {
        e.preventDefault();
        if (e.key === 'F12') {
          showDevToolsWarning();
        } else {
          showProtectionWarning();
        }
      }
    };

    // Prevent right-click on images
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'IMG' || target.closest('.watermarked-image')) {
        e.preventDefault();
        showProtectionWarning();
      }
    };

    // Blur content when developer tools are detected
    const handleResize = () => {
      detectDevTools();
    };

    // Initialize protection
    preventScreenCapture();

    // Add event listeners
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('keydown', handleKeyDown, { capture: true });
    document.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('resize', handleResize);
    
    // Prevent drag and drop
    document.addEventListener('dragstart', (e) => {
      if (e.target instanceof HTMLImageElement) {
        e.preventDefault();
        showProtectionWarning();
      }
    });
    
    // Monitor for copy attempts
    document.addEventListener('copy', (e) => {
      e.preventDefault();
      showProtectionWarning();
    });

    // Initial detection
    detectDevTools();
    detectScreenshotTools();

    // More frequent checks for better protection
    const interval = setInterval(() => {
      detectDevTools();
      detectScreenshotTools();
    }, 500);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('resize', handleResize);
      clearInterval(interval);
    };
  }, [enabled]);
};