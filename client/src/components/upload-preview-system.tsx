import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Check, 
  X, 
  Upload, 
  RotateCcw, 
  AlertTriangle, 
  FolderOpen,
  Image as ImageIcon,
  Clock,
  CheckCircle,
  XCircle
} from "lucide-react";
import { cn } from "@/lib/utils";

interface UploadPreviewFolder {
  folderName: string;
  files: File[];
  status: 'pending' | 'uploading' | 'completed' | 'failed' | 'partial';
  uploadedCount?: number;
  failedFiles?: Array<{ file: File; error: string }>;
  successfulFiles?: File[];
}

interface UploadPreviewSystemProps {
  folders: UploadPreviewFolder[];
  onApproveUpload: (folders: UploadPreviewFolder[]) => Promise<void>;
  onRetryFailedFiles: (folderId: string, files: File[]) => Promise<void>;
  onCancel: () => void;
  isUploading: boolean;
  className?: string;
}

export function UploadPreviewSystem({
  folders: initialFolders,
  onApproveUpload,
  onRetryFailedFiles,
  onCancel,
  isUploading,
  className
}: UploadPreviewSystemProps) {
  const [folders, setFolders] = useState<UploadPreviewFolder[]>(initialFolders);
  const [showResults, setShowResults] = useState(false);

  const updateFolderStatus = useCallback((folderName: string, updates: Partial<UploadPreviewFolder>) => {
    setFolders(prev => prev.map(folder => 
      folder.folderName === folderName 
        ? { ...folder, ...updates }
        : folder
    ));
  }, []);

  const handleApproveUpload = async () => {
    setShowResults(true);
    await onApproveUpload(folders);
  };

  const handleRetryFailed = async (folderName: string) => {
    const folder = folders.find(f => f.folderName === folderName);
    if (!folder?.failedFiles) return;

    const filesToRetry = folder.failedFiles.map(f => f.file);
    updateFolderStatus(folderName, {
      status: 'uploading',
      failedFiles: []
    });

    await onRetryFailedFiles(folderName, filesToRetry);
  };

  const totalFiles = folders.reduce((sum, folder) => sum + folder.files.length, 0);
  const totalUploaded = folders.reduce((sum, folder) => sum + (folder.uploadedCount || 0), 0);
  const totalFailed = folders.reduce((sum, folder) => sum + (folder.failedFiles?.length || 0), 0);
  const overallProgress = totalFiles > 0 ? (totalUploaded / totalFiles) * 100 : 0;

  const getStatusIcon = (status: UploadPreviewFolder['status']) => {
    switch (status) {
      case 'pending':
        return <Clock className="w-4 h-4 text-gray-500" />;
      case 'uploading':
        return <Upload className="w-4 h-4 text-blue-500 animate-pulse" />;
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'partial':
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusText = (status: UploadPreviewFolder['status']) => {
    switch (status) {
      case 'pending':
        return 'Waiting';
      case 'uploading':
        return 'Uploading...';
      case 'completed':
        return 'Complete';
      case 'failed':
        return 'Failed';
      case 'partial':
        return 'Partial Success';
      default:
        return 'Unknown';
    }
  };

  const getFolderProgress = (folder: UploadPreviewFolder) => {
    if (folder.status === 'pending') return 0;
    if (folder.status === 'completed') return 100;
    if (folder.uploadedCount && folder.files.length > 0) {
      return (folder.uploadedCount / folder.files.length) * 100;
    }
    return 0;
  };

  if (!showResults) {
    // Upload Preview Mode
    return (
      <div className={cn("space-y-6", className)}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderOpen className="w-5 h-5" />
              Upload Preview
            </CardTitle>
            <p className="text-sm text-gray-600">
              Review your folders before uploading. Each folder will become a separate gallery.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {folders.map((folder, index) => (
              <div key={index} className="border rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-blue-500" />
                    <h4 className="font-medium">{folder.folderName}</h4>
                  </div>
                  <Badge variant="secondary" className="flex items-center gap-1">
                    <ImageIcon className="w-3 h-3" />
                    {folder.files.length} photos
                  </Badge>
                </div>
                
                <div className="text-sm text-gray-600">
                  Files: {folder.files.slice(0, 3).map(f => f.name).join(', ')}
                  {folder.files.length > 3 && ` +${folder.files.length - 3} more`}
                </div>

                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <span>Total size: {(folder.files.reduce((sum, f) => sum + f.size, 0) / 1024 / 1024).toFixed(1)}MB</span>
                </div>
              </div>
            ))}

            <div className="pt-4 border-t">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium">Total Summary</span>
                <Badge variant="outline">{totalFiles} photos across {folders.length} {folders.length === 1 ? 'gallery' : 'galleries'}</Badge>
              </div>
              <div className="flex gap-3">
                <Button 
                  onClick={onCancel} 
                  variant="outline"
                  disabled={isUploading}
                >
                  Cancel
                </Button>
                <Button 
                  onClick={handleApproveUpload}
                  disabled={isUploading || folders.length === 0}
                  className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                >
                  {isUploading ? (
                    <>
                      <Upload className="w-4 h-4 mr-2 animate-pulse" />
                      Starting Upload...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Approve & Upload
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Upload Results Mode
  return (
    <div className={cn("space-y-6", className)}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5" />
            Upload Progress
          </CardTitle>
          <div className="space-y-2">
            <Progress value={overallProgress} className="h-2" />
            <div className="flex justify-between text-sm text-gray-600">
              <span>{totalUploaded} of {totalFiles} photos uploaded</span>
              <span>{Math.round(overallProgress)}% complete</span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {folders.map((folder, index) => (
            <div key={index} className="border rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {getStatusIcon(folder.status)}
                  <h4 className="font-medium">{folder.folderName}</h4>
                  <Badge variant={
                    folder.status === 'completed' ? 'default' :
                    folder.status === 'failed' ? 'destructive' :
                    folder.status === 'partial' ? 'secondary' :
                    'outline'
                  }>
                    {getStatusText(folder.status)}
                  </Badge>
                </div>
                <div className="text-sm text-gray-600">
                  {folder.uploadedCount || 0} / {folder.files.length}
                </div>
              </div>

              {folder.status !== 'pending' && (
                <Progress value={getFolderProgress(folder)} className="h-1" />
              )}

              {folder.status === 'partial' && folder.failedFiles && folder.failedFiles.length > 0 && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-2">
                      <p>{folder.failedFiles.length} photos failed to upload:</p>
                      <div className="text-xs space-y-1">
                        {folder.failedFiles.slice(0, 3).map((failedFile, i) => (
                          <div key={i} className="text-red-600">
                            {failedFile.file.name}: {failedFile.error}
                          </div>
                        ))}
                        {folder.failedFiles.length > 3 && (
                          <div className="text-gray-600">+{folder.failedFiles.length - 3} more failed</div>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRetryFailed(folder.folderName)}
                        className="mt-2"
                      >
                        <RotateCcw className="w-3 h-3 mr-1" />
                        Retry Failed Photos
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              {folder.status === 'failed' && (
                <Alert variant="destructive">
                  <XCircle className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-2">
                      <p>All photos in this folder failed to upload.</p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRetryFailed(folder.folderName)}
                      >
                        <RotateCcw className="w-3 h-3 mr-1" />
                        Retry All Photos
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              {folder.status === 'completed' && (
                <div className="flex items-center gap-2 text-sm text-green-600">
                  <CheckCircle className="w-4 h-4" />
                  <span>All photos uploaded successfully!</span>
                </div>
              )}
            </div>
          ))}

          {totalFailed > 0 && (
            <div className="pt-4 border-t">
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  {totalFailed} photos failed to upload. You can retry individual folders above or continue with the successfully uploaded photos.
                </AlertDescription>
              </Alert>
            </div>
          )}

          {overallProgress === 100 && totalFailed === 0 && (
            <div className="pt-4 border-t">
              <div className="flex items-center gap-2 text-green-600 font-medium">
                <CheckCircle className="w-5 h-5" />
                <span>All uploads completed successfully!</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}