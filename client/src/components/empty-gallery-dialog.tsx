import { useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Upload, Camera, Bell } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { ResilientUploadSystem } from "@/components/resilient-upload-system";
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
  const [showUploadInterface, setShowUploadInterface] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Check if current user is a photographer and can upload to this folder
  const canUpload = user && user.role === 'photographer' && 
    (folder.photographerId === user.id || event.organizerId === user.id);

  const handleUploadComplete = (results: { successful: number; failed: number; total: number }) => {
    if (results.failed === 0) {
      // All uploads successful, close modal
      setTimeout(() => {
        onClose();
      }, 2000);
    }
  };

  const handleStartUpload = () => {
    setShowUploadInterface(true);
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
          {!showUploadInterface && (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <Camera className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No Photos Uploaded Yet
              </h3>
              <p className="text-sm text-gray-500 mb-6">
                {canUpload 
                  ? "Start uploading photos to this gallery" 
                  : "Be the first to know when photos are added"
                }
              </p>

              {/* Role-based action buttons */}
              {canUpload ? (
                <Button 
                  onClick={handleStartUpload}
                  className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Photos
                </Button>
              ) : (
                <Button 
                  onClick={onSubscribe}
                  className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                >
                  <Bell className="w-4 h-4 mr-2" />
                  Get Notified
                </Button>
              )}

              {canUpload && (
                <p className="text-xs text-gray-500 mt-2">
                  Price: R{event.defaultPhotoPrice || '25.00'} each • Max 25MB per file
                </p>
              )}
              {!canUpload && (
                <p className="text-xs text-gray-500 mt-2">
                  We'll email you when photos are added to this event
                </p>
              )}
            </div>
          )}

          {/* Resilient Upload Interface */}
          {showUploadInterface && canUpload && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Upload to {folder.name}</h3>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowUploadInterface(false)}
                >
                  Back
                </Button>
              </div>
              
              <ResilientUploadSystem
                eventId={event.id}
                folderId={folder.id}
                defaultPrice={event.defaultPhotoPrice?.toString() || '25.00'}
                onUploadComplete={handleUploadComplete}
                onClose={onClose}
                supportFolderUpload={true}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}