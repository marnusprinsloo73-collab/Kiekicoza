import { useState, useCallback } from "react";
import { apiRequest } from "@/lib/queryClient";

interface UploadResult {
  success: boolean;
  file: File;
  photoId?: number;
  error?: string;
  retryCount?: number;
}

interface FolderUploadResult {
  folderName: string;
  totalFiles: number;
  successfulUploads: UploadResult[];
  failedUploads: UploadResult[];
  folderId?: number;
  galleryId?: number;
}

interface ResilientUploadHandlerProps {
  onProgress?: (progress: { uploaded: number; total: number; currentFile?: string }) => void;
  onFolderComplete?: (result: FolderUploadResult) => void;
  maxRetries?: number;
  retryDelay?: number;
}

export function useResilientUploadHandler({
  onProgress,
  onFolderComplete,
  maxRetries = 3,
  retryDelay = 1000
}: ResilientUploadHandlerProps = {}) {
  const [isUploading, setIsUploading] = useState(false);
  const [currentUpload, setCurrentUpload] = useState<{
    folderName: string;
    uploaded: number;
    total: number;
    currentFile?: string;
  } | null>(null);

  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const uploadSingleFile = async (
    file: File, 
    folderId: number, 
    retryCount: number = 0
  ): Promise<UploadResult> => {
    console.log(`📷 Starting upload for file: ${file.name}`, {
      fileName: file.name,
      fileSize: file.size,
      folderId,
      retryCount
    });
    
    try {
      const formData = new FormData();
      formData.append('photos', file);
      formData.append('folderId', folderId.toString());

      console.log(`📷 Sending upload request for ${file.name} to folder ${folderId}`);
      const response = await fetch(`/api/folders/${folderId}/photos`, {
        method: 'POST',
        body: formData,
      });

      console.log(`📷 Upload response for ${file.name}:`, {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`❌ Upload failed for ${file.name}:`, {
          status: response.status,
          statusText: response.statusText,
          errorText
        });
        throw new Error(`Upload failed: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const result = await response.json();
      console.log(`✅ Upload successful for ${file.name}:`, result);
      
      return {
        success: true,
        file,
        photoId: result.photos?.[0]?.id,
        retryCount
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      if (retryCount < maxRetries) {
        // Add exponential backoff
        const delayMs = retryDelay * Math.pow(2, retryCount);
        await delay(delayMs);
        
        return uploadSingleFile(file, folderId, retryCount + 1);
      }

      return {
        success: false,
        file,
        error: errorMessage,
        retryCount
      };
    }
  };

  const uploadFolder = useCallback(async (
    folderName: string,
    files: File[],
    eventId: number
  ): Promise<FolderUploadResult> => {
    console.log(`🚀 Starting uploadFolder: ${folderName} with ${files.length} files for event ${eventId}`);
    
    if (files.length === 0) {
      throw new Error('No files to upload');
    }

    setCurrentUpload({
      folderName,
      uploaded: 0,
      total: files.length
    });

    try {
      // Create folder first
      console.log(`📁 Creating gallery: ${folderName} for event ${eventId}`);
      
      const requestData = {
        name: folderName,
        eventId: eventId,
        parentFolderId: null,
        type: "gallery",
        isPublic: true,
        depth: 0,
        path: "",
        sortOrder: 0
      };
      
      console.log(`📁 Sending folder creation request:`, {
        url: '/api/folders',
        method: 'POST',
        data: requestData,
        credentials: 'include'
      });
      
      const folderResponse = await fetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(requestData)
      });

      console.log(`📁 Gallery creation response:`, {
        status: folderResponse.status,
        statusText: folderResponse.statusText,
        headers: Object.fromEntries(folderResponse.headers.entries()),
        url: folderResponse.url
      });
      
      if (!folderResponse.ok) {
        const errorText = await folderResponse.text();
        console.error(`❌ Failed to create gallery:`, {
          status: folderResponse.status,
          statusText: folderResponse.statusText,
          errorText,
          requestData
        });
        throw new Error(`Failed to create folder: ${folderResponse.status} ${folderResponse.statusText} - ${errorText}`);
      }

      const folderData = await folderResponse.json();
      const folderId = folderData.id;
      console.log(`✅ Gallery created successfully!`, {
        folderId,
        folderName: folderData.name,
        eventId: folderData.eventId
      });

      const results: UploadResult[] = [];
      let uploadedCount = 0;

      // Upload files one by one for better error handling
      for (const file of files) {
        setCurrentUpload(prev => prev ? {
          ...prev,
          currentFile: file.name,
          uploaded: uploadedCount
        } : null);

        onProgress?.({
          uploaded: uploadedCount,
          total: files.length,
          currentFile: file.name
        });

        const result = await uploadSingleFile(file, folderId);
        results.push(result);
        
        if (result.success) {
          uploadedCount++;
        }

        setCurrentUpload(prev => prev ? {
          ...prev,
          uploaded: uploadedCount
        } : null);

        onProgress?.({
          uploaded: uploadedCount,
          total: files.length,
          currentFile: result.success ? undefined : file.name
        });
      }

      const successfulUploads = results.filter(r => r.success);
      const failedUploads = results.filter(r => !r.success);

      const folderResult: FolderUploadResult = {
        folderName,
        totalFiles: files.length,
        successfulUploads,
        failedUploads,
        folderId,
        galleryId: folderId
      };

      onFolderComplete?.(folderResult);
      return folderResult;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      const folderResult: FolderUploadResult = {
        folderName,
        totalFiles: files.length,
        successfulUploads: [],
        failedUploads: files.map(file => ({
          success: false,
          file,
          error: errorMessage,
          retryCount: 0
        }))
      };

      onFolderComplete?.(folderResult);
      return folderResult;
    }
  }, [maxRetries, retryDelay, onProgress, onFolderComplete]);

  const uploadMultipleFolders = useCallback(async (
    folders: Array<{ folderName: string; files: File[] }>,
    eventId: number
  ): Promise<FolderUploadResult[]> => {
    console.log('🎯 uploadMultipleFolders called with:', { foldersCount: folders.length, eventId });
    setIsUploading(true);
    const results: FolderUploadResult[] = [];

    try {
      for (let i = 0; i < folders.length; i++) {
        const folder = folders[i];
        console.log(`📁 Processing folder ${i + 1}/${folders.length}: ${folder.folderName} (${folder.files.length} files)`);
        
        const result = await uploadFolder(folder.folderName, folder.files, eventId);
        console.log(`✅ Folder ${folder.folderName} upload completed:`, result);
        results.push(result);
      }

      console.log('🎉 All folders processed successfully:', results);
      return results;
    } catch (error) {
      console.error('❌ Error in uploadMultipleFolders:', error);
      throw error;
    } finally {
      setIsUploading(false);
      setCurrentUpload(null);
      console.log('🏁 uploadMultipleFolders cleanup completed');
    }
  }, [uploadFolder]);

  const retryFailedFiles = useCallback(async (
    files: File[],
    folderId: number
  ): Promise<UploadResult[]> => {
    const results: UploadResult[] = [];

    for (const file of files) {
      onProgress?.({
        uploaded: results.filter(r => r.success).length,
        total: files.length,
        currentFile: file.name
      });

      const result = await uploadSingleFile(file, folderId);
      results.push(result);
    }

    return results;
  }, [onProgress]);

  return {
    uploadFolder,
    uploadMultipleFolders,
    retryFailedFiles,
    isUploading,
    currentUpload
  };
}