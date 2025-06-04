import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronDown, ChevronRight, Folder, FolderPlus, Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";

interface Folder {
  id: number;
  name: string;
  eventId: number;
  parentFolderId?: number;
  isPublic: boolean;
  createdAt: string;
}

interface FolderTreeProps {
  eventId: number;
  onFolderSelect: (folderId: number | null) => void;
  selectedFolderId: number | null;
  canCreateFolders: boolean;
}

const createFolderSchema = z.object({
  name: z.string().min(1, "Folder name is required"),
  parentFolderId: z.number().optional(),
  isPublic: z.boolean().default(true),
});

export function FolderTree({ eventId, onFolderSelect, selectedFolderId, canCreateFolders }: FolderTreeProps) {
  const [expandedFolders, setExpandedFolders] = useState<Set<number>>(new Set());
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: folders = [], isLoading } = useQuery<Folder[]>({
    queryKey: ["/api/events", eventId, "folders"],
  });

  const createFolderMutation = useMutation({
    mutationFn: (data: { name: string; eventId: number; parentFolderId?: number; isPublic: boolean }) =>
      apiRequest("/api/folders", "POST", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events", eventId, "folders"] });
      setIsCreateDialogOpen(false);
      form.reset();
    },
  });

  const form = useForm<z.infer<typeof createFolderSchema>>({
    resolver: zodResolver(createFolderSchema),
    defaultValues: {
      name: "",
      isPublic: true,
    },
  });

  const onSubmit = (values: z.infer<typeof createFolderSchema>) => {
    createFolderMutation.mutate({
      ...values,
      eventId,
    });
  };

  const buildFolderTree = (folders: Folder[]) => {
    const folderMap = new Map<number, Folder & { children: Folder[] }>();
    const rootFolders: (Folder & { children: Folder[] })[] = [];

    // Create folder map with children arrays
    folders.forEach(folder => {
      folderMap.set(folder.id, { ...folder, children: [] });
    });

    // Build tree structure
    folders.forEach(folder => {
      const folderWithChildren = folderMap.get(folder.id)!;
      if (folder.parentFolderId) {
        const parent = folderMap.get(folder.parentFolderId);
        if (parent) {
          parent.children.push(folderWithChildren);
        }
      } else {
        rootFolders.push(folderWithChildren);
      }
    });

    return rootFolders;
  };

  const toggleFolder = (folderId: number) => {
    const newExpanded = new Set(expandedFolders);
    if (newExpanded.has(folderId)) {
      newExpanded.delete(folderId);
    } else {
      newExpanded.add(folderId);
    }
    setExpandedFolders(newExpanded);
  };

  const renderFolder = (folder: Folder & { children: Folder[] }, depth = 0) => {
    const isExpanded = expandedFolders.has(folder.id);
    const isSelected = selectedFolderId === folder.id;
    const hasChildren = folder.children.length > 0;

    return (
      <div key={folder.id} className="select-none">
        <div
          className={`flex items-center py-2 px-2 rounded cursor-pointer hover:bg-muted/50 transition-colors ${
            isSelected ? 'bg-blue-100 dark:bg-blue-900/20' : ''
          }`}
          style={{ paddingLeft: `${depth * 20 + 8}px` }}
          onClick={() => onFolderSelect(folder.id)}
        >
          {hasChildren ? (
            <Button
              variant="ghost"
              size="sm"
              className="p-0 w-4 h-4 mr-1"
              onClick={(e) => {
                e.stopPropagation();
                toggleFolder(folder.id);
              }}
            >
              {isExpanded ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </Button>
          ) : (
            <div className="w-5 mr-1" />
          )}
          <Folder className="w-4 h-4 mr-2 text-blue-600" />
          <span className="text-sm font-medium truncate">{folder.name}</span>
          {canCreateFolders && (
            <Button
              variant="ghost"
              size="sm"
              className="p-0 w-4 h-4 ml-auto opacity-0 group-hover:opacity-100"
              onClick={(e) => {
                e.stopPropagation();
                form.setValue("parentFolderId", folder.id);
                setIsCreateDialogOpen(true);
              }}
            >
              <Plus className="w-3 h-3" />
            </Button>
          )}
        </div>
        {isExpanded && hasChildren && (
          <div>
            {folder.children.map(child => renderFolder(child as Folder & { children: Folder[] }, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const folderTree = buildFolderTree(folders);

  if (isLoading) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        Loading folders...
      </div>
    );
  }

  return (
    <div className="border rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold">Folders</h3>
        {canCreateFolders && (
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <FolderPlus className="w-4 h-4 mr-2" />
                New Folder
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Folder</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Folder Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter folder name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="parentFolderId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Parent Folder (Optional)</FormLabel>
                        <Select 
                          onValueChange={(value) => field.onChange(value ? parseInt(value) : undefined)}
                          value={field.value?.toString()}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select parent folder" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="">No parent (root level)</SelectItem>
                            {folders.map((folder) => (
                              <SelectItem key={folder.id} value={folder.id.toString()}>
                                {folder.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end space-x-2">
                    <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createFolderMutation.isPending}>
                      {createFolderMutation.isPending ? "Creating..." : "Create Folder"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="space-y-1">
        <div
          className={`flex items-center py-2 px-2 rounded cursor-pointer hover:bg-muted/50 transition-colors ${
            selectedFolderId === null ? 'bg-blue-100 dark:bg-blue-900/20' : ''
          }`}
          onClick={() => onFolderSelect(null)}
        >
          <Folder className="w-4 h-4 mr-2 text-gray-600" />
          <span className="text-sm font-medium">All Photos</span>
        </div>
        
        {folderTree.map(folder => renderFolder(folder as Folder & { children: Folder[] }))}
      </div>
    </div>
  );
}