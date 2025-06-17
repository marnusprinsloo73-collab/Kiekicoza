import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CloudUpload, X, FileImage, Camera, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface UploadZoneProps {
  onFilesSelected: (files: File[]) => void;
  selectedFiles: File[];
  uploadProgress: Record<string, number>;
  maxFiles?: number;
  maxSizePerFile?: number; // in bytes
  acceptedFileTypes?: string[];
}

export function UploadZone({
  onFilesSelected,
  selectedFiles,
  uploadProgress,
  maxFiles = 50,
  maxSizePerFile = 25 * 1024 * 1024, // 25MB
  acceptedFileTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif'],
}: UploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState<string>("");

  const validateFiles = (files: File[]) => {
    const errors: string[] = [];

    if (files.length + selectedFiles.length > maxFiles) {
      errors.push(`Maximum ${maxFiles} files allowed`);
    }

    files.forEach((file) => {
      // Enhanced file type validation for mobile uploads
      const isValidImageType = acceptedFileTypes.includes(file.type) || 
                              file.type.startsWith('image/') ||
                              file.name.toLowerCase().endsWith('.heic') ||
                              file.name.toLowerCase().endsWith('.heif');
      
      if (!isValidImageType) {
        errors.push(`${file.name}: Unsupported file type (${file.type})`);
      }
      if (file.size > maxSizePerFile) {
        errors.push(`${file.name}: File too large (max ${Math.round(maxSizePerFile / 1024 / 1024)}MB)`);
      }
    });

    return errors;
  };

  const handleFilesChange = useCallback((files: File[]) => {
    setError("");
    const validationErrors = validateFiles(files);
    
    if (validationErrors.length > 0) {
      setError(validationErrors.join(', '));
      return;
    }

    const validFiles = files.filter(file => {
      const isValidImageType = acceptedFileTypes.includes(file.type) || 
                              file.type.startsWith('image/') ||
                              file.name.toLowerCase().endsWith('.heic') ||
                              file.name.toLowerCase().endsWith('.heif');
      return isValidImageType && file.size <= maxSizePerFile;
    });

    if (validFiles.length > 0) {
      onFilesSelected([...selectedFiles, ...validFiles]);
    }
  }, [selectedFiles, onFilesSelected, acceptedFileTypes, maxSizePerFile]);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    handleFilesChange(files);
  }, [handleFilesChange]);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    handleFilesChange(files);
    // Reset input
    e.target.value = '';
  }, [handleFilesChange]);

  const removeFile = (index: number) => {
    const newFiles = selectedFiles.filter((_, i) => i !== index);
    onFilesSelected(newFiles);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-4">
      {/* Upload Zone */}
      <div
        className={cn(
          "upload-zone bg-white border-2 border-dashed rounded-lg p-6 md:p-12 text-center transition-colors cursor-pointer",
          isDragOver ? "border-[#2C3E50] bg-[#F8F9FA]" : "border-[#F39C12]",
          error && "border-red-300 bg-red-50"
        )}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={() => document.getElementById('file-input')?.click()}
      >
        <input
          type="file"
          id="file-input"
          multiple
          accept="image/*,.heic,.heif"
          onChange={handleFileInputChange}
          className="hidden"
          key="file-input"
        />
        <input
          type="file"
          id="camera-input"
          multiple
          accept="image/*,.heic,.heif"
          capture="environment"
          onChange={handleFileInputChange}
          className="hidden"
          key="camera-input"
        />
        
        <div className="max-w-sm mx-auto">
          <CloudUpload className="w-12 h-12 md:w-16 md:h-16 text-[#F39C12] mx-auto mb-4" />
          <h3 className="text-lg md:text-xl font-semibold text-[#2C3E50] mb-2">
            Upload your photos
          </h3>
          <p className="text-sm md:text-base text-[#6C757D] mb-4">
            Select photos from your device
          </p>
          
          {/* Mobile-optimized buttons */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              type="button"
              className="bg-[#F39C12] hover:bg-[#F39C12]/90 flex items-center gap-2"
              onClick={(e) => {
                e.stopPropagation();
                const input = document.getElementById('file-input') as HTMLInputElement;
                if (input) {
                  input.click();
                }
              }}
            >
              <ImageIcon className="w-4 h-4" />
              Gallery
            </Button>
            <Button
              type="button"
              variant="outline"
              className="border-[#F39C12] text-[#F39C12] hover:bg-[#F39C12] hover:text-white flex items-center gap-2"
              onClick={(e) => {
                e.stopPropagation();
                console.log('Camera button clicked');
                const input = document.getElementById('camera-input') as HTMLInputElement;
                if (input) {
                  input.click();
                } else {
                  console.error('Camera input not found');
                }
              }}
            >
              <Camera className="w-4 h-4" />
              Camera
            </Button>
          </div>
          
          <p className="text-xs text-[#6C757D] mt-3">
            Supports JPEG, PNG, WebP, HEIC (iPhone) up to {Math.round(maxSizePerFile / 1024 / 1024)}MB each
          </p>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
          <p className="text-red-800 text-sm">{error}</p>
        </div>
      )}

      {/* Selected Files */}
      {selectedFiles.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-medium text-[#2C3E50]">
            Selected Files ({selectedFiles.length})
          </h4>
          
          {/* Mobile-optimized grid view */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto">
            {selectedFiles.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center gap-3 p-3 bg-white rounded-lg border relative"
              >
                <div className="w-12 h-12 bg-[#F8F9FA] rounded-lg flex items-center justify-center flex-shrink-0">
                  {file.type.startsWith('image/') ? (
                    <img
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      className="w-12 h-12 object-cover rounded-lg"
                      onLoad={(e) => URL.revokeObjectURL((e.target as HTMLImageElement).src)}
                    />
                  ) : (
                    <FileImage className="w-6 h-6 text-[#6C757D]" />
                  )}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-[#2C3E50] truncate">
                      {file.name}
                    </span>
                    <span className="text-sm text-[#6C757D] ml-2">
                      {formatFileSize(file.size)}
                    </span>
                  </div>
                  
                  {uploadProgress[file.name] !== undefined && (
                    <div className="space-y-1">
                      {uploadProgress[file.name] === -1 ? (
                        <div className="flex items-center gap-2">
                          <div className="w-full bg-red-100 rounded-full h-2">
                            <div className="bg-red-500 h-2 rounded-full w-full"></div>
                          </div>
                          <span className="text-xs text-red-600 font-medium">Failed</span>
                        </div>
                      ) : uploadProgress[file.name] === 100 ? (
                        <div className="flex items-center gap-2">
                          <div className="w-full bg-green-100 rounded-full h-2">
                            <div className="bg-green-500 h-2 rounded-full w-full"></div>
                          </div>
                          <span className="text-xs text-green-600 font-medium">Complete</span>
                        </div>
                      ) : (
                        <>
                          <Progress 
                            value={uploadProgress[file.name]} 
                            className="h-2"
                          />
                          <div className="flex justify-between text-xs text-[#6C757D]">
                            <span>Uploading...</span>
                            <span>{uploadProgress[file.name]}%</span>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeFile(index)}
                  className="text-[#6C757D] hover:text-red-600 flex-shrink-0"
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
