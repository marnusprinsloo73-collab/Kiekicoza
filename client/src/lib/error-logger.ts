// Advanced Error Logging for Kieki Photo Marketplace

interface ErrorDetails {
  message: string;
  stack?: string;
  component?: string;
  timestamp: string;
  userAgent: string;
  url: string;
  reactVersion?: string;
  hookName?: string;
  props?: any;
}

class ErrorLogger {
  private errors: ErrorDetails[] = [];
  private maxErrors = 100;

  constructor() {
    this.setupGlobalErrorHandlers();
    this.setupReactErrorBoundary();
  }

  private setupGlobalErrorHandlers() {
    // Catch JavaScript errors
    window.addEventListener('error', (event) => {
      this.logError({
        message: event.message || 'Unknown error',
        stack: event.error?.stack,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        url: window.location.href,
        component: 'Global'
      });
    });

    // Catch unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.logError({
        message: `Unhandled Promise Rejection: ${event.reason}`,
        stack: event.reason?.stack,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        url: window.location.href,
        component: 'Promise'
      });
    });

    // React-specific error detection
    const originalConsoleError = console.error;
    console.error = (...args) => {
      const message = args.join(' ');
      
      // Detect React hooks errors
      if (message.includes('Invalid hook call') || message.includes('useState')) {
        this.logError({
          message: `React Hooks Error: ${message}`,
          stack: new Error().stack,
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
          url: window.location.href,
          component: 'React Hooks',
          hookName: this.extractHookName(message),
          reactVersion: this.getReactVersion()
        });
      }

      // Call original console.error
      originalConsoleError.apply(console, args);
    };
  }

  private setupReactErrorBoundary() {
    // Monitor React component errors through console warnings
    const originalConsoleWarn = console.warn;
    console.warn = (...args) => {
      const message = args.join(' ');
      
      if (message.includes('Warning:') && message.includes('React')) {
        this.logError({
          message: `React Warning: ${message}`,
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
          url: window.location.href,
          component: 'React Component'
        });
      }

      originalConsoleWarn.apply(console, args);
    };
  }

  private extractHookName(message: string): string {
    const hookMatch = message.match(/use\w+/);
    return hookMatch ? hookMatch[0] : 'unknown';
  }

  private getReactVersion(): string {
    try {
      // @ts-ignore
      return window.React?.version || 'unknown';
    } catch {
      return 'unknown';
    }
  }

  logError(details: Partial<ErrorDetails>) {
    const errorEntry: ErrorDetails = {
      message: details.message || 'Unknown error',
      stack: details.stack,
      component: details.component || 'Unknown',
      timestamp: details.timestamp || new Date().toISOString(),
      userAgent: details.userAgent || navigator.userAgent,
      url: details.url || window.location.href,
      reactVersion: details.reactVersion || this.getReactVersion(),
      hookName: details.hookName,
      props: details.props
    };

    this.errors.push(errorEntry);
    
    // Keep only the most recent errors
    if (this.errors.length > this.maxErrors) {
      this.errors = this.errors.slice(-this.maxErrors);
    }

    // Log to console with enhanced formatting
    console.group(`🚨 ERROR: ${errorEntry.component}`);
    console.error('Message:', errorEntry.message);
    console.error('Component:', errorEntry.component);
    console.error('Timestamp:', errorEntry.timestamp);
    console.error('URL:', errorEntry.url);
    if (errorEntry.hookName) console.error('Hook:', errorEntry.hookName);
    if (errorEntry.reactVersion) console.error('React Version:', errorEntry.reactVersion);
    if (errorEntry.stack) console.error('Stack:', errorEntry.stack);
    if (errorEntry.props) console.error('Props:', errorEntry.props);
    console.groupEnd();

    // Send to backend for logging (optional)
    this.sendToBackend(errorEntry);
  }

  private async sendToBackend(error: ErrorDetails) {
    try {
      await fetch('/api/errors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(error)
      });
    } catch (e) {
      console.warn('Failed to send error to backend:', e);
    }
  }

  getErrors(): ErrorDetails[] {
    return [...this.errors];
  }

  clearErrors(): void {
    this.errors = [];
  }

  getComponentErrors(component: string): ErrorDetails[] {
    return this.errors.filter(error => error.component === component);
  }

  getReactHookErrors(): ErrorDetails[] {
    return this.errors.filter(error => 
      error.component === 'React Hooks' || 
      error.message.includes('Invalid hook call') ||
      error.message.includes('useState')
    );
  }
}

// Create global error logger instance
export const errorLogger = new ErrorLogger();

// Expose to window for debugging
declare global {
  interface Window {
    errorLogger: ErrorLogger;
  }
}

window.errorLogger = errorLogger;

// React Error Boundary HOC (simplified for debugging)
export function withErrorBoundary(Component: any, componentName: string) {
  return function WrappedComponent(props: any) {
    try {
      return Component(props);
    } catch (error: any) {
      errorLogger.logError({
        message: `Component Error: ${error.message}`,
        stack: error.stack,
        component: componentName,
        props: props
      });
      
      return null; // Simplified fallback
    }
  };
}