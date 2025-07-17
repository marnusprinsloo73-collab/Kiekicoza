import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  DragOverlay,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  Clock,
  GripVertical
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Folder as FolderType } from "@shared/schema";

interface EnhancedFolderTreeDndProps {
  eventId: number;
  onSelectFolder?: (folder: FolderType | null) => void;
  selectedFolderId?: number | null;
  isPhotographerView?: boolean;
  showBreadcrumbs?: boolean;
}

interface TreeNode extends FolderType {
  children?: TreeNode[];
  isExpanded?: boolean;
  photographer?: { id: number; name: string; email: string } | null;
  contributors?: Array<{ id: number; name: string; photoCount: number }>;
}

interface FolderStats {
  photoCount: number;
  childCount: number;
  lastModified: Date | null;
}

interface SortableItemProps {
  node: TreeNode;
  depth: number;
  isExpanded: boolean;
  isSelected: boolean;
  stats?: FolderStats;
  onToggle: () => void;
  onClick: () => void;
  onContextAction: (action: string) => void;
  isPhotographerView: boolean;
  onHoverFolder?: (folderId: number | null) => void;
  showContributors?: boolean;
}

function SortableItem({ 
  node, 
  depth, 
  isExpanded, 
  isSelected, 
  stats,
  onToggle, 
  onClick, 
  onContextAction,
  isPhotographerView,
  onHoverFolder,
  showContributors
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: node.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const hasChildren = node.children && node.children.length > 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="relative"
    >
      <div
        className={`flex items-center gap-2 py-2 px-2 rounded-md cursor-pointer hover:bg-muted transition-colors ${
          isSelected ? 'bg-primary/10 border border-primary/20' : ''
        }`}
        style={{ marginLeft: `${depth * 20}px` }}
        onClick={onClick}
      >
        {/* Drag Handle */}
        {isPhotographerView && (
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab hover:cursor-grabbing p-1 hover:bg-gray-200 rounded"
          >
            <GripVertical className="h-4 w-4 text-gray-400" />
          </div>
        )}

        {/* Expand/Collapse Button */}
        {hasChildren ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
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
        <div 
          className="flex-1 min-w-0 relative"
          onMouseEnter={() => onHoverFolder?.(node.id)}
          onMouseLeave={() => onHoverFolder?.(null)}
        >
          <div className="flex items-center gap-2">
            <span className="font-medium truncate">{node.name}</span>
            {node.type === 'gallery' && <Badge variant="secondary" className="text-xs">Gallery</Badge>}
            {!node.isPublic && <Badge variant="outline" className="text-xs">Private</Badge>}
          </div>
          
          {/* Photographer Contributors Tooltip */}
          {showContributors && node.contributors && node.contributors.length > 0 && (
            <div className="absolute left-0 top-full mt-2 z-50 bg-white border rounded-lg shadow-lg p-3 min-w-[200px]">
              <div className="text-sm font-medium mb-2">Photographers:</div>
              {node.contributors.map(contributor => (
                <div key={contributor.id} className="flex justify-between text-sm py-1">
                  <span>{contributor.name}</span>
                  <span className="text-muted-foreground">
                    {contributor.photoCount} photo{contributor.photoCount !== 1 ? 's' : ''}
                  </span>
                </div>
              ))}
              {node.photographer && (
                <div className="text-xs text-muted-foreground mt-2 pt-2 border-t">
                  Created by: {node.photographer.name}
                </div>
              )}
            </div>
          )}
          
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
              <DropdownMenuItem onClick={() => onContextAction('edit')}>
                <Edit3 className="h-4 w-4 mr-2" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onContextAction('duplicate')}>
                <Copy className="h-4 w-4 mr-2" />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onContextAction('archive')}>
                <Archive className="h-4 w-4 mr-2" />
                Archive
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}

export function EnhancedFolderTreeDnd({ 
  eventId, 
  onSelectFolder, 
  selectedFolderId,
  isPhotographerView = false,
  showBreadcrumbs = true
}: EnhancedFolderTreeDndProps) {
  const [expandedNodes, setExpandedNodes] = useState<Set<number>>(new Set());
  const [selectedPath, setSelectedPath] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderType | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderDescription, setNewFolderDescription] = useState("");
  const [newFolderType, setNewFolderType] = useState<"folder" | "gallery">("folder");
  const [parentFolderId, setParentFolderId] = useState<number | null>(null);
  const [folderStats, setFolderStats] = useState<Map<number, FolderStats>>(new Map());
  const [activeId, setActiveId] = useState<number | null>(null);
  const [filterType, setFilterType] = useState<"all" | "folder" | "gallery">("all");
  const [filterPhotographerId, setFilterPhotographerId] = useState<number | null>(null);
  const [hoveredFolderId, setHoveredFolderId] = useState<number | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  // Fetch all folders for the event with filters
  const { data: allFolders = [], isLoading } = useQuery<FolderType[]>({
    queryKey: [`/api/events/${eventId}/folders`, searchQuery, filterType, filterPhotographerId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchQuery) params.append('search', searchQuery);
      if (filterType !== 'all') params.append('type', filterType);
      if (filterPhotographerId) params.append('photographerId', filterPhotographerId.toString());
      
      const response = await apiRequest("GET", `/api/events/${eventId}/folders?${params.toString()}`);
      return response.json();
    },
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
      setEditingFolder(null);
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

  // Update folder mutation
  const updateFolderMutation = useMutation({
    mutationFn: async ({ folderId, data }: { 
      folderId: number;
      data: { 
        name: string; 
        description?: string; 
        type?: "folder" | "gallery";
        parentFolderId?: number | null;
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
      setShowCreateDialog(false);
      setEditingFolder(null);
      setNewFolderName("");
      setNewFolderDescription("");
      setNewFolderType("folder");
      setParentFolderId(null);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update folder. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Batch update for drag and drop
  const reorderFoldersMutation = useMutation({
    mutationFn: async (updates: { id: number; sortOrder: number; parentFolderId?: number | null }[]) => {
      const response = await apiRequest("PUT", `/api/events/${eventId}/folders/reorder`, { updates });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to reorder folders. Please try again.",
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

  // Build folder path helper
  const buildFolderPath = (folderId: number, folders: FolderType[]): string => {
    const folder = folders.find(f => f.id === folderId);
    if (!folder) return "";
    
    const path: string[] = [folder.name];
    let currentParentId = folder.parentFolderId;
    
    while (currentParentId) {
      const parent = folders.find(f => f.id === currentParentId);
      if (!parent) break;
      path.unshift(parent.name);
      currentParentId = parent.parentFolderId;
    }
    
    return path.join(" / ");
  };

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

    // Sort children by sortOrder
    const sortNodes = (nodes: TreeNode[]) => {
      nodes.sort((a, b) => a.sortOrder - b.sortOrder);
      nodes.forEach(node => {
        if (node.children && node.children.length > 0) {
          sortNodes(node.children);
        }
      });
    };

    sortNodes(rootNodes);
    return rootNodes;
  };

  const tree = useMemo(() => {
    const folders = searchQuery.length > 2 ? searchResults : allFolders;
    return buildTree(folders);
  }, [allFolders, searchResults, searchQuery, expandedNodes]);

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
      // Update existing folder
      updateFolderMutation.mutate({
        folderId: editingFolder.id,
        data: {
          name: newFolderName.trim(),
          description: newFolderDescription.trim() || undefined,
          type: newFolderType,
          parentFolderId: parentFolderId
        }
      });
    } else {
      // Create new folder
      createFolderMutation.mutate({
        name: newFolderName.trim(),
        description: newFolderDescription.trim() || undefined,
        type: newFolderType,
        eventId,
        parentFolderId: parentFolderId || undefined
      });
    }
  };

  const openEditDialog = (folder: FolderType) => {
    setEditingFolder(folder);
    setNewFolderName(folder.name);
    setNewFolderDescription(folder.description || "");
    setNewFolderType(folder.type);
    setParentFolderId(folder.parentFolderId);
    setShowCreateDialog(true);
  };

  const closeDialog = () => {
    setShowCreateDialog(false);
    setEditingFolder(null);
    setNewFolderName("");
    setNewFolderDescription("");
    setNewFolderType("folder");
    setParentFolderId(null);
  };

  const handleContextAction = (action: string, folder: TreeNode) => {
    switch (action) {
      case 'edit':
        openEditDialog(folder);
        break;
      case 'duplicate':
        duplicateFolderMutation.mutate({ folderId: folder.id });
        break;
      case 'archive':
        if (window.confirm(`Are you sure you want to archive "${folder.name}"? This folder will be hidden from view but can be restored later.`)) {
          archiveFolderMutation.mutate(folder.id);
        }
        break;
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(Number(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (!over || active.id === over.id) {
      setActiveId(null);
      return;
    }

    // Find the folders involved
    const activeFolder = allFolders.find(f => f.id === Number(active.id));
    const overFolder = allFolders.find(f => f.id === Number(over.id));

    if (!activeFolder || !overFolder) {
      setActiveId(null);
      return;
    }

    // Check if dragging into a child of itself
    const isDescendant = (parentId: number, childId: number): boolean => {
      const child = allFolders.find(f => f.id === childId);
      if (!child || !child.parentFolderId) return false;
      if (child.parentFolderId === parentId) return true;
      return isDescendant(parentId, child.parentFolderId);
    };

    if (isDescendant(activeFolder.id, overFolder.id)) {
      toast({
        title: "Invalid Move",
        description: "Cannot move a folder into its own subfolder.",
        variant: "destructive"
      });
      setActiveId(null);
      return;
    }

    // Get siblings of the target position
    const targetParentId = overFolder.type === 'folder' ? overFolder.id : overFolder.parentFolderId;
    const siblings = allFolders.filter(f => f.parentFolderId === targetParentId);

    // Calculate new sort orders
    const updates = siblings
      .filter(f => f.id !== activeFolder.id)
      .concat(activeFolder)
      .sort((a, b) => {
        if (a.id === activeFolder.id) return 1; // Place active folder after target
        if (b.id === activeFolder.id) return -1;
        return a.sortOrder - b.sortOrder;
      })
      .map((folder, index) => ({
        id: folder.id,
        sortOrder: index,
        parentFolderId: targetParentId
      }));

    // Also update the moved folder's parent
    updates.push({
      id: activeFolder.id,
      sortOrder: siblings.length,
      parentFolderId: targetParentId
    });

    reorderFoldersMutation.mutate(updates);
    setActiveId(null);
  };

  const renderNode = (node: TreeNode, depth: number = 0, path: number[] = []): React.ReactNode => {
    const currentPath = [...path, node.id];
    const isSelected = selectedFolderId === node.id;
    const isExpanded = expandedNodes.has(node.id);
    const hasChildren = node.children && node.children.length > 0;
    const stats = folderStats.get(node.id);

    return (
      <div key={node.id}>
        <SortableItem
          node={node}
          depth={depth}
          isExpanded={isExpanded}
          isSelected={isSelected}
          stats={stats}
          onToggle={() => toggleExpanded(node.id)}
          onClick={() => handleNodeClick(node, currentPath)}
          onContextAction={(action) => handleContextAction(action, node)}
          isPhotographerView={isPhotographerView}
          onHoverFolder={setHoveredFolderId}
          showContributors={hoveredFolderId === node.id}
        />
        
        {/* Render Children */}
        {hasChildren && isExpanded && (
          <SortableContext
            items={node.children!.map(c => c.id)}
            strategy={verticalListSortingStrategy}
          >
            {node.children!.map(child => renderNode(child, depth + 1, currentPath))}
          </SortableContext>
        )}
      </div>
    );
  };

  if (isLoading) {
    return <div className="p-4">Loading folders...</div>;
  }

  const activeFolder = activeId ? allFolders.find(f => f.id === activeId) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="space-y-4">
        {/* Header with Search and Actions */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search folders and galleries..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
            />
          </div>
          
          {/* Filter Options */}
          <Select value={filterType} onValueChange={(value: "all" | "folder" | "gallery") => setFilterType(value)}>
            <SelectTrigger className="w-[120px]">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="folder">Folders</SelectItem>
              <SelectItem value="gallery">Galleries</SelectItem>
            </SelectContent>
          </Select>
          
          {/* Photographer Filter */}
          {allFolders.length > 0 && (
            <Select 
              value={filterPhotographerId?.toString() || "all"} 
              onValueChange={(value) => setFilterPhotographerId(value === "all" ? null : parseInt(value))}
            >
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Photographer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Photographers</SelectItem>
                {Array.from(new Set(allFolders
                  .filter(f => f.photographerId)
                  .map(f => f.photographerId)))
                  .map(photographerId => {
                    const photographer = allFolders.find(f => f.photographerId === photographerId)?.photographer;
                    return photographer ? (
                      <SelectItem key={photographerId} value={photographerId.toString()}>
                        {photographer.name}
                      </SelectItem>
                    ) : null;
                  })
                  .filter(Boolean)}
              </SelectContent>
            </Select>
          )}
          
          {isPhotographerView && (
            <Dialog open={showCreateDialog} onOpenChange={(open) => !open && closeDialog()}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Folder
                </Button>
              </DialogTrigger>
              <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingFolder ? 'Edit Folder' : 'Create New Folder'}</DialogTitle>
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
                        {allFolders
                          .filter(f => f.type === 'folder' && f.id !== editingFolder?.id)
                          .map(folder => (
                            <SelectItem key={folder.id} value={folder.id.toString()}>
                              {folder.path || folder.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={closeDialog}>
                      Cancel
                    </Button>
                    <Button 
                      onClick={handleSaveFolder} 
                      disabled={createFolderMutation.isPending || updateFolderMutation.isPending}
                    >
                      {editingFolder ? 
                        (updateFolderMutation.isPending ? "Updating..." : "Update") : 
                        (createFolderMutation.isPending ? "Creating..." : "Create")
                      }
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Search Results */}
        {searchQuery && filteredFolders.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Search Results ({filteredFolders.length})</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {filteredFolders.slice(0, 10).map(folder => (
                  <div 
                    key={folder.id} 
                    className="flex items-center justify-between p-2 rounded hover:bg-muted cursor-pointer"
                    onClick={() => {
                      onSelectFolder?.(folder);
                      setSearchQuery("");
                    }}
                  >
                    <div className="flex items-center gap-2 flex-1">
                      {folder.type === 'gallery' ? (
                        <Camera className="h-4 w-4 text-blue-500" />
                      ) : (
                        <Folder className="h-4 w-4 text-amber-500" />
                      )}
                      <div className="flex-1">
                        <div className="font-medium">{folder.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {buildFolderPath(folder.id, allFolders)}
                        </div>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {folder.type}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Breadcrumbs */}
        {showBreadcrumbs && breadcrumbPath.length > 0 && (
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-2 text-sm">
                <button 
                  onClick={() => onSelectFolder?.(null)}
                  className="text-blue-600 hover:text-blue-800 hover:underline"
                >
                  Event Root
                </button>
                {breadcrumbPath.map((folder, index) => (
                  <div key={folder.id} className="flex items-center gap-2">
                    <span className="text-gray-400">/</span>
                    {index === breadcrumbPath.length - 1 ? (
                      <span className="font-medium text-gray-900">{folder.name}</span>
                    ) : (
                      <button 
                        onClick={() => onSelectFolder?.(folder)}
                        className="text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        {folder.name}
                      </button>
                    )}
                  </div>
                ))}
              </div>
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
                <SortableContext
                  items={tree.map(node => node.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {tree.map(node => renderNode(node))}
                </SortableContext>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <DragOverlay>
        {activeFolder && (
          <div className="bg-white shadow-lg rounded p-2 flex items-center gap-2">
            {activeFolder.type === 'gallery' ? (
              <Camera className="h-4 w-4 text-blue-500" />
            ) : (
              <Folder className="h-4 w-4 text-amber-500" />
            )}
            <span className="font-medium">{activeFolder.name}</span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}