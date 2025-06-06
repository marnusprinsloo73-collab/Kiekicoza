interface ErrorLog {
  id: string;
  timestamp: string;
  type: 'javascript' | 'network' | 'resource' | 'unhandled' | 'user' | 'api' | 'auth' | 'validation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  userFriendlyMessage: string;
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

class ErrorHandler {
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

  private getCurrentUserId(): number | undefined {
    try {
      const authData = localStorage.getItem('auth_user');
      return authData ? JSON.parse(authData).id : undefined;
    } catch {
      return undefined;
    }
  }

  private getUserFriendlyMessage(type: string, originalMessage: string): string {
    const friendlyMessages: Record<string, Record<string, string>> = {
      network: {
        '401': 'Please log in again to continue.',
        '403': 'You do not have permission to perform this action.',
        '404': 'The requested content was not found.',
        '429': 'Too many requests. Please wait a moment and try again.',
        '500': 'Server error occurred. Our team has been notified.',
        '503': 'Service temporarily unavailable. Please try again later.',
        default: 'Connection error. Please check your internet and try again.'
      },
      javascript: {
        'out of memory': 'The application is using too much memory. Please refresh the page.',
        'script error': 'A script error occurred. Please refresh the page.',
        'network error': 'Network connection problem. Please check your internet.',
        'selectitem': 'Form validation error. Please check your selections.',
        default: 'An unexpected error occurred. Please refresh the page.'
      },
      validation: {
        'required': 'Please fill in all required fields.',
        'invalid email': 'Please enter a valid email address.',
        'password': 'Password does not meet requirements.',
        default: 'Please check your input and try again.'
      },
      auth: {
        'unauthorized': 'Please log in to continue.',
        'forbidden': 'You do not have permission for this action.',
        'session expired': 'Your session has expired. Please log in again.',
        default: 'Authentication error. Please log in again.'
      },
      api: {
        'timeout': 'Request timed out. Please try again.',
        'invalid response': 'Invalid server response. Please try again.',
        default: 'Server communication error. Please try again.'
      }
    };

    const typeMessages = friendlyMessages[type] || friendlyMessages.javascript;
    
    for (const [key, message] of Object.entries(typeMessages)) {
      if (key !== 'default' && originalMessage.toLowerCase().includes(key)) {
        return message;
      }
    }
    
    return typeMessages.default;
  }

  private setupGlobalHandlers() {
    // JavaScript errors
    window.addEventListener('error', (event) => {
      this.log({
        type: 'javascript',
        severity: 'high',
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
        severity: 'critical',
        message: event.reason?.message || String(event.reason),
        stack: event.reason?.stack,
      });
    });

    // Resource loading errors
    window.addEventListener('error', (event) => {
      if (event.target !== window) {
        this.log({
          type: 'resource',
          severity: 'medium',
          message: `Failed to load resource: ${(event.target as any)?.src || (event.target as any)?.href}`,
          url: (event.target as any)?.src || (event.target as any)?.href,
        });
      }
    }, true);

    // Network errors (enhanced fetch wrapper)
    this.wrapFetch();
  }

  private wrapFetch() {
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      try {
        const response = await originalFetch(...args);
        if (!response.ok) {
          const url = typeof args[0] === 'string' ? args[0] : 
                     args[0] instanceof Request ? args[0].url : args[0].toString();
          
          this.log({
            type: 'network',
            severity: response.status >= 500 ? 'high' : 'medium',
            message: `HTTP ${response.status} - ${response.statusText}`,
            url,
            context: { 
              status: response.status, 
              statusText: response.statusText,
              method: args[1]?.method || 'GET'
            }
          });
        }
        return response;
      } catch (error: any) {
        const url = typeof args[0] === 'string' ? args[0] : 
                   args[0] instanceof Request ? args[0].url : args[0].toString();
        
        this.log({
          type: 'network',
          severity: 'high',
          message: error.message,
          stack: error.stack,
          url,
          context: { 
            method: args[1]?.method || 'GET',
            errorType: error.name
          }
        });
        throw error;
      }
    };
  }

  log(errorData: Partial<ErrorLog>): string {
    const logEntry: ErrorLog = {
      id: this.generateId(),
      timestamp: new Date().toISOString(),
      type: errorData.type || 'javascript',
      severity: errorData.severity || 'medium',
      message: errorData.message || 'Unknown error',
      userFriendlyMessage: errorData.userFriendlyMessage || this.getUserFriendlyMessage(errorData.type || 'javascript', errorData.message || ''),
      stack: errorData.stack,
      url: errorData.url,
      line: errorData.line,
      column: errorData.column,
      userAgent: navigator.userAgent,
      pathname: window.location.pathname,
      userId: this.getCurrentUserId(),
      context: errorData.context,
      action: errorData.action,
      resolved: false,
    };

    this.logs.push(logEntry);
    
    // Keep only the most recent logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    // Persist to localStorage
    this.persistLogs();

    // Console output for development
    if (import.meta.env.DEV) {
      console.error('Error logged:', logEntry);
    }

    // Send to server if available
    this.reportError(logEntry);

    // Show user-friendly error for high/critical severity
    if (logEntry.severity === 'high' || logEntry.severity === 'critical') {
      this.showUserNotification(logEntry);
    }

    return logEntry.id;
  }

  // Public method for manual error logging
  logError(message: string, type: ErrorLog['type'] = 'user', severity: ErrorLog['severity'] = 'medium', context?: Record<string, any>): string {
    return this.log({
      type,
      severity,
      message,
      context,
      action: 'manual_log'
    });
  }

  // Log validation errors
  logValidationError(field: string, message: string, context?: Record<string, any>): string {
    return this.log({
      type: 'validation',
      severity: 'low',
      message: `Validation error in ${field}: ${message}`,
      context: { field, ...context },
      action: 'validation_failed'
    });
  }

  // Log authentication errors
  logAuthError(message: string, context?: Record<string, any>): string {
    return this.log({
      type: 'auth',
      severity: 'medium',
      message,
      context,
      action: 'auth_failed'
    });
  }

  // Log API errors
  logApiError(endpoint: string, status: number, message: string, context?: Record<string, any>): string {
    return this.log({
      type: 'api',
      severity: status >= 500 ? 'high' : 'medium',
      message: `API Error ${status}: ${message}`,
      url: endpoint,
      context: { status, endpoint, ...context },
      action: 'api_request_failed'
    });
  }

  private async reportError(errorLog: ErrorLog) {
    try {
      // Only report critical and high severity errors to server
      if (errorLog.severity === 'critical' || errorLog.severity === 'high') {
        await fetch(this.reportingEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(errorLog),
          credentials: 'include'
        });
      }
    } catch (error) {
      // Silently fail - don't create infinite error loops
      console.warn('Failed to report error to server');
    }
  }

  private showUserNotification(errorLog: ErrorLog) {
    // Dispatch custom event for user notification
    window.dispatchEvent(new CustomEvent('error-notification', {
      detail: {
        id: errorLog.id,
        message: errorLog.userFriendlyMessage,
        severity: errorLog.severity,
        type: errorLog.type
      }
    }));
  }

  // Get all logs
  getLogs(): ErrorLog[] {
    return [...this.logs];
  }

  // Get logs by type
  getLogsByType(type: ErrorLog['type']): ErrorLog[] {
    return this.logs.filter(log => log.type === type);
  }

  // Get logs by severity
  getLogsBySeverity(severity: ErrorLog['severity']): ErrorLog[] {
    return this.logs.filter(log => log.severity === severity);
  }

  // Mark error as resolved
  markResolved(errorId: string): boolean {
    const error = this.logs.find(log => log.id === errorId);
    if (error) {
      error.resolved = true;
      this.persistLogs();
      return true;
    }
    return false;
  }

  // Clear all logs
  clearLogs(): void {
    this.logs = [];
    this.persistLogs();
  }

  // Get error statistics
  getStats() {
    const stats = {
      total: this.logs.length,
      byType: {} as Record<string, number>,
      bySeverity: {} as Record<string, number>,
      resolved: this.logs.filter(log => log.resolved).length,
      unresolved: this.logs.filter(log => !log.resolved).length
    };

    this.logs.forEach(log => {
      stats.byType[log.type] = (stats.byType[log.type] || 0) + 1;
      stats.bySeverity[log.severity] = (stats.bySeverity[log.severity] || 0) + 1;
    });

    return stats;
  }
}

// Create singleton instance
export const errorHandler = new ErrorHandler();

// Export types
export type { ErrorLog };