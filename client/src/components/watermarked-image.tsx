import React, { useState, useRef, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

interface WatermarkedImageProps {
  src: string;
  alt: string;
  className?: string;
  thumbnailUrl?: string;
  onLoad?: () => void;
  onError?: () => void;
  showWatermark?: boolean;
  watermarkText?: string;
  watermarkLogoUrl?: string;
}

export const WatermarkedImage: React.FC<WatermarkedImageProps> = ({
  src,
  alt,
  className = '',
  thumbnailUrl,
  onLoad,
  onError,
  showWatermark = true,
  watermarkText = "Kieki Photo Marketplace",
  watermarkLogoUrl = "/logo.png"
}) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // Prevent right-click context menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      showProtectionWarning();
    };

    // Prevent drag and drop
    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
      showProtectionWarning();
    };

    // Prevent keyboard shortcuts (Ctrl+S, Ctrl+Shift+I, F12, etc.)
    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent F12 (Developer Tools)
      if (e.key === 'F12') {
        e.preventDefault();
        showProtectionWarning();
      }
      
      // Prevent Ctrl+Shift+I (Developer Tools)
      if (e.ctrlKey && e.shiftKey && e.key === 'I') {
        e.preventDefault();
        showProtectionWarning();
      }
      
      // Prevent Ctrl+S (Save)
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        showProtectionWarning();
      }
      
      // Prevent Ctrl+U (View Source)
      if (e.ctrlKey && e.key === 'u') {
        e.preventDefault();
        showProtectionWarning();
      }
      
      // Prevent Ctrl+Shift+C (Inspect Element)
      if (e.ctrlKey && e.shiftKey && e.key === 'C') {
        e.preventDefault();
        showProtectionWarning();
      }
      
      // Prevent Print Screen
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        showProtectionWarning();
      }
    };

    const container = containerRef.current;
    if (container) {
      container.addEventListener('contextmenu', handleContextMenu);
      container.addEventListener('dragstart', handleDragStart);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      if (container) {
        container.removeEventListener('contextmenu', handleContextMenu);
        container.removeEventListener('dragstart', handleDragStart);
      }
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const showProtectionWarning = () => {
    // Create and show a temporary warning message
    const warning = document.createElement('div');
    warning.innerHTML = `
      <div style="
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(0, 0, 0, 0.9);
        color: white;
        padding: 20px;
        border-radius: 10px;
        z-index: 10000;
        text-align: center;
        font-family: Arial, sans-serif;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
      ">
        <div style="color: #ff6b35; font-size: 24px; margin-bottom: 10px;">⚠️</div>
        <div style="font-size: 18px; font-weight: bold; margin-bottom: 10px;">Content Protected</div>
        <div style="font-size: 14px; opacity: 0.8;">This image is copyrighted and protected.<br>Please purchase to download.</div>
      </div>
    `;
    
    document.body.appendChild(warning);
    
    // Remove warning after 3 seconds
    setTimeout(() => {
      if (warning.parentNode) {
        warning.parentNode.removeChild(warning);
      }
    }, 3000);
  };

  const handleImageLoad = () => {
    setImageLoaded(true);
    onLoad?.();
  };

  const handleImageError = () => {
    setImageError(true);
    onError?.();
  };

  // Prevent image selection
  const preventSelection = {
    userSelect: 'none' as const,
    MozUserSelect: 'none' as const,
    WebkitUserSelect: 'none' as const,
    msUserSelect: 'none' as const,
    WebkitTouchCallout: 'none' as const,
    KhtmlUserSelect: 'none' as const
    // Removed WebkitUserDrag to allow drag interactions
  };

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden ${className}`}
      style={{
        ...preventSelection,
        pointerEvents: 'auto'
      }}
    >
      {/* Main Image */}
      <img
        ref={imageRef}
        src={imageLoaded ? src : thumbnailUrl || src}
        alt={alt}
        onLoad={handleImageLoad}
        onError={handleImageError}
        onContextMenu={(e) => e.preventDefault()}
        // Removed drag prevention to allow natural drag interactions
        style={{
          ...preventSelection,
          pointerEvents: 'none',
          display: imageError ? 'none' : 'block'
        }}
        className="w-full h-full object-cover"
      />

      {/* Error State */}
      {imageError && (
        <div className="flex items-center justify-center h-full bg-gray-100 dark:bg-gray-800">
          <div className="text-center text-gray-500 dark:text-gray-400">
            <AlertTriangle className="mx-auto mb-2 h-8 w-8" />
            <p>Failed to load image</p>
          </div>
        </div>
      )}

      {/* Watermark Overlay - PNG with fallback */}
      {showWatermark && imageLoaded && !imageError && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(`
              <svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100">
                <text x="50%" y="50%" font-family="Arial, sans-serif" font-size="28" fill="rgba(255,255,255,0.9)" 
                      text-anchor="middle" dominant-baseline="middle" transform="rotate(45 100 50)" 
                      stroke="rgba(0,0,0,0.6)" stroke-width="1">
                  kieki.co.za
                </text>
              </svg>
            `)}")`,
            backgroundRepeat: 'repeat',
            backgroundSize: '25px 12px',
            opacity: 1,
            zIndex: 5
          }}
        />
      )}

      {/* Additional Protection Layer */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'transparent',
          zIndex: 1
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
    </div>
  );
};