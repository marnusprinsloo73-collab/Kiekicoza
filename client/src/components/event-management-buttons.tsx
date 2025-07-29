import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Settings, Trash2, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth-fixed";
import { apiRequest } from "@/lib/queryClient";

interface EventManagementButtonsProps {
  event: {
    id: number;
    name: string;
    organizerId: number;
  };
  isOwner: boolean;
  onEdit?: () => void;
  onCollaborators?: () => void;
}

export function EventManagementButtons({ event, isOwner, onEdit, onCollaborators }: EventManagementButtonsProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const deleteEventMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', `/api/events/${event.id}`);
    },
    onSuccess: () => {
      toast({
        title: "Event Deleted",
        description: `${event.name} has been successfully deleted.`,
        variant: "success",
      });
      
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ['/api/events'] });
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/events`] });
      
      // Navigate back to dashboard
      setLocation('/dashboard');
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete event",
        variant: "destructive",
      });
    }
  });

  const handleDelete = async () => {
    await deleteEventMutation.mutateAsync();
  };

  // Only show management buttons if user is owner, admin, or super admin
  const canManageEvent = Boolean(user && (
    isOwner || 
    user.role === 'admin' || 
    user.role === 'super_admin'
  ));

  if (!canManageEvent) {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      {/* Edit Event Button */}
      {onEdit && (
        <Button
          onClick={onEdit}
          variant="outline"
          size="sm"
          className="text-[#F39C12] border-[#F39C12] hover:bg-[#F39C12] hover:text-white"
        >
          <Settings className="w-4 h-4 mr-2" />
          Edit Event
        </Button>
      )}

      {/* Collaborators Button */}
      {onCollaborators && isOwner && (
        <Button
          onClick={onCollaborators}
          variant="outline"
          size="sm"
          className="text-blue-600 border-blue-600 hover:bg-blue-600 hover:text-white"
        >
          <Users className="w-4 h-4 mr-2" />
          Collaborators
        </Button>
      )}

      {/* Delete Event Button */}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button 
            variant="outline" 
            size="sm"
            className="text-red-600 border-red-600 hover:bg-red-600 hover:text-white"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Delete Event
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Event</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{event.name}"? This action cannot be undone.
              All photos and folders associated with this event will also be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700"
              disabled={deleteEventMutation.isPending}
            >
              {deleteEventMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Deleting...
                </>
              ) : (
                'Delete Event'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}