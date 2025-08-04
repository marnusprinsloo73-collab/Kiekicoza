import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Upload, CheckCircle, XCircle, RotateCcw, AlertTriangle, Folder } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { UploadZone } from "./upload-zone";

interface UploadFile {
  file: File;
  id: string;
  status: 'pending' | 'uploading' | 'success' | 'failed' | 'retrying';
  progress: number;
  error?: string;
  uploadedPhotoId?: number;
}

interface ResilientUploadSystemProps {
  eventId: number;
  folderId: number;
  defaultPrice: string;
  onUploadComplete: (results: { successful: number; failed: number; total: number }) => void;
  onClose?: () => void;
  supportFolderUpload?: boolean;
}

export function ResilientUploadSystem({
  eventId,
  folderId,
  defaultPrice,
  onUploadComplete,
  onClose,
  supportFolderUpload = false
}: ResilientUploadSystemProps) {
  const [uploadFiles, setUploadFiles] = useState<UploadFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [pendingFolderUpload, setPendingFolderUpload] = useState<{folderName: string; files: File[]} | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const generateFileId = (file: File) => `${file.name}_${file.size}_${Date.now()}`;

  // Handle folder upload via API
  const uploadFolderMutation = useMutation({
    mutationFn: async (folderData: { folderName: string; files: File[] }) => {
      const formData = new FormData();
      
      folderData.files.forEach(file => {
        formData.append('photos', file);
      });
      
      formData.append('eventId', eventId.toString());
      formData.append('parentFolderId', folderId.toString());
      formData.append('galleryName', folderData.folderName);
      formData.append('defaultPrice', defaultPrice);

      const response = await fetch('/api/photos/upload-folder', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to upload folder');
      }

      return response.json();
    },
    onSuccess: (result) => {
      toast({
        title: "Folder uploaded successfully!",
        description: `Gallery "${result.gallery.name}" created with ${result.summary.successful} photos`,
        variant: "success",
      });
      
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/photos`] });
      
      // Call completion callback
      onUploadComplete({
        successful: result.summary.successful,
        failed: result.summary.failed,
        total: result.summary.total
      });
      
      // Clear pending folder upload
      setPendingFolderUpload(null);
    },
    onError: (error: any) => {
      toast({
        title: "Folder upload failed",
        description: error.message || "Unknown error occurred",
        variant: "destructive",
      });
      setPendingFolderUpload(null);
    }
  });

  const handleFolderSelected = (folderData: { folderName: string; files: File[] }) => {
    setPendingFolderUpload(folderData);
  };

  const confirmFolderUpload = () => {
    if (pendingFolderUpload) {
      uploadFolderMutation.mutate(pendingFolderUpload);
    }
  };

  const cancelFolderUpload = () => {
    setPendingFolderUpload(null);
  };

  const handleFileSelect = (files: File[]) => {
    const newUploadFiles = files.map(file => ({
      file,
      id: generateFileId(file),
      status: 'pending' as const,
      progress: 0
    }));

    // Validate files
    const validFiles = newUploadFiles.filter(uploadFile => {
      const file = uploadFile.file;
      const isValidType = file.type.startsWith('image/');
      const isValidSize = file.size <= 25 * 1024 * 1024; // 25MB

      if (!isValidType) {
        toast({
          title: "Invalid file type",
          description: `${file.name} is not an image file`,
          variant: "destructive",
        });
        return false;
      }

      if (!isValidSize) {
        toast({
          title: "File too large",
          description: `${file.name} exceeds 25MB limit`,
          variant: "destructive",
        });
        return false;
      }

      return true;
    });

    setUploadFiles(prev => [...prev, ...validFiles]);
  };

  const uploadSingleFile = async (uploadFile: UploadFile): Promise<{ success: boolean; error?: string; photoId?: number }> => {
    const formData = new FormData();
    formData.append('photos', uploadFile.file);
    formData.append('eventId', eventId.toString());
    formData.append('folderId', folderId.toString());
    formData.append('price', defaultPrice);
    formData.append('title', uploadFile.file.name.replace(/\.[^/.]+$/, ""));

    try {
      const response = await fetch('/api/photos/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Upload failed with status ${response.status}`);
      }

      const result = await response.json();
      return { 
        success: true, 
        photoId: result.photos?.[0]?.id || result.uploadedPhotos?.[0]?.id 
      };
    } catch (error: any) {
      return { 
        success: false, 
        error: error.message || 'Unknown upload error' 
      };
    }
  };

  const uploadMutation = useMutation({
    mutationFn: async () => {
      setIsUploading(true);
      const results = [];

      for (const uploadFile of uploadFiles) {
        if (uploadFile.status === 'success') {
          results.push({ success: true, fileId: uploadFile.id });
          continue;
        }

        // Update status to uploading
        setUploadFiles(prev => prev.map(f => 
          f.id === uploadFile.id 
            ? { ...f, status: 'uploading' as const, progress: 10 }
            : f
        ));

        // Simulate progress updates
        const progressInterval = setInterval(() => {
          setUploadFiles(prev => prev.map(f => 
            f.id === uploadFile.id && f.status === 'uploading'
              ? { ...f, progress: Math.min(f.progress + 20, 90) }
              : f
          ));
        }, 200);

        try {
          const result = await uploadSingleFile(uploadFile);
          clearInterval(progressInterval);

          if (result.success) {
            setUploadFiles(prev => prev.map(f => 
              f.id === uploadFile.id 
                ? { ...f, status: 'success' as const, progress: 100, uploadedPhotoId: result.photoId }
                : f
            ));
            results.push({ success: true, fileId: uploadFile.id });
          } else {
            setUploadFiles(prev => prev.map(f => 
              f.id === uploadFile.id 
                ? { ...f, status: 'failed' as const, progress: 0, error: result.error }
                : f
            ));
            results.push({ success: false, fileId: uploadFile.id, error: result.error });
          }
        } catch (error: any) {
          clearInterval(progressInterval);
          setUploadFiles(prev => prev.map(f => 
            f.id === uploadFile.id 
              ? { ...f, status: 'failed' as const, progress: 0, error: error.message }
              : f
          ));
          results.push({ success: false, fileId: uploadFile.id, error: error.message });
        }

        // Small delay between uploads to prevent overwhelming the server
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      return results;
    },
    onSuccess: (results) => {
      setIsUploading(false);
      setShowResults(true);
      
      const successful = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success).length;
      const total = results.length;

      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
      queryClient.invalidateQueries({ queryKey: [`/api/folders/${folderId}/photos`] });

      onUploadComplete({ successful, failed, total });

      if (failed === 0) {
        toast({
          title: "Upload complete!",
          description: `Successfully uploaded ${successful} photos`,
          variant: "success",
        });
      } else {
        toast({
          title: "Upload partially complete",
          description: `${successful} successful, ${failed} failed uploads`,
          variant: "default",
        });
      }
    },
    onError: (error: any) => {
      setIsUploading(false);
      toast({
        title: "Upload failed",
        description: error.message || "Unexpected error during upload",
        variant: "destructive",
      });
    },
  });

  const retryFailedUploads = () => {
    // Reset failed uploads to pending
    setUploadFiles(prev => prev.map(f => 
      f.status === 'failed' 
        ? { ...f, status: 'pending' as const, progress: 0, error: undefined }
        : f
    ));
    setShowResults(false);
    uploadMutation.mutate();
  };

  const removeFile = (fileId: string) => {
    setUploadFiles(prev => prev.filter(f => f.id !== fileId));
  };

  const clearSuccessful = () => {
    setUploadFiles(prev => prev.filter(f => f.status !== 'success'));
    if (uploadFiles.filter(f => f.status !== 'success').length === 0) {
      setShowResults(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    handleFileSelect(files);
    // Reset input value to allow selecting the same files again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getStatusCounts = () => {
    const pending = uploadFiles.filter(f => f.status === 'pending').length;
    const uploading = uploadFiles.filter(f => f.status === 'uploading').length;
    const success = uploadFiles.filter(f => f.status === 'success').length;
    const failed = uploadFiles.filter(f => f.status === 'failed').length;
    return { pending, uploading, success, failed, total: uploadFiles.length };
  };

  const statusCounts = getStatusCounts();

  return (
    <>
      {/* Folder Upload Confirmation Dialog */}
      <Dialog open={!!pendingFolderUpload} onOpenChange={(open) => !open && cancelFolderUpload()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Folder className="w-5 h-5 text-[#F39C12]" />
              Create Gallery from Folder
            </DialogTitle>
            <DialogDescription>
              This will create a new gallery called "{pendingFolderUpload?.folderName}" and upload {pendingFolderUpload?.files.length} photos to it.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={cancelFolderUpload} disabled={uploadFolderMutation.isPending}>
              Cancel
            </Button>
            <Button 
              onClick={confirmFolderUpload} 
              disabled={uploadFolderMutation.isPending}
              className="bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              {uploadFolderMutation.isPending ? "Creating Gallery..." : "Create Gallery"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="space-y-4">
        {/* Enhanced Upload Zone */}
        <UploadZone
          onFilesSelected={handleFileSelect}
          onFolderSelected={supportFolderUpload ? handleFolderSelected : undefined}
          selectedFiles={uploadFiles.map(f => f.file)}
          uploadProgress={{}}
          supportFolderUpload={supportFolderUpload}
        />

        {/* Upload Actions */}
        {uploadFiles.length > 0 && !isUploading && (
          <div className="flex justify-center">
            <Button
              onClick={() => uploadMutation.mutate()}
              className="bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              Upload {statusCounts.pending + statusCounts.failed} Photos
            </Button>
          </div>
        )}
      </div>

      {/* Upload Status Summary */}
      {uploadFiles.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center justify-between">
              <span>Upload Progress</span>
              <div className="flex gap-2">
                {statusCounts.success > 0 && (
                  <Badge variant="secondary" className="bg-green-100 text-green-800">
                    <CheckCircle className="w-3 h-3 mr-1" />
                    {statusCounts.success} Success
                  </Badge>
                )}
                {statusCounts.failed > 0 && (
                  <Badge variant="secondary" className="bg-red-100 text-red-800">
                    <XCircle className="w-3 h-3 mr-1" />
                    {statusCounts.failed} Failed
                  </Badge>
                )}
                {statusCounts.uploading > 0 && (
                  <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                    <Upload className="w-3 h-3 mr-1" />
                    {statusCounts.uploading} Uploading
                  </Badge>
                )}
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {uploadFiles.map((uploadFile) => (
              <div key={uploadFile.id} className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg">
                <div className="flex-shrink-0">
                  {uploadFile.status === 'success' && (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  )}
                  {uploadFile.status === 'failed' && (
                    <XCircle className="w-5 h-5 text-red-500" />
                  )}
                  {(uploadFile.status === 'uploading' || uploadFile.status === 'retrying') && (
                    <div className="w-5 h-5 border-2 border-[#F39C12] border-t-transparent rounded-full animate-spin" />
                  )}
                  {uploadFile.status === 'pending' && (
                    <div className="w-5 h-5 bg-gray-300 rounded-full" />
                  )}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium truncate">
                      {uploadFile.file.name}
                    </span>
                    <span className="text-xs text-gray-500">
                      {(uploadFile.file.size / (1024 * 1024)).toFixed(1)}MB
                    </span>
                  </div>
                  
                  {uploadFile.status === 'uploading' && (
                    <Progress value={uploadFile.progress} className="h-1" />
                  )}
                  
                  {uploadFile.error && (
                    <p className="text-xs text-red-600 mt-1">{uploadFile.error}</p>
                  )}
                </div>

                <div className="flex-shrink-0">
                  {uploadFile.status === 'failed' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setUploadFiles(prev => prev.map(f => 
                          f.id === uploadFile.id 
                            ? { ...f, status: 'pending' as const, error: undefined }
                            : f
                        ));
                      }}
                    >
                      <RotateCcw className="w-3 h-3" />
                    </Button>
                  )}
                  {(uploadFile.status === 'pending' || uploadFile.status === 'failed') && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeFile(uploadFile.id)}
                    >
                      <XCircle className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Results Actions */}
      {showResults && statusCounts.failed > 0 && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>Some uploads failed. You can retry failed uploads or continue.</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={retryFailedUploads}>
                <RotateCcw className="w-3 h-3 mr-1" />
                Retry Failed
              </Button>
              {statusCounts.success > 0 && (
                <Button size="sm" variant="outline" onClick={clearSuccessful}>
                  Clear Successful
                </Button>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Completion Actions */}
      {showResults && statusCounts.failed === 0 && statusCounts.success > 0 && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            All photos uploaded successfully! 
            {onClose && (
              <Button size="sm" variant="outline" onClick={onClose} className="ml-4">
                Close
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}