import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { 
  Folder, 
  FolderOpen, 
  Camera, 
  Plus, 
  Edit3, 
  Trash2, 
  Move, 
  Copy, 
  Archive,
  Search,
  MoreHorizontal,
  ChevronRight,
  ChevronDown,
  Image,
  Users,
  Clock
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Folder as FolderType } from "@shared/schema";

interface EnhancedFolderTreeProps {
  eventId: number;
  onSelectFolder?: (folder: FolderType | null) => void;
  selectedFolderId?: number | null;
  isPhotographerView?: boolean;
  showBreadcrumbs?: boolean;
}

interface TreeNode extends FolderType {
  children?: TreeNode[];
  isExpanded?: boolean;
}

interface FolderStats {
  photoCount: number;
  childCount: number;
  lastModified: Date | null;
}

export function EnhancedFolderTree({ 
  eventId, 
  onSelectFolder, 
  selectedFolderId,
  isPhotographerView = false,
  showBreadcrumbs = true
}: EnhancedFolderTreeProps) {
  const [expandedNodes, setExpandedNodes] = useState<Set<number>>(new Set());
  const [selectedPath, setSelectedPath] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderDescription, setNewFolderDescription] = useState("");
  const [newFolderType, setNewFolderType] = useState<"folder" | "gallery">("folder");
  const [parentFolderId, setParentFolderId] = useState<number | null>(null);
  const [contextMenuFolder, setContextMenuFolder] = useState<TreeNode | null>(null);
  const [folderStats, setFolderStats] = useState<Map<number, FolderStats>>(new Map());

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all folders for the event
  const { data: allFolders = [], isLoading } = useQuery<FolderType[]>({
    queryKey: [`/api/events/${eventId}/folders`],
    enabled: !!eventId,
  });

  // Search folders
  const { data: searchResults = [] } = useQuery<FolderType[]>({
    queryKey: [`/api/events/${eventId}/folders/search`, searchQuery],
    enabled: !!eventId && searchQuery.length > 2,
    queryFn: () => apiRequest("GET", `/api/events/${eventId}/folders/search?q=${encodeURIComponent(searchQuery)}`).then(res => res.json())
  });

  // Get folder path for breadcrumbs
  const { data: breadcrumbPath = [] } = useQuery<FolderType[]>({
    queryKey: [`/api/folders/${selectedFolderId}/path`],
    enabled: !!selectedFolderId && showBreadcrumbs,
    queryFn: () => apiRequest("GET", `/api/folders/${selectedFolderId}/path`).then(res => res.json())
  });

  // Create folder mutation
  const createFolderMutation = useMutation({
    mutationFn: async (data: { 
      name: string; 
      description?: string; 
      type: "folder" | "gallery"; 
      eventId: number; 
      parentFolderId?: number 
    }) => {
      const response = await apiRequest("POST", "/api/folders", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Created Successfully",
        description: `${newFolderType === 'folder' ? 'Folder' : 'Gallery'} "${newFolderName}" has been created.`
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
      setShowCreateDialog(false);
      setNewFolderName("");
      setNewFolderDescription("");
      setNewFolderType("folder");
      setParentFolderId(null);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create folder. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Move folder mutation
  const moveFolderMutation = useMutation({
    mutationFn: async ({ folderId, newParentId }: { folderId: number; newParentId: number | null }) => {
      const response = await apiRequest("PUT", `/api/folders/${folderId}/move`, { newParentId });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Moved Successfully",
        description: "Folder has been moved to new location."
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to move folder. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Duplicate folder mutation
  const duplicateFolderMutation = useMutation({
    mutationFn: async ({ folderId, newEventId, newParentId }: { 
      folderId: number; 
      newEventId?: number; 
      newParentId?: number 
    }) => {
      const response = await apiRequest("POST", `/api/folders/${folderId}/duplicate`, { newEventId, newParentId });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Duplicated Successfully",
        description: "Folder has been duplicated with all its contents."
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to duplicate folder. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Archive folder mutation
  const archiveFolderMutation = useMutation({
    mutationFn: async (folderId: number) => {
      await apiRequest("PATCH", `/api/folders/${folderId}/archive`);
    },
    onSuccess: () => {
      toast({
        title: "Archived Successfully",
        description: "Folder has been archived."
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to archive folder. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Load folder statistics
  useEffect(() => {
    const loadStats = async () => {
      const statsMap = new Map<number, FolderStats>();
      for (const folder of allFolders) {
        try {
          const response = await apiRequest("GET", `/api/folders/${folder.id}/stats`);
          const stats = await response.json();
          statsMap.set(folder.id, stats);
        } catch (error) {
          console.error(`Failed to load stats for folder ${folder.id}:`, error);
        }
      }
      setFolderStats(statsMap);
    };

    if (allFolders.length > 0) {
      loadStats();
    }
  }, [allFolders]);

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

  const tree = searchQuery.length > 2 ? buildTree(searchResults) : buildTree(allFolders);

  const toggleExpanded = (nodeId: number) => {
    const newExpanded = new Set(expandedNodes);
    if (newExpanded.has(nodeId)) {
      newExpanded.delete(nodeId);
    } else {
      newExpanded.add(nodeId);
    }
    setExpandedNodes(newExpanded);
  };

  const handleNodeClick = (node: TreeNode, path: number[]) => {
    setSelectedPath(path);
    onSelectFolder?.(node);
    if (node.type === 'folder') {
      toggleExpanded(node.id);
    }
  };

  const handleCreateFolder = () => {
    if (!newFolderName.trim()) {
      toast({
        title: "Validation Error",
        description: "Please enter a name for the folder.",
        variant: "destructive"
      });
      return;
    }

    createFolderMutation.mutate({
      name: newFolderName.trim(),
      description: newFolderDescription.trim() || undefined,
      type: newFolderType,
      eventId,
      parentFolderId: parentFolderId || undefined
    });
  };

  const handleContextAction = (action: string, folder: TreeNode) => {
    switch (action) {
      case 'move':
        // For now, just move to root - could expand to show move dialog
        moveFolderMutation.mutate({ folderId: folder.id, newParentId: null });
        break;
      case 'duplicate':
        duplicateFolderMutation.mutate({ folderId: folder.id });
        break;
      case 'archive':
        archiveFolderMutation.mutate(folder.id);
        break;
    }
  };

  const renderNode = (node: TreeNode, depth: number = 0, path: number[] = []): React.ReactNode => {
    const currentPath = [...path, node.id];
    const isSelected = selectedFolderId === node.id;
    const isExpanded = expandedNodes.has(node.id);
    const hasChildren = node.children && node.children.length > 0;
    const stats = folderStats.get(node.id);

    return (
      <div key={node.id} className="select-none">
        <div
          className={`flex items-center gap-2 py-2 px-2 rounded-md cursor-pointer hover:bg-muted transition-colors ${
            isSelected ? 'bg-primary/10 border border-primary/20' : ''
          }`}
          style={{ marginLeft: `${depth * 20}px` }}
          onClick={() => handleNodeClick(node, currentPath)}
        >
          {/* Expand/Collapse Button */}
          {hasChildren ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpanded(node.id);
              }}
            >
              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
          ) : (
            <div className="w-6" />
          )}

          {/* Folder Icon */}
          <div className="flex-shrink-0">
            {node.type === 'gallery' ? (
              <Camera className="h-4 w-4 text-blue-500" />
            ) : isExpanded ? (
              <FolderOpen className="h-4 w-4 text-amber-500" />
            ) : (
              <Folder className="h-4 w-4 text-amber-500" />
            )}
          </div>

          {/* Folder Name and Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium truncate">{node.name}</span>
              {node.type === 'gallery' && <Badge variant="secondary" className="text-xs">Gallery</Badge>}
              {!node.isPublic && <Badge variant="outline" className="text-xs">Private</Badge>}
            </div>
            {stats && (
              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                {stats.photoCount > 0 && (
                  <span className="flex items-center gap-1">
                    <Image className="h-3 w-3" />
                    {stats.photoCount}
                  </span>
                )}
                {stats.childCount > 0 && (
                  <span className="flex items-center gap-1">
                    <Folder className="h-3 w-3" />
                    {stats.childCount}
                  </span>
                )}
                {stats.lastModified && (
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(stats.lastModified).toLocaleDateString()}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Context Menu */}
          {isPhotographerView && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleContextAction('move', node)}>
                  <Move className="h-4 w-4 mr-2" />
                  Move
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleContextAction('duplicate', node)}>
                  <Copy className="h-4 w-4 mr-2" />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleContextAction('archive', node)}>
                  <Archive className="h-4 w-4 mr-2" />
                  Archive
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Render Children */}
        {hasChildren && isExpanded && (
          <div>
            {node.children!.map(child => renderNode(child, depth + 1, currentPath))}
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return <div className="p-4">Loading folders...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Header with Search and Actions */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search folders..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8"
          />
        </div>
        
        {isPhotographerView && (
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Add Folder
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Folder</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="folderName">Name</Label>
                  <Input
                    id="folderName"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Enter folder name"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="folderDescription">Description (Optional)</Label>
                  <Textarea
                    id="folderDescription"
                    value={newFolderDescription}
                    onChange={(e) => setNewFolderDescription(e.target.value)}
                    placeholder="Enter folder description"
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="folderType">Type</Label>
                  <Select value={newFolderType} onValueChange={(value: "folder" | "gallery") => setNewFolderType(value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="folder">Folder</SelectItem>
                      <SelectItem value="gallery">Gallery</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="parentFolder">Parent Folder (Optional)</Label>
                  <Select value={parentFolderId?.toString() || "none"} onValueChange={(value) => 
                    setParentFolderId(value === "none" ? null : parseInt(value))
                  }>
                    <SelectTrigger>
                      <SelectValue placeholder="Select parent folder" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Root Level</SelectItem>
                      {allFolders.filter(f => f.type === 'folder').map(folder => (
                        <SelectItem key={folder.id} value={folder.id.toString()}>
                          {folder.path || folder.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCreateFolder} disabled={createFolderMutation.isPending}>
                    {createFolderMutation.isPending ? "Creating..." : "Create"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Breadcrumbs */}
      {showBreadcrumbs && breadcrumbPath.length > 0 && (
        <Card>
          <CardContent className="p-3">
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink onClick={() => onSelectFolder?.(null)}>
                    Event Root
                  </BreadcrumbLink>
                </BreadcrumbItem>
                {breadcrumbPath.map((folder, index) => (
                  <div key={folder.id} className="flex items-center">
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      {index === breadcrumbPath.length - 1 ? (
                        <BreadcrumbPage>{folder.name}</BreadcrumbPage>
                      ) : (
                        <BreadcrumbLink onClick={() => onSelectFolder?.(folder)}>
                          {folder.name}
                        </BreadcrumbLink>
                      )}
                    </BreadcrumbItem>
                  </div>
                ))}
              </BreadcrumbList>
            </Breadcrumb>
          </CardContent>
        </Card>
      )}

      {/* Folder Tree */}
      <Card>
        <CardContent className="p-0">
          {tree.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              {searchQuery.length > 2 ? "No folders found matching your search." : "No folders created yet."}
              {isPhotographerView && searchQuery.length <= 2 && (
                <div className="mt-4">
                  <Button onClick={() => setShowCreateDialog(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Your First Folder
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="p-2 max-h-96 overflow-y-auto">
              {tree.map(node => renderNode(node))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}