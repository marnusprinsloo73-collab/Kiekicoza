import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Wifi, WifiOff, Download, Upload, AlertTriangle, 
  CheckCircle, XCircle, RefreshCw, Settings 
} from "lucide-react";
import { enhancedPWA } from "@/lib/pwa-enhanced";
import { errorLogger } from "@/lib/error-logger";

interface NetworkStatus {
  online: boolean;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
}

interface SyncStatus {
  pending: number;
  failed: number;
}

export function PWADiagnostics() {
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>({ online: navigator.onLine });
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ pending: 0, failed: 0 });
  const [isOfflineModeEnabled, setIsOfflineModeEnabled] = useState(false);
  const [diagnosticsData, setDiagnosticsData] = useState<string>("");
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  useEffect(() => {
    const updateNetworkStatus = (event: CustomEvent) => {
      setNetworkStatus(event.detail);
    };

    const updateSyncStatus = () => {
      setSyncStatus(enhancedPWA.getSyncQueueStatus());
    };

    // Initial status
    setNetworkStatus(enhancedPWA.getNetworkStatus());
    updateSyncStatus();

    // Load offline mode preference
    enhancedPWA.getUserSetting('offline-mode-enabled').then(enabled => {
      setIsOfflineModeEnabled(!!enabled);
    });

    // Event listeners
    window.addEventListener('network-status-change', updateNetworkStatus as EventListener);
    window.addEventListener('sync-success', updateSyncStatus);
    window.addEventListener('sync-failed', updateSyncStatus);

    // Update sync status periodically
    const interval = setInterval(updateSyncStatus, 5000);

    return () => {
      window.removeEventListener('network-status-change', updateNetworkStatus as EventListener);
      window.removeEventListener('sync-success', updateSyncStatus);
      window.removeEventListener('sync-failed', updateSyncStatus);
      clearInterval(interval);
    };
  }, []);

  const handleOfflineModeToggle = async () => {
    if (isOfflineModeEnabled) {
      await enhancedPWA.disableOfflineMode();
      setIsOfflineModeEnabled(false);
    } else {
      await enhancedPWA.enableOfflineMode();
      setIsOfflineModeEnabled(true);
    }
  };

  const handleClearSyncQueue = async () => {
    await enhancedPWA.clearSyncQueue();
    setSyncStatus({ pending: 0, failed: 0 });
  };

  const handleExportDiagnostics = async () => {
    const data = await enhancedPWA.exportDiagnostics();
    setDiagnosticsData(data);
    setShowDiagnostics(true);
  };

  const downloadDiagnostics = () => {
    const blob = new Blob([diagnosticsData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kieki-diagnostics-${new Date().toISOString()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getConnectionQuality = () => {
    if (!networkStatus.online) return { label: "Offline", color: "destructive" };
    if (!networkStatus.effectiveType) return { label: "Online", color: "default" };
    
    switch (networkStatus.effectiveType) {
      case "4g": return { label: "Excellent", color: "default" };
      case "3g": return { label: "Good", color: "secondary" };
      case "2g": return { label: "Poor", color: "destructive" };
      case "slow-2g": return { label: "Very Poor", color: "destructive" };
      default: return { label: "Unknown", color: "outline" };
    }
  };

  const connectionQuality = getConnectionQuality();

  return (
    <div className="space-y-6">
      {/* Network Status Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {networkStatus.online ? (
              <Wifi className="w-5 h-5 text-green-500" />
            ) : (
              <WifiOff className="w-5 h-5 text-red-500" />
            )}
            Network Status
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <span>Connection Status</span>
            <Badge variant={networkStatus.online ? "default" : "destructive"}>
              {networkStatus.online ? "Online" : "Offline"}
            </Badge>
          </div>
          
          {networkStatus.online && (
            <>
              <div className="flex items-center justify-between">
                <span>Connection Quality</span>
                <Badge variant={connectionQuality.color as any}>
                  {connectionQuality.label}
                </Badge>
              </div>
              
              {networkStatus.downlink && (
                <div className="flex items-center justify-between">
                  <span>Download Speed</span>
                  <span className="text-sm text-muted-foreground">
                    {networkStatus.downlink} Mbps
                  </span>
                </div>
              )}
              
              {networkStatus.rtt && (
                <div className="flex items-center justify-between">
                  <span>Latency</span>
                  <span className="text-sm text-muted-foreground">
                    {networkStatus.rtt}ms
                  </span>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Sync Status Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5" />
            Background Sync
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <span>Pending Tasks</span>
            <div className="flex items-center gap-2">
              {syncStatus.pending > 0 && (
                <Upload className="w-4 h-4 text-blue-500" />
              )}
              <Badge variant={syncStatus.pending > 0 ? "secondary" : "default"}>
                {syncStatus.pending}
              </Badge>
            </div>
          </div>
          
          <div className="flex items-center justify-between">
            <span>Failed Tasks</span>
            <div className="flex items-center gap-2">
              {syncStatus.failed > 0 && (
                <AlertTriangle className="w-4 h-4 text-red-500" />
              )}
              <Badge variant={syncStatus.failed > 0 ? "destructive" : "default"}>
                {syncStatus.failed}
              </Badge>
            </div>
          </div>

          {(syncStatus.pending > 0 || syncStatus.failed > 0) && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleClearSyncQueue}
              className="w-full"
            >
              Clear Sync Queue
            </Button>
          )}
        </CardContent>
      </Card>

      {/* PWA Settings Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            PWA Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Offline Mode</div>
              <div className="text-sm text-muted-foreground">
                Cache content for offline access
              </div>
            </div>
            <Button
              variant={isOfflineModeEnabled ? "default" : "outline"}
              size="sm"
              onClick={handleOfflineModeToggle}
            >
              {isOfflineModeEnabled ? "Enabled" : "Disabled"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Diagnostics Card */}
      <Card>
        <CardHeader>
          <CardTitle>System Diagnostics</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            variant="outline" 
            onClick={handleExportDiagnostics}
            className="w-full"
          >
            <Download className="w-4 h-4 mr-2" />
            Export Diagnostics
          </Button>

          {showDiagnostics && (
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm font-medium">Diagnostics Ready</span>
                <Button size="sm" onClick={downloadDiagnostics}>
                  Download
                </Button>
              </div>
              <div className="text-xs text-muted-foreground bg-muted p-2 rounded max-h-32 overflow-y-auto">
                <pre>{diagnosticsData}</pre>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Service Worker Status */}
      <Card>
        <CardHeader>
          <CardTitle>Service Worker</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <span>Status</span>
            {'serviceWorker' in navigator ? (
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <Badge variant="default">Active</Badge>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-red-500" />
                <Badge variant="destructive">Not Supported</Badge>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}