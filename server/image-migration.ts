import { storage } from './storage';
import { cloudinaryStorage } from './cloudinary-storage';
import fs from 'fs';
import path from 'path';

export class ImageMigrationService {
  
  async migrateAllImages(): Promise<{ success: number; failed: number; results: Array<any> }> {
    console.log('Starting image migration to Cloudinary...');
    
    if (!cloudinaryStorage.isReady()) {
      throw new Error('Cloudinary not configured. Cannot proceed with migration.');
    }

    const results = [];
    let success = 0;
    let failed = 0;

    try {
      // Get all events with cover images
      const events = await storage.getEvents();
      
      for (const event of events) {
        if (event.coverImageUrl && event.coverImageUrl.startsWith('/uploads/')) {
          const result = await this.migrateCoverImage(event);
          results.push(result);
          
          if (result.success) {
            success++;
          } else {
            failed++;
          }
        }
      }

      // Get all photos
      const allPhotos = await this.getAllPhotos();
      
      for (const photo of allPhotos) {
        if (photo.url && photo.url.startsWith('/uploads/')) {
          const result = await this.migratePhotoImage(photo);
          results.push(result);
          
          if (result.success) {
            success++;
          } else {
            failed++;
          }
        }
      }

      console.log(`Migration completed: ${success} successful, ${failed} failed`);
      return { success, failed, results };

    } catch (error) {
      console.error('Migration error:', error);
      throw error;
    }
  }

  private async getAllPhotos() {
    // Get all photos from all events
    const events = await storage.getEvents();
    const allPhotos = [];
    
    for (const event of events) {
      const photos = await storage.getEventPhotos(event.id);
      allPhotos.push(...photos);
    }
    
    return allPhotos;
  }

  private async migrateCoverImage(event: any) {
    try {
      console.log(`Migrating cover image for event: ${event.name}`);
      
      const localPath = event.coverImageUrl.replace('/uploads/', 'uploads/');
      const fullPath = path.join(process.cwd(), localPath);
      
      if (!fs.existsSync(fullPath)) {
        console.warn(`Cover image file not found: ${fullPath}`);
        return {
          type: 'cover',
          eventId: event.id,
          eventName: event.name,
          originalUrl: event.coverImageUrl,
          success: false,
          error: 'File not found'
        };
      }

      // Create a mock file object for Cloudinary upload
      const mockFile = {
        path: fullPath,
        originalname: path.basename(fullPath),
        mimetype: 'image/jpeg'
      } as Express.Multer.File;

      const uploadResult = await cloudinaryStorage.uploadPhoto(mockFile, 'cover');
      
      // Update event in database
      await storage.updateEvent(event.id, {
        coverImageUrl: uploadResult.secureUrl,
        coverStorageProvider: 'cloudinary',
        coverStorageKey: uploadResult.publicId
      });

      console.log(`✓ Migrated cover image for ${event.name}`);
      
      return {
        type: 'cover',
        eventId: event.id,
        eventName: event.name,
        originalUrl: event.coverImageUrl,
        newUrl: uploadResult.secureUrl,
        publicId: uploadResult.publicId,
        success: true
      };

    } catch (error) {
      console.error(`Failed to migrate cover image for event ${event.name}:`, error);
      return {
        type: 'cover',
        eventId: event.id,
        eventName: event.name,
        originalUrl: event.coverImageUrl,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async migratePhotoImage(photo: any) {
    try {
      console.log(`Migrating photo: ${photo.id}`);
      
      const localPath = photo.url.replace('/uploads/', 'uploads/');
      const fullPath = path.join(process.cwd(), localPath);
      
      if (!fs.existsSync(fullPath)) {
        console.warn(`Photo file not found: ${fullPath}`);
        return {
          type: 'photo',
          photoId: photo.id,
          originalUrl: photo.url,
          success: false,
          error: 'File not found'
        };
      }

      // Create a mock file object for Cloudinary upload
      const mockFile = {
        path: fullPath,
        originalname: path.basename(fullPath),
        mimetype: 'image/jpeg'
      } as Express.Multer.File;

      const uploadResult = await cloudinaryStorage.uploadPhoto(mockFile, 'photo');
      
      // Update photo in database
      await storage.updatePhoto(photo.id, {
        url: uploadResult.secureUrl,
        thumbnailUrl: uploadResult.thumbnailUrl,
        storageProvider: 'cloudinary',
        storageKey: uploadResult.publicId
      });

      console.log(`✓ Migrated photo ${photo.id}`);
      
      return {
        type: 'photo',
        photoId: photo.id,
        originalUrl: photo.url,
        newUrl: uploadResult.secureUrl,
        publicId: uploadResult.publicId,
        success: true
      };

    } catch (error) {
      console.error(`Failed to migrate photo ${photo.id}:`, error);
      return {
        type: 'photo',
        photoId: photo.id,
        originalUrl: photo.url,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async validateImages(): Promise<{ valid: number; broken: number; details: Array<any> }> {
    console.log('Validating all images...');
    
    const details = [];
    let valid = 0;
    let broken = 0;

    // Check event cover images
    const events = await storage.getEvents();
    for (const event of events) {
      if (event.coverImageUrl) {
        const isValid = await this.validateImage(event.coverImageUrl);
        const result = {
          type: 'cover',
          eventId: event.id,
          eventName: event.name,
          url: event.coverImageUrl,
          valid: isValid
        };
        
        details.push(result);
        if (isValid) valid++; else broken++;
      }
    }

    // Check photos
    const allPhotos = await this.getAllPhotos();
    for (const photo of allPhotos) {
      if (photo.url) {
        const isValid = await this.validateImage(photo.url);
        const result = {
          type: 'photo',
          photoId: photo.id,
          url: photo.url,
          valid: isValid
        };
        
        details.push(result);
        if (isValid) valid++; else broken++;
      }
    }

    console.log(`Validation completed: ${valid} valid, ${broken} broken`);
    return { valid, broken, details };
  }

  private async validateImage(url: string): Promise<boolean> {
    try {
      if (url.startsWith('http')) {
        // External URL - check if accessible
        const response = await fetch(url, { method: 'HEAD' });
        return response.ok;
      } else {
        // Local file - check if exists
        const localPath = url.startsWith('/uploads/') 
          ? path.join(process.cwd(), url.substring(1))
          : path.join(process.cwd(), 'uploads', url);
        return fs.existsSync(localPath);
      }
    } catch (error) {
      return false;
    }
  }

  async cleanupLocalFiles(): Promise<{ deleted: number; errors: number }> {
    console.log('Cleaning up migrated local files...');
    
    let deleted = 0;
    let errors = 0;

    try {
      const uploadsDir = path.join(process.cwd(), 'uploads');
      const files = fs.readdirSync(uploadsDir);
      
      for (const file of files) {
        try {
          const filePath = path.join(uploadsDir, file);
          fs.unlinkSync(filePath);
          deleted++;
          console.log(`Deleted: ${file}`);
        } catch (error) {
          errors++;
          console.error(`Failed to delete ${file}:`, error);
        }
      }
      
      console.log(`Cleanup completed: ${deleted} files deleted, ${errors} errors`);
      return { deleted, errors };
      
    } catch (error) {
      console.error('Cleanup error:', error);
      throw error;
    }
  }
}

export const imageMigration = new ImageMigrationService();