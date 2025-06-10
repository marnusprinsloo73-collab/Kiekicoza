import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { lookup } from 'mime-types';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

export interface CloudStorageConfig {
  provider: 'aws' | 'local';
  aws?: {
    region: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
  };
  local?: {
    uploadPath: string;
    baseUrl: string;
  };
}

export interface UploadResult {
  url: string;
  thumbnailUrl?: string;
  key: string;
  size: number;
  mimeType: string;
}

export interface UploadOptions {
  generateThumbnail?: boolean;
  thumbnailSize?: { width: number; height: number };
  quality?: number;
  folder?: string;
}

export class CloudStorageService {
  private s3Client?: S3Client;
  private config: CloudStorageConfig;

  constructor(config: CloudStorageConfig) {
    this.config = config;
    
    if (config.provider === 'aws' && config.aws) {
      this.s3Client = new S3Client({
        region: config.aws.region,
        credentials: {
          accessKeyId: config.aws.accessKeyId,
          secretAccessKey: config.aws.secretAccessKey,
        },
      });
    }
  }

  async uploadFile(
    fileBuffer: Buffer,
    filename: string,
    options: UploadOptions = {}
  ): Promise<UploadResult> {
    const {
      generateThumbnail = true,
      thumbnailSize = { width: 400, height: 400 },
      quality = 80,
      folder = 'photos'
    } = options;

    const mimeType = lookup(filename) || 'application/octet-stream';
    const key = this.generateKey(filename, folder);

    if (this.config.provider === 'aws') {
      return this.uploadToS3(fileBuffer, key, mimeType, {
        generateThumbnail,
        thumbnailSize,
        quality
      });
    } else {
      return this.uploadToLocal(fileBuffer, key, mimeType, {
        generateThumbnail,
        thumbnailSize,
        quality
      });
    }
  }

  private async uploadToS3(
    fileBuffer: Buffer,
    key: string,
    mimeType: string,
    options: { generateThumbnail: boolean; thumbnailSize: { width: number; height: number }; quality: number }
  ): Promise<UploadResult> {
    if (!this.s3Client || !this.config.aws) {
      throw new Error('S3 client not configured');
    }

    const bucket = this.config.aws.bucket;

    // Upload original file
    await this.s3Client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: fileBuffer,
      ContentType: mimeType,
      CacheControl: 'max-age=31536000', // 1 year
    }));

    const url = `https://${bucket}.s3.${this.config.aws.region}.amazonaws.com/${key}`;

    let thumbnailUrl: string | undefined;

    // Generate and upload thumbnail for images
    if (options.generateThumbnail && mimeType.startsWith('image/')) {
      try {
        const thumbnailBuffer = await this.generateThumbnail(
          fileBuffer,
          options.thumbnailSize,
          options.quality
        );

        const thumbnailKey = this.generateThumbnailKey(key);
        
        await this.s3Client.send(new PutObjectCommand({
          Bucket: bucket,
          Key: thumbnailKey,
          Body: thumbnailBuffer,
          ContentType: 'image/jpeg',
          CacheControl: 'max-age=31536000',
        }));

        thumbnailUrl = `https://${bucket}.s3.${this.config.aws.region}.amazonaws.com/${thumbnailKey}`;
      } catch (error) {
        console.error('Thumbnail generation failed:', error);
      }
    }

    return {
      url,
      thumbnailUrl,
      key,
      size: fileBuffer.length,
      mimeType
    };
  }

  private async uploadToLocal(
    fileBuffer: Buffer,
    key: string,
    mimeType: string,
    options: { generateThumbnail: boolean; thumbnailSize: { width: number; height: number }; quality: number }
  ): Promise<UploadResult> {
    if (!this.config.local) {
      throw new Error('Local storage not configured');
    }

    const uploadPath = this.config.local.uploadPath;
    const filePath = path.join(uploadPath, key);
    const dir = path.dirname(filePath);

    // Ensure directory exists
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Write original file
    fs.writeFileSync(filePath, fileBuffer);

    const url = `${this.config.local.baseUrl}/${key}`;
    let thumbnailUrl: string | undefined;

    // Generate and save thumbnail for images
    if (options.generateThumbnail && mimeType.startsWith('image/')) {
      try {
        const thumbnailBuffer = await this.generateThumbnail(
          fileBuffer,
          options.thumbnailSize,
          options.quality
        );

        const thumbnailKey = this.generateThumbnailKey(key);
        const thumbnailPath = path.join(uploadPath, thumbnailKey);
        const thumbnailDir = path.dirname(thumbnailPath);

        if (!fs.existsSync(thumbnailDir)) {
          fs.mkdirSync(thumbnailDir, { recursive: true });
        }

        fs.writeFileSync(thumbnailPath, thumbnailBuffer);
        thumbnailUrl = `${this.config.local.baseUrl}/${thumbnailKey}`;
      } catch (error) {
        console.error('Thumbnail generation failed:', error);
      }
    }

    return {
      url,
      thumbnailUrl,
      key,
      size: fileBuffer.length,
      mimeType
    };
  }

  async deleteFile(key: string): Promise<void> {
    if (this.config.provider === 'aws') {
      await this.deleteFromS3(key);
    } else {
      await this.deleteFromLocal(key);
    }
  }

  private async deleteFromS3(key: string): Promise<void> {
    if (!this.s3Client || !this.config.aws) {
      throw new Error('S3 client not configured');
    }

    const bucket = this.config.aws.bucket;

    // Delete original file
    await this.s3Client.send(new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    }));

    // Delete thumbnail if exists
    const thumbnailKey = this.generateThumbnailKey(key);
    try {
      await this.s3Client.send(new DeleteObjectCommand({
        Bucket: bucket,
        Key: thumbnailKey,
      }));
    } catch (error) {
      // Thumbnail might not exist, ignore error
    }
  }

  private async deleteFromLocal(key: string): Promise<void> {
    if (!this.config.local) {
      throw new Error('Local storage not configured');
    }

    const filePath = path.join(this.config.local.uploadPath, key);
    const thumbnailKey = this.generateThumbnailKey(key);
    const thumbnailPath = path.join(this.config.local.uploadPath, thumbnailKey);

    // Delete original file
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Delete thumbnail
    if (fs.existsSync(thumbnailPath)) {
      fs.unlinkSync(thumbnailPath);
    }
  }

  async getSignedDownloadUrl(key: string, expiresIn: number = 3600): Promise<string> {
    if (this.config.provider === 'aws') {
      return this.getS3SignedUrl(key, expiresIn);
    } else {
      // For local storage, just return the direct URL
      return `${this.config.local?.baseUrl}/${key}`;
    }
  }

  private async getS3SignedUrl(key: string, expiresIn: number): Promise<string> {
    if (!this.s3Client || !this.config.aws) {
      throw new Error('S3 client not configured');
    }

    const command = new GetObjectCommand({
      Bucket: this.config.aws.bucket,
      Key: key,
    });

    return await getSignedUrl(this.s3Client, command, { expiresIn });
  }

  private generateKey(filename: string, folder: string): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 15);
    const extension = path.extname(filename);
    const basename = path.basename(filename, extension);
    const sanitizedBasename = basename.replace(/[^a-zA-Z0-9-_]/g, '_');
    
    return `${folder}/${timestamp}-${random}-${sanitizedBasename}${extension}`;
  }

  private generateThumbnailKey(originalKey: string): string {
    const extension = path.extname(originalKey);
    const basename = originalKey.replace(extension, '');
    return `${basename}_thumb.jpg`;
  }

  private async generateThumbnail(
    imageBuffer: Buffer,
    size: { width: number; height: number },
    quality: number
  ): Promise<Buffer> {
    return await sharp(imageBuffer)
      .resize(size.width, size.height, {
        fit: 'cover',
        position: 'center'
      })
      .jpeg({
        quality,
        progressive: true
      })
      .toBuffer();
  }

  // Backup functionality
  async createBackup(keys: string[]): Promise<{ success: boolean; backupId: string }> {
    const backupId = `backup_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    try {
      // Implementation would depend on backup strategy
      // Could involve copying to different bucket, region, or provider
      console.log(`Creating backup ${backupId} for ${keys.length} files`);
      
      return { success: true, backupId };
    } catch (error) {
      console.error('Backup failed:', error);
      return { success: false, backupId };
    }
  }

  // Health check
  async healthCheck(): Promise<{ healthy: boolean; latency?: number; error?: string }> {
    const start = Date.now();
    
    try {
      if (this.config.provider === 'aws') {
        // Test S3 connection with a simple operation
        if (!this.s3Client || !this.config.aws) {
          throw new Error('S3 not configured');
        }
        
        // This will fail if credentials are invalid
        await this.s3Client.send(new PutObjectCommand({
          Bucket: this.config.aws.bucket,
          Key: 'health-check',
          Body: Buffer.from('health-check'),
        }));
        
        // Clean up test file
        await this.s3Client.send(new DeleteObjectCommand({
          Bucket: this.config.aws.bucket,
          Key: 'health-check',
        }));
      } else {
        // Test local storage
        if (!this.config.local) {
          throw new Error('Local storage not configured');
        }
        
        const testPath = path.join(this.config.local.uploadPath, 'health-check');
        fs.writeFileSync(testPath, 'test');
        fs.unlinkSync(testPath);
      }
      
      const latency = Date.now() - start;
      return { healthy: true, latency };
    } catch (error) {
      return { 
        healthy: false, 
        error: error instanceof Error ? error.message : String(error) 
      };
    }
  }
}

// Factory function to create storage service based on environment
export function createCloudStorageService(): CloudStorageService {
  // Check for AWS configuration
  if (process.env.AWS_ACCESS_KEY_ID && 
      process.env.AWS_SECRET_ACCESS_KEY && 
      process.env.AWS_REGION && 
      process.env.AWS_S3_BUCKET) {
    
    return new CloudStorageService({
      provider: 'aws',
      aws: {
        region: process.env.AWS_REGION,
        bucket: process.env.AWS_S3_BUCKET,
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      }
    });
  }
  
  // Fallback to local storage
  return new CloudStorageService({
    provider: 'local',
    local: {
      uploadPath: 'uploads',
      baseUrl: '/uploads'
    }
  });
}