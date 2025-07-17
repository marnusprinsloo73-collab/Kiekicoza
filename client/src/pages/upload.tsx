import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { UploadZone } from "@/components/upload-zone";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Upload as UploadIcon, FolderIcon, Image } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import type { Event, Folder, InsertFolder, InsertPhoto } from "@shared/schema";

export default function Upload() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [selectedFolderId, setSelectedFolderId] = useState<string>("");
  const [defaultPrice, setDefaultPrice] = useState("250.00");
  const [defaultTags, setDefaultTags] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [failedUploads, setFailedUploads] = useState<{file: File, error: string}[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch both owned events and collaboration events
  const { data: ownedEvents = [] } = useQuery<Event[]>({
    queryKey: [`/api/users/${user?.id}/events`],
    enabled: !!user?.id,
  });

  const { data: collaborationEvents = [] } = useQuery<Event[]>({
    queryKey: [`/api/users/${user?.id}/collaboration-events`],
    enabled: !!user?.id,
  });

  // Combine both event types
  const events = [...ownedEvents, ...collaborationEvents];

  useEffect(() => {
    if (!isAuthenticated) {
      setLocation('/auth');
    }
  }, [isAuthenticated, setLocation]);

  if (!isAuthenticated) {
    return null; // Will redirect to auth
  }

  const { data: folders = [] } = useQuery<Folder[]>({
    queryKey: [`/api/events/${selectedEventId}/folders`],
    enabled: !!selectedEventId,
  });

  // Build hierarchical tree structure from flat folder list
  const buildTree = (folders: Folder[]): (Folder & { children: Folder[] })[] => {
    const folderMap = new Map<number, Folder & { children: Folder[] }>();
    const rootNodes: (Folder & { children: Folder[] })[] = [];

    // Create nodes with children array
    folders.forEach(folder => {
      folderMap.set(folder.id, { ...folder, children: [] });
    });

    // Build hierarchy
    folders.forEach(folder => {
      const node = folderMap.get(folder.id)!;
      if (folder.parentFolderId) {
        const parent = folderMap.get(folder.parentFolderId);
        if (parent) {
          parent.children.push(node);
        }
      } else {
        rootNodes.push(node);
      }
    });

    // Sort nodes at each level
    const sortNodes = (nodes: (Folder & { children: Folder[] })[]) => {
      nodes.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      nodes.forEach(node => sortNodes(node.children));
    };
    
    sortNodes(rootNodes);
    return rootNodes;
  };

  // Flatten tree for dropdown display with proper indentation
  const flattenTree = (nodes: (Folder & { children: Folder[] })[], depth = 0): Array<Folder & { displayDepth: number }> => {
    const result: Array<Folder & { displayDepth: number }> = [];
    
    nodes.forEach(node => {
      result.push({ ...node, displayDepth: depth });
      if (node.children.length > 0) {
        result.push(...flattenTree(node.children, depth + 1));
      }
    });
    
    return result;
  };

  const folderTree = buildTree(folders);
  const flattenedFolders = flattenTree(folderTree);

  const createFolderMutation = useMutation({
    mutationFn: async (folderData: InsertFolder) => {
      const response = await apiRequest("POST", "/api/folders", folderData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/events/${selectedEventId}/folders`] });
      setNewFolderName("");
      setShowNewFolder(false);
      toast({
        title: "Success",
        description: "Folder created successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create folder",
        variant: "destructive",
      });
    },
  });

  const uploadPhotosMutation = useMutation({
    mutationFn: async (photoData: InsertPhoto) => {
      const response = await apiRequest("POST", "/api/photos", photoData);
      return response.json();
    },
    onSuccess: () => {
      // Invalidate related queries to refresh the UI
      queryClient.invalidateQueries({ queryKey: [`/api/events/${selectedEventId}/photos`] });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${selectedEventId}/folders`] });
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/photos`] });
      
      toast({
        title: "Success",
        description: "Photos uploaded successfully",
      });
      setFiles([]);
      setUploadProgress({});
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to upload photos",
        variant: "destructive",
      });
    },
  });

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || !selectedEventId) return;

    createFolderMutation.mutate({
      name: newFolderName.trim(),
      eventId: parseInt(selectedEventId),
      parentFolderId: null,
      type: "folder",
      isPublic: true,
      depth: 0,
      path: "",
      sortOrder: 0
    });
  };

  const handleFilesSelected = (selectedFiles: File[]) => {
    setFiles(selectedFiles);
  };

  const uploadFile = async (file: File): Promise<{success: boolean, url?: string, error?: string}> => {
    const formData = new FormData();
    formData.append('photo', file);
    formData.append('metadata', JSON.stringify({
      title: file.name.replace(/\.[^/.]+$/, ""), // Remove file extension
      eventId: parseInt(selectedEventId),
      folderId: selectedFolderId ? parseInt(selectedFolderId) : null,
      price: defaultPrice,
      tags: defaultTags.split(',').map(tag => tag.trim()).filter(Boolean),
    }));

    const fileName = file.name;
    setUploadProgress(prev => ({ ...prev, [fileName]: 0 }));

    try {
      const response = await fetch('/api/photos/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Upload failed (${response.status}): ${errorText || response.statusText}`);
      }

      const result = await response.json();
      setUploadProgress(prev => ({ ...prev, [fileName]: 100 }));
      return { success: true, url: result.url };
    } catch (error) {
      console.error(`Failed to upload ${fileName}:`, error);
      setUploadProgress(prev => ({ ...prev, [fileName]: -1 })); // Mark as failed
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  };

  const handleUpload = async () => {
    if (!selectedEventId || files.length === 0) {
      toast({
        title: "Error",
        description: "Please select an event and add files to upload",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    setFailedUploads([]);
    const uploadResults: {success: boolean, file: File, error?: string}[] = [];

    try {
      console.log(`Starting upload of ${files.length} files...`);
      
      // Process all files in the queue, continuing even if some fail
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        console.log(`Uploading file ${i + 1}/${files.length}: ${file.name}`);
        
        const result = await uploadFile(file);
        uploadResults.push({
          success: result.success,
          file,
          error: result.error
        });
        
        if (!result.success) {
          console.error(`Failed to upload ${file.name}:`, result.error);
        }
      }
      
      const successfulUploads = uploadResults.filter(r => r.success);
      const failedUploadsList = uploadResults.filter(r => !r.success);
      
      // Update failed uploads state
      setFailedUploads(failedUploadsList.map(r => ({
        file: r.file,
        error: r.error || 'Unknown error'
      })));
      
      // Show summary toast
      if (failedUploadsList.length === 0) {
        toast({
          title: "Success",
          description: `All ${files.length} photos uploaded successfully!`,
          variant: "success",
        });
        // Clear files only if all succeeded
        setFiles([]);
        setUploadProgress({});
      } else if (successfulUploads.length === 0) {
        toast({
          title: "Upload Failed",
          description: `All ${files.length} photos failed to upload. Check the errors below.`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Partial Success",
          description: `${successfulUploads.length} of ${files.length} photos uploaded successfully. ${failedUploadsList.length} failed.`,
          variant: "destructive",
        });
        // Remove only successful files from the queue
        const failedFileNames = failedUploadsList.map(r => r.file.name);
        setFiles(prev => prev.filter(file => failedFileNames.includes(file.name)));
      }
      
      // Refresh the events data if any uploads succeeded
      if (successfulUploads.length > 0) {
        queryClient.invalidateQueries({ queryKey: ['/api/events'] });
        if (selectedEventId) {
          queryClient.invalidateQueries({ queryKey: [`/api/events/${selectedEventId}/photos`] });
        }
      }
      
    } catch (error) {
      console.error('Upload batch failed:', error);
      toast({
        title: "Error",
        description: "Upload process failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#2C3E50] mb-4">
            Upload Photos
          </h1>
          <p className="text-xl text-[#6C757D]">
            Share your event photography with the world
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-[#2C3E50]">Upload Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Event Selection */}
            <div className="space-y-2">
              <Label htmlFor="event">Select Event</Label>
              <Select value={selectedEventId} onValueChange={setSelectedEventId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose an event" />
                </SelectTrigger>
                <SelectContent>
                  {ownedEvents.map((event) => (
                    <SelectItem key={event.id} value={event.id.toString()}>
                      {event.name} (Owner)
                    </SelectItem>
                  ))}
                  {collaborationEvents.map((event) => (
                    <SelectItem key={event.id} value={event.id.toString()}>
                      {event.name} (Collaborator)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Folder Selection */}
            {selectedEventId && (
              <div className="space-y-2">
                <Label htmlFor="folder">Upload to Folder</Label>
                <div className="flex gap-2">
                  <Select value={selectedFolderId} onValueChange={setSelectedFolderId}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Choose a folder (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      {flattenedFolders.map((folder) => (
                        <SelectItem key={folder.id} value={folder.id.toString()}>
                          <div className="flex items-center gap-2">
                            {/* Hierarchical indentation */}
                            {folder.displayDepth > 0 && (
                              <div 
                                className="flex shrink-0" 
                                style={{ width: `${folder.displayDepth * 20}px` }}
                              >
                                {Array.from({ length: folder.displayDepth }).map((_, i) => (
                                  <div key={i} className="w-full border-l-2 border-gray-200" />
                                ))}
                              </div>
                            )}
                            {/* Folder/Gallery icon */}
                            {folder.type === 'gallery' ? (
                              <Image className="w-4 h-4 text-blue-500 shrink-0" />
                            ) : (
                              <FolderIcon className="w-4 h-4 text-yellow-500 shrink-0" />
                            )}
                            {/* Folder name */}
                            <span className={`${folder.type === 'gallery' ? 'text-blue-600 font-medium' : ''} truncate`}>
                              {folder.name}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowNewFolder(true)}
                    className="px-3"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>

                {/* New Folder Form */}
                {showNewFolder && (
                  <form onSubmit={handleCreateFolder} className="flex gap-2">
                    <Input
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="Folder name"
                      className="flex-1"
                    />
                    <Button
                      type="submit"
                      disabled={createFolderMutation.isPending}
                      className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                    >
                      Create
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setShowNewFolder(false);
                        setNewFolderName("");
                      }}
                    >
                      Cancel
                    </Button>
                  </form>
                )}
              </div>
            )}

            {/* File Upload */}
            <div className="space-y-2">
              <Label>Select Photos</Label>
              <UploadZone
                onFilesSelected={handleFilesSelected}
                selectedFiles={files}
                uploadProgress={uploadProgress}
              />
            </div>

            {/* Batch Settings */}
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="price">Default Price (per photo)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#6C757D]">
                    R
                  </span>
                  <Input
                    id="price"
                    type="number"
                    value={defaultPrice}
                    onChange={(e) => setDefaultPrice(e.target.value)}
                    className="pl-8"
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tags">Tags (comma separated)</Label>
                <Input
                  id="tags"
                  value={defaultTags}
                  onChange={(e) => setDefaultTags(e.target.value)}
                  placeholder="wedding, portrait, outdoor"
                />
              </div>
            </div>

            {/* Failed Uploads Display */}
            {failedUploads.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-red-600">Failed Uploads ({failedUploads.length})</h4>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setFailedUploads([])}
                    className="text-xs"
                  >
                    Clear Failed
                  </Button>
                </div>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {failedUploads.map((failed, index) => (
                    <div
                      key={`failed-${index}`}
                      className="flex items-center justify-between p-3 bg-red-50 border border-red-200 rounded-lg"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-red-800 truncate">{failed.file.name}</p>
                        <p className="text-sm text-red-600 truncate">{failed.error}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          // Re-add file to queue for retry
                          setFiles(prev => [...prev, failed.file]);
                          setFailedUploads(prev => prev.filter((_, i) => i !== index));
                        }}
                        className="text-red-600 hover:text-red-800 ml-2"
                      >
                        Retry
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Upload Actions */}
            <div className="flex flex-col sm:flex-row gap-4 justify-end pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFiles([]);
                  setUploadProgress({});
                  setFailedUploads([]);
                }}
                disabled={files.length === 0 && failedUploads.length === 0}
              >
                Clear All
              </Button>
              <Button
                onClick={handleUpload}
                disabled={
                  !selectedEventId || 
                  files.length === 0 || 
                  isUploading
                }
                className="bg-[#F39C12] hover:bg-[#F39C12]/90"
              >
                <UploadIcon className="w-4 h-4 mr-2" />
                {isUploading ? "Uploading..." : "Upload Photos"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
