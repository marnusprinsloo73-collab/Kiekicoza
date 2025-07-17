import React, { useEffect } from 'react';

interface PhotoProtectionProps {
  children: React.ReactNode;
  enabled?: boolean;
}

export const PhotoProtection: React.FC<PhotoProtectionProps> = ({ 
  children, 
  enabled = true 
}) => {
  useEffect(() => {
    if (!enabled) return;

    // Disable text selection and image dragging
    const disableSelect = (e: Event) => {
      e.preventDefault();
      return false;
    };

    // Disable right-click context menu
    const disableContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      return false;
    };

    // Disable drag and drop
    const disableDrag = (e: DragEvent) => {
      e.preventDefault();
      return false;
    };

    // Disable F12, Ctrl+Shift+I, Ctrl+U, and other dev tools shortcuts
    const disableDevTools = (e: KeyboardEvent) => {
      // F12
      if (e.keyCode === 123) {
        e.preventDefault();
        return false;
      }
      // Ctrl+Shift+I
      if (e.ctrlKey && e.shiftKey && e.keyCode === 73) {
        e.preventDefault();
        return false;
      }
      // Ctrl+U
      if (e.ctrlKey && e.keyCode === 85) {
        e.preventDefault();
        return false;
      }
      // Ctrl+S
      if (e.ctrlKey && e.keyCode === 83) {
        e.preventDefault();
        return false;
      }
      // Ctrl+A
      if (e.ctrlKey && e.keyCode === 65) {
        e.preventDefault();
        return false;
      }
      // Ctrl+P
      if (e.ctrlKey && e.keyCode === 80) {
        e.preventDefault();
        return false;
      }
      // Print Screen
      if (e.keyCode === 44) {
        e.preventDefault();
        return false;
      }
    };

    // Add event listeners
    document.addEventListener('selectstart', disableSelect);
    document.addEventListener('contextmenu', disableContextMenu);
    document.addEventListener('dragstart', disableDrag);
    document.addEventListener('keydown', disableDevTools);

    // CSS to prevent selection
    const style = document.createElement('style');
    style.innerHTML = `
      .photo-protection {
        -webkit-user-select: none;
        -moz-user-select: none;
        -ms-user-select: none;
        user-select: none;
        -webkit-user-drag: none;
        -khtml-user-drag: none;
        -moz-user-drag: none;
        -o-user-drag: none;
        user-drag: none;
        -webkit-touch-callout: none;
        -webkit-tap-highlight-color: transparent;
      }
      
      .photo-protection img {
        pointer-events: none;
        -webkit-user-drag: none;
        -khtml-user-drag: none;
        -moz-user-drag: none;
        -o-user-drag: none;
        user-drag: none;
      }
      
      .photo-protection::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: url('/kieki-watermark.png') repeat;
        background-size: auto;
        opacity: 0.5;
        pointer-events: none;
        z-index: 1;
        mix-blend-mode: overlay;
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.removeEventListener('selectstart', disableSelect);
      document.removeEventListener('contextmenu', disableContextMenu);
      document.removeEventListener('dragstart', disableDrag);
      document.removeEventListener('keydown', disableDevTools);
      document.head.removeChild(style);
    };
  }, [enabled]);

  return (
    <div className="photo-protection relative">
      {children}
    </div>
  );
};