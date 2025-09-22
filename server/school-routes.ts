import { Express } from "express";
import { schoolService } from "./school-service";
import { db } from "./db";
import { schools, users, passwordResetTokens, schoolPages, events } from "@shared/schema";
import { eq, and, desc, ilike } from "drizzle-orm";
import { randomBytes } from "crypto";
import { storage } from "./storage";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";

function requireAuth(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

async function requireSchoolAdmin(req: any, res: any, next: any) {
  console.log('🏫 [AUTH] requireSchoolAdmin middleware called:', {
    path: req.path,
    sessionId: req.sessionID,
    hasSession: !!req.session,
    userId: req.session?.userId,
    userRole: req.session?.userRole,
    cookies: req.headers.cookie,
    origin: req.headers.origin,
    timestamp: new Date().toISOString()
  });
  
  if (!req.session || !req.session.userId) {
    console.error('🏫 [AUTH] No user ID in session:', {
      sessionExists: !!req.session,
      sessionId: req.sessionID,
      cookies: req.headers.cookie,
      timestamp: new Date().toISOString()
    });
    return res.status(401).json({ error: "Authentication required" });
  }
  
  try {
    // Get user data to check role
    const user = await db.query.users.findFirst({
      where: eq(users.id, req.session.userId),
      columns: { role: true, email: true }
    });
    
    console.log('User found:', user);
    
    if (!user) {
      console.log('User not found in database');
      return res.status(401).json({ error: "User not found" });
    }
    
    // Allow school, school_admin, admin, or super admin users
    const allowedRoles = ['school', 'school_admin', 'admin'];
    const isSuperAdmin = user.role === 'admin' && ['dana@nomadsky.online', 'marnus@nomadsky.online'].includes(user.email);
    
    console.log('User role check:', user.role, 'Allowed:', allowedRoles.includes(user.role), 'Super admin:', isSuperAdmin);
    
    if (!allowedRoles.includes(user.role) && !isSuperAdmin) {
      console.log('Access denied for user role:', user.role);
      return res.status(403).json({ error: "School admin access required" });
    }
    
    // Store user data in request for later use
    req.user = user;
    console.log('Middleware passed, continuing to route handler');
    next();
  } catch (error) {
    console.error("Error checking school admin access:", error);
    return res.status(500).json({ error: "Authorization error" });
  }
}

export function registerSchoolRoutes(app: Express) {
  console.log('Registering school routes...');
  
  // Get all active schools for dropdown
  app.get('/api/schools', async (req, res) => {
    try {
      console.log('🏫 [SCHOOL-ROUTES] /api/schools endpoint hit - using FILTERED school service');
      const schools = await schoolService.getActiveSchools();
      
      // Add debug marker to response
      res.set('X-Filtered-Response', 'true');
      res.set('X-School-Count', schools.length.toString());
      
      console.log('🏫 [SCHOOL-ROUTES] Returning filtered schools:', schools.length);
      res.json(schools);
    } catch (error) {
      console.error("Error fetching schools:", error);
      res.status(500).json({ error: "Failed to fetch schools" });
    }
  });

  // Get current user's school profile - MUST BE BEFORE dynamic routes
  app.get('/api/schools/my-profile', requireSchoolAdmin, async (req: any, res) => {
    try {
      const userId = req.session.userId;
      console.log('🏫 [SCHOOL-ROUTES] Getting school profile:', {
        userId: userId,
        sessionId: req.sessionID,
        timestamp: new Date().toISOString()
      });
      
      const school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      console.log('🏫 [SCHOOL-ROUTES] School profile query result:', {
        userId: userId,
        schoolFound: !!school,
        schoolId: school?.id,
        schoolName: school?.schoolName,
        schoolCode: school?.schoolCode,
        completionPercentage: school?.completionPercentage,
        timestamp: new Date().toISOString()
      });

      if (!school) {
        // Return empty profile for new schools to allow onboarding to start
        console.log('🏫 [SCHOOL-ROUTES] No school found, returning empty profile:', {
          userId: userId,
          timestamp: new Date().toISOString()
        });
        return res.json({
          schoolName: "",
          description: "",
          phoneNumber: "",
          address: "",
          website: "",
          establishedYear: null,
          studentCount: null,
          completionPercentage: 0,
          isActive: false
        });
      }

      // Get page settings to include in response
      const pageSettings = await db.query.schoolPages.findFirst({
        where: eq(schoolPages.schoolId, school.id)
      });

      console.log('🏫 [SCHOOL-ROUTES] Returning existing school profile:', {
        schoolId: school.id,
        schoolName: school.schoolName,
        completionPercentage: school.completionPercentage,
        isActive: school.isActive,
        hasPageSettings: !!pageSettings,
        heroImagesCount: Array.isArray(pageSettings?.heroImages) ? pageSettings.heroImages.length : 0,
        timestamp: new Date().toISOString()
      });

      res.json({
        ...school,
        pageSettings: pageSettings
      });
    } catch (error) {
      console.error("🏫 [SCHOOL-ROUTES] Error fetching school profile:", {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined,
        userId: req.session.userId,
        timestamp: new Date().toISOString()
      });
      res.status(500).json({ error: "Failed to fetch school profile" });
    }
  });

  // Get school by code for public page - MUST BE AFTER specific routes
  app.get('/api/schools/:code', async (req, res) => {
    try {
      const { code } = req.params;
      
      const { preview } = req.query;
      const userId = req.session.userId;
      
      console.log('Getting school by code:', code, 'Preview mode:', preview, 'User ID:', userId);
      
      // CASE SENSITIVITY FIX: Single case-insensitive lookup using ilike for Postgres
      const codeParam = decodeURIComponent(code).trim();
      
      const school = await db.query.schools.findFirst({
        where: ilike(schools.schoolCode, codeParam)
      });
      
      // Log success/failure for debugging
      if (school) {
        console.log('School found:', { codeParam, schoolId: school.id, actualCode: school.schoolCode });
      } else {
        console.log('School not found for code:', codeParam);
      }

      if (!school) {
        return res.status(404).json({ error: "School not found" });
      }

      // Check visibility and preview access
      const isPreviewMode = preview === 'true';
      const isPublic = school.isPublic;
      
      // If school is private and not in preview mode, deny access
      if (!isPublic && !isPreviewMode) {
        return res.status(403).json({ 
          error: "School page not accessible",
          message: "This school page is currently private and not visible to the public.",
          isPrivate: true
        });
      }

      // If in preview mode, verify user has access to this school
      if (isPreviewMode && userId) {
        const user = await db.query.users.findFirst({
          where: eq(users.id, userId),
          columns: { role: true, email: true }
        });

        const isSuperAdmin = user?.role === 'admin' && ['dana@nomadsky.online', 'marnus@nomadsky.online'].includes(user.email);
        const isSchoolOwner = school.userId === userId;
        
        // TODO: Add check for school admins here if needed
        
        if (!isSchoolOwner && !isSuperAdmin) {
          return res.status(403).json({ 
            error: "Preview access denied",
            message: "You do not have permission to preview this school page.",
          });
        }
      }

      // Get page settings from database
      const pageSettings = await db.query.schoolPages.findFirst({
        where: eq(schoolPages.schoolId, school.id)
      });

      console.log('🏫 [SCHOOL-ROUTES] School page data loaded:', {
        schoolId: school.id,
        hasPageSettings: !!pageSettings,
        heroImagesCount: Array.isArray(pageSettings?.heroImages) ? pageSettings.heroImages.length : 0,
        heroTitle: pageSettings?.heroTitle,
        timestamp: new Date().toISOString()
      });

      // Return school data in the format expected by SchoolPage component
      const schoolData = {
        school: school,
        page: pageSettings ? {
          ...pageSettings,
          aboutTitle: pageSettings.aboutTitle || "About Our School",
          showUpcomingEvents: pageSettings.showUpcomingEvents ?? true
        } : {
          heroTitle: `Welcome to ${school.schoolName}`,
          heroSubtitle: "Capturing memories, creating lasting moments",
          aboutTitle: "About Our School", 
          aboutContent: school.description || `${school.schoolName} is committed to providing exceptional educational experiences.`,
          showUpcomingEvents: true,
          heroImages: []
        },
        events: (await storage.getEventsBySchoolAffiliation('school_event')).filter(event => event.organizerId === school.userId),
        isPreviewMode,
        isPublic: school.isPublic
      };

      res.json(schoolData);
    } catch (error) {
      console.error("Error fetching school:", error);
      res.status(500).json({ error: "Failed to fetch school" });
    }
  });

  // Create or update school profile for current user
  app.post('/api/schools/profile', requireSchoolAdmin, async (req: any, res) => {
    try {
      const userId = req.session.userId;
      const { schoolName, description, phoneNumber, address, website, establishedYear, studentCount } = req.body;

      console.log('🏫 [SCHOOL-ROUTES] School profile update request:', {
        userId: userId,
        schoolName: schoolName,
        hasDescription: !!description,
        hasPhoneNumber: !!phoneNumber,
        hasAddress: !!address,
        hasWebsite: !!website,
        establishedYear: establishedYear,
        studentCount: studentCount,
        timestamp: new Date().toISOString()
      });

      if (!schoolName || !schoolName.trim()) {
        console.error('🏫 [SCHOOL-ROUTES] School name is missing:', {
          userId: userId,
          schoolName: schoolName,
          timestamp: new Date().toISOString()
        });
        return res.status(400).json({ error: "School name is required" });
      }

      // Check if school exists
      let school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      // Calculate completion percentage
      const requiredFields = [schoolName, description, phoneNumber, address].filter(Boolean);
      const optionalFields = [website, establishedYear, studentCount].filter(Boolean);
      
      // Check if page setup is complete
      const existingPage = await db.query.schoolPages.findFirst({
        where: eq(schoolPages.schoolId, school?.id || -1)
      });
      
      const pageSetupComplete = existingPage && 
        existingPage.heroTitle && 
        existingPage.aboutContent;
      
      // Base completion: 80% max from profile fields  
      const profileCompletion = Math.round(
        ((requiredFields.length * 20) + (optionalFields.length * 10)) / 1
      );
      
      // Add 20% if page setup is complete
      const completionPercentage = pageSetupComplete ? 
        Math.min(100, profileCompletion + 20) : 
        profileCompletion;

      console.log('🏫 [SCHOOL-ROUTES] Completion percentage calculated:', {
        requiredFields: requiredFields.length,
        optionalFields: optionalFields.length,
        pageSetupComplete: pageSetupComplete,
        profileCompletion: profileCompletion,
        completionPercentage: completionPercentage,
        timestamp: new Date().toISOString()
      });
      
      console.log('🏫 [SCHOOL-ROUTES] Existing school check:', {
        userId: userId,
        schoolExists: !!school,
        existingSchoolId: school?.id,
        timestamp: new Date().toISOString()
      });

      if (school) {
        console.log('🏫 [SCHOOL-ROUTES] Updating existing school:', {
          schoolId: school.id,
          oldSchoolName: school.schoolName,
          newSchoolName: schoolName,
          oldCompletionPercentage: school.completionPercentage,
          newCompletionPercentage: completionPercentage,
          timestamp: new Date().toISOString()
        });
        
        // Update existing school
        const [updatedSchool] = await db.update(schools)
          .set({
            schoolName: schoolName.trim(),
            description: description?.trim() || null,
            phoneNumber: phoneNumber?.trim() || null,
            address: address?.trim() || null,
            website: website?.trim() || null,
            establishedYear: establishedYear ? parseInt(establishedYear) : null,
            studentCount: studentCount ? parseInt(studentCount) : null,
            completionPercentage,
            isActive: completionPercentage >= 80,
            updatedAt: new Date()
          })
          .where(eq(schools.userId, userId))
          .returning();

        console.log('🏫 [SCHOOL-ROUTES] School updated successfully:', {
          schoolId: updatedSchool.id,
          schoolName: updatedSchool.schoolName,
          completionPercentage: updatedSchool.completionPercentage,
          isActive: updatedSchool.isActive,
          timestamp: new Date().toISOString()
        });

        res.json(updatedSchool);
      } else {
        console.log('🏫 [SCHOOL-ROUTES] Creating new school record:', {
          userId: userId,
          schoolName: schoolName,
          timestamp: new Date().toISOString()
        });
        
        // Create new school record - use a simple, short school code
        // Extract initials or abbreviation from school name
        const words = schoolName.trim().split(/\s+/);
        let schoolCode = '';
        
        if (words.length >= 2) {
          // Use initials (e.g., "OMS Primary School" -> "oms")
          schoolCode = words.map((word: string) => word.charAt(0)).join('').toLowerCase();
        } else {
          // Single word, use first 3-5 characters
          schoolCode = schoolName.trim().toLowerCase().substring(0, 5);
        }
        
        // Clean the code and ensure it's URL-friendly
        schoolCode = schoolCode.replace(/[^a-z0-9]/g, '').substring(0, 10);
        
        console.log('🏫 [SCHOOL-ROUTES] Generated school code:', {
          schoolName: schoolName,
          words: words.length,
          schoolCode: schoolCode,
          timestamp: new Date().toISOString()
        });

        // Get user email for school record
        const user = await db.query.users.findFirst({
          where: eq(users.id, userId),
          columns: { email: true }
        });

        if (!user) {
          return res.status(404).json({ error: "User not found" });
        }

        console.log('🏫 [SCHOOL-ROUTES] Inserting new school:', {
          userId: userId,
          schoolName: schoolName,
          schoolCode: schoolCode,
          email: user.email,
          completionPercentage: completionPercentage,
          isActive: completionPercentage >= 80,
          timestamp: new Date().toISOString()
        });
        
        const [newSchool] = await db.insert(schools).values({
          userId: userId,
          schoolName: schoolName.trim(),
          schoolCode,
          email: user.email,
          description: description?.trim() || null,
          phoneNumber: phoneNumber?.trim() || null,
          address: address?.trim() || null,
          website: website?.trim() || null,
          establishedYear: establishedYear ? parseInt(establishedYear) : null,
          studentCount: studentCount ? parseInt(studentCount) : null,
          completionPercentage,
          isActive: completionPercentage >= 80
        }).returning();

        console.log('🏫 [SCHOOL-ROUTES] New school created:', {
          schoolId: newSchool.id,
          schoolName: newSchool.schoolName,
          schoolCode: newSchool.schoolCode,
          completionPercentage: newSchool.completionPercentage,
          isActive: newSchool.isActive,
          timestamp: new Date().toISOString()
        });

        res.json(newSchool);
      }
    } catch (error) {
      console.error("🏫 [SCHOOL-ROUTES] Error updating school profile:", {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined,
        userId: req.session.userId,
        requestBody: req.body,
        timestamp: new Date().toISOString()
      });
      res.status(500).json({ error: "Failed to update school profile" });
    }
  });

  // Toggle school page visibility
  app.post('/api/schools/:schoolId/toggle-visibility', requireSchoolAdmin, async (req: any, res) => {
    try {
      const userId = req.session.userId;
      const { schoolId } = req.params;
      const { isPublic } = req.body;

      console.log(`Toggling visibility for school ${schoolId} by user ${userId} to ${isPublic}`);

      // Verify user owns this school or is super admin
      const school = await db.query.schools.findFirst({
        where: eq(schools.id, parseInt(schoolId))
      });

      if (!school) {
        return res.status(404).json({ error: "School not found" });
      }

      // Check ownership or super admin access
      const user = await db.query.users.findFirst({
        where: eq(users.id, userId),
        columns: { role: true, email: true }
      });

      const isSuperAdmin = user?.role === 'admin' && ['dana@nomadsky.online', 'marnus@nomadsky.online'].includes(user.email);
      
      if (school.userId !== userId && !isSuperAdmin) {
        return res.status(403).json({ error: "Access denied. You can only manage your own school." });
      }

      // Validate isPublic parameter
      if (typeof isPublic !== 'boolean') {
        return res.status(400).json({ error: "isPublic must be a boolean value" });
      }

      // Update school visibility
      const [updatedSchool] = await db.update(schools)
        .set({
          isPublic,
          updatedAt: new Date()
        })
        .where(eq(schools.id, parseInt(schoolId)))
        .returning();

      console.log(`School ${schoolId} visibility updated to ${isPublic}`);

      res.json({
        success: true,
        isPublic: updatedSchool.isPublic,
        message: isPublic ? "School page is now public" : "School page is now private"
      });
    } catch (error) {
      console.error("Error toggling school visibility:", error);
      res.status(500).json({ error: "Failed to update school visibility" });
    }
  });

  // Duplicate route removed - moved to top of file before dynamic routes

  // REMOVED: Duplicate route that caused hero images to be overwritten
  // The proper route with heroImages support is located later in the file

  // Send email verification for school account
  app.post('/api/schools/send-verification', requireSchoolAdmin, async (req: any, res) => {
    try {
      const userId = req.session.userId;
      
      // Get user and school data
      const user = await db.query.users.findFirst({
        where: eq(users.id, userId)
      });

      const school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      if (!user || !school) {
        return res.status(404).json({ error: "User or school not found" });
      }

      // Generate verification token
      const verificationToken = randomBytes(32).toString('hex');
      const verificationUrl = `${process.env.REPLIT_DEV_DOMAIN || 'http://localhost:5000'}/api/schools/verify-email?token=${verificationToken}&schoolId=${school.id}`;
      
      // Store verification token with expiry (24 hours)
      await db.insert(passwordResetTokens).values({
        userId: user.id,
        token: verificationToken,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
      });

      // Send verification email
      const emailService = require('./email-service');
      await emailService.sendSchoolVerificationEmail(user.email, school.schoolName, verificationUrl);
      
      res.json({ message: "Verification email sent successfully" });
    } catch (error) {
      console.error("Error sending verification email:", error);
      res.status(500).json({ error: "Failed to send verification email" });
    }
  });

  // Upload hero image for school page
  app.post('/api/schools/upload-hero-image', requireSchoolAdmin, async (req: any, res) => {
    console.log('🏫 [SCHOOL-ROUTES] Hero image upload request started:', {
      userId: req.session?.userId,
      hasSession: !!req.session,
      sessionId: req.sessionID,
      timestamp: new Date().toISOString()
    });

    if (!req.session?.userId) {
      console.error('🏫 [SCHOOL-ROUTES] No session found for upload');
      return res.status(401).json({ error: "Authentication required for upload" });
    }

    // Handle file upload using multer and cloudinary first
    
    const storage = multer.memoryStorage();
    const upload = multer({
      storage,
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
      fileFilter: (req: any, file: any, cb: any) => {
        if (file.mimetype.startsWith('image/')) {
          cb(null, true);
        } else {
          cb(new Error('Only image files are allowed'), false);
        }
      }
    });

    upload.single('heroImage')(req, res, async (err: any) => {
      try {
        const userId = req.session.userId;
        
        console.log('🏫 [SCHOOL-ROUTES] Multer processing complete:', {
          userId: userId,
          hasError: !!err,
          hasFile: !!req.file,
          fileSize: req.file?.size,
          fileType: req.file?.mimetype,
          fileName: req.file?.originalname,
          timestamp: new Date().toISOString()
        });
        if (err) {
          console.error('🏫 [SCHOOL-ROUTES] Multer upload error:', {
            error: err.message,
            userId: userId,
            timestamp: new Date().toISOString()
          });
          return res.status(400).json({ error: err.message });
        }

        if (!req.file) {
          console.error('🏫 [SCHOOL-ROUTES] No file uploaded:', {
            userId: userId,
            timestamp: new Date().toISOString()
          });
          return res.status(400).json({ error: "No file uploaded" });
        }

        // Now get school record after file is processed
        const school = await db.query.schools.findFirst({
          where: eq(schools.userId, userId)
        });

        console.log('🏫 [SCHOOL-ROUTES] School lookup for hero upload:', {
          userId: userId,
          schoolFound: !!school,
          schoolId: school?.id,
          schoolCode: school?.schoolCode,
          timestamp: new Date().toISOString()
        });

        if (!school) {
          console.error('🏫 [SCHOOL-ROUTES] School not found for hero upload:', {
            userId: userId,
            timestamp: new Date().toISOString()
          });
          return res.status(404).json({ error: "School not found" });
        }
        
        console.log('🏫 [SCHOOL-ROUTES] File received for upload:', {
          filename: req.file.originalname,
          size: req.file.size,
          mimetype: req.file.mimetype,
          schoolId: school.id,
          schoolCode: school.schoolCode,
          timestamp: new Date().toISOString()
        });

        try {
          console.log('🏫 [SCHOOL-ROUTES] Starting Cloudinary upload:', {
            folder: `schools/${school.schoolCode}/hero-images`,
            fileSize: req.file.size,
            timestamp: new Date().toISOString()
          });
          
          // Upload to Cloudinary
          const result = await new Promise((resolve, reject) => {
            cloudinary.uploader.upload_stream(
              {
                folder: `schools/${school.schoolCode}/hero-images`,
                transformation: [
                  { width: 1200, height: 600, crop: 'fill', quality: 'auto' }
                ]
              },
              (error: any, result: any) => {
                if (error) {
                  console.error('🏫 [SCHOOL-ROUTES] Cloudinary upload rejected:', {
                    error: error.message,
                    schoolId: school.id,
                    timestamp: new Date().toISOString()
                  });
                  reject(error);
                } else {
                  console.log('🏫 [SCHOOL-ROUTES] Cloudinary upload successful:', {
                    url: result.secure_url,
                    publicId: result.public_id,
                    schoolId: school.id,
                    timestamp: new Date().toISOString()
                  });
                  resolve(result);
                }
              }
            ).end(req.file.buffer);
          });

          const uploadResult = result as any;
          
          console.log('🏫 [SCHOOL-ROUTES] Upload successful, now saving to database:', {
            url: uploadResult.secure_url,
            key: uploadResult.public_id,
            timestamp: new Date().toISOString()
          });
          
          // ARCHITECT FIX: Save uploaded image to database immediately
          const existingPage = await db.query.schoolPages.findFirst({
            where: eq(schoolPages.schoolId, school.id)
          });
          const currentHeroImages = Array.isArray(existingPage?.heroImages) ? existingPage.heroImages : [];
          
          const newImage = {
            url: uploadResult.secure_url,
            key: uploadResult.public_id,
            caption: "",
            order: currentHeroImages.length
          };
          
          const updatedHeroImages = [...currentHeroImages, newImage];
          
          await schoolService.updateSchoolPage(school.id, {
            heroImages: updatedHeroImages,
            lastEditedBy: userId
          });
          
          console.log('🏫 [SCHOOL-ROUTES] Hero image saved to database:', {
            imageCount: updatedHeroImages.length,
            newImage: newImage,
            timestamp: new Date().toISOString()
          });
          
          res.json({
            url: uploadResult.secure_url,
            key: uploadResult.public_id,
            message: "Image uploaded and saved successfully"
          });
        } catch (uploadError: any) {
          console.error('🏫 [SCHOOL-ROUTES] Cloudinary upload error:', {
            error: uploadError.message,
            stack: uploadError.stack,
            schoolId: school.id,
            timestamp: new Date().toISOString()
          });
          res.status(500).json({ error: 'Failed to upload image to cloud storage' });
        }
      } catch (error) {
        console.error("🏫 [SCHOOL-ROUTES] Error in upload handler:", {
          error: error instanceof Error ? error.message : error,
          stack: error instanceof Error ? error.stack : undefined,
          userId: req.session.userId,
          timestamp: new Date().toISOString()
        });
        res.status(500).json({ error: "Failed to upload hero image" });
      }
    });
  });

  // Verify email token (called from email link)
  app.get('/api/schools/verify-email', async (req, res) => {
    try {
      const { token, schoolId } = req.query;
      
      if (!token || !schoolId) {
        return res.redirect('/auth?verified=false&error=invalid_token');
      }

      // Verify token and update school verification status
      const tokenRecord = await db.query.passwordResetTokens.findFirst({
        where: eq(passwordResetTokens.token, token as string)
      });

      if (!tokenRecord || tokenRecord.expiresAt < new Date()) {
        return res.redirect('/auth?verified=false&error=expired_token');
      }

      // Update school verification status
      await db.update(schools)
        .set({ isVerified: true, updatedAt: new Date() })
        .where(eq(schools.id, parseInt(schoolId as string)));

      // Mark token as used
      await db.update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(eq(passwordResetTokens.id, tokenRecord.id));
      
      res.redirect('/auth?verified=true');
    } catch (error) {
      console.error("Error verifying email:", error);
      res.redirect('/auth?verified=false&error=server_error');
    }
  });

  // School page customization (hero, about, colors)
  app.post('/api/schools/page-setup', requireSchoolAdmin, async (req: any, res) => {
    console.log('🏫 [SCHOOL-ROUTES] Page setup route hit:', {
      userId: req.session?.userId,
      hasSession: !!req.session,
      body: req.body,
      timestamp: new Date().toISOString()
    });

    try {
      const userId = req.session.userId;
      const { heroTitle, heroSubtitle, aboutContent, primaryColor, secondaryColor, heroImages } = req.body;

      console.log('🏫 [SCHOOL-ROUTES] Page setup request:', {
        userId: userId,
        heroTitle: heroTitle,
        heroSubtitle: heroSubtitle,
        hasAboutContent: !!aboutContent,
        primaryColor: primaryColor,
        secondaryColor: secondaryColor,
        heroImagesCount: heroImages?.length || 0,
        timestamp: new Date().toISOString()
      });

      // Get school record
      const school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      if (!school) {
        console.error('🏫 [SCHOOL-ROUTES] School not found for page setup:', {
          userId: userId,
          timestamp: new Date().toISOString()
        });
        return res.status(404).json({ error: "School not found" });
      }

      console.log('🏫 [SCHOOL-ROUTES] School found for page setup:', {
        schoolId: school.id,
        schoolName: school.schoolName,
        schoolCode: school.schoolCode,
        timestamp: new Date().toISOString()
      });

      // Use school service to update or create school page
      const pageData = {
        heroTitle: heroTitle || `Welcome to ${school.schoolName}`,
        heroSubtitle: heroSubtitle || "Capturing memories, creating lasting moments",
        aboutContent: aboutContent || `${school.schoolName} is committed to providing exceptional educational experiences and memorable moments for our students.`,
        primaryColor: primaryColor || "#f97316",
        secondaryColor: secondaryColor || "#1e3a8a",
        heroImages: heroImages || []
      };

      console.log('🏫 [SCHOOL-ROUTES] Updating school page with data:', {
        schoolId: school.id,
        pageData: pageData,
        timestamp: new Date().toISOString()
      });

      console.log('🏫 [SCHOOL-ROUTES] Calling schoolService.updateSchoolPage:', {
        schoolId: school.id,
        pageData: pageData,
        timestamp: new Date().toISOString()
      });

      const updatedPage = await schoolService.updateSchoolPage(school.id, pageData);

      console.log('🏫 [SCHOOL-ROUTES] School page updated successfully:', {
        schoolId: school.id,
        pageId: updatedPage?.id,
        heroTitle: updatedPage?.heroTitle,
        timestamp: new Date().toISOString()
      });

      res.json({
        success: true,
        page: updatedPage,
        message: "School page customization saved successfully"
      });

    } catch (error) {
      console.error("🏫 [SCHOOL-ROUTES] Error setting up school page:", {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined,
        userId: req.session?.userId,
        hasSession: !!req.session,
        requestBody: req.body,
        errorType: typeof error,
        errorConstructor: error instanceof Error ? error.constructor.name : 'Unknown',
        timestamp: new Date().toISOString()
      });
      
      // Return more specific error information
      const errorMessage = error instanceof Error ? error.message : 'Failed to setup school page';
      res.status(500).json({ 
        error: errorMessage,
        details: process.env.NODE_ENV === 'development' ? {
          stack: error instanceof Error ? error.stack : undefined,
          type: typeof error
        } : undefined
      });
    }
  });

  // Get school events by school code
  app.get('/api/schools/:schoolCode/events', async (req, res) => {
    try {
      const { schoolCode } = req.params;
      
      // Get school by code to find the school user ID
      const school = await db.query.schools.findFirst({
        where: eq(schools.schoolCode, schoolCode)
      });
      
      if (!school) {
        return res.status(404).json({ error: "School not found" });
      }
      
      // Get events created by this school (school events are marked with schoolAffiliation: 'school_event')
      const schoolEvents = await db.select()
        .from(events)
        .where(
          and(
            eq(events.organizerId, school.userId),
            eq(events.schoolAffiliation, 'school_event')
          )
        )
        .orderBy(desc(events.createdAt));
      
      console.log(`🏫 [SCHOOL-EVENTS] Found ${schoolEvents.length} events for school ${schoolCode}:`, {
        schoolId: school.id,
        userId: school.userId,
        events: schoolEvents.map(e => ({ id: e.id, name: e.name, schoolAffiliation: e.schoolAffiliation }))
      });
      
      res.json(schoolEvents);
    } catch (error) {
      console.error("Error fetching school events:", error);
      res.status(500).json({ error: "Failed to fetch school events" });
    }
  });

  // Get school analytics
  app.get('/api/schools/:schoolId/analytics', requireSchoolAdmin, async (req: any, res) => {
    try {
      const { schoolId } = req.params;
      const userId = req.session.userId;

      // Get school record to verify ownership and get school code
      const school = await db.query.schools.findFirst({
        where: eq(schools.id, parseInt(schoolId))
      });

      if (!school) {
        return res.status(404).json({ error: "School not found" });
      }

      // Check ownership or super admin access
      const user = await db.query.users.findFirst({
        where: eq(users.id, userId),
        columns: { role: true, email: true }
      });

      const isSuperAdmin = user?.role === 'admin' && ['dana@nomadsky.online', 'marnus@nomadsky.online'].includes(user.email);
      
      if (school.userId !== userId && !isSuperAdmin) {
        return res.status(403).json({ error: "Access denied. You can only view analytics for your own school." });
      }

      // Get analytics data
      const analytics = await storage.getSchoolAnalytics(school.schoolCode);
      res.json(analytics);
    } catch (error) {
      console.error("Error fetching school analytics:", error);
      res.status(500).json({ error: "Failed to fetch school analytics" });
    }
  });

  // Upload school logo
  app.post('/api/schools/upload-logo', requireSchoolAdmin, async (req: any, res) => {
    try {
      const userId = req.session.userId;
      
      // Get school record
      const school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      if (!school) {
        return res.status(404).json({ error: "School not found" });
      }

      // Handle file upload using multer and cloudinary
      const multer = require('multer');
      const cloudinary = require('cloudinary').v2;
      
      const storage = multer.memoryStorage();
      const upload = multer({
        storage,
        limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit for logos
        fileFilter: (req: any, file: any, cb: any) => {
          if (file.mimetype.startsWith('image/')) {
            cb(null, true);
          } else {
            cb(new Error('Only image files are allowed'), false);
          }
        }
      });

      upload.single('logo')(req, res, async (err: any) => {
        if (err) {
          return res.status(400).json({ error: err.message });
        }

        if (!req.file) {
          return res.status(400).json({ error: "No file uploaded" });
        }

        try {
          // Upload to Cloudinary
          const result = await new Promise((resolve, reject) => {
            cloudinary.uploader.upload_stream(
              {
                folder: `schools/${school.schoolCode}/logo`,
                transformation: [
                  { width: 200, height: 200, crop: 'fit', quality: 'auto' }
                ]
              },
              (error: any, result: any) => {
                if (error) reject(error);
                else resolve(result);
              }
            ).end(req.file.buffer);
          });

          const uploadResult = result as any;
          
          // Update school record with logo information
          await db.update(schools)
            .set({
              logoUrl: uploadResult.secure_url,
              logoKey: uploadResult.public_id,
              updatedAt: new Date()
            })
            .where(eq(schools.userId, userId));
          
          res.json({
            url: uploadResult.secure_url,
            key: uploadResult.public_id
          });
        } catch (uploadError: any) {
          console.error('Cloudinary upload error:', uploadError);
          res.status(500).json({ error: 'Failed to upload logo to cloud storage' });
        }
      });
    } catch (error) {
      console.error("Error uploading logo:", error);
      res.status(500).json({ error: "Failed to upload logo" });
    }
  });
}