import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  ChevronDown, 
  ChevronRight, 
  Folder, 
  FolderOpen, 
  Plus, 
  Search,
  X
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Folder as FolderType } from "@shared/schema";

interface HierarchicalFolderSelectorProps {
  folders: FolderType[];
  selectedFolderId: number | null;
  onFolderSelect: (folderId: number | null) => void;
  onCreateFolder?: (name: string, parentId?: number) => void;
  eventId?: string;
  className?: string;
  showCreateNew?: boolean;
}

interface FolderNode extends FolderType {
  children: FolderNode[];
  level: number;
  previewPhotos?: Array<{
    id: number;
    thumbnailUrl?: string | null;
    url: string;
    title?: string | null;
  }>;
}

export function HierarchicalFolderSelector({
  folders,
  selectedFolderId,
  onFolderSelect,
  onCreateFolder,
  eventId,
  className,
  showCreateNew = true
}: HierarchicalFolderSelectorProps) {
  const [expandedFolders, setExpandedFolders] = useState<Set<number>>(new Set());
  const [searchTerm, setSearchTerm] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderParentId, setNewFolderParentId] = useState<number | null>(null);
  const [filteredFolders, setFilteredFolders] = useState<FolderNode[]>([]);

  // Build hierarchical structure from flat folder list
  const buildHierarchy = (folders: FolderType[]): FolderNode[] => {
    const folderMap = new Map<number, FolderNode>();
    const rootNodes: FolderNode[] = [];

    // Create nodes with children array
    folders.forEach(folder => {
      folderMap.set(folder.id, { ...folder, children: [], level: 0 });
    });

    // Build hierarchy
    folders.forEach(folder => {
      const node = folderMap.get(folder.id)!;
      if (folder.parentFolderId && folderMap.has(folder.parentFolderId)) {
        const parent = folderMap.get(folder.parentFolderId)!;
        parent.children.push(node);
        node.level = parent.level + 1;
      } else {
        rootNodes.push(node);
      }
    });

    // Sort by name
    const sortNodes = (nodes: FolderNode[]): FolderNode[] => {
      return nodes.sort((a, b) => a.name.localeCompare(b.name)).map(node => ({
        ...node,
        children: sortNodes(node.children)
      }));
    };

    return sortNodes(rootNodes);
  };

  // Filter folders based on search term
  const filterFolders = (nodes: FolderNode[], searchTerm: string): FolderNode[] => {
    if (!searchTerm.trim()) return nodes;

    const filtered: FolderNode[] = [];
    const searchLower = searchTerm.toLowerCase();

    const searchNode = (node: FolderNode): boolean => {
      const nameMatches = node.name.toLowerCase().includes(searchLower);
      const hasMatchingChildren = node.children.some(searchNode);
      
      if (nameMatches || hasMatchingChildren) {
        filtered.push({
          ...node,
          children: node.children.filter(searchNode)
        });
        return true;
      }
      return false;
    };

    nodes.forEach(searchNode);
    return filtered;
  };

  // Update filtered folders when search term or folders change
  useEffect(() => {
    const hierarchy = buildHierarchy(folders);
    const filtered = filterFolders(hierarchy, searchTerm);
    setFilteredFolders(filtered);

    // Auto-expand folders when searching
    if (searchTerm.trim()) {
      const allFolderIds = folders.map(f => f.id);
      setExpandedFolders(new Set(allFolderIds));
    } else {
      // Auto-expand first level folders for better UX
      const firstLevelFolders = folders.filter(f => !f.parentFolderId).map(f => f.id);
      setExpandedFolders(new Set(firstLevelFolders));
    }
  }, [folders, searchTerm]);

  const toggleFolder = (folderId: number) => {
    const newExpanded = new Set(expandedFolders);
    if (newExpanded.has(folderId)) {
      newExpanded.delete(folderId);
    } else {
      newExpanded.add(folderId);
    }
    setExpandedFolders(newExpanded);
  };

  const handleCreateFolder = () => {
    if (newFolderName.trim() && onCreateFolder) {
      onCreateFolder(newFolderName.trim(), newFolderParentId || undefined);
      setNewFolderName("");
      setShowNewFolder(false);
      setNewFolderParentId(null);
    }
  };

  const renderFolderNode = (node: FolderNode): React.ReactNode => {
    const isExpanded = expandedFolders.has(node.id);
    const isSelected = selectedFolderId === node.id;
    const hasChildren = node.children.length > 0;

    return (
      <div key={node.id} className="select-none">
        <div 
          className={cn(
            "flex items-center gap-3 px-4 py-3 rounded-lg cursor-pointer transition-all duration-200",
            "hover:bg-gray-50 hover:shadow-sm",
            hasChildren && "hover:bg-blue-50",
            isSelected && "bg-[#F39C12] text-white hover:bg-[#F39C12]/90 shadow-md",
            `ml-${node.level * 6}`
          )}
          onClick={() => {
            onFolderSelect(node.id);
            // Toggle folder expansion on click if it has children
            if (hasChildren) {
              toggleFolder(node.id);
            }
          }}
        >
          {/* Expansion indicator for folders with children */}
          {hasChildren && (
            <div className={cn(
              "w-4 h-4 rounded-full flex items-center justify-center transition-all duration-200 flex-shrink-0",
              isSelected ? "bg-white/20" : "bg-gray-200 hover:bg-gray-300"
            )}>
              {isExpanded ? (
                <ChevronDown className={cn(
                  "w-3 h-3 transition-transform duration-200",
                  isSelected ? "text-white" : "text-gray-600"
                )} />
              ) : (
                <ChevronRight className={cn(
                  "w-3 h-3 transition-transform duration-200",
                  isSelected ? "text-white" : "text-gray-600"
                )} />
              )}
            </div>
          )}
          
          {/* Folder preview thumbnails or icon */}
          {node.previewPhotos && node.previewPhotos.length > 0 ? (
            <div className="w-14 h-14 flex-shrink-0 rounded overflow-hidden relative">
              <div className="grid grid-cols-2 gap-0.5 w-full h-full bg-gray-100">
                {node.previewPhotos.slice(0, 4).map((photo, index) => (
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
                {node.previewPhotos.length < 4 && (
                  <>
                    {Array(4 - node.previewPhotos.length).fill(null).map((_, index) => (
                      <div key={`empty-${index}`} className="bg-gray-200" />
                    ))}
                  </>
                )}
              </div>
              {/* Photo count badge */}
              {node.previewPhotos && node.previewPhotos.length > 0 && (
                <div className="absolute bottom-0.5 right-0.5 bg-black/70 text-white px-1 py-0.5 rounded text-[10px] font-medium">
                  {node.previewPhotos.length}
                </div>
              )}
            </div>
          ) : hasChildren && isExpanded ? (
            <FolderOpen className={cn(
              "w-5 h-5 transition-colors flex-shrink-0",
              isSelected ? "text-white" : "text-[#F39C12]"
            )} />
          ) : (
            <Folder className={cn(
              "w-5 h-5 transition-colors flex-shrink-0",
              isSelected ? "text-white" : hasChildren ? "text-[#F39C12]" : "text-gray-500"
            )} />
          )}
          
          {/* Folder name */}
          <span className={cn(
            "flex-1 text-base font-medium transition-colors",
            isSelected ? "text-white" : "text-gray-700"
          )}
          title={hasChildren ? `Click to ${isExpanded ? 'collapse' : 'expand'} folder` : 'Select this folder'}
          >
            {node.name}
          </span>
          
          {/* Children count badge */}
          {hasChildren && (
            <Badge 
              variant="secondary" 
              className={cn(
                "text-xs transition-colors flex-shrink-0",
                isSelected ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
              )}
            >
              {node.children.length}
            </Badge>
          )}
          
          {/* Gallery badge */}
          {node.type === 'gallery' && (
            <Badge 
              variant="outline" 
              className={cn(
                "text-xs transition-colors flex-shrink-0",
                isSelected ? "border-white/40 text-white" : "border-blue-300 text-blue-600"
              )}
            >
              Gallery
            </Badge>
          )}
          
          {/* Create subfolder button */}
          {showCreateNew && (
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "w-8 h-8 p-0 rounded-full transition-all duration-200 flex-shrink-0",
                "opacity-0 group-hover:opacity-100",
                "hover:bg-gray-200 hover:scale-110",
                isSelected && "hover:bg-white/20"
              )}
              onClick={(e) => {
                e.stopPropagation();
                setNewFolderParentId(node.id);
                setShowNewFolder(true);
              }}
            >
              <Plus className="w-4 h-4" />
            </Button>
          )}
        </div>
        
        {/* Children folders with smooth animation */}
        {hasChildren && isExpanded && (
          <div className="ml-8 border-l-2 border-gray-200 pl-6 animate-in slide-in-from-left-2 duration-200">
            {node.children.map(renderFolderNode)}
          </div>
        )}
      </div>
    );
  };

  return (
    <Card className={cn("w-full", className)}>
      <CardHeader className="pb-4">
        <CardTitle className="text-lg flex items-center gap-2">
          <Folder className="w-5 h-5" />
          Select Folder
        </CardTitle>
        
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search folders..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      </CardHeader>
      
      <CardContent className="pt-0">
        {/* Selected folder display */}
        {selectedFolderId && (
          <div className="mb-4 p-4 bg-[#F39C12]/10 rounded-lg border border-[#F39C12]/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Folder className="w-5 h-5 text-[#F39C12]" />
                <span className="text-base font-medium text-[#F39C12]">
                  {folders.find(f => f.id === selectedFolderId)?.name || "Unknown Folder"}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="w-8 h-8 p-0 hover:bg-[#F39C12]/20"
                onClick={() => onFolderSelect(null)}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Folder tree */}
        <div className="max-h-96 overflow-y-auto space-y-2 group">
          {filteredFolders.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              {searchTerm ? "No folders match your search" : "No folders available"}
            </div>
          ) : (
            <>
              {/* Expand/Collapse all controls */}
              <div className="flex justify-between items-center px-3 py-2 text-sm text-gray-600 border-b border-gray-100 mb-3">
                <span>{filteredFolders.length} folder{filteredFolders.length !== 1 ? 's' : ''}</span>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-3 text-xs"
                    onClick={() => {
                      const allFolderIds = folders.map(f => f.id);
                      setExpandedFolders(new Set(allFolderIds));
                    }}
                  >
                    Expand All
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-3 text-xs"
                    onClick={() => setExpandedFolders(new Set())}
                  >
                    Collapse All
                  </Button>
                </div>
              </div>
              
              {/* Folder tree */}
              {filteredFolders.map(renderFolderNode)}
            </>
          )}
        </div>
        
        {/* Create new folder */}
        {showCreateNew && (
          <div className="mt-4 pt-4 border-t">
            {!showNewFolder ? (
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setShowNewFolder(true)}
              >
                <Plus className="w-4 h-4 mr-2" />
                Create New Folder
              </Button>
            ) : (
              <div className="space-y-3">
                <div>
                  <Label htmlFor="newFolderName">New Folder Name</Label>
                  <Input
                    id="newFolderName"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Enter folder name"
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        handleCreateFolder();
                      }
                    }}
                  />
                </div>
                
                {newFolderParentId && (
                  <div className="text-sm text-gray-500">
                    Parent: {folders.find(f => f.id === newFolderParentId)?.name}
                  </div>
                )}
                
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={handleCreateFolder}
                    disabled={!newFolderName.trim()}
                    className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                  >
                    Create
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setShowNewFolder(false);
                      setNewFolderName("");
                      setNewFolderParentId(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}