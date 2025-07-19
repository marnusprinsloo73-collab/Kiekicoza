/**
 * Enhanced Mobile Gesture System
 * Comprehensive touch gesture handling for optimal mobile experience
 */

export interface TouchGestureOptions {
  threshold?: number;
  resistance?: number;
  enableSwipe?: boolean;
  enablePinch?: boolean;
  enableLongPress?: boolean;
  swipeVelocityThreshold?: number;
  longPressDelay?: number;
}

export interface SwipeGestureEvent {
  direction: 'left' | 'right' | 'up' | 'down';
  distance: number;
  velocity: number;
  duration: number;
  startPoint: { x: number; y: number };
  endPoint: { x: number; y: number };
}

export interface PinchGestureEvent {
  scale: number;
  deltaScale: number;
  center: { x: number; y: number };
  distance: number;
}

export interface TapGestureEvent {
  x: number;
  y: number;
  tapCount: number;
  duration: number;
}

export interface GestureCallbacks {
  onSwipe?: (event: SwipeGestureEvent) => void;
  onPinch?: (event: PinchGestureEvent) => void;
  onTap?: (event: TapGestureEvent) => void;
  onLongPress?: (event: TapGestureEvent) => void;
  onTouchStart?: (touches: TouchList) => void;
  onTouchMove?: (touches: TouchList) => void;
  onTouchEnd?: (touches: TouchList) => void;
}

export class EnhancedMobileGestures {
  private element: HTMLElement;
  private options: Required<TouchGestureOptions>;
  private callbacks: GestureCallbacks;
  
  // Touch tracking state
  private touchState = {
    isActive: false,
    startTime: 0,
    startPoint: { x: 0, y: 0 },
    currentPoint: { x: 0, y: 0 },
    lastPoint: { x: 0, y: 0 },
    touchCount: 0,
    tapCount: 0,
    lastTapTime: 0,
    longPressTimer: null as NodeJS.Timeout | null,
    velocity: { x: 0, y: 0 },
    lastMoveTime: 0
  };
  
  // Pinch/zoom state
  private pinchState = {
    isActive: false,
    startDistance: 0,
    currentDistance: 0,
    startScale: 1,
    currentScale: 1,
    center: { x: 0, y: 0 }
  };
  
  // Momentum tracking
  private momentumTracker = {
    positions: [] as Array<{ x: number; y: number; time: number }>,
    maxPoints: 5
  };

  constructor(
    element: HTMLElement, 
    callbacks: GestureCallbacks = {}, 
    options: TouchGestureOptions = {}
  ) {
    this.element = element;
    this.callbacks = callbacks;
    this.options = {
      threshold: options.threshold || 30,
      resistance: options.resistance || 2.5,
      enableSwipe: options.enableSwipe !== false,
      enablePinch: options.enablePinch !== false,
      enableLongPress: options.enableLongPress !== false,
      swipeVelocityThreshold: options.swipeVelocityThreshold || 0.3,
      longPressDelay: options.longPressDelay || 500
    };
    
    this.init();
  }
  
  private init(): void {
    // Remove default touch behaviors
    this.element.style.touchAction = 'manipulation';
    this.element.style.userSelect = 'none';
    this.element.style.webkitUserSelect = 'none';
    
    // Add passive event listeners for better performance
    this.element.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
    this.element.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
    this.element.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });
    this.element.addEventListener('touchcancel', this.handleTouchCancel.bind(this), { passive: true });
    
    // Prevent context menu on long press
    this.element.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  
  private handleTouchStart(event: TouchEvent): void {
    const touches = event.touches;
    const touch = touches[0];
    const now = Date.now();
    
    this.touchState.isActive = true;
    this.touchState.startTime = now;
    this.touchState.touchCount = touches.length;
    this.touchState.startPoint = { x: touch.clientX, y: touch.clientY };
    this.touchState.currentPoint = { x: touch.clientX, y: touch.clientY };
    this.touchState.lastPoint = { x: touch.clientX, y: touch.clientY };
    this.touchState.lastMoveTime = now;
    
    // Reset momentum tracker
    this.momentumTracker.positions = [{ 
      x: touch.clientX, 
      y: touch.clientY, 
      time: now 
    }];
    
    // Handle multi-touch (pinch gesture)
    if (touches.length === 2 && this.options.enablePinch) {
      this.initializePinch(touches);
    }
    
    // Handle long press
    if (this.options.enableLongPress && touches.length === 1) {
      this.touchState.longPressTimer = setTimeout(() => {
        if (this.touchState.isActive) {
          this.handleLongPress();
        }
      }, this.options.longPressDelay);
    }
    
    // Handle tap counting for double-tap detection
    if (touches.length === 1) {
      const timeSinceLastTap = now - this.touchState.lastTapTime;
      if (timeSinceLastTap < 300) {
        this.touchState.tapCount++;
      } else {
        this.touchState.tapCount = 1;
      }
    }
    
    this.callbacks.onTouchStart?.(touches);
  }
  
  private handleTouchMove(event: TouchEvent): void {
    if (!this.touchState.isActive) return;
    
    const touches = event.touches;
    const touch = touches[0];
    const now = Date.now();
    
    // Update current position
    this.touchState.currentPoint = { x: touch.clientX, y: touch.clientY };
    
    // Calculate velocity
    const deltaTime = now - this.touchState.lastMoveTime;
    if (deltaTime > 0) {
      this.touchState.velocity = {
        x: (touch.clientX - this.touchState.lastPoint.x) / deltaTime,
        y: (touch.clientY - this.touchState.lastPoint.y) / deltaTime
      };
    }
    
    // Update momentum tracker
    this.updateMomentumTracker(touch.clientX, touch.clientY, now);
    
    // Handle pinch gesture
    if (touches.length === 2 && this.options.enablePinch) {
      this.handlePinchMove(touches);
      event.preventDefault(); // Prevent default pinch behavior
    }
    
    // Cancel long press if moved too much
    if (this.touchState.longPressTimer) {
      const distance = this.calculateDistance(
        this.touchState.startPoint,
        this.touchState.currentPoint
      );
      if (distance > this.options.threshold / 2) {
        clearTimeout(this.touchState.longPressTimer);
        this.touchState.longPressTimer = null;
      }
    }
    
    this.touchState.lastPoint = { x: touch.clientX, y: touch.clientY };
    this.touchState.lastMoveTime = now;
    
    this.callbacks.onTouchMove?.(touches);
  }
  
  private handleTouchEnd(event: TouchEvent): void {
    if (!this.touchState.isActive) return;
    
    const remainingTouches = event.touches;
    const changedTouches = event.changedTouches;
    const now = Date.now();
    
    // Clear long press timer
    if (this.touchState.longPressTimer) {
      clearTimeout(this.touchState.longPressTimer);
      this.touchState.longPressTimer = null;
    }
    
    // Handle pinch end
    if (this.pinchState.isActive && remainingTouches.length < 2) {
      this.pinchState.isActive = false;
    }
    
    // Handle swipe gesture (only for single touch)
    if (this.touchState.touchCount === 1 && this.options.enableSwipe) {
      const distance = this.calculateDistance(
        this.touchState.startPoint,
        this.touchState.currentPoint
      );
      
      if (distance > this.options.threshold) {
        const velocity = this.calculateVelocity();
        if (velocity > this.options.swipeVelocityThreshold) {
          this.handleSwipe();
        }
      }
    }
    
    // Handle tap gesture
    if (remainingTouches.length === 0) {
      const distance = this.calculateDistance(
        this.touchState.startPoint,
        this.touchState.currentPoint
      );
      const duration = now - this.touchState.startTime;
      
      if (distance < this.options.threshold && duration < 500) {
        this.touchState.lastTapTime = now;
        setTimeout(() => {
          // Only trigger tap if no more taps occurred (avoid interference with double-tap)
          if (now === this.touchState.lastTapTime) {
            this.handleTap();
          }
        }, 200);
      }
      
      this.touchState.isActive = false;
    }
    
    this.callbacks.onTouchEnd?.(remainingTouches);
  }
  
  private handleTouchCancel(event: TouchEvent): void {
    this.reset();
  }
  
  private initializePinch(touches: TouchList): void {
    if (touches.length !== 2) return;
    
    const touch1 = touches[0];
    const touch2 = touches[1];
    
    this.pinchState.isActive = true;
    this.pinchState.startDistance = this.calculateTouchDistance(touch1, touch2);
    this.pinchState.currentDistance = this.pinchState.startDistance;
    this.pinchState.startScale = 1;
    this.pinchState.currentScale = 1;
    this.pinchState.center = this.calculateTouchCenter(touch1, touch2);
  }
  
  private handlePinchMove(touches: TouchList): void {
    if (!this.pinchState.isActive || touches.length !== 2) return;
    
    const touch1 = touches[0];
    const touch2 = touches[1];
    
    this.pinchState.currentDistance = this.calculateTouchDistance(touch1, touch2);
    this.pinchState.currentScale = this.pinchState.currentDistance / this.pinchState.startDistance;
    this.pinchState.center = this.calculateTouchCenter(touch1, touch2);
    
    const deltaScale = this.pinchState.currentScale - this.pinchState.startScale;
    
    const pinchEvent: PinchGestureEvent = {
      scale: this.pinchState.currentScale,
      deltaScale,
      center: this.pinchState.center,
      distance: this.pinchState.currentDistance
    };
    
    this.callbacks.onPinch?.(pinchEvent);
  }
  
  private handleSwipe(): void {
    const deltaX = this.touchState.currentPoint.x - this.touchState.startPoint.x;
    const deltaY = this.touchState.currentPoint.y - this.touchState.startPoint.y;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const duration = Date.now() - this.touchState.startTime;
    const velocity = this.calculateVelocity();
    
    let direction: 'left' | 'right' | 'up' | 'down';
    
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      direction = deltaX > 0 ? 'right' : 'left';
    } else {
      direction = deltaY > 0 ? 'down' : 'up';
    }
    
    const swipeEvent: SwipeGestureEvent = {
      direction,
      distance,
      velocity,
      duration,
      startPoint: this.touchState.startPoint,
      endPoint: this.touchState.currentPoint
    };
    
    this.callbacks.onSwipe?.(swipeEvent);
  }
  
  private handleTap(): void {
    const tapEvent: TapGestureEvent = {
      x: this.touchState.currentPoint.x,
      y: this.touchState.currentPoint.y,
      tapCount: this.touchState.tapCount,
      duration: Date.now() - this.touchState.startTime
    };
    
    this.callbacks.onTap?.(tapEvent);
  }
  
  private handleLongPress(): void {
    const longPressEvent: TapGestureEvent = {
      x: this.touchState.currentPoint.x,
      y: this.touchState.currentPoint.y,
      tapCount: 1,
      duration: Date.now() - this.touchState.startTime
    };
    
    this.callbacks.onLongPress?.(longPressEvent);
  }
  
  private calculateDistance(point1: { x: number; y: number }, point2: { x: number; y: number }): number {
    const deltaX = point2.x - point1.x;
    const deltaY = point2.y - point1.y;
    return Math.sqrt(deltaX * deltaX + deltaY * deltaY);
  }
  
  private calculateTouchDistance(touch1: Touch, touch2: Touch): number {
    const deltaX = touch2.clientX - touch1.clientX;
    const deltaY = touch2.clientY - touch1.clientY;
    return Math.sqrt(deltaX * deltaX + deltaY * deltaY);
  }
  
  private calculateTouchCenter(touch1: Touch, touch2: Touch): { x: number; y: number } {
    return {
      x: (touch1.clientX + touch2.clientX) / 2,
      y: (touch1.clientY + touch2.clientY) / 2
    };
  }
  
  private updateMomentumTracker(x: number, y: number, time: number): void {
    this.momentumTracker.positions.push({ x, y, time });
    
    // Keep only recent positions for velocity calculation
    if (this.momentumTracker.positions.length > this.momentumTracker.maxPoints) {
      this.momentumTracker.positions.shift();
    }
  }
  
  private calculateVelocity(): number {
    const positions = this.momentumTracker.positions;
    if (positions.length < 2) return 0;
    
    const latest = positions[positions.length - 1];
    const previous = positions[positions.length - 2];
    
    const deltaTime = latest.time - previous.time;
    if (deltaTime === 0) return 0;
    
    const deltaX = latest.x - previous.x;
    const deltaY = latest.y - previous.y;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    
    return distance / deltaTime;
  }
  
  private reset(): void {
    this.touchState.isActive = false;
    this.pinchState.isActive = false;
    
    if (this.touchState.longPressTimer) {
      clearTimeout(this.touchState.longPressTimer);
      this.touchState.longPressTimer = null;
    }
    
    this.momentumTracker.positions = [];
  }
  
  public destroy(): void {
    this.reset();
    
    this.element.removeEventListener('touchstart', this.handleTouchStart.bind(this));
    this.element.removeEventListener('touchmove', this.handleTouchMove.bind(this));
    this.element.removeEventListener('touchend', this.handleTouchEnd.bind(this));
    this.element.removeEventListener('touchcancel', this.handleTouchCancel.bind(this));
    this.element.removeEventListener('contextmenu', (e) => e.preventDefault());
  }
}

/**
 * Enhanced Mobile Scroll Manager
 * Handles smooth scrolling, momentum, and scroll optimization
 */
export class EnhancedMobileScroll {
  private element: HTMLElement;
  private isScrolling = false;
  private momentumTimer: NodeJS.Timeout | null = null;
  
  constructor(element: HTMLElement) {
    this.element = element;
    this.init();
  }
  
  private init(): void {
    // Apply smooth scrolling optimizations
    this.element.style.overflowX = 'hidden';
    this.element.style.overflowY = 'auto';
    this.element.style.WebkitOverflowScrolling = 'touch';
    this.element.style.overscrollBehavior = 'contain';
    this.element.style.scrollBehavior = 'smooth';
    
    // Add momentum preservation
    this.element.addEventListener('scroll', this.handleScroll.bind(this), { passive: true });
    this.element.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: true });
    this.element.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: true });
  }
  
  private handleScroll(): void {
    this.isScrolling = true;
    
    if (this.momentumTimer) {
      clearTimeout(this.momentumTimer);
    }
    
    this.momentumTimer = setTimeout(() => {
      this.isScrolling = false;
    }, 150);
  }
  
  private handleTouchStart(): void {
    if (this.momentumTimer) {
      clearTimeout(this.momentumTimer);
    }
    this.isScrolling = true;
  }
  
  private handleTouchEnd(): void {
    // Let momentum continue naturally
    this.momentumTimer = setTimeout(() => {
      this.isScrolling = false;
    }, 300);
  }
  
  public scrollTo(options: { top?: number; left?: number; behavior?: 'smooth' | 'auto' }): void {
    this.element.scrollTo(options);
  }
  
  public scrollIntoView(targetElement: HTMLElement): void {
    targetElement.scrollIntoView({ 
      behavior: 'smooth', 
      block: 'nearest',
      inline: 'nearest'
    });
  }
  
  public isCurrentlyScrolling(): boolean {
    return this.isScrolling;
  }
}

/**
 * Mobile Touch Target Enhancer
 * Ensures touch targets meet accessibility guidelines
 */
export class TouchTargetEnhancer {
  private static readonly MIN_TOUCH_SIZE = 44; // 44px minimum recommended
  private static readonly MIN_SPACING = 8; // 8px minimum spacing
  
  static enhance(container: HTMLElement): void {
    const interactiveElements = container.querySelectorAll(
      'button, a, input, textarea, select, [role="button"], [tabindex]:not([tabindex="-1"]), .clickable'
    );
    
    interactiveElements.forEach((element) => {
      this.enhanceElement(element as HTMLElement);
    });
  }
  
  private static enhanceElement(element: HTMLElement): void {
    const computedStyle = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    
    // Check if element meets minimum size requirements
    const needsWidthFix = rect.width < this.MIN_TOUCH_SIZE;
    const needsHeightFix = rect.height < this.MIN_TOUCH_SIZE;
    
    if (needsWidthFix || needsHeightFix) {
      element.style.minWidth = `${this.MIN_TOUCH_SIZE}px`;
      element.style.minHeight = `${this.MIN_TOUCH_SIZE}px`;
      element.style.display = element.style.display || 'inline-flex';
      element.style.alignItems = 'center';
      element.style.justifyContent = 'center';
    }
    
    // Ensure adequate spacing
    if (parseInt(computedStyle.margin) < this.MIN_SPACING) {
      element.style.margin = `${this.MIN_SPACING}px`;
    }
    
    // Add touch feedback if not present
    if (!element.classList.contains('touch-feedback')) {
      element.classList.add('touch-feedback');
    }
  }
}

/**
 * Mobile Performance Monitor
 * Monitors and optimizes touch performance
 */
export class MobilePerformanceMonitor {
  private frameCounter = 0;
  private lastFrameTime = 0;
  private averageFPS = 60;
  private isMonitoring = false;
  
  start(): void {
    if (this.isMonitoring) return;
    
    this.isMonitoring = true;
    this.lastFrameTime = performance.now();
    this.monitorFrame();
  }
  
  stop(): void {
    this.isMonitoring = false;
  }
  
  private monitorFrame(): void {
    if (!this.isMonitoring) return;
    
    const currentTime = performance.now();
    const deltaTime = currentTime - this.lastFrameTime;
    
    if (deltaTime > 0) {
      const currentFPS = 1000 / deltaTime;
      this.averageFPS = (this.averageFPS * 0.9) + (currentFPS * 0.1);
      this.frameCounter++;
    }
    
    this.lastFrameTime = currentTime;
    
    // Optimize based on performance
    if (this.frameCounter % 60 === 0) { // Check every 60 frames
      this.optimizeBasedOnPerformance();
    }
    
    requestAnimationFrame(() => this.monitorFrame());
  }
  
  private optimizeBasedOnPerformance(): void {
    if (this.averageFPS < 30) {
      // Performance is poor, reduce visual effects
      document.body.classList.add('low-performance');
    } else if (this.averageFPS > 50) {
      // Performance is good, enable full effects
      document.body.classList.remove('low-performance');
    }
  }
  
  getAverageFPS(): number {
    return Math.round(this.averageFPS);
  }
}