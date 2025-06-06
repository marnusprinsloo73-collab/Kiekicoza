interface ErrorLog {
  id: string;
  timestamp: string;
  type: 'javascript' | 'network' | 'resource' | 'unhandled' | 'user' | 'api' | 'auth' | 'validation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  userFriendlyMessage?: string;
  stack?: string;
  url?: string;
  line?: number;
  column?: number;
  userAgent: string;
  pathname: string;
  userId?: number;
  context?: Record<string, any>;
  resolved?: boolean;
  action?: string;
}

class ErrorLogger {
  private logs: ErrorLog[] = [];
  private maxLogs = 100;
  private reportingEndpoint = '/api/errors';

  constructor() {
    this.setupGlobalHandlers();
    this.loadPersistedLogs();
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private loadPersistedLogs() {
    try {
      const stored = localStorage.getItem('kieki_error_logs');
      if (stored) {
        this.logs = JSON.parse(stored);
      }
    } catch (error) {
      console.warn('Failed to load persisted error logs');
    }
  }

  private persistLogs() {
    try {
      localStorage.setItem('kieki_error_logs', JSON.stringify(this.logs.slice(-50)));
    } catch (error) {
      console.warn('Failed to persist error logs');
    }
  }

  private setupGlobalHandlers() {
    // JavaScript errors
    window.addEventListener('error', (event) => {
      this.log({
        type: 'javascript',
        severity: 'high',
        message: event.message,
        userFriendlyMessage: this.getErrorMessage('javascript', event.message),
        stack: event.error?.stack,
        url: event.filename,
        line: event.lineno,
        column: event.colno,
      });
    });

    // Unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.log({
        type: 'unhandled',
        severity: 'critical',
        message: event.reason?.message || String(event.reason),
        userFriendlyMessage: 'Something went wrong. Please try again or contact support if the problem continues.',
        stack: event.reason?.stack,
      });
    });

    // Network errors (for fetch requests)
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      try {
        const response = await originalFetch(...args);
        if (!response.ok) {
          const url = typeof args[0] === 'string' ? args[0] : 
                     args[0] instanceof Request ? args[0].url : args[0].toString();
          this.log({
            type: 'network',
            message: `HTTP ${response.status} - ${response.statusText}`,
            url,
          });
        }
        return response;
      } catch (error: any) {
        const url = typeof args[0] === 'string' ? args[0] : 
                   args[0] instanceof Request ? args[0].url : args[0].toString();
        this.log({
          type: 'network',
          message: error.message,
          stack: error.stack,
          url,
        });
        throw error;
      }
    };
  }

  getErrorMessage(type: string, message: string): string {
    // Return user-friendly error messages based on error type
    switch (type) {
      case 'javascript':
        return 'A technical error occurred. Please refresh the page.';
      case 'network':
        return 'Connection error. Please check your internet connection.';
      case 'auth':
        return 'Authentication error. Please sign in again.';
      case 'validation':
        return 'Invalid input. Please check your data and try again.';
      default:
        return 'An unexpected error occurred. Please try again.';
    }
  }

  log(errorData: Partial<ErrorLog>) {
    const logEntry: ErrorLog = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
      type: errorData.type || 'javascript',
      severity: errorData.severity || 'medium',
      message: errorData.message || 'Unknown error',
      stack: errorData.stack,
      url: errorData.url,
      line: errorData.line,
      column: errorData.column,
      userAgent: navigator.userAgent,
      pathname: window.location.pathname,
      userId: this.getCurrentUserId(),
      userFriendlyMessage: errorData.userFriendlyMessage || this.getErrorMessage(errorData.type || 'javascript', errorData.message || ''),
    };

    this.logs.push(logEntry);
    
    // Keep only the most recent logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    // Log to console for development
    if (process.env.NODE_ENV === 'development') {
      console.error('Error logged:', logEntry);
    }

    // Send to server in production
    if (process.env.NODE_ENV === 'production') {
      this.sendToServer(logEntry);
    }
  }

  private getCurrentUserId(): number | undefined {
    try {
      const userStr = localStorage.getItem('user');
      return userStr ? JSON.parse(userStr).id : undefined;
    } catch {
      return undefined;
    }
  }

  private async sendToServer(logEntry: ErrorLog) {
    try {
      await fetch('/api/error-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(logEntry),
      });
    } catch (error) {
      // Fail silently to avoid infinite loops
      console.warn('Failed to send error log to server:', error);
    }
  }

  getLogs(): ErrorLog[] {
    return [...this.logs];
  }

  clearLogs() {
    this.logs = [];
  }

  exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }
}

export const errorLogger = new ErrorLogger();
export type { ErrorLog };