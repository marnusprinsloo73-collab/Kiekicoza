import { useState, useEffect } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, X, RefreshCw, Bug, Wifi, Shield, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { errorHandler } from '@/lib/error-handler';

interface ErrorNotificationData {
  id: string;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  type: string;
}

export function ErrorNotification() {
  const [errors, setErrors] = useState<ErrorNotificationData[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useEffect(() => {
    const handleErrorNotification = (event: CustomEvent<ErrorNotificationData>) => {
      const errorData = event.detail;
      
      // Don't show if already dismissed
      if (dismissed.has(errorData.id)) return;
      
      // Add to current errors
      setErrors(prev => {
        // Remove any existing error with same ID
        const filtered = prev.filter(e => e.id !== errorData.id);
        return [...filtered, errorData];
      });

      // Auto-dismiss low severity errors after 5 seconds
      if (errorData.severity === 'low') {
        setTimeout(() => {
          dismissError(errorData.id);
        }, 5000);
      }
    };

    window.addEventListener('error-notification', handleErrorNotification as EventListener);
    return () => {
      window.removeEventListener('error-notification', handleErrorNotification as EventListener);
    };
  }, [dismissed]);

  const dismissError = (errorId: string) => {
    setDismissed(prev => new Set(Array.from(prev).concat([errorId])));
    setErrors(prev => prev.filter(e => e.id !== errorId));
    errorHandler.markResolved(errorId);
  };

  const getErrorIcon = (type: string) => {
    switch (type) {
      case 'network':
        return <Wifi className="w-4 h-4" />;
      case 'auth':
        return <Shield className="w-4 h-4" />;
      case 'validation':
        return <AlertCircle className="w-4 h-4" />;
      case 'javascript':
      case 'unhandled':
        return <Bug className="w-4 h-4" />;
      default:
        return <AlertTriangle className="w-4 h-4" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'low':
        return 'border-blue-200 bg-blue-50 text-blue-800';
      case 'medium':
        return 'border-yellow-200 bg-yellow-50 text-yellow-800';
      case 'high':
        return 'border-orange-200 bg-orange-50 text-orange-800';
      case 'critical':
        return 'border-red-200 bg-red-50 text-red-800';
      default:
        return 'border-gray-200 bg-gray-50 text-gray-800';
    }
  };

  const handleRetry = () => {
    window.location.reload();
  };

  if (errors.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 space-y-2 max-w-md">
      {errors.map((error) => (
        <Alert
          key={error.id}
          className={cn(
            'relative pr-12 shadow-lg border-l-4',
            getSeverityColor(error.severity)
          )}
        >
          <div className="flex items-start gap-3">
            {getErrorIcon(error.type)}
            <div className="flex-1 min-w-0">
              <AlertTitle className="flex items-center gap-2 mb-1">
                <span className="capitalize">{error.type} Error</span>
                <Badge variant="outline" className="text-xs">
                  {error.severity}
                </Badge>
              </AlertTitle>
              <AlertDescription className="text-sm">
                {error.message}
              </AlertDescription>
              
              {(error.severity === 'high' || error.severity === 'critical') && (
                <div className="flex gap-2 mt-3">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleRetry}
                    className="text-xs"
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Retry
                  </Button>
                </div>
              )}
            </div>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => dismissError(error.id)}
            className="absolute top-2 right-2 p-1 h-auto"
          >
            <X className="w-4 h-4" />
            <span className="sr-only">Dismiss</span>
          </Button>
        </Alert>
      ))}
    </div>
  );
}

export function ErrorBoundary({ 
  children, 
  fallback 
}: { 
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const [hasError, setHasError] = useState(false);
  const [errorInfo, setErrorInfo] = useState<any>(null);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      setHasError(true);
      setErrorInfo({
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error
      });

      errorHandler.logError(
        event.message,
        'javascript',
        'high',
        {
          filename: event.filename,
          line: event.lineno,
          column: event.colno,
          stack: event.error?.stack
        }
      );
    };

    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, []);

  const handleReset = () => {
    setHasError(false);
    setErrorInfo(null);
  };

  if (hasError) {
    return fallback || (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <Alert className="border-red-200 bg-red-50">
            <AlertTriangle className="w-4 h-4 text-red-600" />
            <AlertTitle className="text-red-800">Something went wrong</AlertTitle>
            <AlertDescription className="text-red-700 mt-2">
              An unexpected error occurred. Our team has been notified and is working on a fix.
            </AlertDescription>
            <div className="flex gap-2 mt-4">
              <Button onClick={handleReset} variant="outline" size="sm">
                <RefreshCw className="w-4 h-4 mr-2" />
                Try Again
              </Button>
              <Button 
                onClick={() => window.location.href = '/'} 
                variant="outline" 
                size="sm"
              >
                Go Home
              </Button>
            </div>
          </Alert>
          
          {import.meta.env.DEV && errorInfo && (
            <div className="mt-4 p-4 bg-gray-100 rounded-lg text-xs">
              <strong>Debug Info:</strong>
              <pre className="mt-2 whitespace-pre-wrap break-all">
                {JSON.stringify(errorInfo, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}