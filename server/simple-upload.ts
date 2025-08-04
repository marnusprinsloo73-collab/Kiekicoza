import { Request, Response } from 'express';
import { storage } from './storage';
import { cloudStorage } from './cloud-storage';
import { insertFolderSchema, insertPhotoSchema } from '../shared/schema';
import multer from 'multer';
import { z } from 'zod';

// Simple memory storage for development - unlimited folder size
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { 
    fileSize: 15 * 1024 * 1024, // 15MB per file
    files: undefined, // No limit on number of files
    fieldSize: 50 * 1024 * 1024, // 50MB field size for large folders
    fieldNameSize: 1000, // Increased for long file paths
    fields: 100 // Allow more metadata fields
  }
});

export async function simpleUploadHandler(req: Request, res: Response) {
  console.log('🚀 Simple upload handler started:', {
    userId: req.session?.userId,
    userRole: req.session?.userRole,
    hasFiles: !!req.files,
    fileCount: req.files ? (Array.isArray(req.files) ? req.files.length : Object.keys(req.files).length) : 0,
    body: req.body
  });

  try {
    // Check authentication
    if (!req.session?.userId) {
      console.error('❌ No authentication');
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userId = req.session.userId;
    const userRole = req.session.userRole;
    
    // Parse request data
    const { eventId, folderName } = req.body;
    const files = req.files as Express.Multer.File[];

    if (!eventId || !folderName || !files || files.length === 0) {
      return res.status(400).json({ 
        error: 'Missing required fields: eventId, folderName, or files' 
      });
    }

    console.log('📁 Processing upload:', {
      eventId: parseInt(eventId),
      folderName,
      fileCount: files.length,
      userId,
      userRole
    });

    // Verify event access with collaborator support
    const event = await storage.getEvent(parseInt(eventId));
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    console.log(`📁 Event found:`, {
      eventId: event.id,
      organizerId: event.organizerId,
      eventName: event.name
    });

    // Check if user is organizer, collaborator, or super admin
    const isOrganizer = event.organizerId === userId;
    
    // Check collaboration status using the same query as in routes.ts
    const { db } = await import('./storage');
    const { eventCollaborators } = await import('../shared/schema');
    const { and, eq } = await import('drizzle-orm');
    
    const isCollaborator = await db.select()
      .from(eventCollaborators)
      .where(and(
        eq(eventCollaborators.eventId, parseInt(eventId)),
        eq(eventCollaborators.photographerId, userId),
        eq(eventCollaborators.status, "active")
      ))
      .limit(1);

    // Super admin has access to all functionality
    const isSuperAdmin = userRole === 'super_admin' || userRole === 'admin';

    console.log(`📁 Permission check:`, {
      userId,
      eventId: parseInt(eventId),
      isOrganizer,
      isCollaborator: isCollaborator.length > 0,
      isSuperAdmin,
      userRole,
      organizerId: event.organizerId
    });

    const hasPermission = isOrganizer || isCollaborator.length > 0 || isSuperAdmin;

    if (!hasPermission) {
      console.error(`❌ Access denied for upload:`, {
        userId,
        eventId: parseInt(eventId),
        isOrganizer,
        isCollaborator: isCollaborator.length > 0,
        isSuperAdmin,
        userRole
      });
      return res.status(403).json({ error: 'Access denied - only event organizers and collaborators can upload' });
    }

    console.log('✅ Permission granted, creating folder...');

    // Create folder
    const folderData = {
      name: folderName,
      eventId: parseInt(eventId),
      parentFolderId: null,
      type: "gallery" as const,
      isPublic: true,
      depth: 0,
      path: "",
      sortOrder: 0,
      isArchived: false,
      photographerId: userId
    };

    const folder = await storage.createFolder(folderData);
    console.log('✅ Folder created:', folder.id);

    // Upload photos
    const uploadResults = [];
    const uploadErrors = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        console.log(`📷 Uploading ${i + 1}/${files.length}: ${file.originalname}`);
        
        // Upload to cloud storage
        const uploadResult = await cloudStorage.uploadPhoto(file, 'photo');
        
        // Create photo record
        const photoData = {
          url: uploadResult.url,
          thumbnailUrl: uploadResult.thumbnailUrl || uploadResult.url,
          fileName: file.originalname,
          uploaderId: userId,
          photographerId: userId,
          eventId: parseInt(eventId),
          folderId: folder.id,
          storageProvider: cloudStorage.getStorageInfo().provider,
          storageKey: uploadResult.key,
          fileSize: file.size,
          mimeType: file.mimetype,
          title: file.originalname.replace(/\.[^/.]+$/, ''), // Remove extension
          price: "25.00", // Default price
          isPublic: true,
          validationStatus: "approved",
          tags: []
        };

        const photo = await storage.createPhoto(photoData);
        uploadResults.push({
          fileName: file.originalname,
          photoId: photo.id,
          url: photo.url
        });
        
        console.log(`✅ Photo uploaded: ${file.originalname}`);
      } catch (error) {
        console.error(`❌ Failed to upload ${file.originalname}:`, error);
        uploadErrors.push({
          fileName: file.originalname,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    console.log('🎉 Upload complete:', {
      folderId: folder.id,
      successful: uploadResults.length,
      failed: uploadErrors.length
    });

    res.json({
      success: true,
      folder: {
        id: folder.id,
        name: folder.name
      },
      uploadResults,
      uploadErrors,
      summary: {
        total: files.length,
        successful: uploadResults.length,
        failed: uploadErrors.length
      }
    });

  } catch (error) {
    console.error('❌ Simple upload error:', error);
    res.status(500).json({ 
      error: 'Upload failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

export const uploadMultiplePhotos = upload.array('photos'); // No limit on number of photos