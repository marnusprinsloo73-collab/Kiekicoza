import { useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';
import { errorHandler } from '@/lib/error-handler';

export function useErrorHandler() {
  const { toast } = useToast();

  const handleError = useCallback((
    error: Error | string,
    context?: {
      type?: 'api' | 'validation' | 'auth' | 'network' | 'user';
      severity?: 'low' | 'medium' | 'high' | 'critical';
      action?: string;
      showToast?: boolean;
      customMessage?: string;
    }
  ) => {
    const errorMessage = typeof error === 'string' ? error : error.message;
    const errorStack = typeof error === 'string' ? undefined : error.stack;
    
    const errorId = errorHandler.log({
      type: context?.type || 'user',
      severity: context?.severity || 'medium',
      message: errorMessage,
      stack: errorStack,
      action: context?.action,
      context: {
        userTriggered: true,
        ...context
      }
    });

    // Show toast notification if requested
    if (context?.showToast !== false) {
      const friendlyMessage = context?.customMessage || errorHandler.getUserFriendlyMessage(
        context?.type || 'user',
        errorMessage
      );
      
      toast({
        title: "Error",
        description: friendlyMessage,
        variant: "destructive"
      });
    }

    return errorId;
  }, [toast]);

  const handleApiError = useCallback((
    error: any,
    endpoint: string,
    action: string = 'api_call'
  ) => {
    const status = error.status || error.response?.status || 0;
    const message = error.message || error.response?.data?.message || 'API request failed';
    
    return errorHandler.logApiError(endpoint, status, message, {
      action,
      userTriggered: true
    });
  }, []);

  const handleValidationError = useCallback((
    field: string,
    message: string,
    showToast: boolean = true
  ) => {
    const errorId = errorHandler.logValidationError(field, message, {
      userTriggered: true
    });

    if (showToast) {
      toast({
        title: "Validation Error",
        description: `${field}: ${message}`,
        variant: "destructive"
      });
    }

    return errorId;
  }, [toast]);

  const handleAuthError = useCallback((
    message: string,
    action: string = 'auth_action'
  ) => {
    const errorId = errorHandler.logAuthError(message, {
      action,
      userTriggered: true
    });

    toast({
      title: "Authentication Error",
      description: errorHandler.getUserFriendlyMessage('auth', message),
      variant: "destructive"
    });

    return errorId;
  }, [toast]);

  return {
    handleError,
    handleApiError,
    handleValidationError,
    handleAuthError,
    logError: errorHandler.logError.bind(errorHandler),
    getErrorStats: errorHandler.getStats.bind(errorHandler)
  };
}

// Helper hook for API requests with built-in error handling
export function useApiErrorHandler() {
  const { handleApiError } = useErrorHandler();

  const wrapApiCall = useCallback(<T,>(
    apiCall: () => Promise<T>,
    endpoint: string,
    action: string = 'api_request'
  ): Promise<T> => {
    return (async (): Promise<T> => {
      try {
        return await apiCall();
      } catch (error: any) {
        handleApiError(error, endpoint, action);
        throw error; // Re-throw so the calling code can handle it
      }
    })();
  }, [handleApiError]);

  return { wrapApiCall };
}