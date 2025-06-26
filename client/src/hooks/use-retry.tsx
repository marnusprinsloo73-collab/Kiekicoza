import { useState } from "react";

interface UseRetryOptions {
  maxRetries?: number;
  baseDelay?: number;
  backoffMultiplier?: number;
}

export const useRetry = (options: UseRetryOptions = {}) => {
  const { maxRetries = 3, baseDelay = 1000, backoffMultiplier = 2 } = options;
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  const retry = async (fn: () => Promise<void>) => {
    if (retryCount >= maxRetries) {
      console.warn('Max retries reached');
      return;
    }

    setIsRetrying(true);
    
    try {
      // Calculate exponential backoff delay
      const delay = baseDelay * Math.pow(backoffMultiplier, retryCount);
      
      if (retryCount > 0) {
        await new Promise(resolve => setTimeout(resolve, delay));
      }

      await fn();
      setRetryCount(0); // Reset on success
    } catch (error) {
      console.error(`Retry attempt ${retryCount + 1} failed:`, error);
      setRetryCount(prev => prev + 1);
      throw error;
    } finally {
      setIsRetrying(false);
    }
  };

  const reset = () => {
    setRetryCount(0);
    setIsRetrying(false);
  };

  return {
    retry,
    reset,
    retryCount,
    isRetrying,
    canRetry: retryCount < maxRetries,
  };
};