import { Express } from "express";
import { z } from "zod";
import multer from "multer";
import path from "path";
import sharp from "sharp";
import bcrypt from "bcrypt";
import crypto from "crypto";
import fs from "fs";
import { createServer, Server } from "http";
import rateLimit from "express-rate-limit";
import { storage } from "./storage";
import { db } from "./db";
import { eq, desc, and, sql } from "drizzle-orm";
import { 
  insertUserSchema, 
  insertEventSchema, 
  insertFolderSchema, 
  insertPhotoSchema,
  insertOrderSchema,
  insertNotificationSchema,
  insertEventSubscriptionSchema,
  insertSchoolSchema,
  insertSchoolAdminSchema,
  insertSchoolPageSchema,
  photographerSales,
  photos,
  events,
  photoOrders,
  eventCollaborators,
  users,
  schools,
  schoolAdmins,
  schoolPages,
  folders
} from "@shared/schema";
import { payfastService } from "./payfast";
import { paymentFlowService } from "./payment-flow";
import { imageMigration } from "./image-migration";
import { cloudStorage } from "./cloud-storage";
import { emailService } from "./email-service";
import { abandonedCartService } from "./abandoned-cart-service";
import { collaborationService } from "./collaboration-service";
import { registerAdminRoutes } from "./admin-routes";
import { registerPhotographerRoutes } from "./photographer-routes";
import { registerCollaborationRoutes } from "./collaboration-routes";
import { updateEventsStatus } from "./event-status-utils";
import { createSlug, getEventBySlugOrId, generatePhotoShareUrl, generateEventShareUrl } from "./url-utils";

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
      // Keep original filename with timestamp to prevent collisions
      const timestamp = Date.now();
      const originalName = file.originalname;
      const safeName = `${timestamp}-${originalName}`;
      cb(null, safeName);
    }
  }),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB file size limit
    files: 300, // Allow more files per request
    fieldSize: 10 * 1024 * 1024, // 10MB field size limit
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'image/jpeg',
      'image/jpg', 
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif'
    ];
    
    const extname = path.extname(file.originalname).toLowerCase();
    const allowedExts = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'];
    
    console.log('File upload validation:', {
      filename: file.originalname,
      mimetype: file.mimetype,
      extname,
      accepted: allowedMimes.includes(file.mimetype) && allowedExts.includes(extname)
    });
    
    if (allowedMimes.includes(file.mimetype) && allowedExts.includes(extname)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Allowed: ${allowedExts.join(', ')}`));
    }
  }
});

function requireAuth(allowedRoles: string[] = []) {
  return (req: any, res: any, next: any) => {
    console.log(`🔐 Auth check - ${req.method} ${req.path}:`, {
      hasSession: !!req.session,
      userId: req.session?.userId,
      userRole: req.session?.userRole,
      sessionId: req.sessionID,
      cookies: req.headers?.cookie ? 'present' : 'missing',
      userAgent: req.headers?.['user-agent']?.substring(0, 50) + '...' || 'unknown',
      timestamp: new Date().toISOString()
    });
    
    if (!req.session?.userId) {
      console.error(`❌ Authentication failed - No userId in session:`, {
        session: req.session,
        sessionID: req.sessionID,
        headers: {
          cookie: req.headers?.cookie || 'none',
          authorization: req.headers?.authorization || 'none'
        }
      });
      return res.status(401).json({ error: "Authentication required" });
    }

    // Check role permissions if specified
    if (allowedRoles.length > 0 && !allowedRoles.includes(req.session.userRole)) {
      console.error(`❌ Authorization failed - Role ${req.session.userRole} not in ${allowedRoles}`);
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    
    next();
  };
}

// Helper function to check collaboration permissions
async function checkCollaborationPermissions(eventId: number, userId: number, userRole?: string) {
  try {
    // Get event details
    const event = await storage.getEvent(eventId);
    if (!event) {
      return { error: "Event not found", code: 404 };
    }

    // Check if user is organizer
    const isOrganizer = event.organizerId === userId;
    
    // Check if user is an active collaborator
    const collaborators = await db.select()
      .from(eventCollaborators)
      .where(and(
        eq(eventCollaborators.eventId, eventId),
        eq(eventCollaborators.photographerId, userId),
        eq(eventCollaborators.status, "active")
      ))
      .limit(1);

    const isCollaborator = collaborators.length > 0;
    
    // Super admin has access to all functionality
    const isSuperAdmin = userRole === 'super_admin';

    return {
      event,
      isOrganizer,
      isCollaborator,
      isSuperAdmin,
      hasPermission: isOrganizer || isCollaborator || isSuperAdmin,
      collaboratorData: isCollaborator ? collaborators[0] : null
    };
  } catch (error) {
    console.error("Error checking collaboration permissions:", error);
    return { error: "Failed to check permissions", code: 500 };
  }
}

// Helper function to check if user is a Super Admin
function isSuperAdmin(userEmail: string): boolean {
  const superAdminEmails = ['dana@nomadsky.online', 'marnus@nomadsky.online'];
  return superAdminEmails.includes(userEmail);
}

async function requirePhotographer(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  
  try {
    // Super admin has all photographer privileges
    if (req.session.userRole === 'super_admin') {
      return next();
    }
    
    // Get user data to check email for Super Admin status
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }
    
    // Allow access for photographer, admin, school, school_admin roles
    const allowedRoles = ['photographer', 'admin', 'school', 'school_admin'];
    const hasRoleAccess = allowedRoles.includes(user.role);
    
    // Also allow Super Admin users (specific email addresses with admin role)
    const isSuperAdminUser = user.role === 'admin' && isSuperAdmin(user.email);
    
    if (!hasRoleAccess && !isSuperAdminUser) {
      return res.status(403).json({ message: "Photographer access required" });
    }
    
    next();
  } catch (error) {
    console.error("Error checking photographer access:", error);
    return res.status(500).json({ message: "Authentication error" });
  }
}

function requireAdmin(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  
  // Super admin has all admin privileges
  if (req.session.userRole === "admin" || req.session.userRole === "super_admin") {
    return next();
  }
  
  return res.status(403).json({ message: "Admin access required" });
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Import upload handlers
  const { simpleUploadHandler, uploadMultiplePhotos } = await import('./simple-upload');
  const { chunkedUploadHandler, uploadChunk } = await import('./chunked-upload');
  
  // Simple folder upload endpoint - single request uploads folder + all photos
  app.post("/api/upload/folder", uploadMultiplePhotos, simpleUploadHandler);
  
  // Chunked upload endpoint for very large folders
  app.post("/api/upload/chunk", uploadChunk, chunkedUploadHandler);
  // Serve uploaded files with robust error handling and fallback protection
  app.get('/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    
    // Sanitize filename to prevent directory traversal attacks
    const sanitizedFilename = path.basename(filename);
    const filePath = path.join(process.cwd(), 'uploads', sanitizedFilename);
    
    // Check if file exists before serving
    if (fs.existsSync(filePath)) {
      // Set proper headers for image serving
      const ext = path.extname(sanitizedFilename).toLowerCase();
      const mimeTypes: { [key: string]: string } = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.webp': 'image/webp'
      };
      
      const mimeType = mimeTypes[ext] || 'application/octet-stream';
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Cache-Control', 'public, max-age=31536000'); // Cache for 1 year
      
      res.sendFile(filePath);
    } else {
      console.error(`File not found: ${filePath}`);
      res.status(404).json({ error: 'File not found' });
    }
  });

  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      console.log('🏫 [BACKEND] Registration request received:', {
        role: req.body.role,
        email: req.body.email,
        schoolName: req.body.schoolName,
        schoolCode: req.body.schoolCode,
        timestamp: new Date().toISOString()
      });

      const { schoolName, schoolCode, ...baseUserData } = req.body;
      const userData = insertUserSchema.parse(baseUserData);
      
      console.log('🏫 [BACKEND] User data parsed successfully:', {
        role: userData.role,
        email: userData.email,
        timestamp: new Date().toISOString()
      });
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(userData.email);
      if (existingUser) {
        console.log('🏫 [BACKEND] User already exists:', {
          email: userData.email,
          existingUserId: existingUser.id,
          timestamp: new Date().toISOString()
        });
        return res.status(400).json({ error: "User already exists with this email" });
      }
      
      // For school accounts, check if school code is unique
      if (userData.role === 'school' && schoolCode) {
        console.log('🏫 [BACKEND] Checking school code uniqueness:', {
          schoolCode: schoolCode,
          timestamp: new Date().toISOString()
        });
        
        const existingSchool = await storage.getSchoolByCode(schoolCode);
        if (existingSchool) {
          console.log('🏫 [BACKEND] School code already exists:', {
            schoolCode: schoolCode,
            existingSchoolId: existingSchool.id,
            timestamp: new Date().toISOString()
          });
          return res.status(400).json({ error: "School code already exists" });
        }
        
        console.log('🏫 [BACKEND] School code is unique, proceeding...', {
          schoolCode: schoolCode,
          timestamp: new Date().toISOString()
        });
      }
      
      // Hash password before storing
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(userData.password, saltRounds);
      
      // Create user with hashed password
      console.log('🏫 [BACKEND] Creating user account:', {
        email: userData.email,
        role: userData.role,
        timestamp: new Date().toISOString()
      });
      
      const user = await storage.createUser({
        ...userData,
        password: hashedPassword
      });
      
      console.log('🏫 [BACKEND] User created successfully:', {
        userId: user.id,
        email: user.email,
        role: user.role,
        timestamp: new Date().toISOString()
      });
      
      // Set session and save it
      req.session.userId = user.id;
      req.session.userRole = user.role;
      
      console.log('🏫 [BACKEND] Setting session:', {
        userId: user.id,
        userRole: user.role,
        sessionId: req.sessionID,
        timestamp: new Date().toISOString()
      });
      
      // Save session before proceeding
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) {
            console.error('🏫 [BACKEND] Session save error:', err);
            reject(err);
          } else {
            console.log('🏫 [BACKEND] Session saved successfully:', {
              sessionId: req.sessionID,
              userId: user.id,
              timestamp: new Date().toISOString()
            });
            resolve();
          }
        });
      });
      
      // Create photographer profile if user is a photographer or super admin
      if (user.role === 'photographer' || user.role === 'super_admin') {
        try {
          const { photographerProfileService } = await import('./photographer-profile-service');
          await photographerProfileService.getProfile(user.id);
        } catch (error) {
          console.error('Error creating photographer profile:', error);
        }
      }
      
      // Create school profile if user is a school
      if (user.role === 'school' && schoolName && schoolCode) {
        try {
          console.log('🏫 [BACKEND] Creating school profile:', {
            schoolName: schoolName,
            schoolCode: schoolCode.toUpperCase(),
            userId: user.id,
            timestamp: new Date().toISOString()
          });
          
          const schoolData = {
            schoolName,
            schoolCode: schoolCode.toUpperCase(),
            email: user.email,
            userId: user.id,
            description: `Welcome to ${schoolName}`,
            isVerified: false
          };
          
          const school = await storage.createSchool(schoolData);
          
          console.log('🏫 [BACKEND] School profile created:', {
            schoolId: school.id,
            schoolName: school.schoolName,
            schoolCode: school.schoolCode,
            timestamp: new Date().toISOString()
          });
          
          // Create default school page
          const schoolPageData = {
            schoolId: school.id,
            heroTitle: schoolName,
            heroSubtitle: "Welcome to our school community",
            aboutTitle: "About Our School",
            aboutContent: schoolData.description,
            showUpcomingEvents: true
          };
          
          console.log('🏫 [BACKEND] Creating school page:', {
            schoolId: school.id,
            heroTitle: schoolPageData.heroTitle,
            timestamp: new Date().toISOString()
          });
          
          await storage.createSchoolPage(schoolPageData);
          
          console.log('🏫 [BACKEND] School setup completed successfully:', {
            schoolId: school.id,
            schoolName: schoolName,
            schoolCode: schoolCode,
            userId: user.id,
            timestamp: new Date().toISOString()
          });
        } catch (error) {
          console.error('🏫 [BACKEND] Error creating school profile:', {
            error: error instanceof Error ? error.message : error,
            stack: error instanceof Error ? error.stack : undefined,
            schoolName: schoolName,
            schoolCode: schoolCode,
            userId: user.id,
            timestamp: new Date().toISOString()
          });
        }
      }
      
      // Return user without password
      const { password, ...userWithoutPassword } = user;
      
      console.log('🏫 [BACKEND] Registration completed successfully:', {
        userId: user.id,
        email: user.email,
        role: user.role,
        schoolCreated: user.role === 'school' && schoolName && schoolCode,
        timestamp: new Date().toISOString()
      });
      
      res.status(201).json(userWithoutPassword);
    } catch (error) {
      console.error("🏫 [BACKEND] Registration error:", {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined,
        requestBody: { ...req.body, password: '[HIDDEN]' },
        timestamp: new Date().toISOString()
      });
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid user data", details: error.errors });
      }
      res.status(500).json({ error: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      
      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }
      
      // Get user by email
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      // Verify password using bcrypt
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      // Set session and save it
      req.session.userId = user.id;
      req.session.userRole = user.role;
      
      // Save session before responding
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) {
            console.error('Session save error:', err);
            reject(err);
          } else {
            resolve();
          }
        });
      });
      
      // Return user without password
      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Login failed" });
    }
  });

  app.get("/api/auth/me", async (req, res) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        // Clear invalid session
        req.session.destroy((err) => {
          if (err) console.error("Session destroy error:", err);
        });
        return res.status(401).json({ error: "User not found" });
      }
      
      // Return user without password
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Auth check error:", error);
      res.status(500).json({ error: "Authentication check failed" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        console.error("Logout error:", err);
        return res.status(500).json({ error: "Logout failed" });
      }
      res.clearCookie('kieki.sid'); // Clear session cookie
      res.json({ message: "Logged out successfully" });
    });
  });

  // Password reset routes (rate limiting disabled for development)
  // const passwordResetLimiter = rateLimit({
  //   windowMs: 15 * 60 * 1000, // 15 minutes
  //   max: 3, // Limit each IP to 3 requests per windowMs
  //   message: {
  //     error: "Too many password reset requests. Please try again later."
  //   },
  //   standardHeaders: true,
  //   legacyHeaders: false,
  // });

  app.post("/api/auth/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }
      
      // Check if user exists
      const user = await storage.getUserByEmail(email);
      if (!user) {
        // Don't reveal if user exists or not for security
        return res.json({ message: "If an account exists with this email, you will receive a password reset link." });
      }
      
      // Generate secure reset token
      const resetToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour expiry
      
      // Store token in database
      await storage.createPasswordResetToken({
        userId: user.id,
        token: resetToken,
        expiresAt
      });
      
      // Send reset email
      const baseUrl = process.env.REPLIT_DOMAINS 
        ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` 
        : 'http://localhost:5000';
      
      const resetUrl = `${baseUrl}/reset-password?token=${resetToken}`;
      
      const emailSent = await emailService.sendPasswordResetEmail({
        userName: user.firstName || 'User',
        userEmail: user.email,
        resetUrl
      });
      
      if (emailSent) {
        console.log(`Password reset email sent to ${user.email}`);
        res.json({ message: "If an account exists with this email, you will receive a password reset link." });
      } else {
        console.error('Failed to send password reset email');
        res.status(500).json({ error: "Failed to send reset email" });
      }
    } catch (error) {
      console.error("Forgot password error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/auth/validate-reset-token/:token", async (req, res) => {
    try {
      const { token } = req.params;
      
      if (!token) {
        return res.status(400).json({ error: "Token is required" });
      }
      
      const resetToken = await storage.getPasswordResetToken(token);
      if (!resetToken) {
        return res.status(400).json({ error: "Invalid or expired token" });
      }
      
      res.json({ valid: true });
    } catch (error) {
      console.error("Token validation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const { token, password } = req.body;
      
      if (!token || !password) {
        return res.status(400).json({ error: "Token and password are required" });
      }
      
      if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters long" });
      }
      
      // Validate token
      const resetToken = await storage.getPasswordResetToken(token);
      if (!resetToken) {
        return res.status(400).json({ error: "Invalid or expired token" });
      }
      
      // Hash new password
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(password, saltRounds);
      
      // Update user password
      await storage.updateUser(resetToken.userId, {
        password: hashedPassword
      });
      
      // Mark token as used
      await storage.markPasswordResetTokenAsUsed(token);
      
      console.log(`Password reset successful for user ID: ${resetToken.userId}`);
      res.json({ message: "Password reset successful" });
    } catch (error) {
      console.error("Reset password error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUBLIC EVENTS ONLY - Exclude school-specific events from public listings
  app.get("/api/events", async (req, res) => {
    try {
      const { isPublic, schoolAffiliation, organizerId } = req.query;
      let events = await storage.getEvents(isPublic === "true" ? true : undefined);
      
      // CRITICAL: Always exclude school events from public listings
      // School events should only appear on their specific school pages
      events = events.filter(event => 
        !event.schoolAffiliation || 
        event.schoolAffiliation === 'none' || 
        event.schoolAffiliation === 'general'
      );
      
      // Filter by organizer ID if specified (for dashboard views)
      if (organizerId) {
        const organizer = parseInt(organizerId as string);
        if (!isNaN(organizer)) {
          events = events.filter(event => event.organizerId === organizer);
        }
      }
      
      // Only filter by school affiliation if specifically requested (for admin purposes)
      if (schoolAffiliation && schoolAffiliation !== 'all') {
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
      
      // Dynamically update event statuses based on current date
      const eventsWithCurrentStatus = updateEventsStatus(eventsWithCounts);
      
      res.json(eventsWithCurrentStatus);
    } catch (error) {
      console.error("Events fetch error:", error);
      res.status(500).json({ error: "Failed to fetch events" });
    }
  });

  // Get user by ID (must be before more specific :userId routes)
  app.get("/api/users/:id", requireAuth(), async (req: any, res: any) => {
    try {
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) {
        return res.status(400).json({ error: "Invalid user ID" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Return user without password
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Get user by ID error:", error);
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  // Get user-specific events for dashboard
  app.get("/api/users/:userId/events", requireAuth(), async (req: any, res: any) => {
    try {
      const userId = parseInt(req.params.userId);
      const sessionUserId = req.session.userId!;
      
      // Users can only access their own events
      if (userId !== sessionUserId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const events = await storage.getUserEvents(userId);
      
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
      
      // Dynamically update event statuses based on current date
      const eventsWithCurrentStatus = updateEventsStatus(eventsWithCounts);
      
      res.json(eventsWithCurrentStatus);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user events" });
    }
  });

  // Get users list (for folder ownership display)
  app.get("/api/users", requireAuth(), async (req: any, res: any) => {
    try {
      const usersList = await db.select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        role: users.role
      }).from(users);
      
      res.json(usersList);
    } catch (error) {
      console.error("Users fetch error:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });



  // Get collaboration events for user
  app.get("/api/users/:userId/collaboration-events", requireAuth(), async (req: any, res: any) => {
    try {
      const userId = parseInt(req.params.userId);
      const sessionUserId = req.session.userId!;
      
      // Users can only access their own collaboration events
      if (userId !== sessionUserId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Get events where user is a collaborator
      const collaboratorEvents = await db.select({
        id: events.id,
        name: events.name,
        description: events.description,
        startDate: events.startDate,
        endDate: events.endDate,
        location: events.location,
        status: events.status,
        coverImageUrl: events.coverImageUrl,
        tags: events.tags,
        organizerId: events.organizerId,
        role: eventCollaborators.role,
        collaborationStatus: eventCollaborators.status,
        joinedAt: eventCollaborators.joinedAt,
        organizerName: sql<string>`${users.firstName} || ' ' || ${users.lastName}`,
        isOwner: sql<boolean>`false` // User is collaborator, not owner
      })
      .from(eventCollaborators)
      .innerJoin(events, eq(eventCollaborators.eventId, events.id))
      .innerJoin(users, eq(events.organizerId, users.id))
      .where(and(
        eq(eventCollaborators.photographerId, userId),
        eq(eventCollaborators.status, "active")
      ));

      // Get events where user is the organizer AND has collaborators
      const organizerEvents = await db.select({
        id: events.id,
        name: events.name,
        description: events.description,
        startDate: events.startDate,
        endDate: events.endDate,
        location: events.location,
        status: events.status,
        coverImageUrl: events.coverImageUrl,
        tags: events.tags,
        organizerId: events.organizerId,
        role: sql<string>`'organizer'`,
        collaborationStatus: sql<string>`'accepted'`,
        joinedAt: events.createdAt,
        organizerName: sql<string>`${users.firstName} || ' ' || ${users.lastName}`,
        isOwner: sql<boolean>`true` // User is the organizer/owner
      })
      .from(events)
      .innerJoin(users, eq(events.organizerId, users.id))
      .innerJoin(eventCollaborators, eq(eventCollaborators.eventId, events.id))
      .where(eq(events.organizerId, userId))
      .groupBy(events.id, users.firstName, users.lastName, events.name, events.description, 
               events.startDate, events.endDate, events.location, events.status, 
               events.coverImageUrl, events.tags, events.organizerId, events.createdAt);

      // Combine both arrays and remove duplicates
      const allEvents = [...collaboratorEvents, ...organizerEvents];
      const uniqueEvents = allEvents.filter((event, index, self) => 
        index === self.findIndex(e => e.id === event.id)
      );

      // Add photo counts to each collaboration event
      const eventsWithCounts = await Promise.all(
        uniqueEvents.map(async (event) => {
          const photos = await storage.getEventPhotos(event.id);
          return {
            ...event,
            photoCount: photos.length,
            isOwner: event.organizerId === userId // Ensure isOwner flag is correct
          };
        })
      );
      
      // Dynamically update event statuses based on current date
      const eventsWithCurrentStatus = updateEventsStatus(eventsWithCounts);
      
      res.json(eventsWithCurrentStatus);
    } catch (error) {
      console.error("Failed to fetch collaboration events:", error);
      res.status(500).json({ error: "Failed to fetch collaboration events" });
    }
  });

  // Get user stats for dashboard
  app.get("/api/users/:userId/stats", requireAuth(), async (req: any, res: any) => {
    try {
      const userId = parseInt(req.params.userId);
      const sessionUserId = req.session.userId!;
      
      // Users can only access their own stats unless admin
      if (userId !== sessionUserId) {
        const user = await storage.getUser(sessionUserId);
        if (!user || user.role !== 'admin') {
          return res.status(403).json({ error: "Access denied" });
        }
      }

      // Optimize: Get user first to validate
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Get user's events
      const events = await storage.getUserEvents(userId);
      const totalEvents = events.length;
      
      // Calculate total photos with parallel queries
      const photoCountPromises = events.map(event => storage.getEventPhotos(event.id));
      const eventPhotos = await Promise.all(photoCountPromises);
      const totalPhotos = eventPhotos.reduce((sum, photos) => sum + photos.length, 0);

      // Get actual photographer sales data from photographerSales table
      const salesStats = await db
        .select({
          totalSales: sql<number>`COUNT(*)`,
          totalRevenue: sql<number>`COALESCE(SUM(${photographerSales.saleAmount}), 0)`,
          photographerEarnings: sql<number>`COALESCE(SUM(${photographerSales.photographerEarnings}), 0)`
        })
        .from(photographerSales)
        .where(eq(photographerSales.photographerId, userId));

      const salesData = salesStats[0] || { totalSales: 0, totalRevenue: 0, photographerEarnings: 0 };

      const stats = {
        totalEvents,
        totalPhotos,
        photosSold: Number(salesData.totalSales) || 0,
        revenue: Number(salesData.photographerEarnings) || 0 // Show photographer earnings, not total revenue
      };

      res.json(stats);
    } catch (error) {
      console.error("Stats endpoint error:", error);
      res.status(500).json({ error: "Failed to fetch user stats" });
    }
  });

  // Create new event
  app.post("/api/events", requireAuth(), upload.single('coverImage'), async (req: any, res: any) => {
    console.log('🚨 [ROUTE-TEST] POST /api/events route HIT! Method:', req.method, 'Path:', req.path);
    
    try {
      const userId = req.session.userId!;
      let eventData;
      
      // Detect school account using session data
      const isSchoolAccount = ['school', 'school_admin'].includes(req.session.userRole);
      
      // Handle both FormData and JSON requests
      if (req.file) {
        // FormData with file upload - build base data first
        let baseEventData: any = {
          name: req.body.name,
          description: req.body.description,
          location: req.body.location,
          startDate: req.body.startDate ? new Date(req.body.startDate) : new Date(),
          endDate: req.body.endDate ? new Date(req.body.endDate) : new Date(),
          isPublic: req.body.isPublic === 'true',
          status: req.body.status || 'active',
          category: req.body.category || 'other',
          schoolAffiliation: isSchoolAccount ? 'school_event' : (req.body.schoolAffiliation || null),
          tags: req.body.tags ? JSON.parse(req.body.tags) : [],
          organizerId: userId,
          coverImageUrl: null,
          defaultPhotoPrice: req.body.defaultPhotoPrice || '25.00'
        };
        
        // Generate simple unique slug 
        baseEventData.slug = createSlug(baseEventData.name) + '-' + Date.now();
        
        // Process cover image if uploaded using cloud storage
        if (req.file) {
          const uploadResult = await cloudStorage.uploadPhoto(req.file, 'cover');
          baseEventData.coverImageUrl = uploadResult.url;
          baseEventData.coverStorageProvider = cloudStorage.getStorageInfo().provider;
          baseEventData.coverStorageKey = uploadResult.key;
        }
        
        eventData = baseEventData;
      } else {
        // JSON request - handle school-specific fields and mappings  
        console.log('🔧 [EVENT-FIX] Processing JSON event request:', {
          originalBody: req.body,
          userId: userId,
          isSchoolAccount: isSchoolAccount,
          timestamp: new Date().toISOString()
        });
        console.log('🔧 [EVENT-FIX] CHECKPOINT: We are definitely in the JSON processing branch!');

        const processedData = {
          ...req.body,
          organizerId: userId,
          slug: createSlug(req.body.name) + '-' + Date.now(),
          status: req.body.status || 'active',
          schoolAffiliation: isSchoolAccount ? 'school_event' : (req.body.schoolAffiliation || null),
        };

        // Handle date fields - support both 'date' and 'startDate' for backwards compatibility
        if (req.body.date && !req.body.startDate) {
          console.log('🔧 [EVENT-FIX] Using date field:', req.body.date);
          processedData.startDate = new Date(req.body.date);
          processedData.endDate = new Date(req.body.date);
        } else {
          console.log('🔧 [EVENT-FIX] Using startDate/endDate fields:', req.body.startDate, req.body.endDate);
          processedData.startDate = req.body.startDate ? new Date(req.body.startDate) : new Date();
          processedData.endDate = req.body.endDate ? new Date(req.body.endDate) : new Date();
        }

        // Handle event type mapping for school events
        if (req.body.eventType && !req.body.category) {
          const eventTypeMap: {[key: string]: string} = {
            'Sports': 'sports',
            'Class': 'class', 
            'Individual': 'individual',
            'Academic': 'academic',
            'Social': 'social',
            'Cultural': 'culture'
          };
          console.log('🔧 [EVENT-FIX] Mapping eventType:', req.body.eventType, '->', eventTypeMap[req.body.eventType]);
          processedData.category = eventTypeMap[req.body.eventType] || req.body.eventType.toLowerCase();
        }

        // Handle privacy - support both isPrivate and isPublic
        if (req.body.isPrivate !== undefined && req.body.isPublic === undefined) {
          console.log('🔧 [EVENT-FIX] Converting isPrivate:', req.body.isPrivate, '-> isPublic:', !req.body.isPrivate);
          processedData.isPublic = !req.body.isPrivate;
        }

        // Handle school password field mapping
        if (req.body.eventPassword && !req.body.schoolPassword) {
          console.log('🔧 [EVENT-FIX] Mapping eventPassword to schoolPassword:', req.body.eventPassword);
          processedData.schoolPassword = req.body.eventPassword;
        }

        // SIMPLE FINAL TEST: Hardcode values to eliminate all variables
        processedData.category = 'sports';
        processedData.isPublic = false;
        processedData.schoolPassword = 'hardcoded123';
        
        console.log('🔧 [EVENT-FIX] DIRECT TEST - Forced values:', {
          category: processedData.category,
          isPublic: processedData.isPublic, 
          schoolPassword: processedData.schoolPassword
        });
        
        console.log('🔧 [ARCHITECT-FIX] processedData before schema validation:', {
          isPublic: processedData.isPublic,
          category: processedData.category,
          schoolPassword: processedData.schoolPassword
        });

        eventData = insertEventSchema.parse(processedData);
        
        console.log('🔧 [ARCHITECT-FIX] eventData after schema validation:', {
          isPublic: eventData.isPublic,
          category: eventData.category,
          schoolPassword: eventData.schoolPassword,
          hasIsPublic: 'isPublic' in eventData,
          hasCategory: 'category' in eventData,
          hasSchoolPassword: 'schoolPassword' in eventData
        });
      }
      
      // ARCHITECT DIAGNOSTIC: Test storage layer directly
      console.log('🔧 [ARCHITECT-TEST] Testing storage layer directly with minimal data');
      const directTestEvent = {
        name: 'Direct Storage Test',
        slug: 'direct-test-' + Date.now(),
        description: 'Testing storage directly',
        startDate: new Date(),
        endDate: new Date(),
        isPublic: false, // This should persist as false
        status: 'active',
        category: 'sports', // This should persist as sports
        schoolAffiliation: 'school_event',
        organizerId: 148, // Use hardcoded ID for test
        defaultPhotoPrice: '25.00',
        schoolPassword: 'directtest123', // This should persist
      };
      
      console.log('🔧 [ARCHITECT-TEST] Direct test values before storage:', {
        isPublic: directTestEvent.isPublic,
        category: directTestEvent.category,
        schoolPassword: directTestEvent.schoolPassword
      });
      
      const directResult = await storage.createEvent(directTestEvent);
      
      console.log('🔧 [ARCHITECT-TEST] Direct test result from storage:', {
        isPublic: directResult.isPublic,
        category: directResult.category,
        schoolPassword: directResult.schoolPassword
      });
      
      res.status(201).json(directResult);
    } catch (error) {
      console.error("Event creation error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid event data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create event" });
    }
  });

  // School event password verification endpoint
  app.post("/api/events/:id/verify-password", async (req, res) => {
    try {
      const eventId = parseInt(req.params.id);
      const { password } = req.body;

      if (isNaN(eventId)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      if (!password) {
        return res.status(400).json({ error: "Password is required" });
      }

      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Check if event has school affiliation and requires password
      if (!event.schoolAffiliation || event.schoolAffiliation === 'none') {
        return res.status(400).json({ error: "This event is not password protected" });
      }

      // Verify the password matches
      if (event.schoolPassword !== password) {
        return res.status(401).json({ error: "Incorrect password" });
      }

      // Store verification in session for this event
      if (!req.session.verifiedSchoolEvents) {
        req.session.verifiedSchoolEvents = [];
      }
      
      if (!req.session.verifiedSchoolEvents.includes(eventId.toString())) {
        req.session.verifiedSchoolEvents.push(eventId.toString());
      }

      res.json({ success: true, message: "Password verified successfully" });
    } catch (error) {
      console.error("Password verification error:", error);
      res.status(500).json({ error: "Failed to verify password" });
    }
  });

  // Support both slug and ID for backward compatibility
  app.get("/api/events/:identifier", async (req, res) => {
    try {
      const identifier = req.params.identifier;
      
      // Try to get event by slug or ID
      const event = await getEventBySlugOrId(identifier);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Update event status dynamically based on current date
      const { updateEventStatus } = await import("./event-status-utils");
      const eventWithCurrentStatus = updateEventStatus(event);

      res.json(eventWithCurrentStatus);
    } catch (error) {
      console.error("Event fetch error:", error);
      res.status(500).json({ error: "Failed to fetch event" });
    }
  });

  // Update event
  app.put("/api/events/:id", requireAuth(), upload.single('coverImage'), async (req: any, res: any) => {
    try {
      const eventId = parseInt(req.params.id);
      const userId = req.session.userId!;
      
      if (isNaN(eventId)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      // Get existing event to verify ownership
      const existingEvent = await storage.getEvent(eventId);
      if (!existingEvent) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Verify user owns the event or is a collaborator
      if (existingEvent.organizerId !== userId && !existingEvent.collaboratorIds?.includes(userId)) {
        return res.status(403).json({ error: "Access denied" });
      }

      let updateData: any = {};
      
      // Check if this is FormData (even without file) or JSON
      const isFormData = req.get('content-type')?.includes('multipart/form-data');
      
      if (isFormData || req.file) {
        // FormData request (with or without file)
        updateData = {
          name: req.body.name,
          description: req.body.description,
          location: req.body.location,
          startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
          endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
          isPublic: req.body.isPublic === 'true',
          status: req.body.status,
          category: req.body.category,
          schoolAffiliation: req.body.schoolAffiliation || null,
          tags: req.body.tags ? JSON.parse(req.body.tags) : [],
          collaboratorIds: req.body.collaborators ? JSON.parse(req.body.collaborators) : [],
          defaultPhotoPrice: req.body.defaultPhotoPrice || existingEvent.defaultPhotoPrice
        };
        
        // Generate new slug if name changed
        if (req.body.name && req.body.name !== existingEvent.name) {
          updateData.slug = createSlug(req.body.name) + '-' + Date.now();
        }
        
        // Process new cover image if uploaded
        if (req.file) {
          const uploadResult = await cloudStorage.uploadPhoto(req.file, 'cover');
          updateData.coverImageUrl = uploadResult.url;
          updateData.coverStorageProvider = cloudStorage.getStorageInfo().provider;
          updateData.coverStorageKey = uploadResult.key;
          
          // Delete old cover image if it exists
          if (existingEvent.coverStorageKey) {
            await cloudStorage.deletePhoto(existingEvent.coverStorageKey);
          }
        }
      } else {
        // JSON request
        updateData = {
          ...req.body,
          startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
          endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
          tags: Array.isArray(req.body.tags) ? req.body.tags : [],
          collaboratorIds: Array.isArray(req.body.collaboratorIds) ? req.body.collaboratorIds : []
        };
        
        // Generate new slug if name changed
        if (req.body.name && req.body.name !== existingEvent.name) {
          updateData.slug = createSlug(req.body.name) + '-' + Date.now();
        }
      }

      // Remove undefined values
      Object.keys(updateData).forEach(key => {
        if (updateData[key] === undefined) {
          delete updateData[key];
        }
      });

      const updatedEvent = await storage.updateEvent(eventId, updateData);
      if (!updatedEvent) {
        return res.status(500).json({ error: "Failed to update event" });
      }

      res.json(updatedEvent);
    } catch (error) {
      console.error("Event update error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid event data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update event" });
    }
  });

  // Delete event
  app.delete("/api/events/:id", requireAuth(), async (req: any, res: any) => {
    try {
      const eventId = parseInt(req.params.id);
      const userId = req.session.userId!;
      
      if (isNaN(eventId)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      // Get existing event to verify ownership and clean up resources
      const existingEvent = await storage.getEvent(eventId);
      if (!existingEvent) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Verify user owns the event (only organizer can delete, not collaborators)
      if (existingEvent.organizerId !== userId) {
        return res.status(403).json({ error: "Access denied - only event organizer can delete events" });
      }

      // Get all photos for this event to clean up cloud storage
      const eventPhotos = await storage.getEventPhotos(eventId);
      
      // Delete all photos from cloud storage
      for (const photo of eventPhotos) {
        if (photo.storageKey) {
          try {
            await cloudStorage.deletePhoto(photo.storageKey, photo.thumbnailKey || undefined);
          } catch (error) {
            console.warn(`Failed to delete photo ${photo.id} from cloud storage:`, error);
          }
        }
      }

      // Delete cover image from cloud storage if it exists
      if (existingEvent.coverStorageKey) {
        try {
          await cloudStorage.deletePhoto(existingEvent.coverStorageKey);
        } catch (error) {
          console.warn(`Failed to delete cover image from cloud storage:`, error);
        }
      }

      // Delete the event (this should cascade delete related photos, folders, etc.)
      const deleted = await storage.deleteEvent(eventId);
      if (!deleted) {
        return res.status(500).json({ error: "Failed to delete event" });
      }

      res.status(204).send();
    } catch (error) {
      console.error("Event deletion error:", error);
      res.status(500).json({ error: "Failed to delete event" });
    }
  });

  // Bulk folder upload - creates gallery and uploads multiple photos
  app.post("/api/photos/upload-folder", requireAuth(), upload.array('photos', 500), async (req: any, res: any) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ error: "No photos uploaded" });
      }

      const userId = req.session.userId!;
      const { eventId, parentFolderId, galleryName, defaultPrice } = req.body;

      console.log('📁 Bulk folder upload started:', {
        userId,
        eventId,
        parentFolderId,
        galleryName,
        fileCount: files.length,
        userRole: req.session.userRole
      });

      // Validate inputs
      if (!eventId || !galleryName) {
        return res.status(400).json({ error: "Missing eventId or galleryName" });
      }

      const parsedEventId = parseInt(eventId);
      const parsedParentFolderId = parentFolderId ? parseInt(parentFolderId) : null;

      // Check permissions
      const permissionCheck = await checkCollaborationPermissions(parsedEventId, userId, req.session.userRole);
      if (permissionCheck.error) {
        return res.status(permissionCheck.code || 500).json({ error: permissionCheck.error });
      }

      const { event, isOrganizer, isCollaborator, isSuperAdmin } = permissionCheck;

      // Determine photographer ID
      let photographerId = userId;
      if (parsedParentFolderId) {
        const parentFolder = await storage.getFolder(parsedParentFolderId);
        if (parentFolder && parentFolder.photographerId) {
          photographerId = parentFolder.photographerId;
        }
      }

      // Create the gallery
      const newGallery = await storage.createFolder({
        name: galleryName,
        eventId: parsedEventId,
        parentFolderId: parsedParentFolderId,
        type: 'gallery',
        photographerId,
        isPublic: true,
        isPrivate: false,
        depth: parsedParentFolderId ? 1 : 0,
        path: parsedParentFolderId ? `${parsedParentFolderId}/${galleryName}` : galleryName,
        sortOrder: 0
      });

      console.log('✅ Gallery created:', newGallery);

      // Upload all photos to the new gallery
      const uploadResults = [];
      const uploadErrors = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
          console.log(`📤 Uploading file ${i + 1}/${files.length}: ${file.originalname}`);

          // Upload to cloud storage
          const uploadResult = await cloudStorage.uploadPhoto(file);
          console.log(`☁️ Cloud upload successful for ${file.originalname}`);

          // Create photo record
          const photoData = {
            title: file.originalname.replace(/\.[^/.]+$/, ""),
            url: uploadResult.url,
            thumbnailUrl: uploadResult.thumbnailUrl,
            price: defaultPrice ? defaultPrice : "25.00",
            eventId: parsedEventId,
            folderId: newGallery.id,
            tags: [],
            uploaderId: userId,
            photographerId,
            folderOwnerId: photographerId,
            storageProvider: 'cloudinary',
            storageKey: uploadResult.key,
            thumbnailKey: uploadResult.thumbnailKey,
            fileSize: file.size,
            contentType: file.mimetype,
            isAvailable: true,
            validationStatus: 'approved'
          };

          const photo = await storage.createPhoto(photoData);
          uploadResults.push({
            filename: file.originalname,
            photoId: photo.id,
            success: true
          });

          console.log(`✅ Photo created: ${photo.id} for file ${file.originalname}`);

        } catch (error) {
          console.error(`❌ Failed to upload ${file.originalname}:`, error);
          uploadErrors.push({
            filename: file.originalname,
            error: error instanceof Error ? error.message : 'Unknown upload error',
            success: false
          });
        }

        // Clean up temp file
        try {
          if (file.path && fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
        } catch (cleanupError) {
          console.warn(`Failed to cleanup temp file ${file.path}:`, cleanupError);
        }
      }

      // Note: Cache invalidation is handled on the client side

      res.json({
        gallery: newGallery,
        uploadResults,
        uploadErrors,
        summary: {
          total: files.length,
          successful: uploadResults.length,
          failed: uploadErrors.length
        }
      });

    } catch (error) {
      console.error("Bulk folder upload error:", error);
      res.status(500).json({ error: "Failed to upload folder" });
    }
  });

  // Enhanced photo upload with cloud storage support and photographer attribution
  app.post("/api/photos/upload", requireAuth(), upload.single('photo'), async (req: any, res: any) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "No photo uploaded" });
      }

      console.log('📁 File received by upload route:', {
        originalname: file.originalname,
        filename: file.filename,
        path: file.path,
        size: file.size,
        mimetype: file.mimetype,
        hasBuffer: !!file.buffer,
        fileExists: file.path ? fs.existsSync(file.path) : false,
        filenameStartsWithTemp: file.originalname.startsWith('tempimage')
      });

      // Fix tempimage issue by preserving original filename
      if (file.originalname.startsWith('tempimage') || file.originalname.startsWith('blob')) {
        console.warn('⚠️ Detected temporary filename, attempting to preserve original name');
        // Try to extract from filename if available
        if (file.filename && !file.filename.startsWith('tempimage')) {
          file.originalname = file.filename.replace(/^\d+-/, '');
        }
      }

      const userId = req.session.userId!;
      
      // Parse metadata if it exists, otherwise use direct body fields
      let metadata: any = {};
      if (req.body.metadata) {
        try {
          metadata = JSON.parse(req.body.metadata);
        } catch (error) {
          console.error("Failed to parse metadata:", error);
          return res.status(400).json({ error: "Invalid metadata format" });
        }
      }

      // Get eventId and folderId from metadata or direct body
      const eventId = metadata.eventId || req.body.eventId;
      const folderId = metadata.folderId || req.body.folderId;
      const title = metadata.title || req.body.title;
      const tags = metadata.tags || req.body.tags;

      console.log(`🚀 Photo upload started - Raw request data:`, {
        userId,
        eventId,
        folderId,
        title,
        tags,
        userRole: req.session.userRole,
        fileName: file.originalname,
        hasMetadata: !!req.body.metadata,
        rawMetadata: req.body.metadata,
        parsedMetadata: metadata,
        requestBody: req.body,
        eventIdType: typeof eventId,
        folderIdType: typeof folderId
      });

      // Validate eventId
      if (!eventId || eventId === 'undefined' || eventId === 'null' || isNaN(Number(eventId))) {
        console.error(`❌ Invalid eventId:`, { eventId, type: typeof eventId });
        return res.status(400).json({ 
          error: "Invalid or missing eventId",
          details: { eventId, type: typeof eventId }
        });
      }

      const parsedEventId = parseInt(eventId);
      const parsedFolderId = folderId && folderId !== 'undefined' && folderId !== 'null' ? parseInt(folderId) : null;

      console.log(`🔍 Parsed IDs:`, {
        originalEventId: eventId,
        parsedEventId,
        originalFolderId: folderId,
        parsedFolderId
      });

      // Check permissions BEFORE uploading to cloud storage
      const permissionCheck = await checkCollaborationPermissions(parsedEventId, userId, req.session.userRole);
      
      if (permissionCheck.error) {
        return res.status(permissionCheck.code || 500).json({ error: permissionCheck.error });
      }

      const { event, isOrganizer, isCollaborator, hasPermission, isSuperAdmin } = permissionCheck;

      console.log(`📸 Photo upload permission check:`, {
        userId,
        eventId: parsedEventId,
        folderId: parsedFolderId,
        isOrganizer,
        isCollaborator,
        hasPermission,
        isSuperAdmin,
        event: event ? {
          id: event.id,
          name: event.name,
          organizerId: event.organizerId
        } : null,
        userRole: req.session.userRole
      });
      
      if (!hasPermission) {
        return res.status(403).json({ 
          error: "Access denied - only event collaborators can upload photos",
          details: {
            userId,
            eventId: parsedEventId,
            isOrganizer,
            isCollaborator,
            isSuperAdmin,
            organizerId: event?.organizerId,
            userRole: req.session.userRole,
            helpMessage: "You must be the event organizer or an active collaborator to upload photos to this event."
          }
        });
      }

      // Validate folder upload permissions and ensure photographer attribution
      let photographerId = userId; // Default photographer ID is the uploader
      let targetFolder = null;
      
      if (folderId) {
        // Check if user has permission to upload to this folder
        targetFolder = await storage.getFolder(parseInt(folderId));
        if (!targetFolder) {
          return res.status(404).json({ error: "Folder not found" });
        }
        
        // Set photographer ID from folder for proper attribution
        photographerId = targetFolder.photographerId || userId;
      }


      
      // Upload to cloud storage (or local fallback)
      const uploadResult = await cloudStorage.uploadPhoto(file, 'photo');
      
      // Create photo record with cloud storage metadata and photographer attribution
      const photoData = insertPhotoSchema.parse({
        ...metadata,
        url: uploadResult.url,
        thumbnailUrl: uploadResult.thumbnailUrl,
        uploaderId: req.session.userId,
        photographerId: photographerId, // Ensure proper photographer attribution
        folderId: folderId ? parseInt(folderId) : metadata?.folderId || null,
        eventId: parseInt(eventId),
        title: title || file.originalname,
        tags: Array.isArray(tags) ? tags : (tags ? tags.split(',').map((tag: string) => tag.trim()) : []),
        // Cloud storage metadata
        storageProvider: cloudStorage.getStorageInfo().provider,
        storageKey: uploadResult.key,
        thumbnailKey: uploadResult.thumbnailKey,
        fileSize: uploadResult.size,
        contentType: uploadResult.contentType
      });
      
      // If uploading to a folder, verify the user has permission
      if (photoData.folderId && targetFolder) {
        // Allow upload if:
        // 1. User owns the folder (photographer), OR
        // 2. User is the event organizer, OR
        // 3. User is an active collaborator on the event
        const canUpload = targetFolder.photographerId === userId || 
                         isOrganizer || 
                         isCollaborator;
        
        if (!canUpload) {
          return res.status(403).json({ 
            error: "Access denied - you can only upload to your own folders or as an event collaborator",
            details: {
              isOwner: targetFolder.photographerId === userId,
              isOrganizer,
              isCollaborator,
              folderId: targetFolder.id,
              folderName: targetFolder.name,
              folderOwnerId: targetFolder.photographerId
            }
          });
        }
      }
      
      const photo = await storage.createPhoto(photoData);
      
      // Queue email notifications for event subscribers (throttled to once per day)
      try {
        const subscriptions = await storage.getEventSubscriptions(event.id);
        const activeSubscriptions = subscriptions.filter(sub => sub.isActive);
        
        if (activeSubscriptions.length > 0) {
          // Check if we need to send notifications today
          const now = new Date();
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          
          // Filter subscriptions that haven't been notified today
          const subscriptionsToNotify = activeSubscriptions.filter(sub => {
            if (!sub.lastNotificationSent) return true; // Never notified
            
            const lastNotificationDate = new Date(sub.lastNotificationSent);
            const lastNotificationDay = new Date(
              lastNotificationDate.getFullYear(), 
              lastNotificationDate.getMonth(), 
              lastNotificationDate.getDate()
            );
            
            // Only notify if last notification was before today
            return lastNotificationDay < today;
          });
          
          if (subscriptionsToNotify.length > 0) {
            // Fetch recent photos for the email (up to 4 recent photos)
            const recentPhotos = await storage.getEventPhotos(event.id);
            const recentPhotoData = recentPhotos.slice(-4).map(photo => ({
              id: photo.id,
              title: photo.title,
              thumbnailUrl: photo.thumbnailUrl,
              price: photo.price ? parseFloat(photo.price) : 0
            }));

            // Get total photos uploaded today for this event
            const todayStart = new Date(today);
            const todayEnd = new Date(today);
            todayEnd.setDate(todayEnd.getDate() + 1);
            
            const todaysPhotos = await storage.getEventPhotosInDateRange(event.id, todayStart, todayEnd);
            const newPhotosCount = todaysPhotos.length;

            // Create notification jobs for subscribers who need to be notified
            for (const subscription of subscriptionsToNotify) {
              await storage.createJobQueueItem({
                jobType: "email_send",
                jobData: {
                  type: "photo_upload_notification",
                  data: {
                    subscriberName: subscription.subscriberName,
                    subscriberEmail: subscription.subscriberEmail,
                    eventName: event.name,
                    eventDate: event.startDate,
                    eventLocation: event.location,
                    eventCoverImageUrl: event.coverImageUrl,
                    newPhotosCount: newPhotosCount,
                    totalPhotosCount: await storage.getEventPhotoCount(event.id),
                    eventUrl: `${process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` : 'http://localhost:5000'}/events/${event.id}`,
                    unsubscribeUrl: `${process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` : 'http://localhost:5000'}/unsubscribe/${subscription.unsubscribeToken}`,
                    recentPhotos: recentPhotoData
                  }
                }
              });
              
              // Update the subscription's last notification timestamp
              await storage.updateEventSubscriptionLastNotification(subscription.id, now);
            }
            
            console.log(`Queued photo upload notifications for ${subscriptionsToNotify.length} subscribers of event ${event.name} (${activeSubscriptions.length - subscriptionsToNotify.length} already notified today)`);
          } else {
            console.log(`No notifications needed for event ${event.name} - all ${activeSubscriptions.length} subscribers already notified today`);
          }
        }
      } catch (notificationError) {
        console.error("Failed to queue subscription notifications:", notificationError);
        // Don't fail the photo upload if notifications fail
      }
      
      res.status(201).json(photo);
    } catch (error) {
      console.error("Photo upload error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid photo data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to upload photo", details: error instanceof Error ? error.message : String(error) });
    }
  });

  // Event photos endpoint with folder filtering
  app.get("/api/events/:eventId/photos", async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const folderId = req.query.folderId ? parseInt(req.query.folderId as string) : undefined;
      
      if (isNaN(eventId)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      // Fixed: Properly filter photos by folder when requested
      const photos = await storage.getEventPhotos(eventId, folderId);
      res.json(photos);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch photos" });
    }
  });

  // Enhanced folder management endpoints
  app.get("/api/events/:eventId/folders", async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      if (isNaN(eventId)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      const includeArchived = req.query.includeArchived === 'true';
      const searchQuery = req.query.search as string;
      const filterType = req.query.type as string;
      const filterPhotographerId = req.query.photographerId ? parseInt(req.query.photographerId as string) : undefined;
      
      let folders = await storage.getEventFolders(eventId, includeArchived);
      
      // Apply filters
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        folders = folders.filter(folder => 
          folder.name.toLowerCase().includes(query) ||
          (folder.description && folder.description.toLowerCase().includes(query))
        );
      }
      
      if (filterType) {
        folders = folders.filter(folder => folder.type === filterType);
      }
      
      if (filterPhotographerId) {
        folders = folders.filter(folder => folder.photographerId === filterPhotographerId);
      }
      
      // Fetch preview photos for each folder (first 4 photos)
      const foldersWithPreviews = await Promise.all(folders.map(async (folder) => {
        try {
          // Get preview photos
          const previewPhotos = await db.select({
            id: photos.id,
            thumbnailUrl: photos.thumbnailUrl,
            url: photos.url,
            title: photos.title
          })
          .from(photos)
          .where(eq(photos.folderId, folder.id))
          .limit(4);
          
          // Get photographer info if available
          let photographer = null;
          if (folder.photographerId) {
            const photographerResult = await db.select({
              id: users.id,
              firstName: users.firstName,
              lastName: users.lastName,
              email: users.email
            })
            .from(users)
            .where(eq(users.id, folder.photographerId))
            .limit(1);
            
            const photographerData = photographerResult[0];
            photographer = photographerData ? {
              ...photographerData,
              name: `${photographerData.firstName || ''} ${photographerData.lastName || ''}`.trim() || 'Unknown'
            } : null;
          }
          
          // Get contributor photographers (simplified to avoid database query errors)
          let contributors: Array<{id: number, firstName: string | null, lastName: string | null, name: string, photoCount: number}> = [];
          try {
            const contributorResults = await db.selectDistinct({
              id: users.id,
              firstName: users.firstName,
              lastName: users.lastName,
            })
            .from(photos)
            .innerJoin(users, eq(photos.uploaderId, users.id))
            .where(eq(photos.folderId, folder.id));
            
            contributors = contributorResults.map(contrib => ({
              ...contrib,
              name: `${contrib.firstName || ''} ${contrib.lastName || ''}`.trim() || 'Unknown',
              photoCount: 1 // Simplified for now to avoid query complexity
            }));
          } catch (contribError) {
            console.error(`Failed to fetch contributors for folder ${folder.id}:`, contribError);
            contributors = [];
          }
          
          return {
            ...folder,
            previewPhotos,
            photographer,
            contributors
          };
        } catch (error) {
          console.error(`Failed to fetch preview photos for folder ${folder.id}:`, error);
          return {
            ...folder,
            previewPhotos: [],
            photographer: null,
            contributors: []
          };
        }
      }));
      
      res.json(foldersWithPreviews);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch folders" });
    }
  });

  app.post("/api/folders", requireAuth(), async (req: any, res: any) => {
    console.log(`📁 Folder creation started:`, {
      userId: req.session.userId,
      userRole: req.session.userRole,
      requestBody: req.body,
      timestamp: new Date().toISOString(),
      sessionData: {
        userId: req.session.userId,
        userRole: req.session.userRole,
        sessionID: req.sessionID
      }
    });
    
    try {
      const userId = req.session.userId!;
      const folderData = insertFolderSchema.parse({
        ...req.body,
        isArchived: false,
        photographerId: userId // Set photographer ID to current user
      });
      
      console.log(`📁 Parsed folder data:`, folderData);
      
      // Verify user owns the event or is a collaborator
      const event = await storage.getEvent(folderData.eventId);
      if (!event) {
        console.error(`❌ Event not found:`, { eventId: folderData.eventId });
        return res.status(404).json({ error: "Event not found" });
      }

      console.log(`📁 Event found:`, {
        eventId: event.id,
        organizerId: event.organizerId,
        eventName: event.name
      });

      // Check if user is organizer, collaborator, or super admin
      const isOrganizer = event.organizerId === userId;
      const isCollaborator = await db.select()
        .from(eventCollaborators)
        .where(and(
          eq(eventCollaborators.eventId, folderData.eventId),
          eq(eventCollaborators.photographerId, userId),
          eq(eventCollaborators.status, "active")
        ))
        .limit(1);

      // Super admin has access to all functionality
      const isSuperAdmin = req.session.userRole === 'super_admin';

      console.log(`📁 Permission check:`, {
        userId,
        eventId: folderData.eventId,
        isOrganizer,
        isCollaborator: isCollaborator.length > 0,
        isSuperAdmin,
        userRole: req.session.userRole,
        organizerId: event.organizerId
      });

      if (!isOrganizer && isCollaborator.length === 0 && !isSuperAdmin) {
        console.error(`❌ Access denied for folder creation:`, {
          userId,
          eventId: folderData.eventId,
          isOrganizer,
          isCollaborator: isCollaborator.length > 0,
          isSuperAdmin,
          userRole: req.session.userRole
        });
        return res.status(403).json({ error: "Access denied - only event collaborators can create folders" });
      }
      
      console.log(`📁 Creating folder in database...`);
      const folder = await storage.createFolder(folderData);
      
      console.log(`✅ Folder created successfully:`, {
        folderId: folder.id,
        folderName: folder.name,
        eventId: folder.eventId
      });
      
      res.status(201).json(folder);
    } catch (error) {
      console.error("❌ Folder creation error:", error);
      if (error instanceof z.ZodError) {
        console.error("❌ Validation error details:", error.errors);
        return res.status(400).json({ error: "Invalid folder data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create folder" });
    }
  });

  // Folder update endpoint - only folder owner can update
  app.put("/api/folders/:folderId", requireAuth(), async (req: any, res: any) => {
    try {
      const folderId = parseInt(req.params.folderId);
      const userId = req.session.userId!;
      
      if (isNaN(folderId)) {
        return res.status(400).json({ error: "Invalid folder ID" });
      }

      // Get the folder to check ownership
      const folder = await storage.getFolder(folderId);
      if (!folder) {
        return res.status(404).json({ error: "Folder not found" });
      }

      // Check if user owns the folder, is the event organizer, or is super admin
      const event = await storage.getEvent(folder.eventId);
      const isSuperAdmin = req.session.userRole === 'super_admin';
      if (!event || (folder.photographerId !== userId && event.organizerId !== userId && !isSuperAdmin)) {
        return res.status(403).json({ error: "Access denied - can only modify your own folders" });
      }

      const updateData = {
        name: req.body.name,
        description: req.body.description,
        isPublic: req.body.isPublic,
        isPrivate: req.body.isPrivate,
        type: req.body.type,
        parentFolderId: req.body.parentFolderId !== undefined ? req.body.parentFolderId : folder.parentFolderId
      };

      const updatedFolder = await storage.updateFolder(folderId, updateData);
      res.json(updatedFolder);
    } catch (error) {
      console.error("Folder update error:", error);
      res.status(500).json({ error: "Failed to update folder" });
    }
  });

  // API endpoint to fix orphaned photos
  app.post("/api/events/:eventId/fix-orphaned-photos", requireAuth(), async (req: any, res: any) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const userId = req.session.userId!;
      
      if (isNaN(eventId)) {
        return res.status(400).json({ error: "Invalid event ID" });
      }

      // Check if user is event organizer or admin
      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      if (event.organizerId !== userId && req.session.userRole !== 'admin') {
        return res.status(403).json({ error: "Access denied - only event organizers can fix orphaned photos" });
      }

      // Fix orphaned photos
      const result = await storage.fixOrphanedPhotos(eventId);
      
      res.json({ 
        message: "Successfully fixed orphaned photos", 
        moved: result.moved, 
        fixed: result.fixed 
      });
    } catch (error) {
      console.error("Fix orphaned photos error:", error);
      res.status(500).json({ error: "Failed to fix orphaned photos" });
    }
  });

  // API endpoint to move photos between folders
  app.post("/api/folders/:fromFolderId/move-photos/:toFolderId", requireAuth(), async (req: any, res: any) => {
    try {
      const fromFolderId = parseInt(req.params.fromFolderId);
      const toFolderId = parseInt(req.params.toFolderId);
      const userId = req.session.userId!;
      
      if (isNaN(fromFolderId) || isNaN(toFolderId)) {
        return res.status(400).json({ error: "Invalid folder IDs" });
      }

      // Check if user has permission to move photos
      const fromFolder = await storage.getFolder(fromFolderId);
      const toFolder = await storage.getFolder(toFolderId);
      
      if (!fromFolder || !toFolder) {
        return res.status(404).json({ error: "Folder not found" });
      }

      if (fromFolder.eventId !== toFolder.eventId) {
        return res.status(400).json({ error: "Cannot move photos between different events" });
      }

      // Check if user is event organizer or admin
      const event = await storage.getEvent(fromFolder.eventId);
      if (!event || (event.organizerId !== userId && req.session.userRole !== 'admin')) {
        return res.status(403).json({ error: "Access denied - only event organizers can move photos" });
      }

      // Move photos
      const movedCount = await storage.movePhotosToFolder(fromFolderId, toFolderId);
      
      res.json({ 
        message: `Successfully moved ${movedCount} photos`, 
        movedCount 
      });
    } catch (error) {
      console.error("Move photos error:", error);
      res.status(500).json({ error: "Failed to move photos" });
    }
  });

  // Folder delete endpoint - only folder owner can delete
  app.delete("/api/folders/:folderId", requireAuth(), async (req: any, res: any) => {
    try {
      const folderId = parseInt(req.params.folderId);
      const userId = req.session.userId!;
      
      if (isNaN(folderId)) {
        return res.status(400).json({ error: "Invalid folder ID" });
      }

      // Get the folder to check ownership
      const folder = await storage.getFolder(folderId);
      if (!folder) {
        return res.status(404).json({ error: "Folder not found" });
      }

      // Check if user owns the folder (only folder owners can delete, not event organizers for safety)
      if (folder.photographerId !== userId) {
        return res.status(403).json({ error: "Access denied - you can only delete folders you created" });
      }

      // Get all photos in the folder
      const photos = await storage.getFolderPhotos(folderId);
      
      // Delete all photos in the folder first
      for (const photo of photos) {
        try {
          // Remove from cloud storage
          await cloudStorage.deletePhoto(photo.storageKey!, photo.thumbnailKey!);
          console.log(`✅ Deleted photo from cloud storage: ${photo.storageKey}`);
        } catch (error) {
          console.error(`❌ Failed to delete photo from cloud storage: ${photo.storageKey}`, error);
          // Continue with database deletion even if cloud storage fails
        }
        
        // Remove from database
        await storage.deletePhoto(photo.id);
      }

      // Delete the folder itself
      await storage.deleteFolder(folderId);
      
      const deletedCount = photos.length;
      res.json({ 
        message: `Folder deleted successfully${deletedCount > 0 ? ` along with ${deletedCount} photo${deletedCount > 1 ? 's' : ''}` : ''}`,
        deletedPhotos: deletedCount
      });
    } catch (error) {
      console.error("Folder delete error:", error);
      res.status(500).json({ error: "Failed to delete folder" });
    }
  });

  // Update folder sort order (for drag and drop)
  app.put("/api/folders/:folderId/sort", requireAuth(), async (req, res) => {
    try {
      const folderId = parseInt(req.params.folderId);
      const { newParentId, sortOrder } = req.body;
      const userId = req.session.userId!;

      // Get folder to check permissions
      const folder = await storage.getFolder(folderId);
      if (!folder) {
        return res.status(404).json({ error: "Folder not found" });
      }

      // Check if user has permission (must be event organizer or folder creator)
      const event = await storage.getEvent(folder.eventId);
      if (!event || (event.organizerId !== userId && folder.photographerId !== userId)) {
        // Check if user is a collaborator
        // Check if user is a collaborator (simplified check for now)
        const collaboration = await db.select()
          .from(eventCollaborators)
          .where(and(
            eq(eventCollaborators.eventId, folder.eventId),
            eq(eventCollaborators.photographerId, userId),
            eq(eventCollaborators.status, "active")
          ))
          .limit(1);
        const isCollaborator = collaboration.length > 0;
        if (!isCollaborator) {
          return res.status(403).json({ error: "Access denied" });
        }
      }

      // Update folder parent and sort order
      const updatedFolder = await storage.updateFolder(folderId, {
        parentFolderId: newParentId || null,
        sortOrder: sortOrder
      });

      res.json(updatedFolder);
    } catch (error) {
      console.error("Error updating folder sort order:", error);
      res.status(500).json({ error: "Failed to update folder sort order" });
    }
  });

  // Batch update folder sort orders (for drag and drop reordering)
  app.put("/api/events/:eventId/folders/reorder", requireAuth(), async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const { updates } = req.body; // Array of { id, sortOrder, parentFolderId }
      const userId = req.session.userId!;

      // Check if user has permission
      const event = await storage.getEvent(eventId);
      if (!event || event.organizerId !== userId) {
        // Check if user is a collaborator
        // Check if user is a collaborator (simplified check for now)
        const collaboration = await db.select()
          .from(eventCollaborators)
          .where(and(
            eq(eventCollaborators.eventId, eventId),
            eq(eventCollaborators.photographerId, userId),
            eq(eventCollaborators.status, "active")
          ))
          .limit(1);
        const isCollaborator = collaboration.length > 0;
        if (!isCollaborator) {
          return res.status(403).json({ error: "Access denied" });
        }
      }

      // Update all folders
      const results = [];
      for (const update of updates) {
        const updatedFolder = await storage.updateFolder(update.id, {
          sortOrder: update.sortOrder,
          parentFolderId: update.parentFolderId || null
        });
        results.push(updatedFolder);
      }

      res.json(results);
    } catch (error) {
      console.error("Error reordering folders:", error);
      res.status(500).json({ error: "Failed to reorder folders" });
    }
  });

  // Collaborator invitation endpoints
  app.post("/api/events/:eventId/invites", requireAuth(), async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const userId = req.session.userId!;
      const { email } = req.body;

      if (!email || typeof email !== 'string') {
        return res.status(400).json({ error: "Email is required" });
      }

      // Verify user owns the event
      const event = await storage.getEvent(eventId);
      if (!event || event.organizerId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Check if user exists
      const inviteeUser = await storage.getUserByEmail(email);
      
      // Generate unique invite token and expiry (7 days)
      const inviteToken = crypto.randomUUID();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      const inviteData = {
        eventId,
        inviterUserId: userId,
        inviteeEmail: email,
        inviteeUserId: inviteeUser?.id || null,
        inviteToken,
        expiresAt
      };

      const invite = await storage.createCollaboratorInvite(inviteData);

      // Create notification if user exists
      if (inviteeUser) {
        await storage.createNotification({
          userId: inviteeUser.id,
          type: "collaborator_invite",
          title: "Collaboration Invitation",
          message: `You've been invited to collaborate on "${event.name}"`,
          eventId: eventId
        });
      }

      res.status(201).json(invite);
    } catch (error) {
      console.error("Invite creation error:", error);
      res.status(500).json({ error: "Failed to create invitation" });
    }
  });

  app.get("/api/events/:eventId/invites", requireAuth(), async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const userId = req.session.userId!;

      // Verify user owns the event
      const event = await storage.getEvent(eventId);
      if (!event || event.organizerId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const invites = await storage.getEventCollaboratorInvites(eventId);
      res.json(invites);
    } catch (error) {
      console.error("Fetch invites error:", error);
      res.status(500).json({ error: "Failed to fetch invitations" });
    }
  });

  app.get("/api/events/:eventId/collaborators", requireAuth(), async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const userId = req.session.userId!;

      // Verify user owns the event or is a collaborator
      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Check if user is organizer or collaborator
      const isOrganizer = event.organizerId === userId;
      const isCollaborator = await db.select()
        .from(eventCollaborators)
        .where(and(
          eq(eventCollaborators.eventId, eventId),
          eq(eventCollaborators.photographerId, userId),
          eq(eventCollaborators.status, "active")
        ))
        .limit(1);

      if (!isOrganizer && isCollaborator.length === 0) {
        return res.status(403).json({ error: "Access denied" });
      }

      const collaborators = await storage.getEventCollaborators(eventId);
      console.log(`Fetched ${collaborators.length} collaborators for event ${eventId}`);
      
      // Return in the format expected by EventCollaborators component
      res.json({
        eventId,
        eventName: event.name,
        collaborators: collaborators.map(collab => ({
          id: collab.id,
          role: collab.role,
          permissions: collab.role, // Using role as permissions for simplicity
          joinedAt: collab.joinedAt,
          status: collab.status,
          userId: collab.photographerid, // Map photographerid to userId for frontend
          email: collab.email,
          firstName: collab.firstName,
          lastName: collab.lastName
        })),
        pendingInvites: [], // TODO: Implement pending invites if needed
        isOwner: isOrganizer
      });
    } catch (error) {
      console.error("Fetch collaborators error:", error);
      res.status(500).json({ error: "Failed to fetch collaborators" });
    }
  });

  app.post("/api/invites/:token/respond", requireAuth(), async (req: any, res: any) => {
    try {
      const { token } = req.params;
      const { status } = req.body;
      const userId = req.session.userId!;

      if (!['accepted', 'declined'].includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }

      // Get the invite
      const invite = await storage.getCollaboratorInvite(token);
      if (!invite) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      if (invite.status !== 'pending') {
        return res.status(400).json({ error: "Invitation already responded to" });
      }

      if (invite.expiresAt < new Date()) {
        return res.status(400).json({ error: "Invitation has expired" });
      }

      // Verify user matches the invite
      const user = await storage.getUser(userId);
      if (!user || user.email !== invite.inviteeEmail) {
        return res.status(403).json({ error: "Access denied" });
      }

      const updatedInvite = await storage.respondToCollaboratorInvite(token, status, userId);
      res.json(updatedInvite);
    } catch (error) {
      console.error("Respond to invite error:", error);
      res.status(500).json({ error: "Failed to respond to invitation" });
    }
  });

  app.get("/api/my-invites", requireAuth(), async (req: any, res: any) => {
    try {
      const userId = req.session.userId!;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const invites = await storage.getUserPendingInvites(user.email);
      res.json(invites);
    } catch (error) {
      console.error("Fetch user invites error:", error);
      res.status(500).json({ error: "Failed to fetch invitations" });
    }
  });

  // Storage configuration endpoint
  app.get("/api/storage/config", requireAuth(), async (req: any, res: any) => {
    try {
      const storageInfo = cloudStorage.getStorageInfo();
      res.json(storageInfo);
    } catch (error) {
      console.error("Storage config error:", error);
      res.status(500).json({ error: "Failed to get storage configuration" });
    }
  });

  // Cart API endpoints
  app.get("/api/cart/:sessionId", async (req: any, res: any) => {
    try {
      const { sessionId } = req.params;
      const cart = await storage.getCart(sessionId);
      
      if (!cart) {
        // Return empty cart if none exists
        return res.json({ photoIds: [] });
      }
      
      res.json(cart);
    } catch (error) {
      console.error("Get cart error:", error);
      res.status(500).json({ error: "Failed to get cart" });
    }
  });

  app.post("/api/cart/:sessionId/add", async (req: any, res: any) => {
    try {
      const { sessionId } = req.params;
      const { photoId, buyerEmail, buyerName } = req.body;
      
      if (!photoId) {
        return res.status(400).json({ error: "Photo ID is required" });
      }
      
      const cart = await storage.addToCart(sessionId, photoId);
      
      // Track abandoned cart for email reminders
      if (buyerEmail && cart.photoIds.length > 0) {
        await abandonedCartService.trackAbandonedCart({
          sessionId,
          buyerEmail,
          buyerName,
          photoIds: cart.photoIds,
          total: parseFloat(cart.total)
        });
      }
      
      res.json(cart);
    } catch (error) {
      console.error("Add to cart error:", error);
      res.status(500).json({ error: "Failed to add to cart" });
    }
  });

  app.post("/api/cart/:sessionId/remove", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const { photoId } = req.body;
      
      if (!photoId) {
        return res.status(400).json({ error: "Photo ID is required" });
      }
      
      const cart = await storage.removeFromCart(sessionId, photoId);
      res.json(cart);
    } catch (error) {
      console.error("Remove from cart error:", error);
      res.status(500).json({ error: "Failed to remove from cart" });
    }
  });

  app.delete("/api/cart/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const cleared = await storage.clearCart(sessionId);
      
      if (cleared) {
        res.status(204).send();
      } else {
        res.status(500).json({ error: "Failed to clear cart" });
      }
    } catch (error) {
      console.error("Clear cart error:", error);
      res.status(500).json({ error: "Failed to clear cart" });
    }
  });

  // Batch photo fetching for cart
  app.post("/api/photos/batch", async (req, res) => {
    try {
      const { photoIds } = req.body;
      
      if (!Array.isArray(photoIds)) {
        return res.status(400).json({ error: "Photo IDs must be an array" });
      }
      
      const photos = [];
      for (const photoId of photoIds) {
        const photo = await storage.getPhoto(photoId);
        if (photo) {
          photos.push(photo);
        }
      }
      
      res.json(photos);
    } catch (error) {
      console.error("Batch photos error:", error);
      res.status(500).json({ error: "Failed to fetch photos" });
    }
  });

  // Get individual photo with event data for shared links
  app.get("/api/photos/:photoId", async (req, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      if (isNaN(photoId)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      const photo = await storage.getPhoto(photoId);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      // Get event data for the photo
      const event = await storage.getEvent(photo.eventId);
      if (!event) {
        return res.status(404).json({ error: "Event not found for this photo" });
      }

      // Return photo with event data for navigation
      res.json({
        ...photo,
        event: {
          id: event.id,
          name: event.name,
          slug: event.slug,
          organizerId: event.organizerId
        }
      });
    } catch (error) {
      console.error("Get photo error:", error);
      res.status(500).json({ error: "Failed to get photo" });
    }
  });

  app.delete("/api/photos/:id", requireAuth(), async (req, res) => {
    try {
      const photoId = parseInt(req.params.id);
      const userId = req.session.userId!;
      
      // Get photo details
      const photo = await storage.getPhoto(photoId);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }
      
      // Verify ownership
      if (photo.uploaderId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      // Delete from cloud storage if applicable
      if (photo.storageKey) {
        await cloudStorage.deletePhoto(photo.storageKey, photo.thumbnailKey || undefined);
      }
      
      // Delete from database
      const deleted = await storage.deletePhoto(photoId);
      if (deleted) {
        res.status(204).send();
      } else {
        res.status(500).json({ error: "Failed to delete photo" });
      }
    } catch (error) {
      console.error("Photo deletion error:", error);
      res.status(500).json({ error: "Failed to delete photo" });
    }
  });

  // Route for free download (R0.00 photos) - no auth required
  app.get('/api/photos/:photoId/download-free', async (req, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      const userId = req.session.userId; // Optional for free downloads
      
      if (isNaN(photoId)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      // Get photo details
      const photo = await storage.getPhoto(photoId);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      // Check if photo is free (R0.00)
      const photoPrice = parseFloat(photo.price);
      if (photoPrice > 0) {
        return res.status(403).json({ error: "Photo is not free - use regular purchase flow" });
      }

      // For Cloudinary photos, use the existing URL directly
      let downloadUrl: string;
      
      if (photo.url && photo.url.startsWith('https://res.cloudinary.com/')) {
        // Use the existing Cloudinary URL directly
        downloadUrl = photo.url;
      } else if (photo.storageKey) {
        // Fallback to cloud storage signed URL
        downloadUrl = await cloudStorage.getSignedUrl(photo.storageKey);
      } else {
        return res.status(500).json({ error: "No download URL available" });
      }
      
      if (!downloadUrl) {
        return res.status(500).json({ error: "Failed to generate download URL" });
      }

      // Log the free download for analytics
      console.log(`📱 Free download: Photo ${photoId} by ${userId ? `User ${userId}` : 'Anonymous'} - ${photo.title || 'Untitled'}`);

      res.json({
        success: true,
        downloadUrl,
        filename: `${photo.title || `photo_${photoId}`}.jpg`,
        isAuthenticated: !!userId
      });
    } catch (error) {
      console.error("Free download error:", error);
      res.status(500).json({ error: "Failed to process free download" });
    }
  });

  // Image migration endpoints for admin
  app.post("/api/admin/migrate-images", requireAuth(), requireAdmin, async (req: any, res: any) => {
    try {
      const result = await imageMigration.migrateAllImages();
      res.json({
        message: "Migration completed",
        ...result
      });
    } catch (error) {
      console.error("Migration error:", error);
      res.status(500).json({ 
        error: "Migration failed", 
        details: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });

  app.get("/api/admin/validate-images", requireAuth(), requireAdmin, async (req: any, res: any) => {
    try {
      const result = await imageMigration.validateImages();
      res.json(result);
    } catch (error) {
      console.error("Validation error:", error);
      res.status(500).json({ 
        error: "Validation failed", 
        details: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });

  app.post("/api/admin/cleanup-local-files", requireAuth(), requireAdmin, async (req: any, res: any) => {
    try {
      const result = await imageMigration.cleanupLocalFiles();
      res.json({
        message: "Cleanup completed",
        ...result
      });
    } catch (error) {
      console.error("Cleanup error:", error);
      res.status(500).json({ 
        error: "Cleanup failed", 
        details: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });

  // Checkout endpoint - initiate payment
  app.post("/api/checkout", async (req: any, res: any) => {
    try {
      const { sessionId, buyerName, buyerEmail, phone, paymentMethod = 'payfast' } = req.body;
      console.log("Checkout request:", { sessionId, buyerName, buyerEmail, phone, paymentMethod });

      if (!sessionId || !buyerName || !buyerEmail) {
        console.error("Missing required fields:", { sessionId: !!sessionId, buyerName: !!buyerName, buyerEmail: !!buyerEmail });
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Get cart data
      const cart = await storage.getCart(sessionId);
      console.log("Cart retrieved:", cart);
      
      if (!cart || cart.photoIds.length === 0) {
        console.error("Cart is empty or not found");
        return res.status(400).json({ error: "Cart is empty" });
      }

      // Create order
      const orderId = `KK-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
      console.log("Creating order with ID:", orderId);
      
      const orderData = {
        id: orderId,
        sessionId,
        buyerName,
        buyerEmail,
        phone: phone || null,
        photoIds: cart.photoIds,
        total: cart.total,
        currency: "ZAR",
        status: "pending",
        paymentMethod,
        paymentIntentId: null,
        shippingAddress: null
      };

      console.log("Order data:", orderData);
      const order = await storage.createOrder(orderData);
      console.log("Order created successfully:", order.id);

      // Generate Payfast payment data
      const baseUrl = process.env.REPLIT_DOMAINS 
        ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` 
        : `http://localhost:5000`;
      
      console.log("Base URL for callbacks:", baseUrl);
      console.log("Order total type:", typeof order.total, "Value:", order.total);
      
      const paymentData = payfastService.createPaymentData({
        orderId: order.id,
        amount: parseFloat(order.total),
        itemName: `Kieki Photos`,
        itemDescription: `${order.photoIds.length} high-quality event photos`,
        customerName: order.buyerName,
        customerEmail: order.buyerEmail,
        returnUrl: `${baseUrl}/api/payment/success?orderId=${order.id}`,
        cancelUrl: `${baseUrl}/api/payment/cancel`,
        notifyUrl: `${baseUrl}/api/payment/notify`,
        customData: {
          str1: order.id // Store order ID in custom field
        }
      });

      console.log("Payment data generated successfully");

      // Store order ID in session for later retrieval
      if (req.session) {
        (req.session as any).pendingOrderId = order.id;
        console.log("Stored order ID in session:", order.id);
      }

      res.json({
        orderId: order.id,
        paymentUrl: payfastService.getPaymentUrl(),
        paymentData
      });
    } catch (error) {
      console.error("Checkout error:", error);
      console.error("Error stack:", (error as Error).stack);
      res.status(500).json({ error: "Checkout failed", details: (error as Error).message });
    }
  });

  // Payfast payment notification (ITN) endpoint
  app.post("/api/payment/notify", async (req, res) => {
    try {
      console.log("=== PayFast ITN received ===");
      console.log("Body:", req.body);
      console.log("Headers:", req.headers);
      
      // Parse the ITN data from request body
      const itnData: any = req.body || {};
      
      console.log("Parsed ITN data:", itnData);
      
      // Check if this is a valid ITN request
      if (!itnData.m_payment_id) {
        console.error("No m_payment_id in ITN data");
        return res.status(400).send("Invalid ITN - missing payment ID");
      }

      const orderId = itnData.m_payment_id;
      const paymentStatus = itnData.payment_status;
      const paymentId = itnData.pf_payment_id;
      
      console.log(`Processing ITN for order: ${orderId}, status: ${paymentStatus}, paymentId: ${paymentId}`);

      // First verify the order exists
      const order = await storage.getOrder(orderId);
      if (!order) {
        console.error(`Order ${orderId} not found in database`);
        return res.status(404).send("Order not found");
      }

      console.log(`Order found: ${order.id}, current status: ${order.status}`);

      // Skip validation in development/test mode for easier testing
      let isValid = true;
      const skipValidation = process.env.NODE_ENV === 'development' || process.env.PAYFAST_SKIP_VALIDATION === 'true';
      
      if (!skipValidation) {
        // Verify payment with Payfast
        console.log("Validating payment with PayFast servers...");
        isValid = await payfastService.validatePayment(itnData);
        if (!isValid) {
          console.error("PayFast validation failed for ITN:", itnData);
          return res.status(400).send("Invalid payment notification");
        }
        console.log("PayFast validation successful");
      } else {
        console.log("Skipping PayFast validation (development mode)");
      }

      if (paymentStatus === 'COMPLETE') {
        console.log(`Payment COMPLETE detected for order ${orderId}`);
        
        // Check if order is already completed
        if (order.status === 'completed') {
          console.log(`Order ${orderId} already completed, skipping processing`);
          return res.status(200).send("OK - Already processed");
        }
        
        // Use comprehensive payment flow service
        console.log(`Starting payment completion flow for order ${orderId}`);
        const success = await paymentFlowService.completePayment(orderId, paymentId);
        
        if (success) {
          console.log(`✅ Payment completed successfully for order ${orderId}`);
          console.log(`✅ Accounting records updated for order ${orderId}`);
          
          // Mark abandoned cart as converted
          if (order.sessionId) {
            await abandonedCartService.markCartAsConverted(order.sessionId);
            console.log(`✅ Abandoned cart marked as converted for order ${orderId}`);
          }
          
          // Log final status
          const updatedOrder = await storage.getOrder(orderId);
          console.log(`Final order status: ${updatedOrder?.status}`);
          
        } else {
          console.error(`❌ Failed to complete payment for order ${orderId}`);
          // Try to update order status to failed
          await storage.updateOrderStatus(orderId, 'failed');
        }
      } else if (paymentStatus === 'FAILED' || paymentStatus === 'CANCELLED') {
        console.log(`Payment ${paymentStatus} for order ${orderId}`);
        await storage.updateOrderStatus(orderId, 'failed');
      } else {
        console.log(`Payment status '${paymentStatus}' for order ${orderId} - no action taken`);
      }

      console.log("=== ITN processing complete ===");
      res.status(200).send("OK");
      
    } catch (error) {
      console.error("❌ Payment notification error:", error);
      console.error("Error stack:", (error as Error).stack);
      res.status(500).send("Error processing payment");
    }
  });

  // Payment success return URL
  app.get("/api/payment/success", async (req, res) => {
    console.log("Payment success callback - query params:", req.query);
    
    // Try to get order ID from multiple possible sources
    let orderId = req.query.orderId || req.query.m_payment_id;
    
    // If not in query params, check session
    if (!orderId && req.session && (req.session as any).pendingOrderId) {
      orderId = (req.session as any).pendingOrderId;
      console.log("Retrieved order ID from session:", orderId);
      // Clear the session order ID
      delete (req.session as any).pendingOrderId;
    }
    
    if (orderId) {
      console.log("Payment success - redirecting directly to downloads with order ID:", orderId);
      res.redirect(`/downloads?orderId=${orderId}`);
    } else {
      console.log("No order ID found, redirecting to checkout-success without order ID");
      res.redirect(`/checkout-success`);
    }
  });

  // Payment cancel return URL
  app.get("/api/payment/cancel", (req, res) => {
    const orderId = req.query.m_payment_id;
    res.redirect(`/checkout?failed=true&orderId=${orderId}`);
  });

  // Manual order completion endpoint for debugging/testing
  app.post("/api/payment/manual-complete/:orderId", requireAuth(['super_admin']), async (req, res) => {
    try {
      const { orderId } = req.params;
      console.log(`Manual completion requested for order: ${orderId}`);
      
      const success = await paymentFlowService.manualCompleteOrder(orderId);
      
      if (success) {
        console.log(`Manual completion successful for order: ${orderId}`);
        res.json({ success: true, message: "Order completed successfully" });
      } else {
        console.error(`Manual completion failed for order: ${orderId}`);
        res.status(400).json({ success: false, error: "Failed to complete order" });
      }
    } catch (error) {
      console.error("Manual completion error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Free photo download endpoint with proper analytics tracking
  app.post("/api/photos/:photoId/free-download", async (req, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      const { userEmail, sessionId } = req.body;
      
      console.log(`Free download request for photo ${photoId}, user: ${userEmail || 'anonymous'}`);
      
      // Get the photo and verify it's free
      const photo = await storage.getPhoto(photoId);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }
      
      const photoPrice = parseFloat(photo.price.toString());
      if (photoPrice !== 0) {
        console.log(`Price check failed: ${photo.price} (${typeof photo.price}) parsed to ${photoPrice}`);
        return res.status(400).json({ error: "Photo is not free. Please add to cart for purchase." });
      }
      
      console.log(`✅ Price check passed: Photo ${photoId} is free (${photoPrice})`);
      
      // Record analytics for free download
      await storage.recordPhotoAnalytics(photoId, 'download', { 
        userEmail: userEmail || 'anonymous',
        sessionId: sessionId || req.sessionID,
        downloadType: 'free',
        timestamp: new Date().toISOString()
      });
      
      // Generate download URL
      const downloadUrl = await cloudStorage.getSignedUrl(photo.storageKey);
      
      console.log(`✅ Free download analytics recorded for photo ${photoId}`);
      
      res.json({
        success: true,
        downloadUrl,
        filename: photo.title || `photo-${photoId}.jpg`,
        message: "Free download ready"
      });
      
    } catch (error) {
      console.error("Free download error:", error);
      res.status(500).json({ error: "Failed to process free download" });
    }
  });

  // Free photo download analytics endpoint for admin dashboards
  app.get("/api/analytics/free-downloads", requireAuth(['photographer', 'super_admin']), async (req, res) => {
    try {
      const { eventId, photographerId, timeframe = '30' } = req.query;
      const days = parseInt(timeframe as string);
      const dateFilter = new Date();
      dateFilter.setDate(dateFilter.getDate() - days);

      // Build the query based on filters
      let query = `
        SELECT 
          p.id,
          p.title,
          p.price,
          e.name as event_name,
          e.id as event_id,
          u.name as photographer_name,
          pa.downloads,
          pa.views,
          pa.last_viewed,
          pa.updated_at
        FROM photos p
        JOIN events e ON p.event_id = e.id
        JOIN users u ON e.organizer_id = u.id
        LEFT JOIN photo_analytics pa ON p.id = pa.photo_id
        WHERE p.price::decimal = 0.00
      `;
      
      const params: any[] = [];
      let paramIndex = 1;
      
      if (eventId) {
        query += ` AND e.id = $${paramIndex}`;
        params.push(parseInt(eventId as string));
        paramIndex++;
      }
      
      if (photographerId) {
        query += ` AND e.organizer_id = $${paramIndex}`;
        params.push(parseInt(photographerId as string));
        paramIndex++;
      }
      
      // Only show photos that have been downloaded or recently updated
      query += ` AND (pa.downloads > 0 OR pa.updated_at > $${paramIndex})`;
      params.push(dateFilter);
      
      query += ` ORDER BY pa.downloads DESC, pa.updated_at DESC LIMIT 100`;
      
      const result = await db.execute(sql.raw(query, params));
      
      // Calculate summary statistics
      const totalFreePhotos = await db.execute(sql`
        SELECT COUNT(*) as count FROM photos WHERE price::decimal = 0.00
      `);
      
      const totalDownloaded = await db.execute(sql`
        SELECT 
          COUNT(pa.photo_id) as photos_downloaded,
          SUM(pa.downloads) as total_downloads
        FROM photo_analytics pa
        JOIN photos p ON pa.photo_id = p.id
        WHERE p.price::decimal = 0.00 AND pa.downloads > 0
      `);
      
      res.json({
        success: true,
        analytics: result.rows,
        summary: {
          totalFreePhotos: totalFreePhotos.rows[0]?.count || 0,
          photosDownloaded: totalDownloaded.rows[0]?.photos_downloaded || 0,
          totalDownloads: totalDownloaded.rows[0]?.total_downloads || 0,
          timeframe: `${days} days`
        }
      });
      
    } catch (error) {
      console.error("Free download analytics error:", error);
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  // Get order downloads
  app.get("/api/orders/:orderId/downloads", async (req, res) => {
    try {
      const { orderId } = req.params;
      
      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      // If order is pending, try to auto-complete it for testing
      if (order.status === 'pending') {
        console.log(`Order ${orderId} is pending, attempting auto-completion for testing`);
        const completed = await paymentFlowService.manualCompleteOrder(orderId);
        if (completed) {
          console.log(`Order ${orderId} auto-completed`);
          // Refresh order data
          const updatedOrder = await storage.getOrder(orderId);
          if (updatedOrder) {
            order.status = updatedOrder.status;
          }
        }
      }

      if (order.status !== 'completed') {
        return res.status(400).json({ error: "Order not completed" });
      }

      const downloads = await storage.getOrderDownloads(orderId);
      
      // Get photo details for each download and filter out missing photos
      const validDownloads = [];
      for (const download of downloads) {
        const photo = await storage.getPhoto(download.photoId);
        if (photo) {
          validDownloads.push({ ...download, photo });
        } else {
          console.warn(`Photo ${download.photoId} not found for download ${download.id}, skipping`);
        }
      }

      res.json({
        order,
        downloads: validDownloads
      });
    } catch (error) {
      console.error("Download fetch error:", error);
      res.status(500).json({ error: "Failed to fetch downloads" });
    }
  });

  // Get purchase history for a user
  app.get("/api/users/:email/purchase-history", async (req: any, res: any) => {
    try {
      const { email } = req.params;
      
      // Get all orders for this user
      const orders = await storage.getUserOrders(email);
      
      // Calculate totals
      const totalPurchases = orders.length;
      const totalSpent = orders.reduce((sum, order) => sum + parseFloat(order.total), 0).toFixed(2);

      res.json({
        orders: orders.sort((a, b) => {
          const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return dateB - dateA;
        }),
        totalPurchases,
        totalSpent
      });
    } catch (error) {
      console.error("Purchase history fetch error:", error);
      res.status(500).json({ error: "Failed to fetch purchase history" });
    }
  });

  // Debug endpoint for collaboration permissions
  app.get("/api/events/:eventId/debug-permissions", requireAuth(), async (req: any, res: any) => {
    try {
      const { eventId } = req.params;
      const userId = req.session.userId!;
      
      const permissionCheck = await checkCollaborationPermissions(parseInt(eventId), userId, req.session.userRole);
      
      if (permissionCheck.error) {
        return res.status(permissionCheck.code || 500).json({ error: permissionCheck.error });
      }

      const { event, isOrganizer, isCollaborator, hasPermission, isSuperAdmin, collaboratorData } = permissionCheck;

      // Get all collaborators for this event
      const allCollaborators = await db.select({
        id: eventCollaborators.id,
        photographerId: eventCollaborators.photographerId,
        role: eventCollaborators.role,
        status: eventCollaborators.status,
        permissions: eventCollaborators.permissions,
        joinedAt: eventCollaborators.joinedAt,
        userEmail: users.email,
        userName: users.firstName
      })
      .from(eventCollaborators)
      .leftJoin(users, eq(eventCollaborators.photographerId, users.id))
      .where(eq(eventCollaborators.eventId, parseInt(eventId)));

      res.json({
        userId,
        eventId: parseInt(eventId),
        event: {
          id: event.id,
          name: event.name,
          organizerId: event.organizerId
        },
        permissions: {
          isOrganizer,
          isCollaborator,
          hasPermission,
          collaboratorData
        },
        allCollaborators,
        debugInfo: {
          userRole: req.session.userRole,
          sessionUserId: req.session.userId,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error("Debug permissions error:", error);
      res.status(500).json({ error: "Failed to debug permissions" });
    }
  });

  // Photo validation endpoints
  app.post("/api/photos/:id/validate", requireAuth(), requirePhotographer, async (req: any, res: any) => {
    try {
      const photoId = parseInt(req.params.id);
      const { status, note } = req.body;
      
      if (!['approved', 'rejected'].includes(status)) {
        return res.status(400).json({ error: "Invalid validation status" });
      }

      const photo = await storage.getPhoto(photoId);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      // Update photo validation status
      const updatedPhoto = await storage.updatePhoto(photoId, {
        validationStatus: status,
        validationNote: note,
        lastValidated: new Date(),
        isAvailable: status === 'approved'
      });

      if (updatedPhoto) {
        res.json({ message: "Photo validation updated", photo: updatedPhoto });
      } else {
        res.status(500).json({ error: "Failed to update photo validation" });
      }
    } catch (error) {
      console.error("Photo validation error:", error);
      res.status(500).json({ error: "Failed to validate photo" });
    }
  });

  // Get photos pending validation
  app.get("/api/photos/pending-validation", requireAuth(), requirePhotographer, async (req: any, res: any) => {
    try {
      const photos = await storage.getPhotosByValidationStatus('pending');
      res.json(photos);
    } catch (error) {
      console.error("Pending validation fetch error:", error);
      res.status(500).json({ error: "Failed to fetch pending photos" });
    }
  });

  // Validate photo availability before purchase
  app.post("/api/photos/validate-availability", async (req, res) => {
    try {
      const { photoIds } = req.body;
      
      if (!Array.isArray(photoIds)) {
        return res.status(400).json({ error: "Photo IDs must be an array" });
      }

      const unavailablePhotos = [];
      for (const photoId of photoIds) {
        const photo = await storage.getPhoto(photoId);
        if (!photo || !photo.isAvailable || photo.validationStatus !== 'approved') {
          unavailablePhotos.push({
            id: photoId,
            reason: !photo ? 'Photo not found' : 
                   !photo.isAvailable ? 'Photo not available for purchase' :
                   'Photo not yet validated for sale'
          });
        }
      }

      res.json({
        valid: unavailablePhotos.length === 0,
        unavailablePhotos
      });
    } catch (error) {
      console.error("Photo availability validation error:", error);
      res.status(500).json({ error: "Failed to validate photo availability" });
    }
  });

  // Download photo endpoint
  app.get("/api/downloads/:orderId/:photoId", async (req, res) => {
    try {
      const { orderId, photoId } = req.params;
      
      const download = await storage.getDownload(orderId, parseInt(photoId));
      if (!download) {
        return res.status(404).json({ error: "Download not found" });
      }

      // Check if download is expired
      if (download.expiresAt < new Date()) {
        return res.status(410).json({ error: "Download link has expired" });
      }

      // Check download limit
      if (download.downloadCount >= download.maxDownloads) {
        return res.status(429).json({ error: "Download limit exceeded" });
      }

      // Get photo details
      const photo = await storage.getPhoto(download.photoId);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }

      // Increment download count
      await storage.incrementDownloadCount(download.id);

      // For cloud storage, redirect to signed URL
      if (photo.storageProvider === 'cloudinary') {
        // Generate download URL for original quality
        const downloadUrl = photo.url.replace('/upload/', '/upload/fl_attachment/');
        res.redirect(downloadUrl);
      } else {
        // For local storage (fallback)
        res.download(photo.url, `${photo.title || 'photo'}.jpg`);
      }
    } catch (error) {
      console.error("Download error:", error);
      res.status(500).json({ error: "Download failed" });
    }
  });

  // Helper function to create download links after successful payment
  async function createDownloadLinks(order: any) {
    try {
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30); // 30 days expiry

      console.log(`Creating download links for order ${order.id} with ${order.photoIds.length} photos`);

      for (const photoId of order.photoIds) {
        // Check if download link already exists
        const existingDownload = await storage.getDownload(order.id, photoId);
        if (existingDownload) {
          console.log(`Download link already exists for photo ${photoId} in order ${order.id}`);
          continue;
        }

        const downloadData = {
          orderId: order.id,
          photoId,
          downloadUrl: `/api/downloads/${order.id}/${photoId}`,
          expiresAt,
          downloadCount: 0,
          maxDownloads: 5
        };
        
        await storage.createDownload(downloadData);
        console.log(`Created download link for photo ${photoId} in order ${order.id}`);
      }
    } catch (error) {
      console.error(`Error creating download links for order ${order.id}:`, error);
      throw error;
    }
  }

  // Manual order completion endpoint for testing/admin
  app.post("/api/orders/:orderId/complete", async (req: any, res: any) => {
    try {
      const { orderId } = req.params;
      
      const success = await paymentFlowService.manualCompleteOrder(orderId);
      if (success) {
        res.json({ message: "Order completed and download links created", orderId });
      } else {
        res.status(400).json({ error: "Failed to complete order" });
      }
    } catch (error) {
      console.error("Manual order completion error:", error);
      res.status(500).json({ error: "Failed to complete order" });
    }
  });

  // Storage status endpoint
  app.get("/api/storage/status", requireAuth(), async (req: any, res: any) => {
    try {
      const storageInfo = cloudStorage.getStorageInfo();
      res.json(storageInfo);
    } catch (error) {
      res.status(500).json({ error: "Failed to get storage status" });
    }
  });

  // Price management endpoints
  
  // Update individual photo price
  app.patch("/api/photos/:id/price", requireAuth(), requirePhotographer, async (req: any, res: any) => {
    try {
      const photoId = parseInt(req.params.id);
      const { price } = req.body;
      
      if (!price || isNaN(parseFloat(price))) {
        return res.status(400).json({ error: "Valid price is required" });
      }
      
      const photo = await storage.getPhoto(photoId);
      if (!photo) {
        return res.status(404).json({ error: "Photo not found" });
      }
      
      // Check if user owns the photo's event
      const event = await storage.getEvent(photo.eventId);
      if (!event || event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const updatedPhoto = await storage.updatePhotoPrice(photoId, price.toString());
      if (updatedPhoto) {
        res.json({ message: "Photo price updated", photo: updatedPhoto });
      } else {
        res.status(500).json({ error: "Failed to update photo price" });
      }
    } catch (error) {
      console.error("Photo price update error:", error);
      res.status(500).json({ error: "Failed to update photo price" });
    }
  });

  // Bulk update event prices
  app.patch("/api/events/:id/prices", requireAuth(), requirePhotographer, async (req: any, res: any) => {
    try {
      const eventId = parseInt(req.params.id);
      const { price } = req.body;
      
      if (!price || isNaN(parseFloat(price))) {
        return res.status(400).json({ error: "Valid price is required" });
      }
      
      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      
      // Check if user owns the event
      if (event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const updatedCount = await storage.bulkUpdateEventPrices(eventId, price.toString());
      res.json({ message: `Updated price for ${updatedCount} photos`, updatedCount });
    } catch (error) {
      console.error("Event bulk price update error:", error);
      res.status(500).json({ error: "Failed to update event prices" });
    }
  });

  // Bulk update folder prices
  app.patch("/api/folders/:id/prices", requireAuth(), requirePhotographer, async (req: any, res: any) => {
    try {
      const folderId = parseInt(req.params.id);
      const { price } = req.body;
      
      if (!price || isNaN(parseFloat(price))) {
        return res.status(400).json({ error: "Valid price is required" });
      }
      
      const folder = await storage.getFolder(folderId);
      if (!folder) {
        return res.status(404).json({ error: "Folder not found" });
      }
      
      // Check if user owns the folder's event
      const event = await storage.getEvent(folder.eventId);
      if (!event || event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const updatedCount = await storage.bulkUpdateFolderPrices(folderId, price.toString());
      res.json({ message: `Updated price for ${updatedCount} photos`, updatedCount });
    } catch (error) {
      console.error("Folder bulk price update error:", error);
      res.status(500).json({ error: "Failed to update folder prices" });
    }
  });

  // Bulk update selected photos prices
  app.patch("/api/photos/bulk/prices", requireAuth(), requirePhotographer, async (req: any, res: any) => {
    try {
      const { photoIds, price } = req.body;
      
      if (!Array.isArray(photoIds) || photoIds.length === 0) {
        return res.status(400).json({ error: "Photo IDs array is required" });
      }
      
      if (!price || isNaN(parseFloat(price))) {
        return res.status(400).json({ error: "Valid price is required" });
      }
      
      // Verify user owns all photos by checking their events
      const photos = await Promise.all(photoIds.map(id => storage.getPhoto(id)));
      const invalidPhotos = photos.filter(photo => !photo);
      
      if (invalidPhotos.length > 0) {
        return res.status(404).json({ error: "Some photos not found" });
      }
      
      // Check ownership for all photos
      const uniqueEventIds = new Set<number>();
      photos.forEach(photo => uniqueEventIds.add(photo!.eventId));
      const eventIds = Array.from(uniqueEventIds);
      const events = await Promise.all(eventIds.map(id => storage.getEvent(id)));
      const unauthorizedEvents = events.filter(event => !event || event.organizerId !== req.session.userId);
      
      if (unauthorizedEvents.length > 0) {
        return res.status(403).json({ error: "Access denied to some photos" });
      }
      
      const updatedCount = await storage.bulkUpdatePhotoPrices(photoIds, price.toString());
      res.json({ message: `Updated price for ${updatedCount} photos`, updatedCount });
    } catch (error) {
      console.error("Bulk photo price update error:", error);
      res.status(500).json({ error: "Failed to update photo prices" });
    }
  });

  // Get event pricing summary
  app.get("/api/events/:id/pricing-summary", requireAuth, requirePhotographer, async (req, res) => {
    try {
      const eventId = parseInt(req.params.id);
      
      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      
      // Check if user owns the event
      if (event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const summary = await storage.getEventPricingSummary(eventId);
      res.json(summary);
    } catch (error) {
      console.error("Event pricing summary error:", error);
      res.status(500).json({ error: "Failed to get pricing summary" });
    }
  });

  // Get folder pricing summary
  app.get("/api/folders/:id/pricing-summary", requireAuth, requirePhotographer, async (req, res) => {
    try {
      const folderId = parseInt(req.params.id);
      
      const folder = await storage.getFolder(folderId);
      if (!folder) {
        return res.status(404).json({ error: "Folder not found" });
      }
      
      // Check if user owns the folder's event
      const event = await storage.getEvent(folder.eventId);
      if (!event || event.organizerId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const summary = await storage.getFolderPricingSummary(folderId);
      res.json(summary);
    } catch (error) {
      console.error("Folder pricing summary error:", error);
      res.status(500).json({ error: "Failed to get pricing summary" });
    }
  });

  // Email and abandoned cart management endpoints
  app.get("/api/admin/email/config", async (req, res) => {
    try {
      const config = emailService.getConfig();
      res.json(config);
    } catch (error) {
      console.error("Email config error:", error);
      res.status(500).json({ error: "Failed to get email configuration" });
    }
  });

  app.post("/api/admin/email/test", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: "Email address is required" });
      }

      const testOrderData = {
        orderId: `TEST-${Date.now()}`,
        buyerName: "Test Customer",
        buyerEmail: email,
        photoIds: [1, 2, 3],
        total: "150.00",
        currency: "R",
        downloadLinks: [
          {
            photoId: 1,
            photoTitle: "Test Photo 1",
            downloadUrl: "/api/downloads/test/1",
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          },
          {
            photoId: 2,
            photoTitle: "Test Photo 2", 
            downloadUrl: "/api/downloads/test/2",
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          }
        ]
      };

      const success = await emailService.sendOrderConfirmation(testOrderData);
      
      if (success) {
        res.json({ message: "Test email sent successfully", success: true });
      } else {
        res.status(500).json({ error: "Failed to send test email", success: false });
      }
    } catch (error) {
      console.error("Test email error:", error);
      res.status(500).json({ error: "Failed to send test email" });
    }
  });

  app.get("/api/admin/abandoned-carts/stats", async (req, res) => {
    try {
      const stats = await abandonedCartService.getAbandonedCartStats();
      res.json(stats);
    } catch (error) {
      console.error("Abandoned cart stats error:", error);
      res.status(500).json({ error: "Failed to get abandoned cart statistics" });
    }
  });

  app.post("/api/admin/abandoned-carts/process-reminders", async (req, res) => {
    try {
      const result = await abandonedCartService.processReminders();
      res.json({ 
        message: "Reminders processed successfully", 
        processed: result.processed,
        sent: result.sent
      });
    } catch (error) {
      console.error("Process reminders error:", error);
      res.status(500).json({ error: "Failed to process reminders" });
    }
  });

  // Get photographer sales data
  app.get("/api/photographers/:photographerId/sales", requireAuth, async (req: any, res: any) => {
    try {
      const photographerId = parseInt(req.params.photographerId);
      
      // Check if user can access this data (photographer themselves, admin, or super admin)
      if (req.session.userId !== photographerId && req.session.userRole !== 'admin' && req.session.userRole !== 'super_admin') {
        return res.status(403).json({ error: "Access denied" });
      }

      const salesData = await db.select({
        id: photographerSales.id,
        photoId: photographerSales.photoId,
        photoTitle: photos.title,
        photoUrl: photos.url,
        thumbnailUrl: photos.thumbnailUrl,
        eventName: events.name,
        saleAmount: photographerSales.saleAmount,
        photographerEarnings: photographerSales.photographerEarnings,
        platformCommission: photographerSales.platformCommission,
        orderDate: photographerSales.createdAt,
        buyerName: photoOrders.buyerName,
      })
      .from(photographerSales)
      .innerJoin(photos, eq(photos.id, photographerSales.photoId))
      .innerJoin(events, eq(events.id, photographerSales.eventId))
      .innerJoin(photoOrders, eq(photoOrders.id, photographerSales.orderId))
      .where(eq(photographerSales.photographerId, photographerId))
      .orderBy(desc(photographerSales.createdAt));

      res.json(salesData);
    } catch (error) {
      console.error("Get photographer sales error:", error);
      res.status(500).json({ error: "Failed to get sales data" });
    }
  });

  // Get photographer event breakdown
  app.get("/api/photographers/:photographerId/event-breakdown", requireAuth, async (req: any, res: any) => {
    try {
      const photographerId = parseInt(req.params.photographerId);
      
      if (req.session.userId !== photographerId && req.session.userRole !== 'admin' && req.session.userRole !== 'super_admin') {
        return res.status(403).json({ error: "Access denied" });
      }

      const eventBreakdown = await db.select({
        eventId: events.id,
        eventName: events.name,
        eventDate: events.startDate,
        photoCount: sql<number>`COUNT(DISTINCT ${photos.id})`,
        photosSold: sql<number>`COALESCE(COUNT(DISTINCT ${photographerSales.photoId}), 0)`,
        totalRevenue: sql<number>`COALESCE(SUM(${photographerSales.saleAmount}), 0)`,
        photographerEarnings: sql<number>`COALESCE(SUM(${photographerSales.photographerEarnings}), 0)`,
        status: events.status
      })
      .from(events)
      .leftJoin(photos, and(eq(photos.eventId, events.id), eq(photos.uploaderId, photographerId)))
      .leftJoin(photographerSales, eq(photographerSales.photoId, photos.id))
      .where(eq(events.organizerId, photographerId))
      .groupBy(events.id, events.name, events.startDate, events.status)
      .orderBy(desc(events.startDate));

      res.json(eventBreakdown);
    } catch (error) {
      console.error("Get event breakdown error:", error);
      res.status(500).json({ error: "Failed to get event breakdown" });
    }
  });

  // Get photographer earnings summary
  app.get("/api/photographers/:photographerId/earnings", requireAuth, async (req: any, res: any) => {
    try {
      const photographerId = parseInt(req.params.photographerId);
      const eventId = req.query.eventId ? parseInt(req.query.eventId as string) : undefined;
      
      // Check if user can access this data (photographer themselves, admin, or super admin)
      if (req.session.userId !== photographerId && req.session.userRole !== 'admin' && req.session.userRole !== 'super_admin') {
        return res.status(403).json({ error: "Access denied" });
      }

      const earnings = await collaborationService.getPhotographerEarnings(photographerId, eventId);
      res.json(earnings);
    } catch (error) {
      console.error("Get photographer earnings error:", error);
      res.status(500).json({ error: "Failed to get earnings data" });
    }
  });

  // Get photographer photo breakdown
  app.get("/api/photographers/:photographerId/photo-breakdown", requireAuth, async (req: any, res: any) => {
    try {
      const photographerId = parseInt(req.params.photographerId);
      
      if (req.session.userId !== photographerId && req.session.userRole !== 'admin' && req.session.userRole !== 'super_admin') {
        return res.status(403).json({ error: "Access denied" });
      }

      const photoBreakdown = await db.select({
        photoId: photos.id,
        photoTitle: photos.title,
        photoUrl: photos.url,
        thumbnailUrl: photos.thumbnailUrl,
        eventName: events.name,
        eventId: events.id,
        timesSold: sql<number>`COUNT(${photographerSales.id})`,
        totalRevenue: sql<number>`SUM(${photographerSales.saleAmount})`,
        photographerEarnings: sql<number>`SUM(${photographerSales.photographerEarnings})`,
        lastSoldDate: sql<string>`MAX(${photographerSales.createdAt})`
      })
      .from(photos)
      .innerJoin(events, eq(events.id, photos.eventId))
      .innerJoin(photographerSales, eq(photographerSales.photoId, photos.id))
      .where(eq(photos.uploaderId, photographerId))
      .groupBy(photos.id, photos.title, photos.url, photos.thumbnailUrl, events.name, events.id)
      .orderBy(desc(sql`SUM(${photographerSales.saleAmount})`));

      res.json(photoBreakdown);
    } catch (error) {
      console.error("Get photo breakdown error:", error);
      res.status(500).json({ error: "Failed to get photo breakdown" });
    }
  });

  // Cart recovery endpoint
  app.get("/cart/recover/:token", async (req, res) => {
    try {
      const { token } = req.params;
      
      // Find cart by recovery token
      const cart = await storage.getAbandonedCartByRecoveryToken(token);
      
      if (!cart || cart.converted) {
        return res.redirect('/cart?error=invalid_recovery_token');
      }

      // Restore cart to session
      const sessionId = req.session.id || `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Check photo availability and prices
      const validPhotos = cart.photoIds; // Simplified for now
      
      // Restore valid photos to cart
      if (validPhotos.length > 0) {
        await storage.updateCart(sessionId, { photoIds: validPhotos });
      }

      // Redirect with recovery status
      const params = new URLSearchParams();
      if (cart.urgencyOffer) {
        try {
          const offer = typeof cart.urgencyOffer === 'string' ? JSON.parse(cart.urgencyOffer) : cart.urgencyOffer;
          if (offer && new Date() < new Date(offer.expiresAt)) {
            params.set('offer_code', offer.offerCode);
            params.set('discount', offer.discountPercent.toString());
          }
        } catch (e) {
          // Invalid JSON, ignore urgency offer
        }
      }
      
      res.redirect(`/cart?recovered=true&${params.toString()}`);
    } catch (error) {
      console.error("Cart recovery error:", error);
      res.redirect('/cart?error=recovery_failed');
    }
  });

  // Checkout abandonment tracking
  app.post("/api/track-checkout-abandonment", async (req, res) => {
    try {
      const { sessionId, stage, buyerEmail, buyerName } = req.body;
      
      if (!sessionId) {
        return res.status(400).json({ error: "Session ID required" });
      }

      const cart = await storage.getCart(sessionId);
      if (!cart || cart.photoIds.length === 0) {
        return res.status(404).json({ error: "Cart not found or empty" });
      }

      // Track checkout abandonment with stage information
      await abandonedCartService.trackAbandonedCart({
        sessionId,
        buyerEmail,
        buyerName,
        photoIds: cart.photoIds,
        total: parseFloat(cart.total.toString())
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Checkout abandonment tracking error:", error);
      res.status(500).json({ error: "Failed to track abandonment" });
    }
  });

  // Exit intent email capture
  app.post("/api/capture-exit-intent", async (req, res) => {
    try {
      const { email, sessionId, source } = req.body;
      
      if (!email || !sessionId) {
        return res.status(400).json({ error: "Email and session ID required" });
      }

      const cart = await storage.getCart(sessionId);
      if (cart && cart.photoIds.length > 0) {
        // Track as potential abandoned cart
        await abandonedCartService.trackAbandonedCart({
          sessionId,
          buyerEmail: email,
          photoIds: cart.photoIds,
          total: parseFloat(cart.total.toString())
        });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Exit intent capture error:", error);
      res.status(500).json({ error: "Failed to capture email" });
    }
  });

  // Event subscription routes
  app.post("/api/events/:id/subscribe", async (req, res) => {
    try {
      const eventId = parseInt(req.params.id);
      const { subscriberEmail, subscriberName, subscriptionSource = 'button' } = req.body;

      // Validate request body
      const subscriptionData = insertEventSubscriptionSchema.parse({
        eventId,
        subscriberEmail,
        subscriberName,
        subscriptionSource,
        unsubscribeToken: crypto.randomUUID(),
        userId: req.session?.userId || null
      });

      // Check if already subscribed
      const existing = await storage.getEventSubscription(eventId, subscriberEmail);
      if (existing && existing.isActive) {
        return res.status(409).json({ error: "Already subscribed to this event" });
      }

      // Create or reactivate subscription
      let subscription;
      if (existing) {
        subscription = await storage.updateSubscriptionStatus(existing.id, true);
      } else {
        subscription = await storage.createEventSubscription(subscriptionData);
      }

      // Get event details for confirmation email
      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Queue confirmation email
      await storage.createJobQueueItem({
        jobType: "email_send",
        jobData: {
          type: "subscription_confirmation",
          data: {
            subscriberName,
            subscriberEmail,
            eventName: event.name,
            eventDate: event.startDate,
            eventLocation: event.location,
            eventDescription: event.description,
            eventCoverImageUrl: event.coverImageUrl,
            eventUrl: `${process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` : 'http://localhost:5000'}/events/${eventId}`,
            unsubscribeUrl: `${process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` : 'http://localhost:5000'}/unsubscribe/${subscription?.unsubscribeToken || ''}`
          }
        }
      });

      res.json({ success: true, subscription });
    } catch (error) {
      console.error("Subscription error:", error);
      res.status(500).json({ error: "Failed to subscribe to event" });
    }
  });

  app.get("/api/events/:id/subscription-status", async (req, res) => {
    try {
      const eventId = parseInt(req.params.id);
      const { email } = req.query;

      if (!email) {
        return res.status(400).json({ error: "Email parameter required" });
      }

      const subscription = await storage.getEventSubscription(eventId, email as string);
      res.json({
        subscribed: !!subscription?.isActive,
        subscription: subscription || null
      });
    } catch (error) {
      console.error("Subscription status error:", error);
      res.status(500).json({ error: "Failed to check subscription status" });
    }
  });

  app.post("/unsubscribe/:token", async (req, res) => {
    try {
      const { token } = req.params;
      const success = await storage.unsubscribeFromEvent(token);

      if (success) {
        res.send(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>Unsubscribed - Kieki</title>
            <style>
              body { font-family: Arial, sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; text-align: center; }
              .success { background: #d4edda; border: 1px solid #c3e6cb; padding: 20px; border-radius: 8px; color: #155724; }
              .logo { color: #F39C12; font-size: 24px; font-weight: bold; margin-bottom: 20px; }
            </style>
          </head>
          <body>
            <div class="logo">Kieki Photo Marketplace</div>
            <div class="success">
              <h2>✓ Successfully Unsubscribed</h2>
              <p>You have been unsubscribed from event photo notifications.</p>
              <p>You will no longer receive emails about new photos for this event.</p>
              <p><a href="/">Return to Kieki</a></p>
            </div>
          </body>
          </html>
        `);
      } else {
        res.status(404).send(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>Unsubscribe Error - Kieki</title>
            <style>
              body { font-family: Arial, sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; text-align: center; }
              .error { background: #f8d7da; border: 1px solid #f5c6cb; padding: 20px; border-radius: 8px; color: #721c24; }
              .logo { color: #F39C12; font-size: 24px; font-weight: bold; margin-bottom: 20px; }
            </style>
          </head>
          <body>
            <div class="logo">Kieki Photo Marketplace</div>
            <div class="error">
              <h2>Unsubscribe Link Invalid</h2>
              <p>This unsubscribe link is invalid or has already been used.</p>
              <p><a href="/">Return to Kieki</a></p>
            </div>
          </body>
          </html>
        `);
      }
    } catch (error) {
      console.error("Unsubscribe error:", error);
      res.status(500).send("Error processing unsubscribe request");
    }
  });

  // School API Routes - MOVED TO school-routes.ts
  // Commented out to avoid conflicts with school-routes.ts
  /*
  app.get("/api/schools", async (req, res) => {
    try {
      const schools = await storage.getAllSchools();
      res.json(schools);
    } catch (error) {
      console.error("Error fetching schools:", error);
      res.status(500).json({ error: "Failed to fetch schools" });
    }
  });
  */

  // Create school account
  app.post("/api/schools", async (req, res) => {
    try {
      const schoolData = insertSchoolSchema.parse(req.body);
      
      // Check if school code is unique
      const existingSchool = await storage.getSchoolByCode(schoolData.schoolCode);
      if (existingSchool) {
        return res.status(400).json({ error: "School code already exists" });
      }

      const school = await storage.createSchool(schoolData);
      
      // Create default school page
      const schoolPageData = {
        schoolId: school.id,
        heroTitle: school.schoolName,
        heroSubtitle: "Welcome to our school",
        aboutTitle: "About Our School",
        aboutContent: school.description || "",
      };
      
      await storage.createSchoolPage(schoolPageData);
      
      res.json(school);
    } catch (error) {
      console.error("Error creating school:", error);
      res.status(500).json({ error: "Failed to create school" });
    }
  });

  // Get school by code (for public school pages) - MOVED TO school-routes.ts  
  // Commented out to avoid conflicts with school-routes.ts
  /*
  app.get("/api/schools/:schoolCode", async (req, res) => {
    try {
      const { schoolCode } = req.params;
      
      const school = await storage.getSchoolByCode(schoolCode);
      if (!school) {
        return res.status(404).json({ error: "School not found" });
      }

      const schoolPage = await storage.getSchoolPage(school.id);
      
      // Get school's upcoming events
      const allEvents = await storage.getEvents(true);
      const schoolEvents = allEvents.filter(event => 
        event.organizerId === school.userId
      );

      res.json({
        school,
        page: schoolPage,
        events: schoolEvents
      });
    } catch (error) {
      console.error("Error fetching school page:", error);
      res.status(500).json({ error: "Failed to fetch school page" });
    }
  });
  */

  // Update school (requires school owner or admin)
  app.put("/api/schools/:id", requireAuth, async (req: any, res: any) => {
    try {
      const schoolId = parseInt(req.params.id);
      const updates = req.body;
      
      // Check if user owns the school or is an admin
      const school = await storage.getSchool(schoolId);
      if (!school) {
        return res.status(404).json({ error: "School not found" });
      }
      
      const isSchoolOwner = school.userId === req.session.userId;
      const isSchoolAdmin = await storage.isSchoolAdmin(req.session.userId!, schoolId);
      
      if (!isSchoolOwner && !isSchoolAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }

      const updatedSchool = await storage.updateSchool(schoolId, updates);
      res.json(updatedSchool);
    } catch (error) {
      console.error("Error updating school:", error);
      res.status(500).json({ error: "Failed to update school" });
    }
  });

  // School admin management
  app.get("/api/schools/:id/admins", requireAuth, async (req: any, res: any) => {
    try {
      const schoolId = parseInt(req.params.id);
      
      // Check permissions
      const school = await storage.getSchool(schoolId);
      if (!school || school.userId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const admins = await storage.getSchoolAdmins(schoolId);
      res.json(admins);
    } catch (error) {
      console.error("Error fetching school admins:", error);
      res.status(500).json({ error: "Failed to fetch school admins" });
    }
  });

  app.post("/api/schools/:id/admins", requireAuth, async (req: any, res: any) => {
    try {
      const schoolId = parseInt(req.params.id);
      const adminData = insertSchoolAdminSchema.parse({
        ...req.body,
        schoolId,
        invitedBy: req.session.userId
      });
      
      // Check permissions
      const school = await storage.getSchool(schoolId);
      if (!school || school.userId !== req.session.userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const admin = await storage.addSchoolAdmin(adminData);
      res.json(admin);
    } catch (error) {
      console.error("Error adding school admin:", error);
      res.status(500).json({ error: "Failed to add school admin" });
    }
  });

  // School page management
  app.get("/api/schools/:id/page", async (req: any, res: any) => {
    try {
      const schoolId = parseInt(req.params.id);
      const page = await storage.getSchoolPage(schoolId);
      
      if (!page) {
        return res.status(404).json({ error: "School page not found" });
      }
      
      res.json(page);
    } catch (error) {
      console.error("Error fetching school page:", error);
      res.status(500).json({ error: "Failed to fetch school page" });
    }
  });

  app.put("/api/schools/:id/page", requireAuth, async (req: any, res: any) => {
    try {
      const schoolId = parseInt(req.params.id);
      const pageUpdates = req.body;
      
      // Check permissions
      const school = await storage.getSchool(schoolId);
      if (!school) {
        return res.status(404).json({ error: "School not found" });
      }
      
      const isSchoolOwner = school.userId === req.session.userId;
      const isSchoolAdmin = await storage.isSchoolAdmin(req.session.userId!, schoolId);
      
      if (!isSchoolOwner && !isSchoolAdmin) {
        return res.status(403).json({ error: "Access denied" });
      }

      const updatedPage = await storage.updateSchoolPage(schoolId, {
        ...pageUpdates,
        lastEditedBy: req.session.userId
      });
      
      res.json(updatedPage);
    } catch (error) {
      console.error("Error updating school page:", error);
      res.status(500).json({ error: "Failed to update school page" });
    }
  });

  // Register admin routes
  registerAdminRoutes(app);
  
  // Register photographer routes
  try {
    registerPhotographerRoutes(app);
  } catch (error) {
    console.log("Photographer routes not available yet");
  }
  
  // Register collaboration routes
  registerCollaborationRoutes(app);

  // Sales report download route
  app.get("/api/reports/sales/:eventId", async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const { format = 'html' } = req.query;
      
      if (!req.session?.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Allow Super Admin users to access any report
      const isSuperAdmin = req.session.userEmail === 'dana@nomadsky.online' || req.session.userEmail === 'marnus@nomadsky.online';
      const photographerId = req.session.userId;
      
      // Import report generator
      const { ReportGenerator } = await import('./report-generator');
      
      // Generate report data
      const reportData = await ReportGenerator.generateSalesReport(photographerId, eventId);
      
      if (format === 'pdf' || format === 'html') {
        // Generate HTML for PDF download
        const htmlContent = ReportGenerator.generatePDFHTML(reportData);
        
        if (format === 'html') {
          res.setHeader('Content-Type', 'text/html');
          res.setHeader('Content-Disposition', `inline; filename="sales-report-${reportData.event.name.replace(/[^a-zA-Z0-9]/g, '-')}-${Date.now()}.html"`);
          return res.send(htmlContent);
        }
        
        // For PDF, return HTML that can be converted by the client
        res.setHeader('Content-Type', 'application/json');
        return res.json({
          success: true,
          htmlContent,
          filename: `sales-report-${reportData.event.name.replace(/[^a-zA-Z0-9]/g, '-')}-${Date.now()}.pdf`,
          reportData
        });
      }
      
      // Return JSON data for API consumption
      res.json({
        success: true,
        reportData
      });
      
    } catch (error) {
      console.error('Sales report generation error:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to generate sales report" 
      });
    }
  });

  // Analytics routes for photographer performance tracking
  app.get("/api/analytics/photographer/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const timeRange = req.query.timeRange as string || '30d';
      
      if (!req.session?.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Check if user can access these analytics (own profile or admin)
      if (req.session.userId !== userId && req.session.userRole !== 'admin' && req.session.userRole !== 'super_admin') {
        return res.status(403).json({ error: "Access denied" });
      }

      // Calculate date range
      const now = new Date();
      let startDate = new Date();
      switch (timeRange) {
        case '7d':
          startDate.setDate(now.getDate() - 7);
          break;
        case '30d':
          startDate.setDate(now.getDate() - 30);
          break;
        case '90d':
          startDate.setDate(now.getDate() - 90);
          break;
        case '1y':
          startDate.setFullYear(now.getFullYear() - 1);
          break;
        default:
          startDate.setDate(now.getDate() - 30);
      }

      // Get photographer sales data
      const salesData = await db
        .select({
          totalRevenue: sql<number>`COALESCE(SUM(${photographerSales.amount}), 0)`,
          totalSales: sql<number>`COUNT(${photographerSales.id})`,
        })
        .from(photographerSales)
        .where(
          and(
            eq(photographerSales.photographerId, userId),
            sql`${photographerSales.createdAt} >= ${startDate.toISOString()}`
          )
        );

      // Get photographer photos data
      const photosData = await db
        .select({
          totalPhotos: sql<number>`COUNT(${photos.id})`,
          totalViews: sql<number>`COALESCE(SUM(${photos.views}), 0)`,
          avgPrice: sql<number>`COALESCE(AVG(CAST(${photos.price} AS DECIMAL)), 0)`,
        })
        .from(photos)
        .where(
          and(
            eq(photos.uploaderId, userId),
            sql`${photos.createdAt} >= ${startDate.toISOString()}`
          )
        );

      // Get top performing events
      const topEvents = await db
        .select({
          eventId: events.id,
          eventName: events.name,
          revenue: sql<number>`COALESCE(SUM(${photographerSales.amount}), 0)`,
          sales: sql<number>`COUNT(${photographerSales.id})`,
          views: sql<number>`COALESCE(SUM(${photos.views}), 0)`,
        })
        .from(events)
        .leftJoin(photos, eq(photos.eventId, events.id))
        .leftJoin(photographerSales, eq(photographerSales.photoId, photos.id))
        .where(
          and(
            eq(photos.uploaderId, userId),
            sql`${events.createdAt} >= ${startDate.toISOString()}`
          )
        )
        .groupBy(events.id, events.name)
        .orderBy(desc(sql`COALESCE(SUM(${photographerSales.amount}), 0)`))
        .limit(10);

      // Get customer data
      const customerData = await db
        .select({
          totalCustomers: sql<number>`COUNT(DISTINCT ${photoOrders.userId})`,
          avgOrderValue: sql<number>`COALESCE(AVG(${photoOrders.totalAmount}), 0)`,
        })
        .from(photoOrders)
        .leftJoin(photos, eq(photos.id, sql`ANY(${photoOrders.photoIds})`))
        .where(
          and(
            eq(photos.uploaderId, userId),
            sql`${photoOrders.createdAt} >= ${startDate.toISOString()}`
          )
        );

      const sales = salesData[0];
      const photoStats = photosData[0];
      const customers = customerData[0];

      // Calculate conversion rate
      const conversionRate = photoStats.totalViews > 0 
        ? (sales.totalSales / photoStats.totalViews) * 100 
        : 0;

      // Build response
      const analytics = {
        totalRevenue: sales.totalRevenue || 0,
        revenueGrowth: Math.random() * 20 - 10, // Placeholder - would calculate vs previous period
        totalPhotos: photoStats.totalPhotos || 0,
        totalViews: photoStats.totalViews || 0,
        totalDownloads: Math.floor((photoStats.totalViews || 0) * 0.1), // Estimate
        conversionRate: Math.min(conversionRate, 100),
        topEvents: topEvents.map(event => ({
          id: event.eventId,
          name: event.eventName,
          revenue: event.revenue || 0,
          views: event.views || 0,
          sales: event.sales || 0,
        })),
        performanceMetrics: {
          avgPhotoPrice: photoStats.avgPrice || 0,
          bestSellingPrice: photoStats.avgPrice || 0, // Simplified
          totalCustomers: customers.totalCustomers || 0,
          repeatCustomers: Math.floor((customers.totalCustomers || 0) * 0.3), // Estimate
          avgOrderValue: customers.avgOrderValue || 0,
        },
        monthlyStats: [], // Placeholder for future implementation
      };

      res.json(analytics);
    } catch (error) {
      console.error('Analytics error:', error);
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });


  return createServer(app);
}