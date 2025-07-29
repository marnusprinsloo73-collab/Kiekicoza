import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export interface CloudinaryUploadResult {
  url: string;
  secureUrl: string;
  publicId: string;
  thumbnailUrl?: string;
  thumbnailPublicId?: string;
  size: number;
  format: string;
  resourceType: string;
}

export class CloudinaryStorageService {
  private isConfigured = false;

  constructor() {
    this.initialize();
  }

  private initialize() {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (cloudName && apiKey && apiSecret) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true
      });
      this.isConfigured = true;
      console.log('Cloudinary configured successfully');
    } else {
      console.log('Cloudinary not configured - missing environment variables');
    }
  }

  isReady(): boolean {
    return this.isConfigured;
  }

  async uploadPhoto(file: Express.Multer.File, type: 'photo' | 'cover' = 'photo'): Promise<CloudinaryUploadResult> {
    if (!this.isConfigured) {
      throw new Error('Cloudinary not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET');
    }

    console.log('Cloudinary uploadPhoto called with file:', {
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      hasPath: !!file.path,
      hasBuffer: !!file.buffer,
      filePath: file.path
    });

    // Check if file exists
    if (!file) {
      throw new Error('No file provided');
    }

    // Additional validation for file path
    if (!file.path && !file.buffer) {
      throw new Error('No file data available for upload');
    }

    try {
      const fileExtension = path.extname(file.originalname).toLowerCase();
      const timestamp = Date.now();
      const randomSuffix = Math.floor(Math.random() * 1000000000);
      
      let processedFilePath = file.path;
      let shouldCleanup = false;

      // Verify file exists at the specified path (only if we have a path)
      if (processedFilePath && !fs.existsSync(processedFilePath)) {
        console.error('File not found at path, trying buffer upload:', processedFilePath);
        processedFilePath = null; // Fall back to buffer upload
      }

      // Convert HEIC to JPEG if needed
      if (['.heic', '.heif'].includes(fileExtension)) {
        if (!processedFilePath) {
          throw new Error('HEIC/HEIF conversion requires file path');
        }
        
        const jpegPath = processedFilePath.replace(/\.(heic|heif)$/i, '.jpg');
        await sharp(processedFilePath)
          .jpeg({ quality: 90 })
          .toFile(jpegPath);
        
        processedFilePath = jpegPath;
        shouldCleanup = true;
      }

      // Generate unique public ID
      const publicId = `kieki/${type}s/${timestamp}-${randomSuffix}`;

      // Upload main image to Cloudinary
      console.log('Uploading to Cloudinary:', { 
        processedFilePath, 
        publicId, 
        fileExists: processedFilePath ? fs.existsSync(processedFilePath) : false 
      });
      
      let uploadResult;
      if (processedFilePath && fs.existsSync(processedFilePath)) {
        uploadResult = await cloudinary.uploader.upload(processedFilePath, {
          public_id: publicId,
          folder: `kieki/${type}s`,
          resource_type: 'image',
          quality: 85,
          fetch_format: 'auto',
          max_file_size: 25000000, // 25MB in bytes
          transformation: type === 'cover' ? [
            { width: 1200, height: 800, crop: 'fill', quality: 90 }
          ] : [
            { width: 2048, height: 2048, crop: 'limit', quality: 85 }
          ]
        });
      } else if (file.buffer) {
        // Use buffer if path doesn't exist
        uploadResult = await new Promise((resolve, reject) => {
          cloudinary.uploader.upload_stream(
            {
              public_id: publicId,
              folder: `kieki/${type}s`,
              resource_type: 'image',
              quality: 85,
              fetch_format: 'auto',
              max_file_size: 25000000, // 25MB in bytes
              transformation: type === 'cover' ? [
                { width: 1200, height: 800, crop: 'fill', quality: 90 }
              ] : [
                { width: 2048, height: 2048, crop: 'limit', quality: 85 }
              ]
            },
            (error, result) => {
              if (error) reject(error);
              else resolve(result);
            }
          ).end(file.buffer);
        });
      } else {
        throw new Error('No file data available for upload');
      }

      // Create thumbnail
      let thumbnailResult = null;
      if (type === 'photo') {
        if (processedFilePath && fs.existsSync(processedFilePath)) {
          // Use file path for thumbnail creation
          thumbnailResult = await cloudinary.uploader.upload(processedFilePath, {
            public_id: `${publicId}_thumb`,
            folder: `kieki/${type}s/thumbnails`,
            resource_type: 'image',
            max_file_size: 25000000, // 25MB in bytes
            transformation: [
              { width: 300, height: 300, crop: 'fill', quality: 'auto:eco' }
            ]
          });
        } else if (file.buffer) {
          // Use buffer for thumbnail creation
          thumbnailResult = await new Promise((resolve, reject) => {
            cloudinary.uploader.upload_stream(
              {
                public_id: `${publicId}_thumb`,
                folder: `kieki/${type}s/thumbnails`,
                resource_type: 'image',
                max_file_size: 25000000, // 25MB in bytes
                transformation: [
                  { width: 300, height: 300, crop: 'fill', quality: 'auto:eco' }
                ]
              },
              (error, result) => {
                if (error) reject(error);
                else resolve(result);
              }
            ).end(file.buffer);
          });
        }
      }

      // Clean up local files
      try {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
        if (shouldCleanup && fs.existsSync(processedFilePath)) {
          fs.unlinkSync(processedFilePath);
        }
      } catch (cleanupError) {
        console.warn('Failed to clean up local files:', cleanupError);
      }

      return {
        url: uploadResult.url,
        secureUrl: uploadResult.secure_url,
        publicId: uploadResult.public_id,
        thumbnailUrl: thumbnailResult?.secure_url,
        thumbnailPublicId: thumbnailResult?.public_id,
        size: uploadResult.bytes,
        format: uploadResult.format,
        resourceType: uploadResult.resource_type
      };

    } catch (error) {
      // Clean up local file on error
      try {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      } catch (cleanupError) {
        console.warn('Failed to clean up local file after error:', cleanupError);
      }
      
      console.error('Cloudinary upload error:', error);
      throw new Error(`Failed to upload image: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async deletePhoto(publicId: string, thumbnailPublicId?: string): Promise<boolean> {
    if (!this.isConfigured) {
      console.warn('Cloudinary not configured, cannot delete image');
      return false;
    }

    try {
      // Delete main image
      const deleteResult = await cloudinary.uploader.destroy(publicId);
      
      // Delete thumbnail if exists
      if (thumbnailPublicId) {
        await cloudinary.uploader.destroy(thumbnailPublicId);
      }

      return deleteResult.result === 'ok';
    } catch (error) {
      console.error('Cloudinary delete error:', error);
      return false;
    }
  }

  async getImageInfo(publicId: string): Promise<any> {
    if (!this.isConfigured) {
      throw new Error('Cloudinary not configured');
    }

    try {
      return await cloudinary.api.resource(publicId);
    } catch (error) {
      console.error('Cloudinary get info error:', error);
      return null;
    }
  }

  generateTransformedUrl(publicId: string, transformations: any[]): string {
    if (!this.isConfigured) {
      throw new Error('Cloudinary not configured');
    }

    return cloudinary.url(publicId, {
      transformation: transformations,
      secure: true
    });
  }

  // Get optimized URL for different screen sizes
  getResponsiveUrl(publicId: string, width: number, height?: number): string {
    const transformation: any[] = [
      { width, crop: 'scale', quality: 85, fetch_format: 'auto' }
    ];

    if (height) {
      transformation[0].height = height;
      transformation[0].crop = 'fill';
    }

    return this.generateTransformedUrl(publicId, transformation);
  }

  getFullUrl(publicId: string): string {
    if (!this.isConfigured) {
      throw new Error('Cloudinary not configured');
    }
    
    // Generate full Cloudinary URL from public ID
    return cloudinary.url(publicId, {
      secure: true,
      quality: 'auto:good',
      fetch_format: 'auto'
    });
  }

  getStorageInfo() {
    return {
      provider: 'cloudinary',
      configured: this.isConfigured,
      features: [
        'Automatic image optimization',
        'Multiple format support',
        'Responsive delivery',
        'Global CDN',
        'Real-time transformations'
      ]
    };
  }

  // Migration helper to move existing local images to Cloudinary
  async migrateLocalImage(localPath: string, type: 'photo' | 'cover'): Promise<CloudinaryUploadResult | null> {
    if (!this.isConfigured) {
      throw new Error('Cloudinary not configured');
    }

    const fullPath = path.join(process.cwd(), localPath);
    
    if (!fs.existsSync(fullPath)) {
      console.warn(`Local file not found: ${fullPath}`);
      return null;
    }

    try {
      const timestamp = Date.now();
      const randomSuffix = Math.floor(Math.random() * 1000000000);
      const publicId = `kieki/migrated/${type}s/${timestamp}-${randomSuffix}`;

      const uploadResult = await cloudinary.uploader.upload(fullPath, {
        public_id: publicId,
        folder: `kieki/migrated/${type}s`,
        resource_type: 'image',
        quality: 85,
        fetch_format: 'auto'
      });

      return {
        url: uploadResult.url,
        secureUrl: uploadResult.secure_url,
        publicId: uploadResult.public_id,
        size: uploadResult.bytes,
        format: uploadResult.format,
        resourceType: uploadResult.resource_type
      };

    } catch (error) {
      console.error(`Failed to migrate image ${localPath}:`, error);
      return null;
    }
  }
}

export const cloudinaryStorage = new CloudinaryStorageService();