import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CloudUpload, X, Folder, Camera, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface UploadZoneProps {
  onFilesSelected: (files: File[]) => void;
  onFolderSelected?: (folderData: { folderName: string; files: File[] }) => void;
  onMultipleFoldersSelected?: (folders: Array<{ folderName: string; files: File[] }>) => void;
  selectedFiles: File[];
  uploadProgress: Record<string, number>;
  maxFiles?: number;
  maxSizePerFile?: number; // in bytes
  acceptedFileTypes?: string[];
  supportFolderUpload?: boolean;
  uploading?: boolean;
}

export function UploadZone({
  onFilesSelected,
  onFolderSelected,
  onMultipleFoldersSelected,
  selectedFiles,
  uploadProgress,
  maxFiles = 300,
  maxSizePerFile = Infinity, // No size limit
  acceptedFileTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif'],
  supportFolderUpload = false,
  uploading = false,
}: UploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState<string>("");

  const validateFiles = (files: File[]) => {
    const errors: string[] = [];

    if (files.length + selectedFiles.length > maxFiles) {
      errors.push(`Maximum ${maxFiles} files allowed`);
    }

    files.forEach((file) => {
      // Enhanced file type validation for mobile uploads and folder uploads
      const fileName = file.name.toLowerCase();
      const hasImageExtension = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.gif'].some(ext => 
        fileName.endsWith(ext)
      );
      
      const isValidImageType = acceptedFileTypes.includes(file.type) || 
                              file.type.startsWith('image/') ||
                              hasImageExtension;
      
      if (!isValidImageType && file.size > 0) {
        errors.push(`${file.name}: Unsupported file type`);
      }
      // No file size restriction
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

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    // First check for DataTransferItems which can handle directories
    const items = Array.from(e.dataTransfer.items);
    const files = Array.from(e.dataTransfer.files);
    
    // Check if any item is a directory
    const hasDirectory = items.some(item => 
      item.kind === 'file' && (item as any).webkitGetAsEntry?.()?.isDirectory
    );
    
    if (hasDirectory && supportFolderUpload) {
      // Handle directory drop
      await handleDirectoryDrop(items);
    } else {
      // Check if files are from a folder structure by examining webkitRelativePath
      const hasFolder = files.some(file => (file as any).webkitRelativePath);
      
      if (hasFolder && supportFolderUpload) {
        // Handle folder upload with structure preservation
        handleFolderDrop(files);
      } else {
        // Handle individual files
        handleFilesChange(files);
      }
    }
  }, [handleFilesChange, supportFolderUpload, onFolderSelected]);

  const handleDirectoryDrop = useCallback(async (items: DataTransferItem[]) => {
    if (!supportFolderUpload) return;

    const folderMap = new Map<string, File[]>();
    
    // Process each item and organize files by folder
    for (const item of items) {
      if (item.kind === 'file') {
        const entry = (item as any).webkitGetAsEntry?.();
        if (entry) {
          if (entry.isDirectory) {
            const folderFiles: File[] = [];
            await processDirectoryEntry(entry, folderFiles);
            if (folderFiles.length > 0) {
              folderMap.set(entry.name, folderFiles);
            }
          } else if (entry.isFile) {
            // Handle individual files dropped alongside folders
            const file = await new Promise<File>((resolve) => {
              entry.file(resolve);
            });
            const existingFiles = folderMap.get('Individual Files') || [];
            folderMap.set('Individual Files', [...existingFiles, file]);
          }
        }
      }
    }

    const folderEntries = Array.from(folderMap.entries());
    
    if (folderEntries.length > 1) {
      // Multiple folders detected - offer options
      // Always process multiple folders when detected
      const processedFolders = folderEntries.map(([folderName, files]) => {
        const validFiles = files.filter(file => {
          const fileName = file.name.toLowerCase();
          const hasImageExtension = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.gif'].some(ext => 
            fileName.endsWith(ext)
          );
          
          const isValidImageType = acceptedFileTypes.includes(file.type) || 
                                  file.type.startsWith('image/') ||
                                  hasImageExtension;
          
          return isValidImageType && file.size > 0;
        });
        
        return { folderName, files: validFiles };
      }).filter(folder => folder.files.length > 0);
      
      if (processedFolders.length === 0) {
        setError("No valid image files found in any of the uploaded folders");
        return;
      }
      
      // Use multi-folder handler if available, otherwise process first folder only  
      if (onMultipleFoldersSelected) {
        console.log(`📁 Processing ${processedFolders.length} folders via onMultipleFoldersSelected`);
        onMultipleFoldersSelected(processedFolders);
      } else if (onFolderSelected && processedFolders.length > 0) {
        // Fallback to single folder processing (use first folder)
        const firstFolder = processedFolders[0];
        console.log(`📁 Processing single folder: ${firstFolder.folderName} (${firstFolder.files.length} files)`);
        onFolderSelected(firstFolder);
      }
      return;
    }

    // Process single folder
    if (folderEntries.length === 1) {
      const [folderName, files] = folderEntries[0];
      
      const validFiles = files.filter(file => {
        const fileName = file.name.toLowerCase();
        const hasImageExtension = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.gif'].some(ext => 
          fileName.endsWith(ext)
        );
        
        const isValidImageType = acceptedFileTypes.includes(file.type) || 
                                file.type.startsWith('image/') ||
                                hasImageExtension;
        
        return isValidImageType && file.size > 0;
      });

      if (validFiles.length === 0) {
        setError("No valid image files found in the uploaded folder");
        return;
      }

      console.log(`📁 Processing single folder from directory drop: ${folderName} (${validFiles.length} files)`);
      if (onFolderSelected) {
        onFolderSelected({
          folderName,
          files: validFiles
        });
      }
    } else {
      setError("No folders found in the dropped items");
    }
  }, [onFolderSelected, supportFolderUpload, handleFilesChange, acceptedFileTypes, maxSizePerFile]);

  const processDirectoryEntry = useCallback(async (dirEntry: any, files: File[]): Promise<void> => {
    const dirReader = dirEntry.createReader();
    
    return new Promise((resolve) => {
      const readEntries = () => {
        dirReader.readEntries(async (entries: any[]) => {
          if (entries.length === 0) {
            resolve();
            return;
          }

          for (const entry of entries) {
            if (entry.isFile) {
              const file = await new Promise<File>((fileResolve) => {
                entry.file(fileResolve);
              });
              files.push(file);
            } else if (entry.isDirectory) {
              // Recursively process subdirectories
              await processDirectoryEntry(entry, files);
            }
          }

          // Continue reading if there might be more entries
          readEntries();
        });
      };
      readEntries();
    });
  }, []);

  const handleFolderDrop = useCallback((files: File[]) => {
    if (!supportFolderUpload) {
      // Fallback to regular file handling
      handleFilesChange(files);
      return;
    }

    // Group files by their folder (using webkitRelativePath)
    const folderMap = new Map<string, File[]>();

    files.forEach(file => {
      const relativePath = (file as any).webkitRelativePath || '';
      if (relativePath) {
        const folderName = relativePath.split('/')[0];
        if (folderName) {
          // Filter valid image files with enhanced validation for folder uploads
          const fileName = file.name.toLowerCase();
          const hasImageExtension = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.gif'].some(ext => 
            fileName.endsWith(ext)
          );
          
          const isValidImageType = acceptedFileTypes.includes(file.type) || 
                                  file.type.startsWith('image/') ||
                                  hasImageExtension;
          
          if (isValidImageType && file.size > 0) {
            const existingFiles = folderMap.get(folderName) || [];
            folderMap.set(folderName, [...existingFiles, file]);
          }
        }
      }
    });

    const folderEntries = Array.from(folderMap.entries());

    if (folderEntries.length === 0) {
      setError("No valid image files found in the uploaded folders");
      return;
    }

    // Process multiple folders
    if (folderEntries.length > 1 && onMultipleFoldersSelected) {
      const processedFolders = folderEntries.map(([folderName, files]) => ({
        folderName,
        files
      }));
      
      console.log(`📁 Detected ${processedFolders.length} folders:`, processedFolders.map(f => `${f.folderName} (${f.files.length} files)`));
      onMultipleFoldersSelected(processedFolders);
    }
    // Process single folder
    else if (folderEntries.length === 1 && onFolderSelected) {
      const [folderName, files] = folderEntries[0];
      console.log(`📁 Detected single folder: ${folderName} (${files.length} files)`);
      onFolderSelected({ folderName, files });
    }
    // Fallback to single folder handler if no multi-folder handler
    else if (folderEntries.length > 1 && onFolderSelected) {
      const [folderName, files] = folderEntries[0];
      console.log(`📁 Using first folder only: ${folderName} (${files.length} files)`);
      onFolderSelected({ folderName, files });
    }
    // No valid folders found
    else {
      handleFilesChange(files);
    }

  }, [onFolderSelected, onMultipleFoldersSelected, supportFolderUpload, handleFilesChange, acceptedFileTypes]);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // Check if this is a folder input by checking the element's webkitdirectory attribute or ID
    const input = e.target;
    const isFolderInput = input.hasAttribute('webkitdirectory') || input.id === 'folder-input';
    
    // Check if files have webkitRelativePath (folder structure)
    const hasFolder = files.some(file => (file as any).webkitRelativePath);
    
    if ((isFolderInput || hasFolder) && supportFolderUpload) {
      handleFolderDrop(files);
    } else {
      handleFilesChange(files);
    }
    
    // Reset input value to allow selecting the same files again
    e.target.value = '';
  }, [handleFilesChange, handleFolderDrop, supportFolderUpload, onFolderSelected]);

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
        {supportFolderUpload && (
          <input
            type="file"
            id="folder-input"
            multiple
            {...({ webkitdirectory: "" } as any)}
            accept="image/*,.heic,.heif"
            onChange={handleFileInputChange}
            className="hidden"
            key="folder-input"
          />
        )}
        
        <div className="max-w-sm mx-auto">
          <CloudUpload className="w-12 h-12 md:w-16 md:h-16 text-[#F39C12] mx-auto mb-4" />
          <h3 className="text-lg md:text-xl font-semibold text-[#2C3E50] mb-2">
            Upload your photos
          </h3>
          <p className="text-sm md:text-base text-[#6C757D] mb-4">
            {supportFolderUpload ? 
              'Drag & drop photos or folders here, or select from your device' :
              'Select photos from your device'
            }
          </p>
          
          {/* Mobile-optimized buttons */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              type="button"
              className="bg-[#F39C12] hover:bg-[#F39C12]/90 flex items-center gap-2"
              disabled={uploading}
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
              disabled={uploading}
              onClick={(e) => {
                e.stopPropagation();
                const input = document.getElementById('camera-input') as HTMLInputElement;
                if (input) {
                  input.click();
                }
              }}
            >
              <Camera className="w-4 h-4" />
              Camera
            </Button>
            {supportFolderUpload && (
              <Button
                type="button"
                className="bg-[#2C3E50] hover:bg-[#2C3E50]/90 text-white flex items-center gap-2"
                disabled={uploading}
                onClick={(e) => {
                  e.stopPropagation();
                  const input = document.getElementById('folder-input') as HTMLInputElement;
                  if (input) {
                    input.click();
                  }
                }}
              >
                <Folder className="w-4 h-4" />
                Upload Folder
              </Button>
            )}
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
                    <ImageIcon className="w-6 h-6 text-[#6C757D]" />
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
