import { useState } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Folder, FolderOpen, Camera, Plus, Edit3, Trash2, ArrowLeft, Info } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import type { Event, Folder as FolderType } from "@shared/schema";

export default function FolderManagement() {
  const { eventId } = useParams<{ eventId: string }>();
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderType, setNewFolderType] = useState<"folder" | "gallery">("folder");
  const [selectedParent, setSelectedParent] = useState<string>("none");

  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: event } = useQuery<Event>({
    queryKey: [`/api/events/${eventId}`],
    enabled: !!eventId,
  });

  const { data: folders = [] } = useQuery<FolderType[]>({
    queryKey: [`/api/events/${eventId}/folders`],
    enabled: !!eventId,
  });

  const createFolderMutation = useMutation({
    mutationFn: async (data: { name: string; type: "folder" | "gallery"; eventId: number; parentFolderId?: number }) => {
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
        title: "Created Successfully",
        description: `${newFolderType === 'folder' ? 'Folder' : 'Gallery'} "${newFolderName}" has been created.`
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
      setNewFolderName("");
      setNewFolderType("folder");
      setSelectedParent("none");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create folder. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleCreateFolder = () => {
    if (!newFolderName.trim()) {
      toast({
        title: "Validation Error",
        description: "Please enter a name for the folder.",
        variant: "destructive"
      });
      return;
    }

    const parentId = selectedParent === "none" ? undefined : parseInt(selectedParent);
    
    createFolderMutation.mutate({
      name: newFolderName.trim(),
      type: newFolderType,
      eventId: parseInt(eventId!),
      parentFolderId: parentId
    });
  };

  type FolderWithChildren = FolderType & { children: FolderWithChildren[] };

  const buildFolderTree = (folders: FolderType[]): FolderWithChildren[] => {
    const folderMap = new Map<number, FolderWithChildren>();
    const rootFolders: FolderWithChildren[] = [];

    // Initialize all folders with children array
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

  const renderFolderItem = (folder: FolderWithChildren, depth = 0): JSX.Element => (
    <div key={folder.id} className="border rounded-lg p-4 mb-2" style={{ marginLeft: `${depth * 20}px` }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {folder.type === 'folder' ? (
            <Folder className="w-5 h-5 text-blue-600" />
          ) : (
            <Camera className="w-5 h-5 text-green-600" />
          )}
          <div>
            <h4 className="font-medium">{folder.name}</h4>
            <p className="text-sm text-gray-500">
              {folder.type === 'folder' ? 'Folder' : 'Gallery'} • Created {new Date(folder.createdAt!).toLocaleDateString()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={folder.type === 'folder' ? 'default' : 'secondary'}>
            {folder.type}
          </Badge>
          <Button variant="ghost" size="sm">
            <Edit3 className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="sm">
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>
      
      {folder.children && folder.children.length > 0 && (
        <div className="mt-4">
          {folder.children.map((child: FolderWithChildren) => renderFolderItem(child, depth + 1))}
        </div>
      )}
    </div>
  );

  const folderTree = buildFolderTree(folders);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600 mb-4">Please sign in to manage folders.</p>
            <Button asChild className="w-full">
              <Link href="/auth">Sign In</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-2">Event not found</h2>
          <Button asChild>
            <Link href="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button asChild variant="ghost">
            <Link href={`/events/${eventId}`}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Event
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Folder Management</h1>
            <p className="text-gray-600">Organize your event photos with folders and galleries</p>
          </div>
        </div>

        {/* Event Info */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="w-5 h-5" />
              Event: {event.name}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <Label className="text-sm font-medium text-gray-500">Total Folders</Label>
                <p className="text-2xl font-bold">{folders.filter(f => f.type === 'folder').length}</p>
              </div>
              <div>
                <Label className="text-sm font-medium text-gray-500">Total Galleries</Label>
                <p className="text-2xl font-bold">{folders.filter(f => f.type === 'gallery').length}</p>
              </div>
              <div>
                <Label className="text-sm font-medium text-gray-500">Total Items</Label>
                <p className="text-2xl font-bold">{folders.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="create" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="create">Create New</TabsTrigger>
            <TabsTrigger value="manage">Manage Existing</TabsTrigger>
            <TabsTrigger value="structure">View Structure</TabsTrigger>
          </TabsList>

          {/* Create New Folder/Gallery */}
          <TabsContent value="create">
            <Card>
              <CardHeader>
                <CardTitle>Create New Folder or Gallery</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-medium text-blue-900 mb-2">How it works:</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• <strong>Folders</strong> can contain other folders or galleries</li>
                    <li>• <strong>Galleries</strong> contain photos directly</li>
                    <li>• Create folders to organize by days, sessions, or categories</li>
                    <li>• Create galleries for final photo collections</li>
                  </ul>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="folderName">Name</Label>
                      <Input
                        id="folderName"
                        placeholder="e.g., Day 1, Morning Session, Awards"
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                      />
                    </div>

                    <div>
                      <Label htmlFor="folderType">Type</Label>
                      <Select value={newFolderType} onValueChange={(value: "folder" | "gallery") => setNewFolderType(value)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="folder">Folder (can contain sub-items)</SelectItem>
                          <SelectItem value="gallery">Gallery (contains photos)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="parentFolder">Parent Folder (Optional)</Label>
                      <Select value={selectedParent} onValueChange={setSelectedParent}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Root Level</SelectItem>
                          {folders.filter(f => f.type === 'folder').map(folder => (
                            <SelectItem key={folder.id} value={folder.id.toString()}>
                              {folder.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <Button 
                      onClick={handleCreateFolder}
                      disabled={createFolderMutation.isPending}
                      className="w-full"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      {createFolderMutation.isPending ? "Creating..." : `Create ${newFolderType}`}
                    </Button>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-4">
                    <h4 className="font-medium mb-3">Quick Examples:</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2">
                        <Folder className="w-4 h-4 text-blue-600" />
                        <span>Day 1 (folder)</span>
                      </div>
                      <div className="ml-6 flex items-center gap-2">
                        <Camera className="w-4 h-4 text-green-600" />
                        <span>Morning Session (gallery)</span>
                      </div>
                      <div className="ml-6 flex items-center gap-2">
                        <Camera className="w-4 h-4 text-green-600" />
                        <span>Afternoon Session (gallery)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Folder className="w-4 h-4 text-blue-600" />
                        <span>Day 2 (folder)</span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Manage Existing */}
          <TabsContent value="manage">
            <Card>
              <CardHeader>
                <CardTitle>Manage Existing Folders & Galleries</CardTitle>
              </CardHeader>
              <CardContent>
                {folders.length === 0 ? (
                  <div className="text-center py-8">
                    <Folder className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No folders yet</h3>
                    <p className="text-gray-500">Create your first folder or gallery to get started.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {folders.map(folder => (
                      <div key={folder.id} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            {folder.type === 'folder' ? (
                              <Folder className="w-5 h-5 text-blue-600" />
                            ) : (
                              <Camera className="w-5 h-5 text-green-600" />
                            )}
                            <div>
                              <h4 className="font-medium">{folder.name}</h4>
                              <p className="text-sm text-gray-500">
                                {folder.type === 'folder' ? 'Folder' : 'Gallery'} • 
                                {folder.parentFolderId ? ' Inside another folder' : ' Root level'}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={folder.type === 'folder' ? 'default' : 'secondary'}>
                              {folder.type}
                            </Badge>
                            <Button variant="ghost" size="sm">
                              <Edit3 className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* View Structure */}
          <TabsContent value="structure">
            <Card>
              <CardHeader>
                <CardTitle>Folder Structure</CardTitle>
              </CardHeader>
              <CardContent>
                {folderTree.length === 0 ? (
                  <div className="text-center py-8">
                    <Folder className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No structure yet</h3>
                    <p className="text-gray-500">Create folders and galleries to see the structure here.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {folderTree.map(folder => renderFolderItem(folder))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}