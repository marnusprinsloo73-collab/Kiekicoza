import type { Express } from "express";
import { createServer, type Server } from "http";
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import sharp from "sharp";
import { storage } from "./storage";
import { insertEventSchema, insertFolderSchema, insertPhotoSchema, insertOrderSchema, insertUserSchema, insertCartSchema, insertDownloadSchema, insertNotificationSchema } from "@shared/schema";
import { z } from "zod";
import "./types";
import { payfastService } from "./payfast";

// Configure multer for file uploads
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
  }),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp|heic|heif/;
    const allowedMimeTypes = [
      'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
      'image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence'
    ];
    
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedMimeTypes.includes(file.mimetype.toLowerCase()) || 
                    allowedTypes.test(file.mimetype);
    
    console.log('File upload validation:', {
      filename: file.originalname,
      mimetype: file.mimetype,
      extname: path.extname(file.originalname),
      accepted: mimetype && extname
    });
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed: JPEG, PNG, GIF, WebP, HEIC, HEIF`));
    }
  }
});

// Authentication middleware
function requireAuth(req: any, res: any, next: any) {
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  next();
}

// Authorization middleware for photographers
function requirePhotographer(req: any, res: any, next: any) {
  if (!req.session?.userRole || req.session.userRole !== "photographer") {
    return res.status(403).json({ message: "Photographer access required" });
  }
  next();
}

// Authorization middleware for admin
function requireAdmin(req: any, res: any, next: any) {
  if (!req.session?.userRole || req.session.userRole !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Initialize database with sample data
  await storage.seedData();

  // Serve uploaded files statically
  app.use('/uploads', express.static('uploads'));

  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const userData = insertUserSchema.parse(req.body);
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(userData.email);
      if (existingUser) {
        return res.status(400).json({ message: "User already exists" });
      }

      // Create user (password will be hashed in the storage layer)
      const user = await storage.createUser(userData);
      
      // Set session
      req.session.userId = user.id;
      req.session.userRole = user.role;
      
      res.json({
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName
      });
    } catch (error) {
      res.status(400).json({ error: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      
      const user = await storage.getUserByEmail(email);
      if (!user || user.password !== password) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      // Set session
      req.session.userId = user.id;
      req.session.userRole = user.role;
      
      res.json({
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName
      });
    } catch (error) {
      res.status(400).json({ error: "Login failed" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err: any) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ message: "Logged out successfully" });
    });
  });

  app.get("/api/auth/me", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
      }
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json({
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  // Get user by ID (for photographer details)
  app.get("/api/users/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid user ID" });
      }

      const user = await storage.getUser(id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Return user without password
      res.json({
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  // Events routes
  app.get("/api/events", async (req, res) => {
    try {
      const { isPublic, schoolAffiliation } = req.query;
      let events = await storage.getEvents(isPublic === "true" ? true : undefined);
      
      // CRITICAL SAFETY: Hide school-affiliated events from public listings
      // Only show school events when specifically requested with schoolAffiliation parameter
      if (!schoolAffiliation) {
        events = events.filter(event => !event.schoolAffiliation || event.schoolAffiliation === 'general');
      } else {
        // Filter by specific school affiliation when requested
        events = events.filter(event => event.schoolAffiliation === schoolAffiliation);
      }
      
      // Add photo counts to each event
      const eventsWithCounts = await Promise.all(
        events.map(async (event) => {
          const photos = await storage.getEventPhotos(event.id);
          return {
            ...event,
            photoCount: photos.length
          };
        })
      );
      
      res.json(eventsWithCounts);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch events" });
    }
  });

  app.get("/api/events/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      const event = await storage.getEvent(id);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // CRITICAL SAFETY: Block access to school-affiliated events unless user is authenticated and authorized
      if (event.schoolAffiliation && event.schoolAffiliation !== 'general') {
        if (!req.session.userId) {
          return res.status(403).json({ error: "Access denied - authentication required" });
        }
        
        // Only allow event organizer, collaborators, or photographers to access school events
        const isAuthorized = event.organizerId === req.session.userId || 
                           (event.collaboratorIds || []).includes(req.session.userId);
        
        if (!isAuthorized) {
          return res.status(403).json({ error: "Access denied - insufficient permissions" });
        }
      }

      res.json(event);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch event" });
    }
  });

  app.post("/api/events", requireAuth, upload.single('coverImage'), async (req, res) => {
    try {
      console.log("Event creation request received:");
      console.log("Session userId:", req.session.userId);
      console.log("Request body:", JSON.stringify(req.body, null, 2));
      console.log("Uploaded file:", req.file);
      
      // Handle cover image upload
      let coverImageUrl = null;
      if (req.file) {
        coverImageUrl = `/uploads/${req.file.filename}`;
      }
      
      // Parse tags if they're a JSON string
      let tags = null;
      if (req.body.tags) {
        try {
          tags = JSON.parse(req.body.tags);
        } catch {
          tags = req.body.tags;
        }
      }

      // Parse collaborators and convert emails to user IDs
      let collaboratorIds = [];
      if (req.body.collaborators) {
        try {
          const collaboratorEmails = Array.isArray(req.body.collaborators) 
            ? req.body.collaborators 
            : JSON.parse(req.body.collaborators);
          
          // Convert emails to user IDs
          for (const email of collaboratorEmails) {
            const user = await storage.getUserByEmail(email.trim());
            if (user) {
              collaboratorIds.push(user.id);
            }
          }
        } catch (error) {
          console.log("Error parsing collaborators:", error);
        }
      }

      const eventData = insertEventSchema.parse({
        ...req.body,
        startDate: new Date(req.body.startDate),
        endDate: new Date(req.body.endDate),
        isPublic: req.body.isPublic === 'true' || req.body.isPublic === true,
        coverImageUrl,
        tags,
        collaboratorIds,
        organizerId: req.session.userId,
        status: req.body.status || 'upcoming'
      });
      
      console.log("Parsed event data:", JSON.stringify(eventData, null, 2));
      
      const event = await storage.createEvent(eventData);
      console.log("Event created successfully:", event.id);

      // Create notifications for collaborators
      if (collaboratorIds.length > 0) {
        for (const collaboratorId of collaboratorIds) {
          await storage.createNotification({
            userId: collaboratorId,
            type: "collaborator_invite",
            title: "Event Collaboration Invitation",
            message: `You've been invited to collaborate on "${event.name}"`,
            eventId: event.id
          });
        }
      }

      res.status(201).json(event);
    } catch (error) {
      console.error("Event creation error:", error);
      if (error instanceof z.ZodError) {
        console.error("Zod validation errors:", JSON.stringify(error.errors, null, 2));
        return res.status(400).json({ 
          error: "Invalid event data", 
          details: error.errors,
          requestBody: req.body,
          sessionInfo: { userId: req.session.userId, userRole: req.session.userRole }
        });
      }
      console.error("Storage error:", error);
      res.status(500).json({ error: "Failed to create event", details: error instanceof Error ? error.message : String(error) });
    }
  });

  app.patch("/api/events/:id", requireAuth, upload.single('coverImage'), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      // Check if user owns the event
      const existingEvent = await storage.getEvent(id);
      if (!existingEvent || existingEvent.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Parse form data
      const eventData: any = {
        name: req.body.name,
        description: req.body.description || null,
        location: req.body.location || null,
        isPublic: req.body.isPublic === 'true',
        status: req.body.status || 'upcoming',
      };

      // Handle dates
      if (req.body.startDate) {
        eventData.startDate = new Date(req.body.startDate);
      }
      if (req.body.endDate) {
        eventData.endDate = new Date(req.body.endDate);
      }

      // Handle tags
      if (req.body.tags) {
        try {
          eventData.tags = JSON.parse(req.body.tags);
        } catch {
          eventData.tags = [];
        }
      }

      // Handle cover image
      if (req.file) {
        eventData.coverImageUrl = `/uploads/${req.file.filename}`;
      }

      // Handle collaborators
      if (req.body.collaborators) {
        try {
          const collaboratorEmails = JSON.parse(req.body.collaborators);
          const collaboratorIds = [];
          
          for (const email of collaboratorEmails) {
            const user = await storage.getUserByEmail(email);
            if (user) {
              collaboratorIds.push(user.id);
            }
          }
          
          eventData.collaboratorIds = collaboratorIds;
        } catch {
          eventData.collaboratorIds = [];
        }
      }

      const event = await storage.updateEvent(id, eventData);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      res.json(event);
    } catch (error) {
      console.error("Error updating event:", error);
      res.status(500).json({ error: "Failed to update event" });
    }
  });

  app.delete("/api/events/:id", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      // Check if user owns the event
      const existingEvent = await storage.getEvent(id);
      if (!existingEvent || existingEvent.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const deleted = await storage.deleteEvent(id);
      if (!deleted) {
        return res.status(404).json({ error: "Event not found" });
      }

      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete event" });
    }
  });

  // Folders routes
  app.get("/api/events/:eventId/folders", async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const { type, parentFolderId } = req.query;
      
      if (isNaN(eventId)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      let folders;
      if (type && (type === 'folder' || type === 'gallery')) {
        const parentId = parentFolderId ? parseInt(parentFolderId as string) : undefined;
        folders = await storage.getFoldersByType(eventId, type as 'folder' | 'gallery', parentId);
      } else {
        folders = await storage.getEventFolders(eventId);
      }
      
      res.json(folders);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch folders" });
    }
  });

  app.get("/api/folders/:id/children", async (req, res) => {
    try {
      const folderId = parseInt(req.params.id);
      if (isNaN(folderId)) {
        return res.status(400).json({ error: "Invalid folder ID" });
      }

      const children = await storage.getFolderChildren(folderId);
      res.json(children);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch folder children" });
    }
  });

  app.post("/api/folders", requireAuth, async (req, res) => {
    try {
      const folderData = insertFolderSchema.parse(req.body);
      
      // Verify user owns the event
      const event = await storage.getEvent(folderData.eventId);
      if (!event || event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const folder = await storage.createFolder(folderData);
      res.status(201).json(folder);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid folder data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create folder" });
    }
  });

  // Enhanced folder operations
  app.get("/api/folders/:id/path", async (req, res) => {
    try {
      const folderId = parseInt(req.params.id);
      if (isNaN(folderId)) {
        return res.status(400).json({ error: "Invalid folder ID" });
      }

      const path = await storage.getFolderPath(folderId);
      res.json(path);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch folder path" });
    }
  });

  app.get("/api/folders/:id/stats", async (req, res) => {
    try {
      const folderId = parseInt(req.params.id);
      if (isNaN(folderId)) {
        return res.status(400).json({ error: "Invalid folder ID" });
      }

      const stats = await storage.getFolderStats(folderId);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch folder stats" });
    }
  });

  app.put("/api/folders/:id/move", requireAuth, async (req, res) => {
    try {
      const folderId = parseInt(req.params.id);
      const { newParentId } = req.body;
      
      if (isNaN(folderId)) {
        return res.status(400).json({ error: "Invalid folder ID" });
      }

      // Verify user has permission to modify the folder
      const folder = await storage.getFolder(folderId);
      if (!folder) {
        return res.status(404).json({ error: "Folder not found" });
      }

      const event = await storage.getEvent(folder.eventId);
      if (!event || event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const updatedFolder = await storage.moveFolder(folderId, newParentId || null);
      res.json(updatedFolder);
    } catch (error) {
      res.status(500).json({ error: "Failed to move folder" });
    }
  });

  app.post("/api/folders/:id/duplicate", requireAuth, async (req, res) => {
    try {
      const folderId = parseInt(req.params.id);
      const { newEventId, newParentId } = req.body;
      
      if (isNaN(folderId)) {
        return res.status(400).json({ error: "Invalid folder ID" });
      }

      // Verify user has permission
      const folder = await storage.getFolder(folderId);
      if (!folder) {
        return res.status(404).json({ error: "Folder not found" });
      }

      const event = await storage.getEvent(folder.eventId);
      if (!event || event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const duplicatedFolder = await storage.duplicateFolder(folderId, newEventId, newParentId);
      res.status(201).json(duplicatedFolder);
    } catch (error) {
      res.status(500).json({ error: "Failed to duplicate folder" });
    }
  });

  app.patch("/api/folders/:id/archive", requireAuth, async (req, res) => {
    try {
      const folderId = parseInt(req.params.id);
      
      if (isNaN(folderId)) {
        return res.status(400).json({ error: "Invalid folder ID" });
      }

      // Verify user has permission
      const folder = await storage.getFolder(folderId);
      if (!folder) {
        return res.status(404).json({ error: "Folder not found" });
      }

      const event = await storage.getEvent(folder.eventId);
      if (!event || event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const archived = await storage.archiveFolder(folderId);
      if (!archived) {
        return res.status(404).json({ error: "Folder not found" });
      }

      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to archive folder" });
    }
  });

  app.get("/api/events/:eventId/folders/search", async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const { q: query } = req.query;
      
      if (isNaN(eventId)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      if (!query || typeof query !== 'string') {
        return res.status(400).json({ error: "Search query is required" });
      }

      const folders = await storage.searchFolders(eventId, query);
      res.json(folders);
    } catch (error) {
      res.status(500).json({ error: "Failed to search folders" });
    }
  });

  app.post("/api/folders/bulk", requireAuth, async (req, res) => {
    try {
      const { folders: folderList } = req.body;
      
      if (!Array.isArray(folderList) || folderList.length === 0) {
        return res.status(400).json({ error: "Invalid folder list" });
      }

      // Verify user has permission for all events
      const uniqueEventIds = new Set(folderList.map((f: any) => f.eventId));
      const eventIds = Array.from(uniqueEventIds);
      for (const eventId of eventIds) {
        const event = await storage.getEvent(eventId);
        if (!event || event.organizerId !== req.session.userId) {
          return res.status(403).json({ error: "Access denied" });
        }
      }

      const validatedFolders = folderList.map(folder => insertFolderSchema.parse(folder));
      const createdFolders = await storage.bulkCreateFolders(validatedFolders);
      
      res.status(201).json(createdFolders);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid folder data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create folders" });
    }
  });

  // Photos routes
  app.get("/api/events/:eventId/photos", async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const folderId = req.query.folderId ? parseInt(req.query.folderId as string) : undefined;
      
      if (isNaN(eventId)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      const photos = await storage.getEventPhotos(eventId, folderId);
      res.json(photos);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch photos" });
    }
  });

  app.get("/api/photos/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      const photo = await storage.getPhoto(id);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      res.json(photo);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch photo" });
    }
  });

  // File upload endpoint
  app.post("/api/upload", requireAuth, requirePhotographer, upload.array('photos', 10), async (req, res) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ error: "No files uploaded" });
      }

      const uploadedFiles = files.map(file => ({
        filename: file.filename,
        originalname: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        url: `/uploads/${file.filename}`
      }));

      res.json({ files: uploadedFiles });
    } catch (error) {
      res.status(500).json({ error: "File upload failed" });
    }
  });

  // Photo upload with file and metadata
  app.post("/api/photos/upload", requireAuth, upload.single('photo'), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "No photo uploaded" });
      }

      const metadata = JSON.parse(req.body.metadata || '{}');
      
      // Generate optimized thumbnail
      const thumbnailFilename = `thumb_${file.filename}`;
      const thumbnailPath = path.join('uploads', thumbnailFilename);
      
      try {
        await sharp(file.path)
          .resize(400, 400, { 
            fit: 'cover', 
            position: 'center' 
          })
          .jpeg({ quality: 80, progressive: true })
          .toFile(thumbnailPath);
      } catch (error) {
        console.error('Thumbnail generation error:', error);
      }
      
      const photoData = insertPhotoSchema.parse({
        ...metadata,
        url: `/uploads/${file.filename}`,
        thumbnailUrl: `/uploads/${thumbnailFilename}`,
        uploaderId: req.session.userId
      });
      
      // Verify user owns the event
      const event = await storage.getEvent(photoData.eventId);
      const userId = req.session.userId!;
      if (!event || (event.organizerId !== userId && !event.collaboratorIds?.includes(userId))) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const photo = await storage.createPhoto(photoData);
      res.status(201).json(photo);
    } catch (error) {
      console.error("Photo upload error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid photo data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to upload photo", details: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post("/api/photos", requireAuth, async (req, res) => {
    try {
      const photoData = insertPhotoSchema.parse({
        ...req.body,
        uploaderId: req.session.userId
      });
      
      // Verify user owns the event
      const event = await storage.getEvent(photoData.eventId);
      const userId = req.session.userId!;
      if (!event || (event.organizerId !== userId && !event.collaboratorIds?.includes(userId))) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const photo = await storage.createPhoto(photoData);
      res.status(201).json(photo);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid photo data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create photo" });
    }
  });

  app.patch("/api/photos/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      const photo = await storage.updatePhoto(id, req.body);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      res.json(photo);
    } catch (error) {
      res.status(500).json({ error: "Failed to update photo" });
    }
  });

  app.delete("/api/photos/:id", requireAuth, requirePhotographer, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      // Get photo to verify ownership
      const photo = await storage.getPhoto(id);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      // Get event to check if user is organizer or uploader
      const event = await storage.getEvent(photo.eventId);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Check if user is the photo uploader or event organizer
      if (photo.uploaderId !== req.session.userId && event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "You can only delete your own photos or photos from events you organize" });
      }

      const deleted = await storage.deletePhoto(id);
      if (!deleted) {
        return res.status(404).json({ error: "Photo not found" });
      }

      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete photo" });
    }
  });

  // Search photos
  app.get("/api/search/photos", async (req, res) => {
    try {
      const { q } = req.query;
      if (!q || typeof q !== "string") {
        return res.status(400).json({ error: "Search query is required" });
      }

      const photos = await storage.searchPhotos(q);
      res.json(photos);
    } catch (error) {
      res.status(500).json({ error: "Failed to search photos" });
    }
  });

  // Orders routes
  app.post("/api/orders", async (req, res) => {
    try {
      const orderData = insertOrderSchema.parse(req.body);
      const order = await storage.createOrder(orderData);
      res.status(201).json(order);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid order data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create order" });
    }
  });

  app.get("/api/orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid order ID" });
      }

      const order = await storage.getOrder(id);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      res.json(order);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch order" });
    }
  });

  app.get("/api/orders/user/:email", async (req, res) => {
    try {
      const { email } = req.params;
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      const orders = await storage.getUserOrders(email);
      res.json(orders);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user orders" });
    }
  });

  app.patch("/api/orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid order ID" });
      }

      const order = await storage.updateOrder(id, req.body);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      res.json(order);
    } catch (error) {
      res.status(500).json({ error: "Failed to update order" });
    }
  });

  // Cart routes
  app.get("/api/cart/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      if (!sessionId) {
        return res.status(400).json({ error: "Session ID is required" });
      }

      const cart = await storage.getCart(sessionId);
      if (!cart) {
        return res.json({ sessionId, photoIds: [], total: "0" });
      }

      // Get full photo details for cart items
      const photos = await Promise.all(
        (cart.photoIds || []).map(id => storage.getPhoto(id))
      );
      const validPhotos = photos.filter(photo => photo);

      res.json({
        ...cart,
        photos: validPhotos
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch cart" });
    }
  });

  app.post("/api/cart/:sessionId/add", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const { photoId } = req.body;

      if (!sessionId || !photoId) {
        return res.status(400).json({ error: "Session ID and photo ID are required" });
      }

      const cart = await storage.addToCart(sessionId, parseInt(photoId));
      res.json(cart);
    } catch (error) {
      res.status(500).json({ error: "Failed to add item to cart" });
    }
  });

  app.delete("/api/cart/:sessionId/remove/:photoId", async (req, res) => {
    try {
      const { sessionId, photoId } = req.params;

      if (!sessionId || !photoId) {
        return res.status(400).json({ error: "Session ID and photo ID are required" });
      }

      const cart = await storage.removeFromCart(sessionId, parseInt(photoId));
      res.json(cart);
    } catch (error) {
      res.status(500).json({ error: "Failed to remove item from cart" });
    }
  });

  app.delete("/api/cart/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      if (!sessionId) {
        return res.status(400).json({ error: "Session ID is required" });
      }

      const cleared = await storage.clearCart(sessionId);
      if (!cleared) {
        return res.status(404).json({ error: "Cart not found" });
      }

      res.json({ message: "Cart cleared successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to clear cart" });
    }
  });

  // Download routes
  app.get("/api/orders/:orderId/downloads", async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId)) {
        return res.status(400).json({ error: "Invalid order ID" });
      }

      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      const downloads = await storage.getOrderDownloads(orderId);
      
      // Get photo details for each download
      const downloadsWithPhotos = await Promise.all(
        downloads.map(async (download) => {
          const photo = await storage.getPhoto(download.photoId);
          return { ...download, photo };
        })
      );

      res.json({
        order,
        downloads: downloadsWithPhotos
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch downloads" });
    }
  });

  // Actual file download endpoint
  app.get("/api/downloads/:orderId/:photoId", async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      const photoId = parseInt(req.params.photoId);
      
      if (isNaN(orderId) || isNaN(photoId)) {
        return res.status(400).json({ error: "Invalid order ID or photo ID" });
      }

      // Find the download record
      const downloads = await storage.getOrderDownloads(orderId);
      const download = downloads.find(d => d.photoId === photoId);
      
      if (!download) {
        return res.status(404).json({ error: "Download not found" });
      }

      // Check if download is still valid
      if (download.expiresAt && new Date() > new Date(download.expiresAt)) {
        return res.status(410).json({ error: "Download has expired" });
      }

      // Check download limit
      if (download.maxDownloads && download.downloadCount >= download.maxDownloads) {
        return res.status(429).json({ error: "Download limit exceeded" });
      }

      // Get photo details
      const photo = await storage.getPhoto(photoId);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      // Increment download count
      await storage.updateDownload(download.id, {
        downloadCount: download.downloadCount + 1
      });

      // Get the original file path
      const filePath = path.join(process.cwd(), photo.url.replace('/uploads/', 'uploads/'));
      
      // Check if file exists
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: "Photo file not found" });
      }

      // Optimize image for download
      try {
        const optimizedImage = await sharp(filePath)
          .jpeg({ quality: 95, progressive: true })
          .resize(null, null, { withoutEnlargement: true })
          .toBuffer();

        // Set appropriate headers
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Content-Disposition', `attachment; filename="${photo.title || `photo-${photoId}`}.jpg"`);
        res.setHeader('Content-Length', optimizedImage.length);
        
        res.send(optimizedImage);
      } catch (imageError) {
        console.error('Image optimization error:', imageError);
        // Fallback to original file
        res.download(filePath, `${photo.title || `photo-${photoId}`}.jpg`);
      }
    } catch (error) {
      console.error('Download error:', error);
      res.status(500).json({ error: "Failed to process download" });
    }
  });



  // Photo watermarking endpoint
  app.post("/api/photos/:id/watermark", requireAuth, requirePhotographer, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      const photo = await storage.getPhoto(id);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      // Check ownership
      if (photo.uploaderId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const { watermarkText, opacity = 0.5 } = req.body;
      
      // In a real implementation, this would process the image with watermark
      // For now, we'll simulate by updating the watermark URL
      const watermarkUrl = `${photo.url}?watermark=${encodeURIComponent(watermarkText)}&opacity=${opacity}`;
      
      const updatedPhoto = await storage.updatePhoto(id, {
        watermarkUrl
      });

      res.json(updatedPhoto);
    } catch (error) {
      res.status(500).json({ error: "Failed to add watermark" });
    }
  });

  // Advanced photo search with filters
  app.get("/api/photos/search", async (req, res) => {
    try {
      const { q, eventId, minPrice, maxPrice, tags } = req.query;
      
      let photos = await storage.searchPhotos(q as string || "");
      
      // Apply filters
      if (eventId) {
        const eventIdNum = parseInt(eventId as string);
        photos = photos.filter(photo => photo.eventId === eventIdNum);
      }
      
      if (minPrice) {
        const min = parseFloat(minPrice as string);
        photos = photos.filter(photo => parseFloat(photo.price) >= min);
      }
      
      if (maxPrice) {
        const max = parseFloat(maxPrice as string);
        photos = photos.filter(photo => parseFloat(photo.price) <= max);
      }
      
      if (tags) {
        const tagArray = (tags as string).split(',');
        photos = photos.filter(photo => 
          photo.tags && photo.tags.some(tag => 
            tagArray.some(searchTag => tag.toLowerCase().includes(searchTag.toLowerCase()))
          )
        );
      }

      res.json(photos);
    } catch (error) {
      res.status(500).json({ error: "Failed to search photos" });
    }
  });

  // User events route
  app.get("/api/users/:userId/events", requireAuth, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) {
        return res.status(400).json({ error: "Invalid user ID" });
      }

      // Check if user is accessing their own events
      if (req.session.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      console.log(`Fetching events for user ${userId}`);
      const userEvents = await storage.getUserEvents(userId);
      console.log(`Found ${userEvents.length} events for user ${userId}`);
      res.json(userEvents);
    } catch (error) {
      console.error("Error fetching user events:", error);
      res.status(500).json({ error: "Failed to fetch user events" });
    }
  });

  // User dashboard stats with enhanced analytics
  app.get("/api/users/:userId/stats", requireAuth, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) {
        return res.status(400).json({ error: "Invalid user ID" });
      }

      // Check if user is accessing their own stats or is an admin
      if (req.session.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const userEvents = await storage.getUserEvents(userId);
      const userPhotos = await storage.getUserPhotos(userId);
      
      // Calculate revenue from orders (simplified calculation)
      const userPhotoIds = userPhotos.map(photo => photo.id);
      const allOrders = await Promise.all(
        userPhotoIds.map(async (photoId) => {
          // This is a simplified approach - in real implementation, 
          // you'd have a more efficient query
          return null; // Placeholder for order calculations
        })
      );

      const stats = {
        totalEvents: userEvents.length,
        totalPhotos: userPhotos.length,
        activeEvents: userEvents.filter(event => event.status === "active").length,
        upcomingEvents: userEvents.filter(event => event.status === "upcoming").length,
        archivedEvents: userEvents.filter(event => event.status === "archived").length,
        photosSold: 0, // Would calculate from actual order data
        revenue: 0, // Would calculate from actual order data
        averagePhotoPrice: userPhotos.length > 0 
          ? (userPhotos.reduce((sum, photo) => sum + parseFloat(photo.price), 0) / userPhotos.length).toFixed(2)
          : "0.00"
      };

      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user stats" });
    }
  });

  // Admin routes
  app.get("/api/admin/users", requireAuth, requireAdmin, async (req, res) => {
    try {
      // In a real implementation, you'd have a proper user management query
      res.json({ message: "Admin user management endpoint - would list all users" });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.get("/api/admin/analytics", requireAuth, requireAdmin, async (req, res) => {
    try {
      // Platform-wide analytics
      const totalUsers = 1; // Would query actual user count
      const totalEvents = 1; // Would query actual event count
      const totalPhotos = 4; // Would query actual photo count
      const totalOrders = 0; // Would query actual order count
      
      const analytics = {
        platform: {
          totalUsers,
          totalEvents,
          totalPhotos,
          totalOrders,
          revenue: "0.00"
        },
        recent: {
          newUsersThisWeek: 0,
          newEventsThisWeek: 1,
          newPhotosThisWeek: 4,
          ordersThisWeek: 0
        }
      };

      res.json(analytics);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  app.patch("/api/admin/events/:id/status", requireAuth, requireAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { status } = req.body;
      
      if (!["upcoming", "active", "archived", "suspended"].includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }

      const event = await storage.updateEvent(id, { status });
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      res.json(event);
    } catch (error) {
      res.status(500).json({ error: "Failed to update event status" });
    }
  });

  // Bulk operations for photographers
  app.post("/api/photos/bulk-update", requireAuth, requirePhotographer, async (req, res) => {
    try {
      const { photoIds, updates } = req.body;
      
      if (!Array.isArray(photoIds) || photoIds.length === 0) {
        return res.status(400).json({ error: "Photo IDs array is required" });
      }

      const results = await Promise.all(
        photoIds.map(async (id) => {
          const photo = await storage.getPhoto(id);
          if (!photo || photo.uploaderId !== req.session.userId) {
            return { id, error: "Not found or access denied" };
          }
          return await storage.updatePhoto(id, updates);
        })
      );

      res.json({ updated: results.filter(r => r && !('error' in r)), errors: results.filter(r => r && 'error' in r) });
    } catch (error) {
      res.status(500).json({ error: "Bulk update failed" });
    }
  });

  app.post("/api/photos/bulk-pricing", requireAuth, requirePhotographer, async (req, res) => {
    try {
      const { eventId, priceMultiplier, fixedPrice } = req.body;
      
      const event = await storage.getEvent(eventId);
      if (!event || event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const photos = await storage.getEventPhotos(eventId);
      const updates = await Promise.all(
        photos.map(async (photo) => {
          let newPrice;
          if (fixedPrice) {
            newPrice = fixedPrice;
          } else if (priceMultiplier) {
            newPrice = (parseFloat(photo.price) * priceMultiplier).toFixed(2);
          } else {
            return photo;
          }
          
          return await storage.updatePhoto(photo.id, { price: newPrice });
        })
      );

      res.json({ message: "Pricing updated", updatedPhotos: updates.length });
    } catch (error) {
      res.status(500).json({ error: "Bulk pricing update failed" });
    }
  });

  // Photo analytics for photographers
  app.get("/api/photos/:id/analytics", requireAuth, requirePhotographer, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const photo = await storage.getPhoto(id);
      
      if (!photo || photo.uploaderId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // In a real implementation, you'd track views, likes, purchases etc.
      const analytics = {
        views: 0,
        likes: 0,
        downloads: 0,
        revenue: "0.00",
        lastViewed: null
      };

      res.json(analytics);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch photo analytics" });
    }
  });

  // Event collaboration
  app.post("/api/events/:id/collaborators", requireAuth, requirePhotographer, async (req, res) => {
    try {
      const eventId = parseInt(req.params.id);
      const { collaboratorEmail } = req.body;
      
      const event = await storage.getEvent(eventId);
      if (!event || event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const collaborator = await storage.getUserByEmail(collaboratorEmail);
      if (!collaborator) {
        return res.status(404).json({ error: "User not found" });
      }

      const currentCollaborators = event.collaboratorIds || [];
      if (!currentCollaborators.includes(collaborator.id)) {
        const updatedEvent = await storage.updateEvent(eventId, {
          collaboratorIds: [...currentCollaborators, collaborator.id]
        });

        // Create notification for the collaborator
        await storage.createNotification({
          userId: collaborator.id,
          type: "collaborator_invite",
          title: "Event Collaboration Invitation",
          message: `You've been invited to collaborate on "${event.name}"`,
          eventId: eventId
        });

        res.json(updatedEvent);
      } else {
        res.json({ message: "User is already a collaborator" });
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to add collaborator" });
    }
  });

  // Search routes
  app.get("/api/photos/search", async (req, res) => {
    try {
      const { q, eventId, minPrice, maxPrice, tags } = req.query;
      
      if (!q && !eventId && !tags) {
        return res.json([]);
      }

      let photos = await storage.searchPhotos(q as string || "");
      
      // Apply filters
      if (eventId) {
        photos = photos.filter(photo => photo.eventId === parseInt(eventId as string));
      }
      
      if (minPrice) {
        photos = photos.filter(photo => parseFloat(photo.price) >= parseFloat(minPrice as string));
      }
      
      if (maxPrice) {
        photos = photos.filter(photo => parseFloat(photo.price) <= parseFloat(maxPrice as string));
      }
      
      if (tags) {
        const tagArray = (tags as string).split(',').map(t => t.trim().toLowerCase());
        photos = photos.filter(photo => 
          photo.tags && photo.tags.some(tag => 
            tagArray.some(searchTag => tag.toLowerCase().includes(searchTag))
          )
        );
      }

      res.json(photos);
    } catch (error) {
      res.status(500).json({ error: "Search failed" });
    }
  });

  app.get("/api/events/search", async (req, res) => {
    try {
      const { q } = req.query;
      
      if (!q) {
        return res.json([]);
      }

      const events = await storage.getEvents(true);
      const searchTerm = (q as string).toLowerCase();
      
      const filteredEvents = events.filter(event => 
        event.name.toLowerCase().includes(searchTerm) ||
        (event.location && event.location.toLowerCase().includes(searchTerm)) ||
        (event.description && event.description.toLowerCase().includes(searchTerm))
      );

      res.json(filteredEvents);
    } catch (error) {
      res.status(500).json({ error: "Event search failed" });
    }
  });

  // Checkout route - Initialize Payfast payment
  app.post("/api/checkout", async (req, res) => {
    try {
      const { sessionId, buyerName, buyerEmail, photoIds, total, currency = 'ZAR', shippingAddress } = req.body;
      
      console.log('Checkout request data:', { sessionId, buyerName, buyerEmail, photoIds, total, currency });
      
      if (!buyerName || !buyerEmail || !photoIds || !Array.isArray(photoIds) || photoIds.length === 0) {
        console.log('Validation failed:', { buyerName: !!buyerName, buyerEmail: !!buyerEmail, photoIds, isArray: Array.isArray(photoIds) });
        return res.status(400).json({ error: "Missing required fields or invalid photo selection" });
      }

      // Get photos to create order description
      const photos = await Promise.all(
        photoIds.map((id: number) => storage.getPhoto(id))
      );
      const validPhotos = photos.filter(Boolean);
      
      if (validPhotos.length === 0) {
        return res.status(400).json({ error: "No valid photos found" });
      }

      // Create order in pending state
      const orderId = `ORDER_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const order = await storage.createOrder({
        buyerName,
        buyerEmail,
        paymentMethod: "payfast",
        total,
        status: "pending",
        currency,
        photoIds,
        paymentIntentId: orderId,
        shippingAddress: shippingAddress || null
      });

      // Generate Payfast payment data
      const baseUrl = process.env.NODE_ENV === 'production' 
        ? `https://${process.env.REPLIT_DEV_DOMAIN || 'localhost'}`
        : 'http://localhost:5000';

      const itemName = `${validPhotos.length} Photo${validPhotos.length > 1 ? 's' : ''}`;
      const itemDescription = validPhotos.map(p => p?.title || 'Photo').join(', ');

      const paymentData = payfastService.createPaymentData({
        orderId: order.id.toString(),
        amount: parseFloat(total),
        itemName,
        itemDescription,
        customerName: buyerName,
        customerEmail: buyerEmail,
        returnUrl: `${baseUrl}/checkout/success?orderId=${order.id}`,
        cancelUrl: `${baseUrl}/checkout/cancel?orderId=${order.id}`,
        notifyUrl: `${baseUrl}/api/payfast/notify`,
        customData: {
          str1: sessionId,
          str2: photoIds.join(','),
          str3: currency
        }
      });

      // Update order with payment intent ID
      await storage.updateOrder(order.id, {
        paymentIntentId: order.id.toString()
      });

      res.json({ 
        order, 
        paymentData,
        paymentUrl: payfastService.getPaymentUrl()
      });
    } catch (error) {
      console.error('Checkout error:', error);
      res.status(500).json({ error: "Checkout failed" });
    }
  });

  // Payfast ITN (Instant Transaction Notification) handler
  app.post("/api/payfast/notify", express.raw({ type: 'application/x-www-form-urlencoded' }), async (req, res) => {
    try {
      const body = req.body.toString();
      const params = new URLSearchParams(body);
      const itnData = Object.fromEntries(params.entries());

      console.log('Payfast ITN received:', itnData);

      // Validate the payment
      const isValid = await payfastService.validatePayment(itnData as any);
      
      if (!isValid) {
        console.error('Invalid Payfast ITN');
        return res.status(400).send('Invalid');
      }

      const orderId = parseInt(itnData.m_payment_id);
      const paymentStatus = itnData.payment_status;

      if (paymentStatus === 'COMPLETE') {
        // Update order status
        await storage.updateOrder(orderId, {
          status: 'completed',
          paymentIntentId: itnData.pf_payment_id
        });

        // Create download records for photos
        const photoIds = itnData.custom_str2?.split(',').map(id => parseInt(id)) || [];
        
        await Promise.all(
          photoIds.map(async (photoId: number) => {
            const downloadUrl = `${process.env.NODE_ENV === 'production' 
              ? `https://${process.env.REPLIT_DEV_DOMAIN || 'localhost'}`
              : 'http://localhost:5000'}/api/downloads/${orderId}/${photoId}`;
              
            return await storage.createDownload({
              orderId,
              photoId,
              downloadUrl,
              expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
            });
          })
        );

        // Clear the cart
        if (itnData.custom_str1) {
          await storage.clearCart(itnData.custom_str1);
        }
      } else {
        // Payment failed or cancelled
        await storage.updateOrder(orderId, {
          status: paymentStatus.toLowerCase()
        });
      }

      res.status(200).send('OK');
    } catch (error) {
      console.error('Payfast ITN error:', error);
      res.status(500).send('Error');
    }
  });

  // Analytics routes
  app.get("/api/users/:userId/analytics", requireAuth, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (req.session.userId !== userId && req.session.userRole !== 'admin') {
        return res.status(403).json({ error: "Access denied" });
      }

      // Get user's events and photos
      const events = await storage.getUserEvents(userId);
      const photos = await storage.getUserPhotos(userId);
      const orders = await storage.getUserOrders(""); // This would need to be modified to get orders by photographer

      // Calculate analytics
      const totalRevenue = orders.reduce((sum, order) => sum + parseFloat(order.total), 0);
      const totalSales = orders.length;
      const totalViews = photos.length * 25; // Mock data - would need view tracking
      const totalDownloads = orders.length * 2; // Mock data
      const averageOrderValue = totalSales > 0 ? totalRevenue / totalSales : 0;

      // Top performing events (by number of photos)
      const topPerformingEvents = events
        .sort((a, b) => {
          const aPhotos = photos.filter(p => p.eventId === a.id).length;
          const bPhotos = photos.filter(p => p.eventId === b.id).length;
          return bPhotos - aPhotos;
        })
        .slice(0, 5);

      // Top selling photos (mock data - would need sales tracking)
      const topSellingPhotos = photos.slice(0, 5);

      // Recent orders
      const recentOrders = orders.slice(0, 10);

      // Sales by month (mock data)
      const salesByMonth = [
        { month: "Jan", revenue: totalRevenue * 0.1, sales: Math.floor(totalSales * 0.1) },
        { month: "Feb", revenue: totalRevenue * 0.15, sales: Math.floor(totalSales * 0.15) },
        { month: "Mar", revenue: totalRevenue * 0.2, sales: Math.floor(totalSales * 0.2) }
      ];

      // Popular tags
      const allTags = photos.flatMap(photo => photo.tags || []);
      const tagCounts = allTags.reduce((acc, tag) => {
        acc[tag] = (acc[tag] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      
      const popularTags = Object.entries(tagCounts)
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      res.json({
        totalRevenue,
        totalSales,
        totalViews,
        totalDownloads,
        averageOrderValue,
        topPerformingEvents,
        topSellingPhotos,
        recentOrders,
        salesByMonth,
        popularTags
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  // Notification routes
  app.get("/api/notifications", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const notifications = await storage.getNotifications(userId);
      res.json(notifications);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  app.patch("/api/notifications/:id/read", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid notification ID" });
      }

      const notification = await storage.markNotificationRead(id);
      if (!notification) {
        return res.status(404).json({ error: "Notification not found" });
      }

      res.json(notification);
    } catch (error) {
      res.status(500).json({ error: "Failed to mark notification as read" });
    }
  });

  app.patch("/api/notifications/read-all", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      await storage.markAllNotificationsRead(userId);
      res.json({ message: "All notifications marked as read" });
    } catch (error) {
      res.status(500).json({ error: "Failed to mark all notifications as read" });
    }
  });

  // Backup monitoring endpoints
  app.get("/api/backup/status", requireAuth, async (req, res) => {
    try {
      // Only allow admin users to access backup status
      if (req.session.userRole !== 'admin') {
        return res.status(403).json({ error: "Admin access required" });
      }

      const { backupService } = await import("./backup-service");
      const status = await backupService.getBackupStatus();
      res.json(status);
    } catch (error) {
      res.status(500).json({ error: "Failed to get backup status" });
    }
  });

  app.post("/api/backup/verify/:photoId", requireAuth, async (req, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      if (isNaN(photoId)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      // Get photo to verify user access
      const photo = await storage.getPhoto(photoId);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      // Check if user has access to this photo
      const event = await storage.getEvent(photo.eventId);
      if (!event || (event.organizerId !== req.session.userId && req.session.userRole !== 'admin')) {
        return res.status(403).json({ error: "Access denied" });
      }

      const { backupService } = await import("./backup-service");
      const verified = await backupService.verifyBackup(photo.url);
      
      res.json({ 
        photoId, 
        verified,
        message: verified ? "Backup verified successfully" : "Backup verification failed"
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to verify backup" });
    }
  });

  app.post("/api/backup/recover/:photoId", requireAuth, async (req, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      if (isNaN(photoId)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      // Get photo to verify user access
      const photo = await storage.getPhoto(photoId);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      // Check if user has access to this photo
      const event = await storage.getEvent(photo.eventId);
      if (!event || (event.organizerId !== req.session.userId && req.session.userRole !== 'admin')) {
        return res.status(403).json({ error: "Access denied" });
      }

      const { backupService } = await import("./backup-service");
      const recovered = await backupService.recoverFromBackup(photo.url);
      
      res.json({ 
        photoId, 
        recovered,
        message: recovered ? "Photo recovered successfully" : "Photo recovery failed"
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to recover photo" });
    }
  });

  app.post("/api/backup/create-daily", requireAuth, async (req, res) => {
    try {
      // Only allow admin users to trigger manual backups
      if (req.session.userRole !== 'admin') {
        return res.status(403).json({ error: "Admin access required" });
      }

      const { backupService } = await import("./backup-service");
      const success = await backupService.createDailyBackup();
      
      res.json({ 
        success,
        message: success ? "Daily backup created successfully" : "Daily backup failed"
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to create daily backup" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
