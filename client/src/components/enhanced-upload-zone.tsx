import React, { useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { CloudUpload, X, FileImage, AlertCircle, CheckCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatFileSize } from "@/lib/utils";

interface FileWithPreview extends File {
  id: string;
  preview?: string;
  status?: 'pending' | 'uploading' | 'completed' | 'error';
  error?: string;
}

interface EnhancedUploadZoneProps {
  files: FileWithPreview[];
  onFilesChange: (files: FileWithPreview[]) => void;
  uploadProgress: Record<string, number>;
  maxFileSize?: number;
  maxFiles?: number;
  disabled?: boolean;
  className?: string;
}

export function EnhancedUploadZone({
  files,
  onFilesChange,
  uploadProgress,
  maxFileSize = 25 * 1024 * 1024, // 25MB
  maxFiles = 50,
  disabled = false,
  className
}: EnhancedUploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [dragCount, setDragCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = useCallback((file: File): { valid: boolean; error?: string } => {
    const validMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
    const validExtensions = /\.(jpe?g|png|webp|heic?|heif)$/i;
    
    if (!validMimeTypes.includes(file.type) && !validExtensions.test(file.name)) {
      return { valid: false, error: 'Unsupported file format' };
    }
    
    if (file.size > maxFileSize) {
      return { valid: false, error: `File too large (max ${formatFileSize(maxFileSize)})` };
    }
    
    return { valid: true };
  }, [maxFileSize]);

  const createFilePreview = useCallback((file: File): Promise<FileWithPreview> => {
    return new Promise((resolve) => {
      const fileWithPreview: FileWithPreview = {
        ...file,
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        status: 'pending'
      };

      // Create preview for images
      if (file.type.startsWith('image/') && !file.type.includes('heic') && !file.type.includes('heif')) {
        const reader = new FileReader();
        reader.onload = (e) => {
          fileWithPreview.preview = e.target?.result as string;
          resolve(fileWithPreview);
        };
        reader.onerror = () => resolve(fileWithPreview);
        reader.readAsDataURL(file);
      } else {
        resolve(fileWithPreview);
      }
    });
  }, []);

  const processFiles = useCallback(async (fileList: FileList) => {
    if (disabled) return;

    const newFiles: FileWithPreview[] = [];
    const errors: string[] = [];

    // Check total file limit
    if (files.length + fileList.length > maxFiles) {
      errors.push(`Maximum ${maxFiles} files allowed`);
      return;
    }

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const validation = validateFile(file);
      
      if (validation.valid) {
        const fileWithPreview = await createFilePreview(file);
        newFiles.push(fileWithPreview);
      } else {
        errors.push(`${file.name}: ${validation.error}`);
      }
    }

    if (newFiles.length > 0) {
      onFilesChange([...files, ...newFiles]);
    }

    // Show errors if any
    if (errors.length > 0) {
      console.warn('File validation errors:', errors);
    }
  }, [files, onFilesChange, validateFile, createFilePreview, maxFiles, disabled]);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragCount(prev => prev + 1);
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragOver(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragCount(prev => {
      const newCount = prev - 1;
      if (newCount === 0) {
        setIsDragOver(false);
      }
      return newCount;
    });
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    setDragCount(0);

    if (disabled) return;

    const droppedFiles = e.dataTransfer.files;
    if (droppedFiles.length > 0) {
      await processFiles(droppedFiles);
    }
  }, [processFiles, disabled]);

  const handleFileInput = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processFiles(e.target.files);
      // Reset input value to allow selecting the same files again
      e.target.value = '';
    }
  }, [processFiles]);

  const removeFile = useCallback((fileId: string) => {
    onFilesChange(files.filter(file => file.id !== fileId));
  }, [files, onFilesChange]);

  const handleBrowseClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return (
    <div className={cn("space-y-4", className)}>
      {/* Drop Zone */}
      <div
        className={cn(
          "relative border-2 border-dashed rounded-lg p-8 text-center transition-all duration-200",
          isDragOver 
            ? "border-[#F39C12] bg-[#F39C12]/5 scale-[1.02]" 
            : "border-gray-300 hover:border-gray-400",
          disabled && "opacity-50 cursor-not-allowed"
        )}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/jpg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
          onChange={handleFileInput}
          className="sr-only"
          disabled={disabled}
        />
        
        <div className="space-y-4">
          <div className={cn(
            "mx-auto transition-all duration-200",
            isDragOver ? "scale-110 text-[#F39C12]" : "text-gray-400"
          )}>
            <CloudUpload className="w-16 h-16 mx-auto" />
          </div>
          
          <div>
            <h3 className="text-lg font-semibold mb-2">
              {isDragOver ? "Drop your photos here" : "Upload your photos"}
            </h3>
            <p className="text-sm text-gray-500 mb-4">
              Drag and drop or click to select<br />
              JPEG, PNG, WebP, HEIC, HEIF • Max {formatFileSize(maxFileSize)} each • Up to {maxFiles} files
            </p>
            <Button
              type="button"
              onClick={handleBrowseClick}
              disabled={disabled}
              className="bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              <FileImage className="w-4 h-4 mr-2" />
              Browse Files
            </Button>
          </div>
        </div>

        {isDragOver && (
          <div className="absolute inset-0 bg-[#F39C12]/10 rounded-lg flex items-center justify-center">
            <div className="text-[#F39C12] font-semibold">
              Drop files to upload
            </div>
          </div>
        )}
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-medium">Selected Files ({files.length})</h4>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onFilesChange([])}
              disabled={disabled}
            >
              Clear All
            </Button>
          </div>
          
          <div className="max-h-64 overflow-y-auto space-y-2">
            {files.map((file) => (
              <div key={file.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                {/* Preview */}
                <div className="flex-shrink-0 w-12 h-12 bg-gray-200 rounded overflow-hidden">
                  {file.preview ? (
                    <img 
                      src={file.preview} 
                      alt={file.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <FileImage className="w-6 h-6 text-gray-400" />
                    </div>
                  )}
                </div>

                {/* File Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-medium truncate">{file.name}</p>
                    {file.status === 'completed' && (
                      <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                    )}
                    {file.status === 'error' && (
                      <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                    )}
                    {file.status === 'uploading' && (
                      <Loader2 className="w-4 h-4 animate-spin text-[#F39C12] flex-shrink-0" />
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <span>{formatFileSize(file.size)}</span>
                    {file.error && (
                      <Badge variant="destructive" className="text-xs">
                        {file.error}
                      </Badge>
                    )}
                  </div>

                  {/* Progress Bar */}
                  {file.status === 'uploading' && uploadProgress[file.name] !== undefined && (
                    <div className="mt-2">
                      <Progress value={uploadProgress[file.name]} className="h-1" />
                      <div className="flex justify-between text-xs text-gray-500 mt-1">
                        <span>Uploading...</span>
                        <span>{uploadProgress[file.name]}%</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Remove Button */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeFile(file.id)}
                  disabled={disabled || file.status === 'uploading'}
                  className="flex-shrink-0 text-gray-500 hover:text-red-600"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}