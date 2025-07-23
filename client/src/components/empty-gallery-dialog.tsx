import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Upload, Camera, Bell } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import type { Event, Folder } from "@shared/schema";

interface EmptyGalleryDialogProps {
  isOpen: boolean;
  onClose: () => void;
  folder: Folder;
  event: Event;
  onSubscribe?: () => void;
}

export function EmptyGalleryDialog({ 
  isOpen, 
  onClose, 
  folder, 
  event, 
  onSubscribe 
}: EmptyGalleryDialogProps) {
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Check if current user is a photographer and can upload to this folder
  const canUpload = user && user.role === 'photographer' && 
    (folder.photographerId === user.id || event.organizerId === user.id);

  const uploadMutation = useMutation({
    mutationFn: async (files: File[]) => {
      const formData = new FormData();
      
      // Add files
      files.forEach((file) => {
        formData.append('photos', file);
      });
      
      // Add metadata
      formData.append('eventId', event.id.toString());
      formData.append('folderId', folder.id.toString());
      formData.append('price', event.defaultPhotoPrice?.toString() || '25.00');
      
      const response = await fetch('/api/photos/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Upload failed');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      setUploading(false);
      onClose();
      toast({
        title: "Upload successful!",
        description: `${data.uploadedCount} photos uploaded to ${folder.name}`,
        variant: "success",
      });
      
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: [`/api/events/${event.id}/folders`] });
      queryClient.invalidateQueries({ queryKey: [`/api/folders/${folder.id}/photos`] });
    },
    onError: (error: any) => {
      setUploading(false);
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload photos",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (files: File[]) => {
    if (files.length === 0) return;
    
    // Validate file types and sizes
    const validFiles = files.filter(file => {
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

    if (validFiles.length > 0) {
      setUploading(true);
      uploadMutation.mutate(validFiles);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    handleFileSelect(files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    handleFileSelect(files);
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#F39C12]" />
            {folder.name}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Empty state message */}
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <Camera className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No Photos Uploaded Yet
            </h3>
            <p className="text-sm text-gray-500">
              {canUpload 
                ? "Start uploading photos to this gallery" 
                : "Be the first to know when photos are added"
              }
            </p>
          </div>

          {/* Role-based action area */}
          {canUpload ? (
            /* Upload area for photographers */
            <div className="space-y-4">
              <div
                className={`
                  border-2 border-dashed rounded-lg p-8 text-center transition-colors
                  ${dragOver 
                    ? 'border-[#F39C12] bg-[#F39C12]/5' 
                    : 'border-gray-300 hover:border-[#F39C12]/50'
                  }
                  ${uploading ? 'opacity-50 pointer-events-none' : ''}
                `}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
              >
                <Upload className="w-10 h-10 mx-auto text-gray-400 mb-4" />
                <p className="text-sm text-gray-600 mb-4">
                  Drag and drop photos here, or click to browse
                </p>
                <Button 
                  onClick={handleUploadClick}
                  disabled={uploading}
                  className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                >
                  {uploading ? "Uploading..." : "Choose Photos"}
                </Button>
                <p className="text-xs text-gray-500 mt-2">
                  Price: R{event.defaultPhotoPrice || '25.00'} each • Max 25MB per file
                </p>
              </div>
              
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*"
                onChange={handleFileInputChange}
                className="hidden"
              />
            </div>
          ) : (
            /* Subscription area for buyers/guests */
            <div className="text-center">
              <Button 
                onClick={onSubscribe}
                className="bg-[#F39C12] hover:bg-[#F39C12]/90"
              >
                <Bell className="w-4 h-4 mr-2" />
                Get Notified
              </Button>
              <p className="text-xs text-gray-500 mt-2">
                We'll email you when photos are added to this event
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}