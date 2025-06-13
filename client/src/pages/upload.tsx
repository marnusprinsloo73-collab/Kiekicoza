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
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: events = [] } = useQuery<Event[]>({
    queryKey: [`/api/users/${user?.id}/events`],
    enabled: !!user?.id,
  });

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

  const uploadFile = async (file: File): Promise<string> => {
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

    const response = await fetch('/api/photos/upload', {
      method: 'POST',
      body: formData,
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.statusText}`);
    }

    const result = await response.json();
    setUploadProgress(prev => ({ ...prev, [fileName]: 100 }));
    return result.url;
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

    try {
      for (const file of files) {
        // Upload actual file using the real upload endpoint
        await uploadFile(file);
      }
      
      // Clear files after successful upload
      setFiles([]);
      setUploadProgress({});
      
      toast({
        title: "Success",
        description: "Photos uploaded successfully!",
        variant: "success",
      });
      
      // Refresh the events data
      queryClient.invalidateQueries({ queryKey: ['/api/events'] });
      if (selectedEventId) {
        queryClient.invalidateQueries({ queryKey: [`/api/events/${selectedEventId}/photos`] });
      }
    } catch (error) {
      console.error('Upload failed:', error);
      toast({
        title: "Error",
        description: "Failed to upload photos. Please try again.",
        variant: "destructive",
      });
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
                  {events.map((event) => (
                    <SelectItem key={event.id} value={event.id.toString()}>
                      {event.name}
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
                      {folders.map((folder) => (
                        <SelectItem key={folder.id} value={folder.id.toString()}>
                          <div className="flex items-center gap-2">
                            {folder.depth > 0 && (
                              <div className="flex">
                                {Array.from({ length: folder.depth }).map((_, i) => (
                                  <div key={i} className="w-4 h-4 border-l border-gray-300 ml-2" />
                                ))}
                              </div>
                            )}
                            {folder.type === 'gallery' ? (
                              <Image className="w-4 h-4 text-blue-500" />
                            ) : (
                              <FolderIcon className="w-4 h-4 text-yellow-500" />
                            )}
                            <span className={folder.type === 'gallery' ? 'text-blue-600 font-medium' : ''}>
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

            {/* Upload Actions */}
            <div className="flex flex-col sm:flex-row gap-4 justify-end pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFiles([]);
                  setUploadProgress({});
                }}
                disabled={files.length === 0}
              >
                Clear
              </Button>
              <Button
                onClick={handleUpload}
                disabled={
                  !selectedEventId || 
                  files.length === 0 || 
                  uploadPhotosMutation.isPending
                }
                className="bg-[#F39C12] hover:bg-[#F39C12]/90"
              >
                <UploadIcon className="w-4 h-4 mr-2" />
                {uploadPhotosMutation.isPending ? "Uploading..." : "Upload Photos"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
