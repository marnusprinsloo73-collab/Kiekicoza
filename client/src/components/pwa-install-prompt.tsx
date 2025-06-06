import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { X, Download, Smartphone, Share } from "lucide-react";
import { pwaManager } from "@/lib/pwa";

export function PWAInstallPrompt() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const checkPWAStatus = () => {
      setIsInstalled(pwaManager.isAppInstalled());
      setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent));
      
      // Check if user has dismissed prompt recently
      const dismissedTime = localStorage.getItem('pwa-prompt-dismissed');
      if (dismissedTime) {
        const daysSinceDismissed = (Date.now() - parseInt(dismissedTime)) / (1000 * 60 * 60 * 24);
        if (daysSinceDismissed < 7) {
          setDismissed(true);
          return;
        }
      }
    };

    const handleInstallAvailable = () => {
      if (!dismissed && !isInstalled) {
        setShowPrompt(true);
      }
    };

    const handleIOSInstallAvailable = () => {
      if (!dismissed && !isInstalled) {
        setShowPrompt(true);
      }
    };

    const handleInstallStatus = (event: CustomEvent) => {
      setIsInstalled(event.detail.installed);
      if (event.detail.installed) {
        setShowPrompt(false);
      }
    };

    checkPWAStatus();

    window.addEventListener('pwa-install-available', handleInstallAvailable);
    window.addEventListener('pwa-ios-install-available', handleIOSInstallAvailable);
    window.addEventListener('pwa-install-status', handleInstallStatus as EventListener);

    return () => {
      window.removeEventListener('pwa-install-available', handleInstallAvailable);
      window.removeEventListener('pwa-ios-install-available', handleIOSInstallAvailable);
      window.removeEventListener('pwa-install-status', handleInstallStatus as EventListener);
    };
  }, [dismissed, isInstalled]);

  const handleInstall = async () => {
    if (isIOS) {
      // Show iOS install instructions
      return;
    }

    const installed = await pwaManager.showInstallPrompt();
    if (installed) {
      setShowPrompt(false);
      setIsInstalled(true);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    setDismissed(true);
    localStorage.setItem('pwa-prompt-dismissed', Date.now().toString());
  };

  if (!showPrompt || isInstalled) {
    return null;
  }

  if (isIOS) {
    return (
      <Card className="fixed bottom-4 left-4 right-4 z-50 border-[#F39C12] shadow-lg">
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-[#F39C12] rounded-lg flex items-center justify-center">
                <Smartphone className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-semibold text-[#2C3E50]">Install Kieki App</h3>
                <p className="text-sm text-[#6C757D]">Add to your home screen for quick access</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDismiss}
              className="h-8 w-8 p-0"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          <div className="space-y-2 mb-4">
            <div className="flex items-center gap-2 text-sm text-[#6C757D]">
              <Share className="w-4 h-4" />
              <span>1. Tap the share button</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-[#6C757D]">
              <Download className="w-4 h-4" />
              <span>2. Select "Add to Home Screen"</span>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handleDismiss}
              variant="outline"
              className="flex-1"
            >
              Maybe Later
            </Button>
            <Button
              onClick={handleDismiss}
              className="flex-1 bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              Got It
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="fixed bottom-4 left-4 right-4 z-50 border-[#F39C12] shadow-lg">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-[#F39C12] rounded-lg flex items-center justify-center">
              <Download className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-[#2C3E50]">Install Kieki App</h3>
              <p className="text-sm text-[#6C757D]">Get the full experience with offline access</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
            className="h-8 w-8 p-0"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex gap-2">
          <Button
            onClick={handleDismiss}
            variant="outline"
            className="flex-1"
          >
            Not Now
          </Button>
          <Button
            onClick={handleInstall}
            className="flex-1 bg-[#F39C12] hover:bg-[#F39C12]/90"
          >
            Install App
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function PWAUpdatePrompt() {
  const [showUpdate, setShowUpdate] = useState(false);

  useEffect(() => {
    const handleUpdateAvailable = () => {
      setShowUpdate(true);
    };

    window.addEventListener('pwa-update-available', handleUpdateAvailable);

    return () => {
      window.removeEventListener('pwa-update-available', handleUpdateAvailable);
    };
  }, []);

  const handleUpdate = async () => {
    await pwaManager.skipWaiting();
    setShowUpdate(false);
  };

  const handleDismiss = () => {
    setShowUpdate(false);
  };

  if (!showUpdate) {
    return null;
  }

  return (
    <Card className="fixed top-4 left-4 right-4 z-50 border-blue-500 shadow-lg">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="font-semibold text-[#2C3E50]">Update Available</h3>
            <p className="text-sm text-[#6C757D]">A new version of Kieki is ready to install</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
            className="h-8 w-8 p-0"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex gap-2">
          <Button
            onClick={handleDismiss}
            variant="outline"
            className="flex-1"
          >
            Later
          </Button>
          <Button
            onClick={handleUpdate}
            className="flex-1 bg-blue-600 hover:bg-blue-700"
          >
            Update Now
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}