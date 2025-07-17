import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Upload, X, Plus, Loader2, ImageIcon } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { formatFileSize } from "@/lib/utils";
import type { Event, Folder, InsertPhoto, InsertFolder } from "@shared/schema";

export default function PhotoUpload() {
  const { eventId } = useParams<{ eventId: string }>();
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [uploading, setUploading] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<number | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [customPrice, setCustomPrice] = useState("");

  // Fetch event details
  const { data: event, isLoading: eventLoading } = useQuery<Event>({
    queryKey: [`/api/events/${eventId}`],
    enabled: !!eventId
  });

  // Fetch folders for this event
  const { data: folders = [], isLoading: foldersLoading } = useQuery<Folder[]>({
    queryKey: [`/api/events/${eventId}/folders`],
    enabled: !!eventId
  });

  // Create folder mutation
  const createFolderMutation = useMutation({
    mutationFn: async (folderData: InsertFolder) => {
      const response = await fetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(folderData),
        credentials: 'include'
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create folder');
      }
      
      return response.json();
    },
    onSuccess: (newFolder) => {
      toast({
        title: "Folder Created",
        description: `${newFolder.name} has been created successfully!`,
        variant: "success"
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
      setSelectedFolder(newFolder.id);
      setNewFolderName("");
      setShowNewFolder(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create folder. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Upload photos mutation
  const uploadPhotosMutation = useMutation({
    mutationFn: async (photoData: { file: File; metadata: any }) => {
      const formData = new FormData();
      formData.append('photo', photoData.file);
      formData.append('metadata', JSON.stringify(photoData.metadata));
      
      const response = await fetch('/api/photos/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to upload photo');
      }
      
      return response.json();
    }
  });

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[#6C757D] mb-4">Please sign in to upload photos.</p>
            <Button asChild className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90">
              <Link href="/auth">Sign In</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (eventLoading || foldersLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Event Not Found</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[#6C757D] mb-4">The event you're looking for doesn't exist.</p>
            <Button asChild className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90">
              <Link href="/dashboard">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter(file => {
      const isValidType = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type);
      const isValidSize = file.size <= 25 * 1024 * 1024; // 25MB
      
      if (!isValidType) {
        toast({
          title: "Invalid File Type",
          description: `${file.name} is not a supported image format.`,
          variant: "destructive"
        });
        return false;
      }
      
      if (!isValidSize) {
        toast({
          title: "File Too Large",
          description: `${file.name} exceeds the 25MB limit.`,
          variant: "destructive"
        });
        return false;
      }
      
      return true;
    });
    
    setSelectedFiles(prev => [...prev, ...validFiles]);
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim() || !eventId) return;
    
    await createFolderMutation.mutateAsync({
      name: newFolderName.trim(),
      eventId: parseInt(eventId),
      parentFolderId: null,
      type: "folder",
      isPublic: true,
      depth: 0,
      path: "",
      sortOrder: 0
    });
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) {
      toast({
        title: "No Files Selected",
        description: "Please select at least one photo to upload.",
        variant: "destructive"
      });
      return;
    }

    if (!selectedFolder) {
      toast({
        title: "No Folder Selected",
        description: "Please select a folder for your photos.",
        variant: "destructive"
      });
      return;
    }

    setUploading(true);
    
    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        setUploadProgress(prev => ({ ...prev, [file.name]: 0 }));
        
        const metadata = {
          eventId: parseInt(eventId!),
          folderId: selectedFolder,
          title: file.name.replace(/\.[^/.]+$/, ""), // Remove extension
          price: customPrice || event.defaultPhotoPrice || "25.00", // Use custom price if set, otherwise event default
          tags: [],
          uploaderId: user?.id
        };

        await uploadPhotosMutation.mutateAsync({ file, metadata });
        setUploadProgress(prev => ({ ...prev, [file.name]: 100 }));
      }

      toast({
        title: "Upload Complete",
        description: `Successfully uploaded ${selectedFiles.length} photos!`,
        variant: "success"
      });

      // Reset form
      setSelectedFiles([]);
      setUploadProgress({});
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/photos`] });
      
    } catch (error) {
      toast({
        title: "Upload Failed",
        description: "Some photos failed to upload. Please try again.",
        variant: "destructive"
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center mb-8">
          <Button asChild variant="ghost" className="mr-4">
            <Link href={`/events/${eventId}`}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Event
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-[#2C3E50]">Upload Photos</h1>
            <p className="text-[#6C757D] mt-1">Add photos to {event.name}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Folder Selection */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Select Folder</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {folders.map((folder: Folder) => (
                    <Button
                      key={folder.id}
                      variant={selectedFolder === folder.id ? "default" : "outline"}
                      className="w-full justify-start"
                      onClick={() => setSelectedFolder(folder.id)}
                    >
                      {folder.name}
                    </Button>
                  ))}
                  
                  {!showNewFolder ? (
                    <Button
                      variant="ghost"
                      className="w-full justify-start text-[#F39C12]"
                      onClick={() => setShowNewFolder(true)}
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Create New Folder
                    </Button>
                  ) : (
                    <div className="space-y-2">
                      <Input
                        placeholder="Folder name"
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={handleCreateFolder}
                          disabled={createFolderMutation.isPending || !newFolderName.trim()}
                          className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                        >
                          {createFolderMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Create
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setShowNewFolder(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* File Upload */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Upload Photos</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {/* File Input */}
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      onChange={handleFileSelect}
                      className="hidden"
                      id="photo-upload"
                    />
                    <label htmlFor="photo-upload" className="cursor-pointer">
                      <ImageIcon className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                      <p className="text-lg font-medium mb-2">Upload your photos</p>
                      <p className="text-sm text-gray-500 mb-4">
                        Drag and drop or click to select (JPEG, PNG, WebP, max 25MB each)
                      </p>
                      <Button className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                        <Upload className="w-4 h-4 mr-2" />
                        Select Photos
                      </Button>
                    </label>
                  </div>

                  {/* Selected Files */}
                  {selectedFiles.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-medium">Selected Photos ({selectedFiles.length})</h3>
                      <div className="max-h-48 overflow-y-auto space-y-1">
                        {selectedFiles.map((file, index) => (
                          <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                            <div>
                              <span className="text-sm font-medium">{file.name}</span>
                              <span className="text-xs text-gray-500 ml-2">
                                {formatFileSize(file.size)}
                              </span>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => removeFile(index)}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Upload Progress */}
                  {Object.keys(uploadProgress).length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-medium">Upload Progress</h3>
                      {Object.entries(uploadProgress).map(([filename, progress]) => (
                        <div key={filename} className="space-y-1">
                          <div className="flex justify-between text-sm">
                            <span>{filename}</span>
                            <span>{progress}%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-[#F39C12] h-2 rounded-full transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Price Override */}
                  <div className="space-y-2">
                    <Label htmlFor="customPrice">Photo Price (Optional)</Label>
                    <Input
                      id="customPrice"
                      type="number"
                      step="0.01"
                      min="0"
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      placeholder={`Default: R${event.defaultPhotoPrice || "25.00"}`}
                    />
                    <p className="text-sm text-[#6C757D]">
                      Leave empty to use event default price (R{event.defaultPhotoPrice || "25.00"}). 
                      Set a custom price to override the default for all uploaded photos.
                    </p>
                  </div>

                  {/* Upload Button */}
                  <Button
                    onClick={handleUpload}
                    disabled={uploading || selectedFiles.length === 0 || !selectedFolder}
                    className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90"
                  >
                    {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Upload {selectedFiles.length} Photo{selectedFiles.length !== 1 ? 's' : ''}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}