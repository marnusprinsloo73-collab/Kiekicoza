import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { StorageStatus } from "@/components/storage-status";
import { Cloud, Upload, Database, Settings, FileImage } from "lucide-react";
import type { Photo } from "@shared/schema";

interface StorageStats {
  totalPhotos: number;
  localPhotos: number;
  cloudPhotos: number;
  totalStorage: string;
  cloudStorage: string;
}

export default function StorageAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [migrationMode, setMigrationMode] = useState(false);

  const { data: photos = [] } = useQuery<Photo[]>({
    queryKey: ['/api/photos'],
  });

  const { data: storageStats } = useQuery<StorageStats>({
    queryKey: ['/api/storage/stats'],
    staleTime: 30000,
  });

  // Calculate storage statistics from photos
  const localPhotos = photos.filter(p => p.storageProvider === 'local' || !p.storageProvider);
  const cloudPhotos = photos.filter(p => p.storageProvider === 'aws');
  const totalSize = photos.reduce((sum, p) => sum + (p.fileSize || 0), 0);

  const formatFileSize = (bytes: number) => {
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const migrationMutation = useMutation({
    mutationFn: async (photoIds: number[]) => {
      const response = await fetch('/api/storage/migrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoIds }),
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Migration failed');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Migration Started",
        description: "Photos are being migrated to cloud storage in the background.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/photos'] });
    },
    onError: () => {
      toast({
        title: "Migration Failed",
        description: "Failed to start photo migration. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleMigrateToCloud = () => {
    const localPhotoIds = localPhotos.map(p => p.id);
    if (localPhotoIds.length > 0) {
      migrationMutation.mutate(localPhotoIds);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
          <Database className="h-8 w-8" />
          Storage Administration
        </h1>
        <p className="text-muted-foreground">
          Manage photo storage, monitor usage, and configure cloud integration.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2">
          <StorageStatus />
        </div>
        
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileImage className="h-5 w-5" />
              Quick Stats
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between">
              <span className="text-sm">Total Photos:</span>
              <Badge variant="outline">{photos.length}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-sm">Local Storage:</span>
              <Badge variant="secondary">{localPhotos.length}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-sm">Cloud Storage:</span>
              <Badge variant="default">{cloudPhotos.length}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-sm">Total Size:</span>
              <span className="text-sm font-mono">{formatFileSize(totalSize)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cloud className="h-5 w-5" />
              Cloud Migration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Migrate existing local photos to cloud storage for better performance and scalability.
            </p>
            
            {localPhotos.length > 0 ? (
              <>
                <div className="p-4 bg-blue-50 rounded-lg">
                  <p className="text-sm font-medium text-blue-800 mb-2">
                    Ready for Migration
                  </p>
                  <p className="text-sm text-blue-700">
                    {localPhotos.length} photos can be migrated to cloud storage.
                    This will improve loading speeds and reduce server storage usage.
                  </p>
                </div>
                
                <Button 
                  onClick={handleMigrateToCloud}
                  disabled={migrationMutation.isPending}
                  className="w-full"
                >
                  {migrationMutation.isPending ? (
                    "Migrating..."
                  ) : (
                    `Migrate ${localPhotos.length} Photos to Cloud`
                  )}
                </Button>
              </>
            ) : (
              <div className="p-4 bg-green-50 rounded-lg">
                <p className="text-sm font-medium text-green-800 mb-1">
                  All Set!
                </p>
                <p className="text-sm text-green-700">
                  All photos are already using cloud storage or no photos exist yet.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Storage Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="provider">Storage Provider</Label>
              <div className="text-sm text-muted-foreground">
                Configure storage provider via environment variables:
              </div>
              <div className="p-3 bg-gray-100 rounded text-xs font-mono">
                STORAGE_PROVIDER=aws<br/>
                AWS_S3_BUCKET=your-bucket<br/>
                AWS_ACCESS_KEY_ID=***<br/>
                AWS_SECRET_ACCESS_KEY=***
              </div>
            </div>

            <div className="space-y-2">
              <Label>Upload Limits</Label>
              <div className="text-sm text-muted-foreground space-y-1">
                <div>• Maximum file size: 25MB</div>
                <div>• Supported formats: JPEG, PNG, WebP, HEIC</div>
                <div>• Automatic HEIC conversion</div>
                <div>• Thumbnail generation: 300x300px</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Storage Breakdown by Event</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {photos.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No photos uploaded yet. Start by creating an event and uploading photos.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-4 gap-4 text-sm font-medium border-b pb-2">
                  <div>Event</div>
                  <div>Photos</div>
                  <div>Storage</div>
                  <div>Size</div>
                </div>
                {/* Group photos by event and display statistics */}
                {Object.entries(
                  photos.reduce((acc, photo) => {
                    const eventId = photo.eventId;
                    if (!acc[eventId]) {
                      acc[eventId] = { count: 0, size: 0, cloudCount: 0 };
                    }
                    acc[eventId].count++;
                    acc[eventId].size += photo.fileSize || 0;
                    if (photo.storageProvider === 'aws') {
                      acc[eventId].cloudCount++;
                    }
                    return acc;
                  }, {} as Record<number, { count: number; size: number; cloudCount: number }>)
                ).map(([eventId, stats]) => (
                  <div key={eventId} className="grid grid-cols-4 gap-4 text-sm py-2 border-b">
                    <div>Event {eventId}</div>
                    <div>{stats.count}</div>
                    <div>
                      <Badge variant={stats.cloudCount === stats.count ? "default" : "secondary"}>
                        {stats.cloudCount === stats.count ? "Cloud" : 
                         stats.cloudCount === 0 ? "Local" : "Mixed"}
                      </Badge>
                    </div>
                    <div className="font-mono">{formatFileSize(stats.size)}</div>
                  </div>
                ))}
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}