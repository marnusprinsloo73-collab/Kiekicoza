import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Download, X, RefreshCw } from 'lucide-react';
import { DataPersistenceManager } from '@/lib/data-persistence';

export function AppUpdatePrompt() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    const handleUpdateAvailable = () => {
      setUpdateAvailable(true);
      setShowPrompt(true);
    };

    const handleUpdateInstalled = () => {
      setShowPrompt(true);
      setUpdateAvailable(false);
    };

    // Listen for PWA update events
    window.addEventListener('pwa-update-available', handleUpdateAvailable);
    window.addEventListener('pwa-update-installed', handleUpdateInstalled);

    // Check for service worker updates
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        setShowPrompt(true);
        setUpdateAvailable(false);
      });

      navigator.serviceWorker.ready.then(registration => {
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setUpdateAvailable(true);
                setShowPrompt(true);
              }
            });
          }
        });
      });
    }

    return () => {
      window.removeEventListener('pwa-update-available', handleUpdateAvailable);
      window.removeEventListener('pwa-update-installed', handleUpdateInstalled);
    };
  }, []);

  const handleUpdate = async () => {
    setIsUpdating(true);
    
    try {
      // Backup current data before update
      await DataPersistenceManager.backupToIndexedDB();
      
      // Apply the update
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration && registration.waiting) {
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
      
      // Reload the page to apply updates
      setTimeout(() => {
        window.location.reload();
      }, 1000);
      
    } catch (error) {
      console.error('Update failed:', error);
      setIsUpdating(false);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    // Remember dismissal for 24 hours
    localStorage.setItem('update-dismissed', Date.now().toString());
  };

  // Don't show if recently dismissed
  useEffect(() => {
    const dismissed = localStorage.getItem('update-dismissed');
    if (dismissed) {
      const dismissedTime = parseInt(dismissed);
      const hoursSinceDismissed = (Date.now() - dismissedTime) / (1000 * 60 * 60);
      if (hoursSinceDismissed < 24) {
        setShowPrompt(false);
      }
    }
  }, []);

  if (!showPrompt) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              {updateAvailable ? (
                <>
                  <Download className="w-5 h-5 text-[#F39C12]" />
                  App Update Available
                </>
              ) : (
                <>
                  <RefreshCw className="w-5 h-5 text-green-600" />
                  App Updated
                </>
              )}
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDismiss}
              className="h-6 w-6 p-0"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600">
            {updateAvailable
              ? 'A new version of Kieki is available with improvements and bug fixes. Your data will be safely preserved during the update.'
              : 'Kieki has been updated with the latest features. Restart to apply changes.'
            }
          </p>
          
          <div className="flex gap-2">
            <Button
              onClick={handleUpdate}
              disabled={isUpdating}
              className="flex-1 bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              {isUpdating ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Updating...
                </>
              ) : updateAvailable ? (
                <>
                  <Download className="w-4 h-4 mr-2" />
                  Update Now
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Restart App
                </>
              )}
            </Button>
            
            {updateAvailable && (
              <Button
                variant="outline"
                onClick={handleDismiss}
                className="flex-1"
              >
                Later
              </Button>
            )}
          </div>
          
          <div className="text-xs text-gray-500 text-center">
            Data is automatically backed up before updates
          </div>
        </CardContent>
      </Card>
    </div>
  );
}