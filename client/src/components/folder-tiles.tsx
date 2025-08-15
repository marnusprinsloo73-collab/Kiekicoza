import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, Folder, Plus, Edit, Trash2, Lock, Unlock, Image } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface FolderType {
  id: number;
  name: string;
  description?: string;
  type: 'folder' | 'gallery';
  parentFolderId?: number | null;
  eventId: number;
  photoCount: number;
  isPublic?: boolean;
  isPrivate?: boolean;
  photographerId?: number;
  previewPhotos?: Array<{
    id: number;
    url: string;
    title: string;
  }>;
}

interface FolderTilesProps {
  eventId: number;
  onSelectFolder: (folderId: number | null) => void;
  selectedFolderId: number | null;
  isPhotographerView?: boolean;
  onUploadToFolder?: (folderId: number, folderName: string) => void;
}

export function FolderTiles({
  eventId,
  onSelectFolder,
  selectedFolderId,
  isPhotographerView = false,
  onUploadToFolder
}: FolderTilesProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // State for create/edit folder dialog
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderType | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDescription, setNewFolderDescription] = useState('');
  const [newFolderType, setNewFolderType] = useState<'folder' | 'gallery'>('gallery');
  const [isPublic, setIsPublic] = useState(true);
  const [isPrivate, setIsPrivate] = useState(false);

  // Fetch folders
  const { data: folders = [], isLoading: foldersLoading } = useQuery<FolderType[]>({
    queryKey: [`/api/events/${eventId}/folders`],
    enabled: !!eventId
  });

  // Create folder mutation
  const createFolderMutation = useMutation({
    mutationFn: async (data: {
      name: string;
      description?: string;
      type: 'folder' | 'gallery';
      eventId: number;
      isPublic?: boolean;
      isPrivate?: boolean;
    }) => {
      const response = await fetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data)
      });
      
      if (!response.ok) {
        throw new Error('Failed to create folder');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: `${newFolderType === 'folder' ? 'Folder' : 'Gallery'} "${newFolderName}" has been created.`
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
      closeDialog();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create folder. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Update folder mutation
  const updateFolderMutation = useMutation({
    mutationFn: async ({ folderId, data }: {
      folderId: number;
      data: {
        name: string;
        description?: string;
        type?: 'folder' | 'gallery';
        isPublic?: boolean;
        isPrivate?: boolean;
      }
    }) => {
      const response = await fetch(`/api/folders/${folderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data)
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Updated Successfully",
        description: "Folder has been updated."
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
      closeDialog();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update folder. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Delete folder mutation
  const deleteFolderMutation = useMutation({
    mutationFn: async (folderId: number) => {
      const response = await fetch(`/api/folders/${folderId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to delete folder');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Deleted Successfully",
        description: data.message || "Folder has been deleted."
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete folder. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleSaveFolder = () => {
    if (!newFolderName.trim()) {
      toast({
        title: "Validation Error",
        description: "Please enter a name for the folder.",
        variant: "destructive"
      });
      return;
    }

    if (editingFolder) {
      updateFolderMutation.mutate({
        folderId: editingFolder.id,
        data: {
          name: newFolderName.trim(),
          description: newFolderDescription.trim() || undefined,
          type: newFolderType,
          isPublic: isPublic,
          isPrivate: isPrivate
        }
      });
    } else {
      createFolderMutation.mutate({
        name: newFolderName.trim(),
        description: newFolderDescription.trim() || undefined,
        type: newFolderType,
        eventId,
        isPublic: isPublic,
        isPrivate: isPrivate
      });
    }
  };

  const openEditDialog = (folder: FolderType, event: React.MouseEvent) => {
    event.stopPropagation();
    setEditingFolder(folder);
    setNewFolderName(folder.name);
    setNewFolderDescription(folder.description || '');
    setNewFolderType(folder.type as 'folder' | 'gallery');
    setIsPublic(folder.isPublic !== false);
    setIsPrivate(folder.isPrivate === true);
    setCreateDialogOpen(true);
  };

  const closeDialog = () => {
    setCreateDialogOpen(false);
    setEditingFolder(null);
    setNewFolderName('');
    setNewFolderDescription('');
    setNewFolderType('gallery');
    setIsPublic(true);
    setIsPrivate(false);
  };

  const handleDeleteFolder = (folderId: number, folderName: string, event: React.MouseEvent) => {
    event.stopPropagation();
    
    if (window.confirm(`Are you sure you want to delete "${folderName}"? This will also delete all photos in the folder and cannot be undone.`)) {
      deleteFolderMutation.mutate(folderId);
    }
  };

  const renderFolderTile = (folder: FolderType) => {
    const isSelected = selectedFolderId === folder.id;
    const hasPhotos = folder.photoCount > 0;
    const isGallery = folder.type === 'gallery';

    return (
      <Card
        key={folder.id}
        className={cn(
          "group cursor-pointer transition-all duration-200 hover:shadow-md border-2",
          isSelected ? "border-[#F39C12] bg-orange-50" : "border-gray-200 hover:border-[#F39C12]/50"
        )}
        onClick={() => onSelectFolder(folder.id)}
      >
        <CardContent className="p-4">
          {/* Preview Image or Icon */}
          <div className="aspect-square rounded-lg bg-gray-100 mb-3 relative overflow-hidden">
            {hasPhotos && folder.previewPhotos && folder.previewPhotos.length > 0 ? (
              <img
                src={folder.previewPhotos[0].url}
                alt={folder.previewPhotos[0].title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                {isGallery ? (
                  <Camera className="w-8 h-8 text-green-600" />
                ) : (
                  <Folder className="w-8 h-8 text-blue-600" />
                )}
              </div>
            )}
            
            {/* Photo count badge */}
            {hasPhotos && (
              <div className="absolute top-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded-full">
                {folder.photoCount}
              </div>
            )}
            
            {/* Gallery type indicator */}
            {isGallery && (
              <div className="absolute top-2 left-2">
                <Camera className="w-4 h-4 text-green-600 bg-white rounded-full p-0.5" />
              </div>
            )}
          </div>

          {/* Folder Info */}
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-medium text-gray-900 text-sm leading-tight truncate">
                {folder.name}
              </h3>
              {isPhotographerView && (
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-gray-500 hover:text-gray-700"
                    onClick={(e) => openEditDialog(folder, e)}
                  >
                    <Edit className="w-3 h-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-red-500 hover:text-red-700"
                    onClick={(e) => handleDeleteFolder(folder.id, folder.name, e)}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              )}
            </div>
            
            {folder.description && (
              <p className="text-xs text-gray-600 line-clamp-2">
                {folder.description}
              </p>
            )}
            
            {/* Status badges */}
            <div className="flex items-center gap-1 flex-wrap">
              <Badge variant={isGallery ? "default" : "secondary"} className="text-xs">
                {isGallery ? "Gallery" : "Folder"}
              </Badge>
              
              {folder.isPrivate && (
                <Badge variant="outline" className="text-xs">
                  <Lock className="w-3 h-3 mr-1" />
                  Private
                </Badge>
              )}
              
              {folder.isPublic === false && !folder.isPrivate && (
                <Badge variant="outline" className="text-xs">
                  <Unlock className="w-3 h-3 mr-1" />
                  Unlisted
                </Badge>
              )}
            </div>
            
            {/* Action buttons for galleries */}
            {isGallery && isPhotographerView && (
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-2 text-xs"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onUploadToFolder) {
                    onUploadToFolder(folder.id, folder.name);
                  }
                }}
              >
                <Plus className="w-3 h-3 mr-1" />
                Upload Photos
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  if (foldersLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-4">
              <div className="aspect-square bg-gray-200 rounded-lg mb-3"></div>
              <div className="h-4 bg-gray-200 rounded mb-2"></div>
              <div className="h-3 bg-gray-200 rounded w-2/3"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with create button */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Event Galleries</h3>
          <p className="text-sm text-gray-600">Select a gallery to view photos</p>
        </div>
        
        {isPhotographerView && (
          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                <Plus className="w-4 h-4 mr-2" />
                Add Gallery
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingFolder ? 'Edit Folder' : 'Create New Folder'}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="folderName">Name</Label>
                  <Input
                    id="folderName"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Enter folder name"
                  />
                </div>
                
                <div>
                  <Label htmlFor="folderDescription">Description (Optional)</Label>
                  <Textarea
                    id="folderDescription"
                    value={newFolderDescription}
                    onChange={(e) => setNewFolderDescription(e.target.value)}
                    placeholder="Enter folder description"
                  />
                </div>
                
                <div>
                  <Label htmlFor="folderType">Type</Label>
                  <Select value={newFolderType} onValueChange={(value: 'folder' | 'gallery') => setNewFolderType(value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gallery">Gallery</SelectItem>
                      <SelectItem value="folder">Folder</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex items-center justify-between">
                  <Label htmlFor="isPublic">Public Gallery</Label>
                  <Switch
                    id="isPublic"
                    checked={isPublic}
                    onCheckedChange={setIsPublic}
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <Label htmlFor="isPrivate">Private Gallery</Label>
                  <Switch
                    id="isPrivate"
                    checked={isPrivate}
                    onCheckedChange={setIsPrivate}
                  />
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={closeDialog}>
                    Cancel
                  </Button>
                  <Button
                    onClick={handleSaveFolder}
                    disabled={createFolderMutation.isPending || updateFolderMutation.isPending}
                    className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                  >
                    {editingFolder ? 'Update' : 'Create'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* All Photos tile */}
      <Card
        className={cn(
          "cursor-pointer transition-all duration-200 hover:shadow-md border-2",
          selectedFolderId === null ? "border-[#F39C12] bg-orange-50" : "border-gray-200 hover:border-[#F39C12]/50"
        )}
        onClick={() => onSelectFolder(null)}
      >
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-12 h-12 bg-blue-100 rounded-lg">
              <Image className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h3 className="font-medium text-gray-900">All Photos</h3>
              <p className="text-sm text-gray-600">View all photos from this event</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Folder tiles grid */}
      {folders.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {folders.map(renderFolderTile)}
        </div>
      ) : (
        <div className="text-center py-12">
          <Folder className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No galleries yet</h3>
          <p className="text-gray-600 mb-4">
            {isPhotographerView 
              ? "Create your first gallery to organize your photos"
              : "Galleries will appear here once created"
            }
          </p>
          {isPhotographerView && (
            <Button
              onClick={() => setCreateDialogOpen(true)}
              className="bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Gallery
            </Button>
          )}
        </div>
      )}
    </div>
  );
}