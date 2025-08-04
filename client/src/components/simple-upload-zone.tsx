import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Card, CardContent } from '@/components/ui/card';
import { Upload, Folder, CheckCircle, XCircle } from 'lucide-react';

interface SimpleUploadZoneProps {
  eventId: number;
  parentFolderId?: number;
  onUploadComplete?: (result: any) => void;
}

export function SimpleUploadZone({ eventId, parentFolderId, onUploadComplete }: SimpleUploadZoneProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState<any>(null);

  const uploadFolder = async (files: File[], folderName: string) => {
    console.log('🚀 Starting smart upload:', { folderName, fileCount: files.length, eventId });
    
    setIsUploading(true);
    setUploadProgress(0);
    setUploadResult(null);

    // Calculate total size to determine upload strategy
    const totalSize = files.reduce((sum, file) => sum + file.size, 0);
    const sizeMB = totalSize / (1024 * 1024);
    // Always use chunked upload for folders > 30MB to avoid infrastructure limits
    const useChunkedUpload = sizeMB > 30 || files.length > 15;
    
    console.log(`📊 Upload strategy: ${useChunkedUpload ? 'CHUNKED' : 'SIMPLE'} (${sizeMB.toFixed(1)}MB, ${files.length} files)`);

    try {
      if (useChunkedUpload) {
        await uploadFolderInChunks(files, folderName);
      } else {
        await uploadFolderSimple(files, folderName);
      }
    } catch (error) {
      console.error('❌ Upload failed:', error);
      setUploadResult({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    } finally {
      setIsUploading(false);
    }
  };

  const uploadFolderSimple = async (files: File[], folderName: string) => {
    const formData = new FormData();
    formData.append('eventId', eventId.toString());
    formData.append('folderName', folderName);
    if (parentFolderId) {
      formData.append('parentFolderId', parentFolderId.toString());
    }
    
    // Add all files
    files.forEach((file) => {
      formData.append('photos', file);
    });

    console.log('📤 Sending simple upload request...');
    
    const response = await fetch('/api/upload/folder', {
      method: 'POST',
      body: formData,
      credentials: 'include'
    });

    console.log('📥 Simple upload response:', response.status, response.statusText);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Upload failed: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    console.log('✅ Simple upload successful:', result);
    
    setUploadResult(result);
    setUploadProgress(100);
    onUploadComplete?.(result);
  };

  const uploadFolderInChunks = async (files: File[], folderName: string) => {
    const CHUNK_SIZE = 10; // Smaller chunks for Replit infrastructure
    const chunks = [];
    
    // Split files into chunks
    for (let i = 0; i < files.length; i += CHUNK_SIZE) {
      chunks.push(files.slice(i, i + CHUNK_SIZE));
    }
    
    console.log(`🔄 Chunked upload: ${chunks.length} chunks of ${CHUNK_SIZE} files each`);
    
    let folderId: number | null = null;
    let totalSuccessful = 0;
    let totalFailed = 0;
    
    for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
      const chunk = chunks[chunkIndex];
      console.log(`📦 Uploading chunk ${chunkIndex + 1}/${chunks.length} (${chunk.length} files)`);
      
      const formData = new FormData();
      formData.append('eventId', eventId.toString());
      formData.append('folderName', folderName);
      formData.append('chunkIndex', chunkIndex.toString());
      formData.append('totalChunks', chunks.length.toString());
      if (folderId) {
        formData.append('folderId', folderId.toString());
      }
      if (parentFolderId) {
        formData.append('parentFolderId', parentFolderId.toString());
      }
      
      // Add chunk files
      chunk.forEach((file) => {
        formData.append('photos', file);
      });

      const response = await fetch('/api/upload/chunk', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Chunk ${chunkIndex + 1} failed: ${response.status} - ${errorText}`);
      }

      const chunkResult = await response.json();
      console.log(`✅ Chunk ${chunkIndex + 1} complete:`, chunkResult.summary);
      
      // Store folder ID from first chunk
      if (chunkIndex === 0) {
        folderId = chunkResult.folder.id;
      }
      
      totalSuccessful += chunkResult.summary.successful;
      totalFailed += chunkResult.summary.failed;
      
      // Update progress
      const progress = ((chunkIndex + 1) / chunks.length) * 100;
      setUploadProgress(progress);
    }
    
    console.log('🎉 Chunked upload complete:', { totalSuccessful, totalFailed });
    
    setUploadResult({
      success: true,
      folder: { id: folderId, name: folderName },
      summary: {
        total: files.length,
        successful: totalSuccessful,
        failed: totalFailed
      }
    });
    
    setUploadProgress(100);
    onUploadComplete?.({
      folder: { id: folderId, name: folderName },
      summary: { successful: totalSuccessful, failed: totalFailed }
    });
  };

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) {
      console.log('No files accepted');
      return;
    }

    // Validate file sizes (15MB limit per file)
    const oversizedFiles = acceptedFiles.filter(file => file.size > 15 * 1024 * 1024);
    if (oversizedFiles.length > 0) {
      console.error('❌ Files too large:', oversizedFiles.map(f => f.name));
      setUploadResult({
        success: false,
        error: `${oversizedFiles.length} files exceed 15MB limit: ${oversizedFiles.map(f => f.name).join(', ')}`
      });
      return;
    }

    // Get folder name from first file's path or use timestamp
    const firstFile = acceptedFiles[0];
    console.log('🔍 File path debug:', {
      fileName: firstFile.name,
      webkitRelativePath: firstFile.webkitRelativePath,
      hasPath: !!firstFile.webkitRelativePath
    });
    
    const pathParts = firstFile.webkitRelativePath?.split('/') || [];
    const folderName = pathParts.length > 1 ? pathParts[0] : `Upload_${Date.now()}`;

    console.log('📁 Detected folder name:', folderName, `(${acceptedFiles.length} files)`, 'pathParts:', pathParts);
    
    await uploadFolder(acceptedFiles, folderName);
  }, [eventId]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: true,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.webp', '.heic', '.heif']
    },
    // Force folder selection by making it clear this is for folders
    noClick: false,
    noDrag: false
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-6">
          <div
            {...getRootProps()}
            className={`
              border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all
              ${isDragActive ? 'border-primary bg-primary/5' : 'border-gray-300 hover:border-primary/50'}
              ${isUploading ? 'pointer-events-none opacity-50' : ''}
            `}
          >
            <input {...getInputProps()} {...({webkitdirectory: "", directory: ""} as any)} multiple />
            
            <div className="flex flex-col items-center space-y-4">
              {isUploading ? (
                <Upload className="h-12 w-12 text-primary animate-bounce" />
              ) : (
                <Folder className="h-12 w-12 text-gray-400" />
              )}
              
              <div className="space-y-2">
                <h3 className="text-lg font-semibold">
                  {isUploading ? 'Uploading...' : 'Drop Folder Here'}
                </h3>
                <p className="text-sm text-gray-600">
                  {isUploading 
                    ? 'Please wait while we upload your photos...' 
                    : 'Click to select a folder or drag and drop it here'
                  }
                </p>
                {!isUploading && (
                  <p className="text-xs text-gray-500">
                    Maximum 15MB per photo • No limit on folder size
                  </p>
                )}
                {parentFolderId && !isUploading && (
                  <p className="text-xs text-blue-600 font-medium">
                    Will upload to selected parent folder (ID: {parentFolderId})
                  </p>
                )}
              </div>

              {!isUploading && (
                <Button variant="outline">
                  Choose Folder
                </Button>
              )}
            </div>
          </div>

          {isUploading && (
            <div className="mt-4 space-y-2">
              <Progress value={uploadProgress} className="w-full" />
              <p className="text-sm text-center text-gray-600">
                Uploading photos to gallery...
              </p>
            </div>
          )}

          {uploadResult && (
            <div className="mt-4 p-4 rounded-lg border">
              {uploadResult.success ? (
                <div className="flex items-center space-x-2 text-green-600">
                  <CheckCircle className="h-5 w-5" />
                  <div>
                    <p className="font-semibold">Upload Successful!</p>
                    <p className="text-sm">
                      {uploadResult.summary?.successful || 0} photos uploaded to "{uploadResult.folder?.name}"
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center space-x-2 text-red-600">
                  <XCircle className="h-5 w-5" />
                  <div>
                    <p className="font-semibold">Upload Failed</p>
                    <p className="text-sm">{uploadResult.error}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}