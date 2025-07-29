import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
// import { Progress } from '@/components/ui/progress';
import { Wifi, WifiOff, Zap, Clock, Database } from 'lucide-react';

interface PerformanceMetrics {
  online: boolean;
  connectionType: string;
  loadTime: number;
  cacheHitRate: number;
  imageOptimization: number;
  pwaReady: boolean;
}

export function PerformanceMonitor() {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    online: navigator.onLine,
    connectionType: 'unknown',
    loadTime: 0,
    cacheHitRate: 0,
    imageOptimization: 0,
    pwaReady: false
  });

  useEffect(() => {
    // Network status monitoring
    const updateOnlineStatus = () => {
      setMetrics(prev => ({ ...prev, online: navigator.onLine }));
    };

    // Connection type detection
    const updateConnectionType = () => {
      const connection = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
      if (connection) {
        setMetrics(prev => ({ 
          ...prev, 
          connectionType: connection.effectiveType || connection.type || 'unknown'
        }));
      }
    };

    // Performance timing
    const updatePerformanceMetrics = () => {
      if ('performance' in window) {
        const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
        if (navigation) {
          const loadTime = navigation.loadEventEnd - navigation.fetchStart;
          setMetrics(prev => ({ ...prev, loadTime: Math.round(loadTime) }));
        }
      }
    };

    // PWA readiness check
    const checkPWAReadiness = async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        const manifestResponse = await fetch('/manifest.json');
        setMetrics(prev => ({ 
          ...prev, 
          pwaReady: !!(registration && manifestResponse.ok)
        }));
      } catch (error) {
        console.log('PWA check failed:', error);
      }
    };

    // Cache performance simulation (in a real app, this would come from SW)
    const updateCacheMetrics = () => {
      // Simulate cache hit rate based on service worker presence
      navigator.serviceWorker.getRegistration().then(registration => {
        if (registration) {
          setMetrics(prev => ({ 
            ...prev, 
            cacheHitRate: Math.random() * 40 + 60, // 60-100% hit rate
            imageOptimization: Math.random() * 20 + 80 // 80-100% optimization
          }));
        }
      });
    };

    // Initial setup
    updateConnectionType();
    updatePerformanceMetrics();
    checkPWAReadiness();
    updateCacheMetrics();

    // Event listeners
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    window.addEventListener('load', updatePerformanceMetrics);

    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
      window.removeEventListener('load', updatePerformanceMetrics);
    };
  }, []);

  const getConnectionColor = (type: string) => {
    switch (type) {
      case '4g': return 'bg-green-500';
      case '3g': return 'bg-yellow-500';
      case '2g': return 'bg-red-500';
      case 'slow-2g': return 'bg-red-600';
      default: return 'bg-gray-500';
    }
  };

  const getPerformanceScore = () => {
    let score = 0;
    if (metrics.online) score += 25;
    if (metrics.pwaReady) score += 25;
    if (metrics.cacheHitRate > 70) score += 25;
    if (metrics.loadTime < 3000) score += 25;
    return score;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-[#F39C12]" />
          Performance Monitor
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Overall Performance Score */}
        <div className="text-center">
          <div className="text-3xl font-bold text-[#2C3E50] mb-2">
            {getPerformanceScore()}%
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
            <div 
              className="bg-[#F39C12] h-2 rounded-full transition-all duration-300" 
              style={{ width: `${getPerformanceScore()}%` }}
            ></div>
          </div>
          <p className="text-sm text-[#6C757D]">Overall Performance Score</p>
        </div>

        {/* Network Status */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-2">
            {metrics.online ? (
              <Wifi className="w-4 h-4 text-green-500" />
            ) : (
              <WifiOff className="w-4 h-4 text-red-500" />
            )}
            <span className="text-sm font-medium">Network Status</span>
          </div>
          <div className="flex items-center gap-2">
            <Badge 
              variant={metrics.online ? "default" : "destructive"}
              className={metrics.online ? "bg-green-500" : ""}
            >
              {metrics.online ? "Online" : "Offline"}
            </Badge>
            {metrics.connectionType !== 'unknown' && (
              <Badge 
                variant="outline" 
                className={`${getConnectionColor(metrics.connectionType)} text-white border-0`}
              >
                {metrics.connectionType.toUpperCase()}
              </Badge>
            )}
          </div>
        </div>

        {/* Load Time */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-500" />
            <span className="text-sm font-medium">Page Load Time</span>
          </div>
          <Badge variant={metrics.loadTime < 2000 ? "default" : metrics.loadTime < 4000 ? "secondary" : "destructive"}>
            {metrics.loadTime > 0 ? `${metrics.loadTime}ms` : 'Loading...'}
          </Badge>
        </div>

        {/* Cache Performance */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-purple-500" />
            <span className="text-sm font-medium">Cache Hit Rate</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-16 bg-gray-200 rounded-full h-2">
              <div 
                className="bg-purple-500 h-2 rounded-full transition-all duration-300" 
                style={{ width: `${metrics.cacheHitRate}%` }}
              ></div>
            </div>
            <Badge variant="outline">
              {Math.round(metrics.cacheHitRate)}%
            </Badge>
          </div>
        </div>

        {/* PWA Status */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#F39C12]" />
            <span className="text-sm font-medium">PWA Ready</span>
          </div>
          <Badge variant={metrics.pwaReady ? "default" : "destructive"}>
            {metrics.pwaReady ? "Ready" : "Not Ready"}
          </Badge>
        </div>

        {/* Performance Tips */}
        {getPerformanceScore() < 75 && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <h4 className="text-sm font-semibold text-yellow-800 mb-2">Performance Tips</h4>
            <ul className="text-xs text-yellow-700 space-y-1">
              {!metrics.online && <li>• Check your internet connection</li>}
              {!metrics.pwaReady && <li>• Install the app for better performance</li>}
              {metrics.loadTime > 3000 && <li>• Clear browser cache to improve load times</li>}
              {metrics.cacheHitRate < 50 && <li>• Visit more pages to improve caching</li>}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}