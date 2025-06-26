import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Wifi, WifiOff } from "lucide-react";

export const OfflineDetector = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      // Trigger a refresh of any failed queries
      window.dispatchEvent(new CustomEvent('connection-restored'));
    };

    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <Alert className="fixed top-4 left-4 right-4 z-50 bg-destructive text-destructive-foreground">
      <WifiOff className="h-4 w-4" />
      <AlertDescription className="flex items-center justify-between">
        <span>You're currently offline. Some features may not work properly.</span>
        {navigator.onLine && (
          <div className="flex items-center gap-1 text-sm">
            <Wifi className="h-3 w-3" />
            Connected
          </div>
        )}
      </AlertDescription>
    </Alert>
  );
};