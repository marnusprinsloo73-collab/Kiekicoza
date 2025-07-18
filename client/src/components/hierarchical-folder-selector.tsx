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
            "flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors",
            "hover:bg-gray-100",
            isSelected && "bg-[#F39C12] text-white hover:bg-[#F39C12]/90",
            `ml-${node.level * 4}`
          )}
          onClick={() => onFolderSelect(node.id)}
        >
          {/* Expansion toggle */}
          {hasChildren ? (
            <Button
              variant="ghost"
              size="sm"
              className="w-4 h-4 p-0 hover:bg-transparent"
              onClick={(e) => {
                e.stopPropagation();
                toggleFolder(node.id);
              }}
            >
              {isExpanded ? 
                <ChevronDown className="w-3 h-3" /> : 
                <ChevronRight className="w-3 h-3" />
              }
            </Button>
          ) : (
            <div className="w-4 h-4" />
          )}
          
          {/* Folder icon */}
          {hasChildren && isExpanded ? (
            <FolderOpen className="w-4 h-4" />
          ) : (
            <Folder className="w-4 h-4" />
          )}
          
          {/* Folder name */}
          <span className="flex-1 text-sm font-medium truncate">
            {node.name}
          </span>
          
          {/* Photo count badge */}
          {node.type === 'gallery' && (
            <Badge variant="secondary" className="text-xs">
              Gallery
            </Badge>
          )}
          
          {/* Create subfolder button */}
          {showCreateNew && (
            <Button
              variant="ghost"
              size="sm"
              className="w-6 h-6 p-0 opacity-0 group-hover:opacity-100"
              onClick={(e) => {
                e.stopPropagation();
                setNewFolderParentId(node.id);
                setShowNewFolder(true);
              }}
            >
              <Plus className="w-3 h-3" />
            </Button>
          )}
        </div>
        
        {/* Children folders */}
        {hasChildren && isExpanded && (
          <div className="ml-4 border-l border-gray-200 pl-2">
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
          <div className="mb-4 p-3 bg-[#F39C12]/10 rounded-lg border border-[#F39C12]/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Folder className="w-4 h-4 text-[#F39C12]" />
                <span className="text-sm font-medium text-[#F39C12]">
                  {folders.find(f => f.id === selectedFolderId)?.name || "Unknown Folder"}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="w-6 h-6 p-0 hover:bg-[#F39C12]/20"
                onClick={() => onFolderSelect(null)}
              >
                <X className="w-3 h-3" />
              </Button>
            </div>
          </div>
        )}

        {/* Folder tree */}
        <div className="max-h-80 overflow-y-auto space-y-1 group">
          {filteredFolders.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {searchTerm ? "No folders match your search" : "No folders available"}
            </div>
          ) : (
            filteredFolders.map(renderFolderNode)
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