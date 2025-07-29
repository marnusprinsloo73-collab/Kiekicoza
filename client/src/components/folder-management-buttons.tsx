import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Trash2, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth-fixed";
import { apiRequest } from "@/lib/queryClient";

interface FolderManagementButtonsProps {
  folder: {
    id: number;
    name: string;
    photographerId: number;
    eventId: number;
  };
  onUpload?: () => void;
  showUpload?: boolean;
}

export function FolderManagementButtons({ folder, onUpload, showUpload = true }: FolderManagementButtonsProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const deleteFolderMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', `/api/folders/${folder.id}`);
    },
    onSuccess: () => {
      toast({
        title: "Folder Deleted",
        description: `${folder.name} has been successfully deleted along with all its photos.`,
        variant: "success",
      });
      
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: [`/api/events/${folder.eventId}/folders`] });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${folder.eventId}/photos`] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete folder",
        variant: "destructive",
      });
    }
  });

  const handleDelete = async () => {
    await deleteFolderMutation.mutateAsync();
  };

  // Check if user can manage this folder
  const canManageFolder = Boolean(user && (
    // Folder owner can manage their folder
    folder.photographerId === user.id ||
    // Admins and super admins can manage any folder
    user.role === 'admin' || 
    user.role === 'super_admin'
  ));

  if (!canManageFolder) {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      {/* Upload to Folder Button */}
      {showUpload && onUpload && (
        <Button
          onClick={onUpload}
          variant="outline"
          size="sm"
          className="text-[#F39C12] border-[#F39C12] hover:bg-[#F39C12] hover:text-white"
        >
          <Upload className="w-4 h-4 mr-2" />
          Upload Photos
        </Button>
      )}

      {/* Delete Folder Button */}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button 
            variant="outline" 
            size="sm"
            className="text-red-600 border-red-600 hover:bg-red-600 hover:text-white"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Delete Folder
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Folder</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{folder.name}"? This action cannot be undone.
              All photos in this folder will also be permanently deleted.
              
              {folder.photographerId === user?.id && (
                <div className="mt-2 text-sm text-green-600 font-medium">
                  ✓ You own this folder
                </div>
              )}
              {(user?.role === 'admin' || user?.role === 'super_admin') && folder.photographerId !== user?.id && (
                <div className="mt-2 text-sm text-orange-600 font-medium">
                  ⚠ Admin deletion: This folder belongs to another photographer
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700"
              disabled={deleteFolderMutation.isPending}
            >
              {deleteFolderMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Deleting...
                </>
              ) : (
                'Delete Folder'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}