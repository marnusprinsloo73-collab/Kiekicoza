import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Folder, FolderOpen, Image, Plus, ChevronRight, Camera, User, Trash2, Edit3, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import type { Folder as FolderType } from "@shared/schema";

interface FolderGalleryTreeProps {
  eventId: number;
  onSelectGallery?: (folderId: number | null, shouldCloseDropdown?: boolean) => void;
  isPhotographerView?: boolean;
  listView?: boolean;
  onUploadToFolder?: (folderId: number, folderName: string) => void;
}

interface TreeNode extends FolderType {
  children?: TreeNode[];
  isExpanded?: boolean;
  previewPhotos?: Array<{
    id: number;
    thumbnailUrl?: string;
    url: string;
    title?: string;
  }>;
}

export function FolderGalleryTree({ eventId, onSelectGallery, isPhotographerView, listView = false, onUploadToFolder }: FolderGalleryTreeProps) {
  const [expandedNodes, setExpandedNodes] = useState<Set<number>>(new Set());
  const [selectedPath, setSelectedPath] = useState<number[]>([]);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderType | null>(null);
  const [newItemName, setNewItemName] = useState("");
  const [newItemDescription, setNewItemDescription] = useState("");
  const [newItemType, setNewItemType] = useState<"folder" | "gallery">("folder");
  const [parentFolderId, setParentFolderId] = useState<number | null>(null);
  const [isPublic, setIsPublic] = useState(true);
  const [isPrivate, setIsPrivate] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredFolderId, setHoveredFolderId] = useState<number | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Fetch all folders and galleries for the event
  const { data: allFolders = [], isLoading } = useQuery<FolderType[]>({
    queryKey: [`/api/events/${eventId}/folders`],
    enabled: !!eventId
  });

  // Fetch users for folder owners
  const { data: users = [] } = useQuery<any[]>({
    queryKey: [`/api/users`],
    enabled: !!eventId && allFolders.length > 0
  });

  // Create a map of photographer ID to user info
  const photographerMap = new Map();
  users.forEach(user => {
    photographerMap.set(user.id, user);
  });

  // Create folder/gallery mutation
  const createItemMutation = useMutation({
    mutationFn: async (data: { 
      name: string; 
      description?: string;
      type: "folder" | "gallery"; 
      eventId: number; 
      parentFolderId?: number;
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
        throw new Error('Failed to create item');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Created Successfully",
        description: `${newItemType === 'folder' ? 'Folder' : 'Gallery'} "${newItemName}" has been created.`
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
      setCreateDialogOpen(false);
      setNewItemName("");
      setNewItemDescription("");
      setNewItemType("folder");
      setParentFolderId(null);
      setIsPublic(true);
      setIsPrivate(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create item. Please try again.",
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
        type?: "folder" | "gallery";
        parentFolderId?: number | null;
        isPublic?: boolean;
        isPrivate?: boolean;
      }
    }) => {
      const response = await apiRequest("PUT", `/api/folders/${folderId}`, data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Updated Successfully",
        description: "Folder has been updated."
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
      closeEditDialog();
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

  // Build tree structure from flat folder list
  const buildTree = (folders: FolderType[]): TreeNode[] => {
    const folderMap = new Map<number, TreeNode>();
    const rootNodes: TreeNode[] = [];

    // Create nodes
    folders.forEach(folder => {
      folderMap.set(folder.id, { ...folder, children: [], isExpanded: expandedNodes.has(folder.id) });
    });

    // Build hierarchy
    folders.forEach(folder => {
      const node = folderMap.get(folder.id)!;
      if (folder.parentFolderId) {
        const parent = folderMap.get(folder.parentFolderId);
        if (parent) {
          parent.children!.push(node);
        }
      } else {
        rootNodes.push(node);
      }
    });

    return rootNodes;
  };

  const tree = buildTree(allFolders);

  const toggleExpanded = (nodeId: number) => {
    const newExpanded = new Set(expandedNodes);
    if (newExpanded.has(nodeId)) {
      newExpanded.delete(nodeId);
    } else {
      newExpanded.add(nodeId);
    }
    setExpandedNodes(newExpanded);
  };

  const handleItemClick = (node: TreeNode, path: number[]) => {
    setSelectedPath(path);
    
    if (node.type === 'folder') {
      const isCurrentlyExpanded = expandedNodes.has(node.id);
      
      if (isCurrentlyExpanded) {
        // Folder is expanded -> contract it and keep dropdown open
        toggleExpanded(node.id);
        if (onSelectGallery) {
          onSelectGallery(node.id, false); // Keep dropdown open
        }
      } else {
        // Folder is contracted -> select it, expand it, and close dropdown
        toggleExpanded(node.id);
        if (onSelectGallery) {
          onSelectGallery(node.id, true); // Close dropdown
        }
      }
    } else {
      // Gallery -> always select and close dropdown
      if (onSelectGallery) {
        onSelectGallery(node.id, true); // Close dropdown
      }
    }
  };

  const handleSaveItem = () => {
    if (!newItemName.trim()) {
      toast({
        title: "Validation Error",
        description: "Please enter a name for the item.",
        variant: "destructive"
      });
      return;
    }

    if (editingFolder) {
      // Update existing folder
      updateFolderMutation.mutate({
        folderId: editingFolder.id,
        data: {
          name: newItemName.trim(),
          description: newItemDescription.trim() || undefined,
          type: newItemType,
          parentFolderId: parentFolderId,
          isPublic: isPublic,
          isPrivate: isPrivate
        }
      });
    } else {
      // Create new folder
      createItemMutation.mutate({
        name: newItemName.trim(),
        description: newItemDescription.trim() || undefined,
        type: newItemType,
        eventId,
        parentFolderId: parentFolderId || undefined,
        isPublic: isPublic,
        isPrivate: isPrivate
      });
    }
  };

  const openEditDialog = (folder: FolderType, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent folder selection when clicking edit
    setEditingFolder(folder);
    setNewItemName(folder.name);
    setNewItemDescription(folder.description || "");
    setNewItemType(folder.type as "folder" | "gallery");
    setParentFolderId(folder.parentFolderId);
    setIsPublic(folder.isPublic !== false);
    setIsPrivate(folder.isPrivate === true);
    setCreateDialogOpen(true);
  };

  const closeEditDialog = () => {
    setCreateDialogOpen(false);
    setEditingFolder(null);
    setNewItemName("");
    setNewItemDescription("");
    setNewItemType("folder");
    setParentFolderId(null);
    setIsPublic(true);
    setIsPrivate(false);
  };

  const handleDeleteFolder = (folderId: number, folderName: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent folder selection when clicking delete

    if (window.confirm(`Are you sure you want to delete the folder "${folderName}"? This will also delete all photos in the folder and cannot be undone.`)) {
      deleteFolderMutation.mutate(folderId);
    }
  };

  const renderNodeCard = (node: TreeNode): React.ReactNode => {
    const isSelected = selectedPath.length > 0 && selectedPath[selectedPath.length - 1] === node.id;
    const hasPhotos = node.previewPhotos && node.previewPhotos.length > 0;
    
    return (
      <div
        key={node.id}
        className={`group cursor-pointer border rounded-lg overflow-hidden hover:shadow-lg transition-all ${
          isSelected ? 'border-[#F39C12] bg-orange-50' : 'border-gray-200 bg-white hover:border-gray-300'
        }`}
        onClick={() => {
          setSelectedPath([node.id]);
          if (onSelectGallery) {
            onSelectGallery(node.id);
          }
        }}
      >
        {/* Image Grid Preview */}
        <div className="relative aspect-square">
          {hasPhotos ? (
            <div className="grid grid-cols-2 gap-0.5 w-full h-full bg-gray-100">
              {node.previewPhotos!.slice(0, 4).map((photo, index) => (
                <div key={photo.id} className={`relative overflow-hidden ${
                  node.previewPhotos!.length === 1 ? 'col-span-2 row-span-2' :
                  node.previewPhotos!.length === 2 ? 'col-span-2' :
                  node.previewPhotos!.length === 3 && index === 0 ? 'col-span-2' : ''
                }`}>
                  <img
                    src={photo.thumbnailUrl || photo.url}
                    alt={photo.title || `Preview ${index + 1}`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              ))}
              {/* Fill empty spaces if less than 4 photos */}
              {node.previewPhotos!.length < 4 && (
                <>
                  {Array(4 - node.previewPhotos!.length).fill(null).map((_, index) => (
                    <div key={`empty-${index}`} className="bg-gray-200" />
                  ))}
                </>
              )}
            </div>
          ) : (
            <div className="w-full h-full bg-gray-100 flex items-center justify-center">
              {node.type === 'folder' ? (
                <Folder className="w-16 h-16 text-gray-400" />
              ) : (
                <Camera className="w-16 h-16 text-gray-400" />
              )}
            </div>
          )}
          
          {/* Photo count badge */}
          {hasPhotos && (
            <div className="absolute bottom-2 right-2 bg-black/70 text-white px-2 py-1 rounded text-xs font-medium backdrop-blur-sm">
              {node.previewPhotos!.length} photo{node.previewPhotos!.length !== 1 ? 's' : ''}
            </div>
          )}
        </div>
        
        {/* Folder Info */}
        <div className="p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="font-medium text-gray-800 truncate">{node.name}</span>
            </div>
            
            <div className="flex items-center gap-1 flex-shrink-0">
              {/* Upload, Edit and Delete buttons for folders owned by current user */}
              {user?.id === node.photographerId && isPhotographerView && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 hover:bg-[#F39C12] hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUploadToFolder?.(node.id, node.name);
                    }}
                    title="Upload to folder"
                  >
                    <Upload className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 hover:bg-blue-100 hover:text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => openEditDialog(node, e)}
                    title="Edit folder"
                  >
                    <Edit3 className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 hover:bg-red-100 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteFolder(node.id, node.name, e);
                    }}
                    title="Delete folder"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </>
              )}
              
              {/* Arrow indicator for navigation */}
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderNode = (node: TreeNode, depth: number = 0, path: number[] = []): React.ReactNode => {
    const currentPath = [...path, node.id];
    const isSelected = selectedPath.length === currentPath.length && 
      selectedPath.every((id, index) => id === currentPath[index]);
    const isExpanded = expandedNodes.has(node.id);
    const hasChildren = node.children && node.children.length > 0;

    return (
      <div key={node.id} className="select-none">
        <div
          className={`group flex items-center gap-2 p-2 rounded cursor-pointer hover:bg-gray-100 transition-colors ${
            isSelected ? 'bg-blue-100 border border-blue-300' : ''
          }`}
          style={{ paddingLeft: `${depth * 20 + 8}px` }}
          onClick={() => handleItemClick(node, currentPath)}
        >
          {/* Expand/Collapse Icon */}
          {node.type === 'folder' && hasChildren && (
            <ChevronRight 
              className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
            />
          )}
          {node.type === 'folder' && !hasChildren && (
            <div className="w-4 h-4" />
          )}
          
          {/* Folder/Gallery Icon */}
          {node.type === 'folder' ? (
            isExpanded ? <FolderOpen className="w-4 h-4 text-blue-600" /> : <Folder className="w-4 h-4 text-blue-600" />
          ) : (
            <Camera className="w-4 h-4 text-green-600" />
          )}
          
          {/* Name */}
          <span className="flex-1 text-sm font-medium">{node.name}</span>
          
          {/* Edit and Delete buttons for folders owned by current user */}
          {user?.id === node.photographerId && isPhotographerView && (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 hover:bg-blue-100 hover:text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={(e) => openEditDialog(node, e)}
                title="Edit folder"
              >
                <Edit3 className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 hover:bg-red-100 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={(e) => handleDeleteFolder(node.id, node.name, e)}
                title="Delete folder"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </>
          )}
          

        </div>

        {/* Render children if expanded */}
        {node.type === 'folder' && isExpanded && hasChildren && (
          <div>
            {node.children!.map(child => renderNode(child, depth + 1, currentPath))}
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Folder className="w-5 h-5" />
            Event Structure
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-gray-500">Loading...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={listView ? "p-3" : "p-6"}>
      {!listView && (
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Folder className="w-5 h-5 text-[#F39C12]" />
            <h2 className="text-xl font-semibold text-[#2C3E50]">Event Structure</h2>
          </div>
          {isPhotographerView && (
            <Dialog open={createDialogOpen} onOpenChange={(open) => !open && closeEditDialog()}>
              <DialogTrigger asChild>
                <Button 
                  size="sm" 
                  className="bg-[#F39C12] hover:bg-[#F39C12]/90 text-white"
                  onClick={() => setParentFolderId(null)}
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editingFolder ? 'Edit Folder' : 'Create New Item'}</DialogTitle>
                  {parentFolderId && (
                    <div className="flex items-center justify-between text-sm text-gray-500 mt-1">
                      <span>Creating under: {allFolders.find(f => f.id === parentFolderId)?.name}</span>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-xs"
                        onClick={() => setParentFolderId(null)}
                      >
                        Create at root
                      </Button>
                    </div>
                  )}
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="itemName">Name</Label>
                    <Input
                      id="itemName"
                      placeholder="Enter folder or gallery name..."
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="itemDescription">Description (Optional)</Label>
                    <textarea
                      id="itemDescription"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 min-h-[80px] resize-y"
                      placeholder="Enter a description..."
                      value={newItemDescription}
                      onChange={(e) => setNewItemDescription(e.target.value)}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="itemType">Type</Label>
                    <Select value={newItemType} onValueChange={(value: "folder" | "gallery") => setNewItemType(value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="folder">Folder</SelectItem>
                        <SelectItem value="gallery">Gallery</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="parentFolder">Parent Folder (Optional)</Label>
                    <Select value={parentFolderId?.toString() || "none"} onValueChange={(value) => setParentFolderId(value === "none" ? null : parseInt(value))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Root Level</SelectItem>
                        {allFolders
                          .filter(f => f.type === 'folder' && f.id !== editingFolder?.id)
                          .map(folder => (
                            <SelectItem key={folder.id} value={folder.id.toString()}>
                              {folder.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={handleSaveItem}
                      disabled={createItemMutation.isPending || updateFolderMutation.isPending}
                      className="flex-1 bg-[#F39C12] hover:bg-[#E67E22] text-white"
                    >
                      {editingFolder ? 
                        (updateFolderMutation.isPending ? "Updating..." : "Update") : 
                        (createItemMutation.isPending ? "Creating..." : "Create")
                      }
                    </Button>
                    <Button
                      variant="outline"
                      onClick={closeEditDialog}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      )}
      
      {/* Add Button for List View */}
      {listView && isPhotographerView && (
        <div className="mb-3 pb-3 border-b">
          <Button 
            size="sm" 
            className="bg-[#F39C12] hover:bg-[#F39C12]/90 text-white w-full"
            onClick={() => {
              setParentFolderId(null);
              setCreateDialogOpen(true);
            }}
          >
            <Plus className="w-4 h-4 mr-1" />
            Add Folder/Gallery
          </Button>
        </div>
      )}
      
      {/* Create Dialog - Shared for both views */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Item</DialogTitle>
            {parentFolderId && (
              <div className="flex items-center justify-between text-sm text-gray-500 mt-1">
                <span>Creating under: {allFolders.find(f => f.id === parentFolderId)?.name}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-xs"
                  onClick={() => setParentFolderId(null)}
                >
                  Create at root
                </Button>
              </div>
            )}
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="itemName">Name</Label>
              <Input
                id="itemName"
                placeholder="Enter folder or gallery name..."
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
              />
            </div>
            
            <div>
              <Label htmlFor="itemDescription">Description (Optional)</Label>
              <textarea
                id="itemDescription"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 min-h-[80px] resize-y"
                placeholder="Enter a description..."
                value={newItemDescription}
                onChange={(e) => setNewItemDescription(e.target.value)}
              />
            </div>
            
            <div>
              <Label htmlFor="itemType">Type</Label>
              <Select value={newItemType} onValueChange={(value: "folder" | "gallery") => setNewItemType(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="folder">Folder</SelectItem>
                  <SelectItem value="gallery">Gallery</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="parentFolder">Parent Folder (Optional)</Label>
              <Select value={parentFolderId?.toString() || "none"} onValueChange={(value) => setParentFolderId(value === "none" ? null : parseInt(value))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Root Level</SelectItem>
                  {allFolders.filter(f => f.type === 'folder').map(folder => (
                    <SelectItem key={folder.id} value={folder.id.toString()}>
                      {folder.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2">
              <Button
                onClick={handleSaveItem}
                disabled={createItemMutation.isPending}
                className="flex-1 bg-[#F39C12] hover:bg-[#E67E22] text-white"
              >
                {createItemMutation.isPending ? "Creating..." : "Create"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setCreateDialogOpen(false)}
                className="flex-1"
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      
      {/* View All Photos Button */}
      <div className={listView ? "mb-2" : "mb-4"}>
        <Button
          variant="ghost"
          size="sm"
          className={`justify-start text-left w-full ${
            selectedPath.length === 0 ? 'bg-orange-100 border border-[#F39C12] text-[#F39C12]' : 'hover:bg-gray-50'
          } ${listView ? 'h-8 px-2 text-sm' : ''}`}
          onClick={() => {
            setSelectedPath([]);
            if (onSelectGallery) {
              onSelectGallery(null);
            }
          }}
        >
          <Image className="w-4 h-4 mr-2" />
          View All Photos
        </Button>
      </div>

      {/* Folder Tree Content */}
      {tree.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <Folder className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <p>No folders or galleries yet</p>
          {isPhotographerView && (
            <p className="text-sm mt-2">Click "Add" to create your first folder or gallery</p>
          )}
        </div>
      ) : listView ? (
        <div className="space-y-1">
          {tree.map(node => renderNode(node))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
          {tree.map(node => renderNodeCard(node))}
        </div>
      )}
    </div>
  );
}