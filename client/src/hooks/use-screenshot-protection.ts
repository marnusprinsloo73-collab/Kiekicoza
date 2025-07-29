import { useEffect } from 'react';

export const useScreenshotProtection = (enabled: boolean = true) => {
  useEffect(() => {
    if (!enabled) return;

    // Lightweight image-only protection
    const preventImageCapture = () => {
      // Add CSS to protect only images, not block all interactions
      const style = document.createElement('style');
      style.textContent = `
        .photo-protected img, .watermarked-image img {
          -webkit-user-select: none !important;
          -moz-user-select: none !important;
          -ms-user-select: none !important;
          user-select: none !important;
          -webkit-touch-callout: none !important;
          -webkit-user-drag: none !important;
          -khtml-user-drag: none !important;
          -moz-user-drag: none !important;
          -o-user-drag: none !important;
          user-drag: none !important;
          drag: none !important;
        }
        @media print {
          .photo-protected img, .watermarked-image img {
            display: none !important;
          }
        }
      `;
      document.head.appendChild(style);
    };

    // Simplified protection - no aggressive detection that blocks functionality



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

    // Light keyboard protection - only block print screen
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only block print screen to avoid breaking site functionality
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        showProtectionWarning();
      }
    };

    // Prevent right-click on images only
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'IMG' || target.closest('.watermarked-image') || target.closest('.photo-protected')) {
        e.preventDefault();
        showProtectionWarning();
      }
    };

    // Initialize lightweight protection
    preventImageCapture();

    // Add minimal event listeners
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('contextmenu', handleContextMenu);
    
    // Prevent drag on images only
    document.addEventListener('dragstart', (e) => {
      if (e.target instanceof HTMLImageElement) {
        e.preventDefault();
        showProtectionWarning();
      }
    });

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [enabled]);
};