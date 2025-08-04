import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { UploadZone } from "@/components/upload-zone";
import { UploadPreviewSystem } from "@/components/upload-preview-system";
import { useResilientUploadHandler } from "@/components/resilient-upload-handler";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Upload as UploadIcon } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { HierarchicalFolderSelector } from "@/components/hierarchical-folder-selector";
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
  const [isFolderUploading, setIsFolderUploading] = useState(false);
  
  // New upload preview system state
  const [showUploadPreview, setShowUploadPreview] = useState(false);
  const [previewFolders, setPreviewFolders] = useState<Array<{
    folderName: string;
    files: File[];
    status: 'pending' | 'uploading' | 'completed' | 'failed' | 'partial';
    uploadedCount?: number;
    failedFiles?: Array<{ file: File; error: string }>;
  }>>([]);


  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Initialize resilient upload handler
  const resilientUploadHandler = useResilientUploadHandler({
    onProgress: (progress) => {
      // Update progress for current folder
      setUploadProgress(prev => ({
        ...prev,
        current: progress.uploaded / progress.total * 100
      }));
    },
    onFolderComplete: (result) => {
      setPreviewFolders(prev => prev.map(folder => 
        folder.folderName === result.folderName 
          ? {
              ...folder,
              status: result.failedUploads.length === 0 
                ? 'completed' 
                : result.successfulUploads.length > 0 
                  ? 'partial' 
                  : 'failed',
              uploadedCount: result.successfulUploads.length,
              failedFiles: result.failedUploads.map(f => ({ file: f.file, error: f.error || 'Unknown error' }))
            }
          : folder
      ));
    }
  });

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
    if (isAuthenticated === false) {
      setLocation('/auth');
    }
  }, [isAuthenticated, setLocation]);

  // Show loading while auth state is being determined
  if (isAuthenticated === undefined) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
          <p className="text-[#6C757D]">Loading...</p>
        </div>
      </div>
    );
  }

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

  const handleCreateFolder = async (name: string, parentId?: number) => {
    if (!name.trim() || !selectedEventId) return;

    createFolderMutation.mutate({
      name: name.trim(),
      eventId: parseInt(selectedEventId),
      parentFolderId: parentId || null,
      type: "gallery",
      isPublic: true,
      depth: parentId ? 1 : 0,
      path: "",
      sortOrder: 0
    });
  };

  const handleFilesSelected = (selectedFiles: File[]) => {
    setFiles(selectedFiles);
  };

  const handleFolderSelected = async (folderData: { folderName: string; files: File[] }) => {
    if (!selectedEventId) {
      toast({
        title: "Error", 
        description: "Please select an event first",
        variant: "destructive"
      });
      return;
    }

    // Prevent duplicate uploads
    if (isFolderUploading) {
      toast({
        title: "Upload in progress", 
        description: "Please wait for the current folder upload to complete",
        variant: "destructive"
      });
      return;
    }

    console.log('📂 Single folder preview initiated:', folderData);
    
    // Set up preview folders and show preview system
    setPreviewFolders([{
      folderName: folderData.folderName,
      files: folderData.files,
      status: 'pending'
    }]);
    setShowUploadPreview(true);
  };

  const handleMultipleFoldersSelected = async (folders: Array<{ folderName: string; files: File[] }>) => {
    if (!selectedEventId) {
      toast({
        title: "Error", 
        description: "Please select an event first",
        variant: "destructive"
      });
      return;
    }

    // Prevent duplicate uploads
    if (isFolderUploading) {
      toast({
        title: "Upload in progress", 
        description: "Please wait for the current folder upload to complete",
        variant: "destructive"
      });
      return;
    }

    console.log('📂 Multiple folders preview initiated:', folders);
    
    // Set up preview folders and show preview system
    setPreviewFolders(folders.map(folder => ({
      folderName: folder.folderName,
      files: folder.files,
      status: 'pending' as const
    })));
    setShowUploadPreview(true);
  };

  const handleApproveUpload = async (folders: typeof previewFolders) => {
    if (!selectedEventId) return;
    
    console.log(`🚀 Approve upload clicked! Event ID: ${selectedEventId}, Folders:`, folders);
    setIsFolderUploading(true);
    
    try {
      console.log(`🚀 Starting bulk gallery creation and upload for ${folders.length} folders...`);
      
      // Use the resilient upload handler to process multiple folders
      const folderData = folders.map(f => ({
        folderName: f.folderName,
        files: f.files
      }));

      console.log('📁 Prepared folder data:', folderData);
      console.log('🎯 About to call uploadMultipleFolders...');

      const results = await resilientUploadHandler.uploadMultipleFolders(
        folderData,
        parseInt(selectedEventId)
      );

      console.log('✅ Upload results:', results);

      // Refresh relevant data
      queryClient.invalidateQueries({ queryKey: [`/api/events/${selectedEventId}/folders`] });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${selectedEventId}/photos`] });

      toast({
        title: "Upload completed!",
        description: `${folders.length} ${folders.length === 1 ? 'gallery' : 'galleries'} created and uploaded`,
        variant: "success",
      });

      // Hide preview after successful upload
      setShowUploadPreview(false);
      setPreviewFolders([]);

    } catch (error) {
      console.error('Upload failed:', error);
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Unknown error occurred",
        variant: "destructive",
      });
    } finally {
      setIsFolderUploading(false);
    }
  };

  const handleRetryFailedFiles = async (folderId: string, files: File[]) => {
    const folder = previewFolders.find(f => f.folderName === folderId);
    if (!folder?.failedFiles) return;

    try {
      setPreviewFolders(prev => prev.map(f => 
        f.folderName === folderId 
          ? { ...f, status: 'uploading' }
          : f
      ));

      // Find the folder ID for retry (would need to be stored from original upload)
      // For now, we'll use the resilient handler to retry
      const results = await resilientUploadHandler.retryFailedFiles(files, 0); // Placeholder folder ID
      
      // Update folder with retry results
      const successCount = results.filter(r => r.success).length;
      const failedResults = results.filter(r => !r.success);
      
      setPreviewFolders(prev => prev.map(f => 
        f.folderName === folderId 
          ? { 
              ...f, 
              status: failedResults.length === 0 ? 'completed' : 'partial',
              uploadedCount: (f.uploadedCount || 0) + successCount,
              failedFiles: failedResults.map(r => ({ file: r.file, error: r.error || 'Unknown error' }))
            }
          : f
      ));

    } catch (error) {
      console.error('Retry failed:', error);
      toast({
        title: "Retry failed",
        description: error instanceof Error ? error.message : "Unknown error occurred",
        variant: "destructive",
      });
    }
  };

  const handleCancelUpload = () => {
    setShowUploadPreview(false);
    setPreviewFolders([]);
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

        {/* Upload Preview System */}
        {showUploadPreview && (
          <UploadPreviewSystem
            folders={previewFolders}
            onApproveUpload={handleApproveUpload}
            onRetryFailedFiles={handleRetryFailedFiles}
            onCancel={handleCancelUpload}
            isUploading={resilientUploadHandler.isUploading || isFolderUploading}
            className="mb-8"
          />
        )}

        {!showUploadPreview && (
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
                <HierarchicalFolderSelector
                  folders={folders}
                  selectedFolderId={selectedFolderId ? parseInt(selectedFolderId) : null}
                  onFolderSelect={(folderId) => setSelectedFolderId(folderId?.toString() || "")}
                  onCreateFolder={handleCreateFolder}
                  eventId={selectedEventId}
                  showCreateNew={true}
                />
              </div>
            )}

            {/* File Upload */}
            <div className="space-y-2">
              <Label>Select Photos</Label>
              <div className="relative">
                <UploadZone
                  onFilesSelected={handleFilesSelected}
                  selectedFiles={files}
                  uploadProgress={uploadProgress}
                  supportFolderUpload={true}
                  onFolderSelected={handleFolderSelected}
                  onMultipleFoldersSelected={handleMultipleFoldersSelected}
                  uploading={isFolderUploading}
                />
                
                {/* Folder Upload Loading Overlay */}
                {isFolderUploading && (
                  <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex items-center justify-center z-50 rounded-lg border-2 border-dashed border-[#F39C12]">
                    <div className="text-center p-8">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
                      <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">
                        Uploading Folder
                      </h3>
                      <p className="text-[#6C757D]">
                        Creating gallery and uploading images...
                      </p>
                      <p className="text-sm text-[#6C757D] mt-2">
                        Please wait, this may take a moment
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Upload Button */}
            {files.length > 0 && (
              <div className="flex justify-center">
                <Button
                  onClick={handleUpload}
                  disabled={isUploading || !selectedEventId}
                  className="bg-[#F39C12] hover:bg-[#F39C12]/90 text-white px-8 py-3 text-lg"
                >
                  {isUploading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Uploading {files.length} photos...
                    </>
                  ) : (
                    <>
                      <UploadIcon className="w-5 h-5 mr-2" />
                      Upload {files.length} Photos
                    </>
                  )}
                </Button>
              </div>
            )}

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
        )}
      </div>
    </div>
  );
}
