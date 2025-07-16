import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Folder, FolderOpen, Image, Plus, ChevronRight, Camera, User, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import type { Folder as FolderType } from "@shared/schema";

interface FolderGalleryTreeProps {
  eventId: number;
  onSelectGallery?: (folderId: number | null) => void;
  isPhotographerView?: boolean;
}

interface TreeNode extends FolderType {
  children?: TreeNode[];
  isExpanded?: boolean;
}

export function FolderGalleryTree({ eventId, onSelectGallery, isPhotographerView }: FolderGalleryTreeProps) {
  const [expandedNodes, setExpandedNodes] = useState<Set<number>>(new Set());
  const [selectedPath, setSelectedPath] = useState<number[]>([]);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [newItemName, setNewItemName] = useState("");
  const [newItemType, setNewItemType] = useState<"folder" | "gallery">("folder");
  const [parentFolderId, setParentFolderId] = useState<number | null>(null);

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
    mutationFn: async (data: { name: string; type: "folder" | "gallery"; eventId: number; parentFolderId?: number }) => {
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
      setNewItemType("folder");
      setParentFolderId(null);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create item. Please try again.",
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
    // Always call onSelectGallery for both folders and galleries to enable filtering
    if (onSelectGallery) {
      onSelectGallery(node.id);
    }
    // For folders, also toggle expansion
    if (node.type === 'folder') {
      toggleExpanded(node.id);
    }
  };

  const handleCreateItem = () => {
    if (!newItemName.trim()) {
      toast({
        title: "Validation Error",
        description: "Please enter a name for the item.",
        variant: "destructive"
      });
      return;
    }

    createItemMutation.mutate({
      name: newItemName.trim(),
      type: newItemType,
      eventId,
      parentFolderId: parentFolderId || undefined
    });
  };

  const handleDeleteFolder = (folderId: number, folderName: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent folder selection when clicking delete

    if (window.confirm(`Are you sure you want to delete the folder "${folderName}"? This will also delete all photos in the folder and cannot be undone.`)) {
      deleteFolderMutation.mutate(folderId);
    }
  };

  const renderNodeCard = (node: TreeNode): React.ReactNode => {
    const isSelected = selectedPath.length > 0 && selectedPath[selectedPath.length - 1] === node.id;
    
    return (
      <div
        key={node.id}
        className={`group cursor-pointer border rounded-lg p-4 hover:shadow-md transition-all ${
          isSelected ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-300'
        }`}
        onClick={() => {
          setSelectedPath([node.id]);
          if (onSelectGallery) {
            onSelectGallery(node.id);
          }
        }}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {node.type === 'folder' ? (
              <Folder className="w-5 h-5 text-blue-600" />
            ) : (
              <Camera className="w-5 h-5 text-green-600" />
            )}
            <span className="font-medium text-gray-800 truncate">{node.name}</span>
          </div>
          
          {/* Delete button for folders owned by current user */}
          {user?.id === node.photographerId && isPhotographerView && (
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
          )}
        </div>
        
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <User className="w-3 h-3" />
            <span>
              {photographerMap.get(node.photographerId)?.firstName || 'Unknown'} {photographerMap.get(node.photographerId)?.lastName || ''}
            </span>
            {user?.id === node.photographerId && (
              <Badge variant="outline" className="text-xs bg-green-50 text-green-600 border-green-200">
                Yours
              </Badge>
            )}
          </div>
          
          <Badge variant={node.type === 'folder' ? 'default' : 'secondary'} className="text-xs">
            {node.type === 'folder' ? 'Folder' : 'Gallery'}
          </Badge>
        </div>
        
        {/* Render children if it's a folder with children */}
        {node.type === 'folder' && node.children && node.children.length > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-100">
            <div className="text-xs text-gray-500 mb-2">Contains {node.children.length} item(s)</div>
            <div className="space-y-1">
              {node.children.slice(0, 3).map(child => (
                <div key={child.id} className="flex items-center gap-2 text-xs text-gray-600">
                  {child.type === 'folder' ? (
                    <Folder className="w-3 h-3 text-blue-500" />
                  ) : (
                    <Camera className="w-3 h-3 text-green-500" />
                  )}
                  <span className="truncate">{child.name}</span>
                </div>
              ))}
              {node.children.length > 3 && (
                <div className="text-xs text-gray-400">
                  +{node.children.length - 3} more...
                </div>
              )}
            </div>
          </div>
        )}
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
          
          {/* Delete button for folders owned by current user */}
          {user?.id === node.photographerId && isPhotographerView && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0 hover:bg-red-100 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={(e) => handleDeleteFolder(node.id, node.name, e)}
              title="Delete folder"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          )}
          
          {/* Photographer indicator */}
          {node.photographerId && (
            <div className="flex items-center gap-1 text-xs text-gray-500">
              <User className="w-3 h-3" />
              <span>
                {photographerMap.get(node.photographerId)?.firstName || 'Unknown'} {photographerMap.get(node.photographerId)?.lastName || ''}
              </span>
              {user?.id === node.photographerId && (
                <Badge variant="outline" className="text-xs bg-green-50 text-green-600 border-green-200">
                  Yours
                </Badge>
              )}
            </div>
          )}
          
          {/* Type Badge */}
          <Badge variant={node.type === 'folder' ? 'default' : 'secondary'} className="text-xs">
            {node.type === 'folder' ? 'Folder' : 'Gallery'}
          </Badge>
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
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Folder className="w-5 h-5 text-[#F39C12]" />
          <h2 className="text-xl font-semibold text-[#2C3E50]">Event Structure</h2>
        </div>
        {isPhotographerView && (
          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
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
                      onClick={handleCreateItem}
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
          )}
        </div>
      
      {/* View All Photos Button */}
      <div className="mb-4">
        <Button
          variant="ghost"
          size="sm"
          className={`justify-start text-left ${
            selectedPath.length === 0 ? 'bg-blue-100 border border-blue-300 text-blue-800' : 'hover:bg-gray-50'
          }`}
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
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {tree.map(node => renderNodeCard(node))}
        </div>
      )}
    </div>
  );
}