import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Card, CardContent } from '@/components/ui/card';
import { Upload, Folder, CheckCircle, XCircle } from 'lucide-react';

interface SimpleUploadZoneProps {
  eventId: number;
  onUploadComplete?: (result: any) => void;
}

export function SimpleUploadZone({ eventId, onUploadComplete }: SimpleUploadZoneProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState<any>(null);

  const uploadFolder = async (files: File[], folderName: string) => {
    console.log('🚀 Starting simple upload:', { folderName, fileCount: files.length, eventId });
    
    setIsUploading(true);
    setUploadProgress(0);
    setUploadResult(null);

    try {
      const formData = new FormData();
      formData.append('eventId', eventId.toString());
      formData.append('folderName', folderName);
      
      // Add all files
      files.forEach((file) => {
        formData.append('photos', file);
      });

      console.log('📤 Sending upload request...');
      
      const response = await fetch('/api/upload/folder', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });

      console.log('📥 Upload response:', response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Upload failed: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      console.log('✅ Upload successful:', result);
      
      setUploadResult(result);
      setUploadProgress(100);
      onUploadComplete?.(result);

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
    const pathParts = firstFile.webkitRelativePath?.split('/') || [];
    const folderName = pathParts.length > 1 ? pathParts[0] : `Upload_${Date.now()}`;

    console.log('📁 Detected folder name:', folderName, `(${acceptedFiles.length} files)`);
    
    await uploadFolder(acceptedFiles, folderName);
  }, [eventId]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: true,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.webp', '.heic', '.heif']
    }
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
            <input {...getInputProps()} webkitdirectory="" />
            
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
                    Maximum 15MB per photo • Up to 200 photos per folder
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