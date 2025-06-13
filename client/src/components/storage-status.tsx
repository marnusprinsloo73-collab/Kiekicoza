import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Cloud, HardDrive, CheckCircle, AlertCircle } from "lucide-react";

interface StorageConfig {
  provider: 'aws' | 'local';
  isCloudEnabled: boolean;
  bucket: string;
}

export function StorageStatus() {
  const { data: storageConfig, isLoading } = useQuery<StorageConfig>({
    queryKey: ['/api/storage/config'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HardDrive className="h-5 w-5" />
            Storage Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!storageConfig) return null;

  const isCloudStorage = storageConfig.provider === 'aws' && storageConfig.isCloudEnabled;

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {isCloudStorage ? (
            <Cloud className="h-5 w-5 text-blue-600" />
          ) : (
            <HardDrive className="h-5 w-5 text-gray-600" />
          )}
          Storage Status
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Provider:</span>
          <Badge variant={isCloudStorage ? "default" : "secondary"}>
            {isCloudStorage ? "AWS S3 Cloud" : "Local Storage"}
          </Badge>
        </div>
        
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Status:</span>
          <div className="flex items-center gap-1">
            {storageConfig.isCloudEnabled ? (
              <CheckCircle className="h-4 w-4 text-green-600" />
            ) : (
              <AlertCircle className="h-4 w-4 text-yellow-600" />
            )}
            <span className="text-sm">
              {storageConfig.isCloudEnabled ? "Connected" : "Local Only"}
            </span>
          </div>
        </div>

        {isCloudStorage && (
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Bucket:</span>
            <code className="text-xs bg-gray-100 px-2 py-1 rounded">
              {storageConfig.bucket}
            </code>
          </div>
        )}

        <div className="mt-4 p-3 bg-gray-50 rounded-lg">
          <h4 className="text-sm font-medium mb-2">Features Available:</h4>
          <ul className="text-xs space-y-1">
            <li className="flex items-center gap-2">
              <CheckCircle className="h-3 w-3 text-green-600" />
              Automatic thumbnail generation
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle className="h-3 w-3 text-green-600" />
              HEIC to JPEG conversion
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle className="h-3 w-3 text-green-600" />
              Image optimization
            </li>
            {isCloudStorage && (
              <>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-3 w-3 text-green-600" />
                  Global CDN delivery
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-3 w-3 text-green-600" />
                  Unlimited scalability
                </li>
              </>
            )}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}