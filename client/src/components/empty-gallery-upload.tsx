import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Upload, Image, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

interface EmptyGalleryUploadProps {
  eventId: number;
  folderId: number;
  folderName?: string;
  defaultPrice?: number;
}

export function EmptyGalleryUpload({ 
  eventId, 
  folderId, 
  folderName = "this gallery",
  defaultPrice = 25
}: EmptyGalleryUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const totalFiles = acceptedFiles.length;
      let uploadedCount = 0;

      for (const file of acceptedFiles) {
        const formData = new FormData();
        formData.append("photos", file);
        formData.append("eventId", eventId.toString());
        formData.append("folderId", folderId.toString());
        formData.append("price", defaultPrice.toString());

        const response = await fetch(`/api/events/${eventId}/photos`, {
          method: "POST",
          body: formData,
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error(`Failed to upload ${file.name}`);
        }

        uploadedCount++;
        setUploadProgress(Math.round((uploadedCount / totalFiles) * 100));
      }

      toast({
        title: "Upload successful!",
        description: `${acceptedFiles.length} photo(s) uploaded to ${folderName}`,
        variant: "success",
      });

      // Refresh the photos
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/photos`] });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/photos`, folderId] });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders`] });
    } catch (error) {
      console.error("Upload error:", error);
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload photos",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  }, [eventId, folderId, folderName, defaultPrice, toast, queryClient]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.gif', '.webp', '.heic', '.heif']
    },
    disabled: isUploading,
    maxSize: 25 * 1024 * 1024, // 25MB
  });

  return (
    <div className="space-y-6">
      <div
        {...getRootProps()}
        className={`
          relative border-2 border-dashed rounded-xl p-12 text-center cursor-pointer
          transition-all duration-200 ease-in-out
          ${isDragActive 
            ? 'border-orange-500 bg-orange-50 scale-[1.02]' 
            : 'border-gray-300 hover:border-orange-400 hover:bg-orange-50/50'
          }
          ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}
        `}
      >
        <input {...getInputProps()} />
        
        {isUploading ? (
          <div className="space-y-4">
            <Loader2 className="w-12 h-12 text-orange-500 mx-auto animate-spin" />
            <p className="text-gray-700 font-medium">Uploading photos...</p>
            <Progress value={uploadProgress} className="max-w-xs mx-auto" />
            <p className="text-sm text-gray-500">{uploadProgress}% complete</p>
          </div>
        ) : isDragActive ? (
          <div className="space-y-4">
            <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto">
              <Upload className="w-10 h-10 text-orange-600" />
            </div>
            <p className="text-lg font-semibold text-orange-600">Drop your photos here!</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto">
              <Image className="w-10 h-10 text-gray-400" />
            </div>
            <div>
              <p className="text-lg font-semibold text-gray-700 mb-2">
                Drag & drop photos here
              </p>
              <p className="text-sm text-gray-500 mb-4">
                or click to browse your files
              </p>
              <Button variant="outline" className="border-orange-500 text-orange-500 hover:bg-orange-50">
                <Upload className="w-4 h-4 mr-2" />
                Select Photos
              </Button>
            </div>
            <p className="text-xs text-gray-400">
              Supported formats: JPEG, PNG, GIF, WebP, HEIC • Max size: 25MB
            </p>
          </div>
        )}
      </div>
      
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          <span className="font-medium">Quick tip:</span> Photos uploaded here will be priced at R{defaultPrice.toFixed(2)} each. 
          You can update individual photo prices later if needed.
        </p>
      </div>
    </div>
  );
}