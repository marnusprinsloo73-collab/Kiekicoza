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

    const detectDevTools = () => {
      // Only trigger if the size difference is significant AND the zoom level is normal
      // This prevents false positives from browser zoom
      const zoomLevel = window.devicePixelRatio;
      const widthThreshold = window.outerWidth - window.innerWidth > threshold;
      const heightThreshold = window.outerHeight - window.innerHeight > threshold;
      
      // Only warn if zoom is at normal level (1.0) to avoid zoom false positives
      if ((widthThreshold || heightThreshold) && Math.abs(zoomLevel - 1.0) < 0.1) {
        if (!devtools.open) {
          devtools.open = true;
          showDevToolsWarning();
        }
      } else {
        devtools.open = false;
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

    // Monitor for screenshots
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // User might be taking a screenshot
        setTimeout(() => {
          if (!document.hidden) {
            showProtectionWarning();
          }
        }, 100);
      }
    };

    // Monitor for print screen (but allow zoom shortcuts)
    const handleKeyDown = (e: KeyboardEvent) => {
      // Allow Ctrl/Cmd + Plus/Minus for zoom
      if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '-' || e.key === '0')) {
        return; // Allow zoom shortcuts
      }
      
      // Block only PrintScreen, not F12 (F12 can be used for zoom in some browsers)
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        showProtectionWarning();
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

    // Add event listeners
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('resize', handleResize);

    // Initial detection
    detectDevTools();
    detectScreenshotTools();

    // Periodic checks
    const interval = setInterval(() => {
      detectDevTools();
      detectScreenshotTools();
    }, 1000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('resize', handleResize);
      clearInterval(interval);
    };
  }, [enabled]);
};