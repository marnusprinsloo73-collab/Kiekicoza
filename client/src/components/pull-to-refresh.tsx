import { ReactNode } from 'react';
import { Loader2, RotateCcw } from 'lucide-react';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { cn } from '@/lib/utils';

interface PullToRefreshProps {
  children: ReactNode;
  onRefresh: () => Promise<void>;
  enabled?: boolean;
  threshold?: number;
  className?: string;
}

export function PullToRefresh({
  children,
  onRefresh,
  enabled = true,
  threshold = 80,
  className
}: PullToRefreshProps) {
  const {
    containerRef,
    isRefreshing,
    isPulling,
    pullDistance,
    triggerRefresh
  } = usePullToRefresh({
    onRefresh,
    threshold,
    enabled
  });

  const refreshProgress = Math.min(pullDistance / threshold, 1);
  const showRefreshIcon = pullDistance > 20;

  return (
    <div
      ref={containerRef}
      className={cn("relative pull-to-refresh-container", className)}
      style={{
        transform: isPulling ? `translateY(${Math.min(pullDistance * 0.5, 40)}px)` : undefined,
        transition: isPulling ? 'none' : 'transform 0.3s ease-out'
      }}
    >
      {/* Pull to refresh indicator */}
      {(showRefreshIcon || isRefreshing) && (
        <div
          className="absolute top-0 left-1/2 transform -translate-x-1/2 z-50 pull-indicator"
          style={{
            transform: `translateX(-50%) translateY(${Math.max(-40, -40 + pullDistance * 0.3)}px)`,
            opacity: isRefreshing ? 1 : Math.min(refreshProgress, 1)
          }}
        >
          <div className="bg-white dark:bg-gray-800 rounded-full p-3 shadow-lg border border-gray-200 dark:border-gray-700">
            {isRefreshing ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#F39C12]" />
            ) : (
              <RotateCcw 
                className={cn(
                  "w-5 h-5 transition-transform duration-200",
                  pullDistance >= threshold ? "text-[#F39C12]" : "text-gray-400",
                  pullDistance >= threshold ? "rotate-180" : ""
                )}
                style={{
                  transform: `rotate(${Math.min(refreshProgress * 180, 180)}deg)`
                }}
              />
            )}
          </div>
          
          {/* Progress text */}
          <div className="text-center mt-2">
            <span className="text-xs text-gray-600 dark:text-gray-400">
              {isRefreshing 
                ? "Refreshing..." 
                : pullDistance >= threshold 
                  ? "Release to refresh" 
                  : "Pull to refresh"
              }
            </span>
          </div>
        </div>
      )}

      {/* Content with potential transform */}
      <div
        style={{
          transition: isPulling ? 'none' : 'transform 0.3s ease-out'
        }}
      >
        {children}
      </div>

      {/* Manual refresh button for desktop/accessibility */}
      {enabled && !('ontouchstart' in window) && (
        <button
          onClick={triggerRefresh}
          disabled={isRefreshing}
          className="fixed bottom-4 right-4 bg-[#F39C12] hover:bg-[#F39C12]/90 text-white p-3 rounded-full shadow-lg transition-all z-50 disabled:opacity-50"
          aria-label="Refresh content"
        >
          {isRefreshing ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <RotateCcw className="w-5 h-5" />
          )}
        </button>
      )}
    </div>
  );
}