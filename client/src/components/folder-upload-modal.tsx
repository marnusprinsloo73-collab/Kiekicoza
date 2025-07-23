import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UploadZone } from "@/components/upload-zone";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth-new";
import type { Event } from "@shared/schema";

interface FolderUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: number;
  folderId: number;
  folderName: string;
  eventData?: Event;
}

export function FolderUploadModal({ 
  isOpen, 
  onClose, 
  eventId, 
  folderId, 
  folderName,
  eventData 
}: FolderUploadModalProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [isUploading, setIsUploading] = useState(false);
  const [defaultPrice, setDefaultPrice] = useState(eventData?.defaultPhotoPrice?.toString() || "25.00");
  const [defaultTags, setDefaultTags] = useState("");
  const [failedUploads, setFailedUploads] = useState<{file: File, error: string}[]>([]);

  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setFiles([]);
      setUploadProgress({});
      setFailedUploads([]);
      setIsUploading(false);
      setDefaultPrice(eventData?.defaultPhotoPrice?.toString() || "25.00");
      setDefaultTags("");
    }
  }, [isOpen, eventData]);

  const uploadPhotosMutation = useMutation({
    mutationFn: async (uploadData: {
      eventId: number;
      folderId: number;
      files: File[];
      defaultPrice: string;
      defaultTags: string;
    }) => {
      const results = [];
      
      for (let i = 0; i < uploadData.files.length; i++) {
        const file = uploadData.files[i];
        
        try {
          setUploadProgress(prev => ({ ...prev, [file.name]: 0 }));
          
          const formData = new FormData();
          formData.append('photo', file);
          formData.append('eventId', uploadData.eventId.toString());
          formData.append('folderId', uploadData.folderId.toString());
          formData.append('price', uploadData.defaultPrice);
          formData.append('tags', uploadData.defaultTags);
          formData.append('title', file.name.replace(/\.[^/.]+$/, ""));

          const response = await fetch('/api/photos/upload', {
            method: 'POST',
            body: formData,
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Upload failed: ${response.status}`);
          }

          const result = await response.json();
          
          setUploadProgress(prev => ({ ...prev, [file.name]: 100 }));
          results.push(result);
          
        } catch (error) {
          console.error('Upload error:', error);
          setUploadProgress(prev => ({ ...prev, [file.name]: -1 }));
          setFailedUploads(prev => [...prev, { 
            file, 
            error: error instanceof Error ? error.message : 'Upload failed' 
          }]);
        }
      }
      
      return results;
    },
    onSuccess: (results) => {
      if (results.length > 0) {
        queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
        queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders/${folderId}/photos`] });
        
        toast({
          title: "Upload Complete",
          description: `Successfully uploaded ${results.length} photo${results.length > 1 ? 's' : ''} to ${folderName}`,
          variant: "success"
        });
      }
      
      if (failedUploads.length === 0) {
        // Only close if no failures
        setTimeout(() => {
          onClose();
        }, 1000);
      }
    },
    onError: (error) => {
      console.error('Upload mutation error:', error);
      toast({
        title: "Upload Failed",
        description: error instanceof Error ? error.message : 'Failed to upload photos',
        variant: "destructive"
      });
    }
  });

  const handleUpload = async () => {
    if (files.length === 0) {
      toast({
        title: "No Files Selected",
        description: "Please select at least one photo to upload",
        variant: "destructive"
      });
      return;
    }

    setIsUploading(true);
    setFailedUploads([]);
    
    try {
      await uploadPhotosMutation.mutateAsync({
        eventId,
        folderId,
        files,
        defaultPrice,
        defaultTags
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Upload Photos to {folderName}</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Upload Zone */}
          <UploadZone
            onFilesSelected={setFiles}
            selectedFiles={files}
            uploadProgress={uploadProgress}
            maxFiles={300}
          />

          {/* Upload Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="price">Default Price (per photo)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#6C757D]">R</span>
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={defaultPrice}
                  onChange={(e) => setDefaultPrice(e.target.value)}
                  className="pl-8"
                  placeholder="25.00"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tags">Tags (comma separated)</Label>
              <Input
                id="tags"
                value={defaultTags}
                onChange={(e) => setDefaultTags(e.target.value)}
                placeholder="wedding, portrait, outdoor"
              />
            </div>
          </div>

          {/* Failed Uploads */}
          {failedUploads.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-red-600">Failed Uploads ({failedUploads.length})</h4>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setFailedUploads([])}
                  className="text-xs"
                >
                  Clear Failed
                </Button>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {failedUploads.map((failed, index) => (
                  <div
                    key={`failed-${index}`}
                    className="flex items-center justify-between p-3 bg-red-50 border border-red-200 rounded-lg"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-red-800 truncate">{failed.file.name}</p>
                      <p className="text-sm text-red-600 truncate">{failed.error}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setFiles(prev => [...prev, failed.file]);
                        setFailedUploads(prev => prev.filter((_, i) => i !== index));
                      }}
                      className="text-red-600 hover:text-red-800 ml-2"
                    >
                      Retry
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upload Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button 
              variant="outline" 
              onClick={onClose}
              disabled={isUploading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={files.length === 0 || isUploading}
              className="bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              {isUploading ? 'Uploading...' : `Upload ${files.length} Photo${files.length !== 1 ? 's' : ''}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}