import { useEffect, useState } from 'react';

interface UseExitIntentOptions {
  threshold?: number; // How close to the top of the page before triggering (in pixels)
  delay?: number; // Delay before showing popup after exit intent detected (in ms)
  cooldown?: number; // Time before exit intent can trigger again (in ms)
}

export function useExitIntent(options: UseExitIntentOptions = {}) {
  const { 
    threshold = 20, 
    delay = 0,
    cooldown = 60000 // 1 minute default cooldown
  } = options;
  
  const [showExitIntent, setShowExitIntent] = useState(false);
  const [lastShownTime, setLastShownTime] = useState<number | null>(null);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    
    const handleMouseLeave = (e: MouseEvent) => {
      // Check if mouse is leaving from the top of the viewport
      if (e.clientY <= threshold) {
        // Check cooldown period
        const now = Date.now();
        if (lastShownTime && now - lastShownTime < cooldown) {
          return;
        }
        
        // Don't show on mobile devices
        if (window.innerWidth < 768) {
          return;
        }
        
        // Check if user has already seen the popup this session
        const sessionKey = `exitIntent_${window.location.pathname}`;
        if (sessionStorage.getItem(sessionKey)) {
          return;
        }
        
        timeoutId = setTimeout(() => {
          setShowExitIntent(true);
          setLastShownTime(now);
          sessionStorage.setItem(sessionKey, 'shown');
        }, delay);
      }
    };
    
    const handleMouseEnter = () => {
      // Clear the timeout if mouse re-enters the page
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
    
    // Add event listeners
    document.addEventListener('mouseout', handleMouseLeave);
    document.addEventListener('mouseenter', handleMouseEnter);
    
    // Cleanup
    return () => {
      document.removeEventListener('mouseout', handleMouseLeave);
      document.removeEventListener('mouseenter', handleMouseEnter);
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [threshold, delay, cooldown, lastShownTime]);
  
  const dismissExitIntent = () => {
    setShowExitIntent(false);
  };
  
  const resetExitIntent = () => {
    setShowExitIntent(false);
    setLastShownTime(null);
    const sessionKey = `exitIntent_${window.location.pathname}`;
    sessionStorage.removeItem(sessionKey);
  };
  
  return {
    showExitIntent,
    dismissExitIntent,
    resetExitIntent
  };
}