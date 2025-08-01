import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResilientUploadSystem } from "@/components/resilient-upload-system";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth-fixed";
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
  const [defaultPrice, setDefaultPrice] = useState(eventData?.defaultPhotoPrice?.toString() || "25.00");

  const { toast } = useToast();
  const { user } = useAuth();

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setDefaultPrice(eventData?.defaultPhotoPrice?.toString() || "25.00");
    }
  }, [isOpen, eventData]);

  const handleUploadComplete = (results: { successful: number; failed: number; total: number }) => {
    if (results.failed === 0) {
      // All uploads successful, close modal after a short delay
      toast({
        title: "Upload complete!",
        description: `Successfully uploaded ${results.successful} photos to ${folderName}`,
        variant: "success",
      });
      setTimeout(() => {
        onClose();
      }, 2000);
    }
  };



  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Upload Photos to {folderName}</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Price Settings */}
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
                className="pl-8 max-w-xs"
                placeholder="25.00"
              />
            </div>
          </div>

          {/* Resilient Upload System */}
          <ResilientUploadSystem
            eventId={eventId}
            folderId={folderId}
            defaultPrice={defaultPrice}
            onUploadComplete={handleUploadComplete}
            onClose={onClose}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}