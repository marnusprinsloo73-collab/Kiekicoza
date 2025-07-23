import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { FolderPlus, Camera, Shield, Users } from "lucide-react";

interface PhotographerFolderModalProps {
  eventId: number;
  photographerId: number;
  photographerName?: string;
  trigger?: React.ReactNode;
}

export function PhotographerFolderModal({ 
  eventId, 
  photographerId, 
  photographerName = "You",
  trigger 
}: PhotographerFolderModalProps) {
  const [open, setOpen] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [description, setDescription] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createFolderMutation = useMutation({
    mutationFn: async (folderData: { name: string; description: string; isPrivate: boolean }) => {
      return await apiRequest("POST", `/api/events/${eventId}/folders/create`, {
        method: "POST",
        body: folderData
      });
    },
    onSuccess: (data) => {
      toast({
        title: "Folder Created",
        description: `Your photographer folder "${folderName}" has been created successfully. You can now upload your photos to this folder.`,
        duration: 6000,
      });
      
      // Refresh folders list
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/photographer-folders`] });
      
      // Reset form and close modal
      setFolderName("");
      setDescription("");
      setIsPrivate(false);
      setOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error Creating Folder",
        description: error.message || "Failed to create photographer folder. Please try again.",
        variant: "destructive",
      });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) {
      toast({
        title: "Folder Name Required",
        description: "Please enter a name for your photographer folder.",
        variant: "destructive",
      });
      return;
    }

    createFolderMutation.mutate({
      name: folderName.trim(),
      description: description.trim(),
      isPrivate
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button className="bg-blue-600 hover:bg-blue-700 text-white">
            <FolderPlus className="w-4 h-4 mr-2" />
            Create My Folder
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-blue-600" />
            Create Photographer Folder
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="folderName">Folder Name</Label>
            <Input
              id="folderName"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="e.g., Wedding Ceremony Photos"
              className="w-full"
            />
            <p className="text-sm text-gray-500">
              This will be saved as "{folderName} - Photographer {photographerId}"
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the photos you'll be uploading to this folder..."
              className="min-h-[80px]"
            />
          </div>

          <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <div className="flex items-center space-x-3">
              <Shield className="w-5 h-5 text-gray-600" />
              <div>
                <Label htmlFor="private">Private Folder</Label>
                <p className="text-sm text-gray-500">
                  Only you can view and manage this folder
                </p>
              </div>
            </div>
            <Switch
              id="private"
              checked={isPrivate}
              onCheckedChange={setIsPrivate}
            />
          </div>

          <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
            <div className="flex items-start space-x-3">
              <Users className="w-5 h-5 text-blue-600 mt-0.5" />
              <div>
                <h4 className="font-medium text-blue-900 dark:text-blue-100">
                  Photographer Folder Benefits
                </h4>
                <ul className="text-sm text-blue-800 dark:text-blue-200 mt-1 space-y-1">
                  <li>• Only you can upload photos to this folder</li>
                  <li>• Automatic sales attribution and earnings</li>
                  <li>• Isolated photo management and tracking</li>
                  <li>• Professional photographer identification</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={createFolderMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createFolderMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {createFolderMutation.isPending ? "Creating..." : "Create Folder"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}