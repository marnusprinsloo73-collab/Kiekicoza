interface ErrorLog {
  timestamp: string;
  type: 'javascript' | 'network' | 'resource' | 'unhandled';
  message: string;
  stack?: string;
  url?: string;
  line?: number;
  column?: number;
  userAgent: string;
  pathname: string;
  userId?: number;
}

class ErrorLogger {
  private logs: ErrorLog[] = [];
  private maxLogs = 100;

  constructor() {
    this.setupGlobalHandlers();
  }

  private setupGlobalHandlers() {
    // JavaScript errors
    window.addEventListener('error', (event) => {
      this.log({
        type: 'javascript',
        message: event.message,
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
        message: event.reason?.message || String(event.reason),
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

  log(errorData: Partial<ErrorLog>) {
    const logEntry: ErrorLog = {
      timestamp: new Date().toISOString(),
      type: errorData.type || 'javascript',
      message: errorData.message || 'Unknown error',
      stack: errorData.stack,
      url: errorData.url,
      line: errorData.line,
      column: errorData.column,
      userAgent: navigator.userAgent,
      pathname: window.location.pathname,
      userId: this.getCurrentUserId(),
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