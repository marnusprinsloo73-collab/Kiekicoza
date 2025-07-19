import { useEffect, useRef } from 'react';
import { EnhancedMobileGestures, type GestureCallbacks, type TouchGestureOptions } from '@/lib/enhanced-mobile-gestures';

/**
 * Hook for easy integration of enhanced mobile gestures
 */
export function useEnhancedMobileGestures(
  callbacks: GestureCallbacks,
  options?: TouchGestureOptions
) {
  const elementRef = useRef<HTMLElement | null>(null);
  const gestureManagerRef = useRef<EnhancedMobileGestures | null>(null);

  useEffect(() => {
    if (!elementRef.current) return;

    // Initialize gesture manager
    gestureManagerRef.current = new EnhancedMobileGestures(
      elementRef.current,
      callbacks,
      options
    );

    // Cleanup on unmount
    return () => {
      gestureManagerRef.current?.destroy();
    };
  }, [callbacks, options]);

  // Cleanup when element changes
  useEffect(() => {
    return () => {
      if (gestureManagerRef.current) {
        gestureManagerRef.current.destroy();
        gestureManagerRef.current = null;
      }
    };
  }, []);

  return elementRef;
}

/**
 * Hook specifically for photo gallery gestures
 */
export function usePhotoGalleryGestures(
  onSwipeLeft: () => void,
  onSwipeRight: () => void,
  onSwipeDown: () => void,
  onPinchZoom?: (scale: number) => void,
  onDoubleTap?: (x: number, y: number) => void,
  onSingleTap?: () => void
) {
  return useEnhancedMobileGestures(
    {
      onSwipe: (event) => {
        switch (event.direction) {
          case 'left':
            if (event.velocity > 0.3 || event.distance > 50) {
              onSwipeLeft();
            }
            break;
          case 'right':
            if (event.velocity > 0.3 || event.distance > 50) {
              onSwipeRight();
            }
            break;
          case 'down':
            if (event.distance > 80) {
              onSwipeDown();
            }
            break;
        }
      },
      onPinch: (event) => {
        onPinchZoom?.(event.scale);
      },
      onTap: (event) => {
        if (event.tapCount === 1) {
          onSingleTap?.();
        } else if (event.tapCount === 2) {
          onDoubleTap?.(event.x, event.y);
        }
      }
    },
    {
      threshold: 30,
      swipeVelocityThreshold: 0.3,
      enableSwipe: true,
      enablePinch: !!onPinchZoom,
      enableLongPress: false
    }
  );
}

/**
 * Hook for scroll container gestures
 */
export function useScrollContainerGestures(
  onPullToRefresh?: () => Promise<void>,
  onReachEnd?: () => void
) {
  const elementRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!elementRef.current) return;

    const element = elementRef.current;
    let isRefreshing = false;
    let startY = 0;
    let pullDistance = 0;

    const handleTouchStart = (e: TouchEvent) => {
      if (element.scrollTop === 0 && !isRefreshing) {
        startY = e.touches[0].clientY;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (element.scrollTop === 0 && !isRefreshing && startY > 0) {
        const currentY = e.touches[0].clientY;
        pullDistance = Math.max(0, currentY - startY);

        if (pullDistance > 10) {
          e.preventDefault();
        }
      }
    };

    const handleTouchEnd = async () => {
      if (pullDistance > 60 && !isRefreshing && onPullToRefresh) {
        isRefreshing = true;
        try {
          await onPullToRefresh();
        } finally {
          isRefreshing = false;
        }
      }
      startY = 0;
      pullDistance = 0;
    };

    const handleScroll = () => {
      if (onReachEnd) {
        const { scrollTop, scrollHeight, clientHeight } = element;
        if (scrollTop + clientHeight >= scrollHeight - 100) {
          onReachEnd();
        }
      }
    };

    element.addEventListener('touchstart', handleTouchStart, { passive: true });
    element.addEventListener('touchmove', handleTouchMove, { passive: false });
    element.addEventListener('touchend', handleTouchEnd, { passive: true });
    element.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      element.removeEventListener('touchstart', handleTouchStart);
      element.removeEventListener('touchmove', handleTouchMove);
      element.removeEventListener('touchend', handleTouchEnd);
      element.removeEventListener('scroll', handleScroll);
    };
  }, [onPullToRefresh, onReachEnd]);

  return elementRef;
}