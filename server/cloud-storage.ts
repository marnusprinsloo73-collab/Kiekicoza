import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { cloudinaryStorage, CloudinaryUploadResult } from './cloudinary-storage';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import crypto from 'crypto';

export interface CloudStorageConfig {
  provider: 'aws' | 'local' | 'cloudinary';
  aws?: {
    region: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
  };
}

export interface UploadResult {
  url: string;
  key: string;
  thumbnailUrl?: string;
  thumbnailKey?: string;
  size: number;
  contentType: string;
}

export class CloudStorageService {
  private config: CloudStorageConfig;
  private s3Client?: S3Client;
  
  constructor() {
    // Priority: Cloudinary > AWS > Local
    let provider: 'aws' | 'local' | 'cloudinary' = 'local';
    
    if (cloudinaryStorage.isReady()) {
      provider = 'cloudinary';
    } else if (process.env.AWS_S3_BUCKET && process.env.AWS_ACCESS_KEY_ID) {
      provider = 'aws';
    }
    
    this.config = {
      provider,
      aws: {
        region: process.env.AWS_REGION || 'us-east-1',
        bucket: process.env.AWS_S3_BUCKET || '',
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ''
      }
    };
    
    if (this.config.provider === 'aws' && this.config.aws?.bucket) {
      this.s3Client = new S3Client({
        region: this.config.aws.region,
        credentials: {
          accessKeyId: this.config.aws.accessKeyId,
          secretAccessKey: this.config.aws.secretAccessKey
        }
      });
    }
    
    console.log(`Storage provider: ${this.config.provider}`);
  }
  
  async uploadPhoto(file: Express.Multer.File, type: 'photo' | 'cover' = 'photo'): Promise<UploadResult> {
    if (this.config.provider === 'cloudinary' && cloudinaryStorage.isReady()) {
      return this.uploadToCloudinary(file, type);
    } else if (this.config.provider === 'aws' && this.s3Client) {
      return this.uploadToS3(file, type);
    } else {
      return this.uploadLocally(file, type);
    }
  }
  
  private async uploadToCloudinary(file: Express.Multer.File, type: 'photo' | 'cover'): Promise<UploadResult> {
    try {
      const result = await cloudinaryStorage.uploadPhoto(file, type);
      
      return {
        url: result.secureUrl,
        key: result.publicId,
        thumbnailUrl: result.thumbnailUrl,
        thumbnailKey: result.thumbnailPublicId,
        size: result.size,
        contentType: `image/${result.format}`
      };
    } catch (error) {
      console.error('Cloudinary upload failed, falling back to local storage:', error);
      return this.uploadLocally(file, type);
    }
  }
  
  private async uploadToS3(file: Express.Multer.File, type: 'photo' | 'cover'): Promise<UploadResult> {
    const timestamp = Date.now();
    const randomSuffix = Math.floor(Math.random() * 1000000000);
    const fileExtension = path.extname(file.originalname).toLowerCase();
    
    // Generate unique key for S3
    const key = `${type}s/${timestamp}-${randomSuffix}${fileExtension}`;
    const thumbnailKey = `thumbs/${type}-${timestamp}-${randomSuffix}.jpg`;
    
    let fileBuffer = fs.readFileSync(file.path);
    let contentType = file.mimetype;
    
    // Convert HEIC to JPEG if needed
    if (['.heic', '.heif'].includes(fileExtension)) {
      fileBuffer = await sharp(fileBuffer)
        .jpeg({ quality: 90 })
        .toBuffer();
      contentType = 'image/jpeg';
    }
    
    // Upload original image
    const uploadCommand = new PutObjectCommand({
      Bucket: this.config.aws!.bucket,
      Key: key,
      Body: fileBuffer,
      ContentType: contentType,
      ACL: 'public-read'
    });
    
    await this.s3Client!.send(uploadCommand);
    
    // Generate thumbnail
    const thumbnailBuffer = await sharp(fileBuffer)
      .resize(300, 300, { fit: 'cover' })
      .jpeg({ quality: 85 })
      .toBuffer();
    
    // Upload thumbnail
    const thumbnailCommand = new PutObjectCommand({
      Bucket: this.config.aws!.bucket,
      Key: thumbnailKey,
      Body: thumbnailBuffer,
      ContentType: 'image/jpeg',
      ACL: 'public-read'
    });
    
    await this.s3Client!.send(thumbnailCommand);
    
    // Clean up local temp file
    fs.unlinkSync(file.path);
    
    const baseUrl = `https://${this.config.aws!.bucket}.s3.${this.config.aws!.region}.amazonaws.com`;
    
    return {
      url: `${baseUrl}/${key}`,
      key,
      thumbnailUrl: `${baseUrl}/${thumbnailKey}`,
      thumbnailKey,
      size: fileBuffer.length,
      contentType
    };
  }
  
  private async uploadLocally(file: Express.Multer.File, type: 'photo' | 'cover'): Promise<UploadResult> {
    const timestamp = Date.now();
    const randomSuffix = Math.floor(Math.random() * 1000000000);
    const fileExtension = path.extname(file.originalname).toLowerCase();
    
    let fileName = `${type}-${timestamp}-${randomSuffix}${fileExtension}`;
    let finalPath = path.join('uploads', fileName);
    
    // Convert HEIC to JPEG if needed
    if (['.heic', '.heif'].includes(fileExtension)) {
      const jpegFileName = `${type}-${timestamp}-${randomSuffix}.jpg`;
      const jpegPath = path.join('uploads', jpegFileName);
      
      await sharp(file.path)
        .jpeg({ quality: 90 })
        .toFile(jpegPath);
      
      fs.unlinkSync(file.path);
      fileName = jpegFileName;
      finalPath = jpegPath;
    } else {
      // Check if file.path exists before renaming
      if (file.path && fs.existsSync(file.path)) {
        fs.renameSync(file.path, finalPath);
      } else {
        // If file.path doesn't exist, use buffer instead
        if (file.buffer) {
          fs.writeFileSync(finalPath, file.buffer);
        } else {
          throw new Error('No file data available for upload');
        }
      }
    }
    
    // Generate thumbnail
    const thumbnailFileName = `thumb_${fileName}`;
    const thumbnailPath = path.join('uploads', thumbnailFileName);
    
    await sharp(finalPath)
      .resize(300, 300, { fit: 'cover' })
      .jpeg({ quality: 85 })
      .toFile(thumbnailPath);
    
    const stats = fs.statSync(finalPath);
    
    return {
      url: `/uploads/${fileName}`,
      key: fileName,
      thumbnailUrl: `/uploads/${thumbnailFileName}`,
      thumbnailKey: thumbnailFileName,
      size: stats.size,
      contentType: this.getMimeType(fileExtension)
    };
  }
  
  async deletePhoto(key: string, thumbnailKey?: string): Promise<boolean> {
    try {
      if (this.config.provider === 'cloudinary' && cloudinaryStorage.isReady()) {
        return await cloudinaryStorage.deletePhoto(key, thumbnailKey);
      } else if (this.config.provider === 'aws' && this.s3Client) {
        // Delete from S3
        const deleteCommand = new DeleteObjectCommand({
          Bucket: this.config.aws!.bucket,
          Key: key
        });
        await this.s3Client.send(deleteCommand);
        
        if (thumbnailKey) {
          const deleteThumbnailCommand = new DeleteObjectCommand({
            Bucket: this.config.aws!.bucket,
            Key: thumbnailKey
          });
          await this.s3Client.send(deleteThumbnailCommand);
        }
      } else {
        // Delete from local storage
        const filePath = path.join('uploads', key);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        
        if (thumbnailKey) {
          const thumbnailPath = path.join('uploads', thumbnailKey);
          if (fs.existsSync(thumbnailPath)) {
            fs.unlinkSync(thumbnailPath);
          }
        }
      }
      return true;
    } catch (error) {
      console.error('Delete photo error:', error);
      return false;
    }
  }
  
  async getSignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
    if (this.config.provider === 'aws' && this.s3Client) {
      const command = new GetObjectCommand({
        Bucket: this.config.aws!.bucket,
        Key: key
      });
      
      return await getSignedUrl(this.s3Client, command, { expiresIn });
    } else if (this.config.provider === 'cloudinary' && cloudinaryStorage.isReady()) {
      // For Cloudinary, generate the full URL from the public ID
      return cloudinaryStorage.getFullUrl(key);
    } else {
      // For local storage, return direct URL
      return `/uploads/${key}`;
    }
  }
  
  async photoExists(key: string): Promise<boolean> {
    try {
      if (this.config.provider === 'aws' && this.s3Client) {
        const command = new HeadObjectCommand({
          Bucket: this.config.aws!.bucket,
          Key: key
        });
        await this.s3Client.send(command);
        return true;
      } else {
        const filePath = path.join('uploads', key);
        return fs.existsSync(filePath);
      }
    } catch (error) {
      return false;
    }
  }
  
  private getMimeType(extension: string): string {
    const mimeTypes: { [key: string]: string } = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.heic': 'image/jpeg', // Converted to JPEG
      '.heif': 'image/jpeg'  // Converted to JPEG
    };
    return mimeTypes[extension] || 'application/octet-stream';
  }
  
  getStorageInfo() {
    return {
      provider: this.config.provider,
      isCloudEnabled: this.config.provider === 'aws' && !!this.s3Client,
      bucket: this.config.provider === 'aws' ? this.config.aws?.bucket : 'local'
    };
  }
}

export const cloudStorage = new CloudStorageService();