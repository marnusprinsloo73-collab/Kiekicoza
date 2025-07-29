import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { AlertTriangle, CheckCircle, XCircle, Cloud, Database, Upload, Trash2, Eye, RefreshCw, ArrowLeft } from 'lucide-react';
import { useAuth } from "@/hooks/use-auth-fixed";
import { useToast } from '@/hooks/use-toast';
import { Link } from 'wouter';
import { ResponsiveContainer } from '@/components/layout-wrapper';

interface StorageStatus {
  provider: string;
  configured: boolean;
  features?: string[];
}

interface ValidationResult {
  valid: number;
  broken: number;
  details: Array<{
    type: 'cover' | 'photo';
    eventId?: number;
    photoId?: number;
    eventName?: string;
    url: string;
    valid: boolean;
  }>;
}

interface MigrationResult {
  success: number;
  failed: number;
  results: Array<{
    type: 'cover' | 'photo';
    eventId?: number;
    photoId?: number;
    eventName?: string;
    originalUrl: string;
    newUrl?: string;
    publicId?: string;
    success: boolean;
    error?: string;
  }>;
}

export default function AdminMigration() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [migrationProgress, setMigrationProgress] = useState(0);

  // Check if user is admin
  if (!isAuthenticated || user?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[#6C757D] mb-4">Admin access required.</p>
            <Button asChild className="w-full btn-primary">
              <Link href="/dashboard">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Get storage status
  const { data: storageStatus, isLoading: statusLoading } = useQuery<StorageStatus>({
    queryKey: ['/api/storage/status'],
  });

  // Image validation query
  const { data: validationResult, isLoading: validationLoading, refetch: refetchValidation } = useQuery<ValidationResult>({
    queryKey: ['/api/admin/validate-images'],
    enabled: false, // Manual trigger
  });

  // Migration mutation
  const migrationMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/admin/migrate-images', {
        method: 'POST',
        credentials: 'include'
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Migration failed');
      }
      
      return response.json();
    },
    onSuccess: (data: MigrationResult) => {
      toast({
        title: "Migration Completed",
        description: `Successfully migrated ${data.success} images, ${data.failed} failed.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/validate-images'] });
      queryClient.invalidateQueries({ queryKey: ['/api/storage/status'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Migration Failed",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Cleanup mutation
  const cleanupMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/admin/cleanup-local-files', {
        method: 'POST',
        credentials: 'include'
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Cleanup failed');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Cleanup Completed",
        description: `Deleted ${data.deleted} files, ${data.errors} errors.`,
      });
      refetchValidation();
    },
    onError: (error: Error) => {
      toast({
        title: "Cleanup Failed",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const handleValidation = () => {
    refetchValidation();
  };

  const handleMigration = () => {
    migrationMutation.mutate();
  };

  const handleCleanup = () => {
    cleanupMutation.mutate();
  };

  const getStatusColor = (valid: boolean) => {
    return valid ? 'bg-green-100 text-green-800 border-green-200' : 'bg-red-100 text-red-800 border-red-200';
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center">
            <Button asChild variant="ghost" className="mr-4 touch-feedback">
              <Link href="/dashboard">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Link>
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-[#2C3E50]">Image Storage Migration</h1>
              <p className="text-[#6C757D] mt-1">Migrate local images to permanent cloud storage</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Storage Status */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cloud className="w-5 h-5" />
                Storage Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              {statusLoading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="w-6 h-6 animate-spin" />
                </div>
              ) : storageStatus ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Provider:</span>
                    <Badge className={storageStatus.configured ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}>
                      {storageStatus.provider}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Status:</span>
                    <Badge className={storageStatus.configured ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                      {storageStatus.configured ? 'Configured' : 'Not Configured'}
                    </Badge>
                  </div>

                  {storageStatus.features && (
                    <div className="mt-4">
                      <span className="font-medium">Features:</span>
                      <ul className="mt-2 space-y-1">
                        {storageStatus.features.map((feature, index) => (
                          <li key={index} className="text-sm text-gray-600 flex items-center gap-2">
                            <CheckCircle className="w-4 h-4 text-green-500" />
                            {feature}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-gray-500">Unable to load storage status</p>
              )}
            </CardContent>
          </Card>

          {/* Image Validation */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="w-5 h-5" />
                Image Validation
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Button 
                  onClick={handleValidation}
                  disabled={validationLoading}
                  className="w-full btn-primary"
                >
                  {validationLoading && <RefreshCw className="w-4 h-4 mr-2 animate-spin" />}
                  Validate All Images
                </Button>

                {validationResult && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="text-center p-3 bg-green-50 rounded-lg">
                        <div className="text-2xl font-bold text-green-600">{validationResult.valid}</div>
                        <div className="text-sm text-green-700">Valid Images</div>
                      </div>
                      <div className="text-center p-3 bg-red-50 rounded-lg">
                        <div className="text-2xl font-bold text-red-600">{validationResult.broken}</div>
                        <div className="text-sm text-red-700">Broken Images</div>
                      </div>
                    </div>

                    {validationResult.broken > 0 && (
                      <div className="p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                        <div className="flex items-center gap-2 text-yellow-800">
                          <AlertTriangle className="w-4 h-4" />
                          <span className="font-medium">Migration Recommended</span>
                        </div>
                        <p className="text-sm text-yellow-700 mt-1">
                          {validationResult.broken} images are missing and need to be migrated to permanent storage.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Migration Actions */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="w-5 h-5" />
              Migration Actions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Button
                onClick={handleMigration}
                disabled={migrationMutation.isPending || !storageStatus?.configured}
                className="btn-primary h-16 text-left flex-col items-start"
              >
                {migrationMutation.isPending && <RefreshCw className="w-4 h-4 mb-2 animate-spin" />}
                <div className="font-medium">Migrate to Cloud Storage</div>
                <div className="text-sm opacity-90">Move all local images to Cloudinary</div>
              </Button>

              <Button
                onClick={handleCleanup}
                disabled={cleanupMutation.isPending}
                variant="outline"
                className="h-16 text-left flex-col items-start border-red-200 hover:bg-red-50"
              >
                {cleanupMutation.isPending && <RefreshCw className="w-4 h-4 mb-2 animate-spin" />}
                <div className="font-medium text-red-600">Cleanup Local Files</div>
                <div className="text-sm text-red-500">Remove migrated files from local storage</div>
              </Button>
            </div>

            {(!storageStatus?.configured) && (
              <div className="mt-4 p-4 bg-red-50 rounded-lg border border-red-200">
                <div className="flex items-center gap-2 text-red-800">
                  <XCircle className="w-4 h-4" />
                  <span className="font-medium">Cloud Storage Not Configured</span>
                </div>
                <p className="text-sm text-red-700 mt-1">
                  Please configure Cloudinary credentials before starting migration.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Migration Results */}
        {migrationMutation.data && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Migration Results</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-3 bg-blue-50 rounded-lg">
                    <div className="text-xl font-bold text-blue-600">
                      {migrationMutation.data.success + migrationMutation.data.failed}
                    </div>
                    <div className="text-sm text-blue-700">Total Processed</div>
                  </div>
                  <div className="text-center p-3 bg-green-50 rounded-lg">
                    <div className="text-xl font-bold text-green-600">{migrationMutation.data.success}</div>
                    <div className="text-sm text-green-700">Successful</div>
                  </div>
                  <div className="text-center p-3 bg-red-50 rounded-lg">
                    <div className="text-xl font-bold text-red-600">{migrationMutation.data.failed}</div>
                    <div className="text-sm text-red-700">Failed</div>
                  </div>
                </div>

                {migrationMutation.data.results.length > 0 && (
                  <div className="max-h-96 overflow-y-auto space-y-2">
                    {migrationMutation.data.results.map((result, index) => (
                      <div key={index} className="p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {result.success ? (
                              <CheckCircle className="w-4 h-4 text-green-500" />
                            ) : (
                              <XCircle className="w-4 h-4 text-red-500" />
                            )}
                            <span className="font-medium">
                              {result.type === 'cover' ? 'Cover Image' : 'Photo'}: {result.eventName || `ID ${result.photoId}`}
                            </span>
                          </div>
                          <Badge className={getStatusColor(result.success)}>
                            {result.success ? 'Success' : 'Failed'}
                          </Badge>
                        </div>
                        {result.error && (
                          <p className="text-sm text-red-600 mt-1">{result.error}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Validation Details */}
        {validationResult && validationResult.details.length > 0 && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Image Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="max-h-96 overflow-y-auto space-y-2">
                {validationResult.details.map((detail, index) => (
                  <div key={index} className="p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {detail.valid ? (
                          <CheckCircle className="w-4 h-4 text-green-500" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-500" />
                        )}
                        <span className="font-medium">
                          {detail.type === 'cover' ? 'Cover Image' : 'Photo'}: {detail.eventName || `ID ${detail.photoId}`}
                        </span>
                      </div>
                      <Badge className={getStatusColor(detail.valid)}>
                        {detail.valid ? 'Valid' : 'Missing'}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600 mt-1 truncate">{detail.url}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}