import { Express } from "express";
import { schoolService } from "./school-service";
import { db } from "./db";
import { schools, users } from "@shared/schema";
import { eq } from "drizzle-orm";

function requireAuth(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

async function requireSchoolAdmin(req: any, res: any, next: any) {
  console.log('requireSchoolAdmin middleware called for:', req.path, 'User ID:', req.session.userId);
  
  if (!req.session.userId) {
    console.log('No user ID in session');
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
      const schools = await schoolService.getActiveSchools();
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
      console.log(`Getting school profile for user ID: ${userId}`);
      
      const school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      console.log(`School found:`, school ? 'Yes' : 'No');

      if (!school) {
        // Return empty profile for new schools to allow onboarding to start
        console.log('Returning empty profile for new school account');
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

      res.json(school);
    } catch (error) {
      console.error("Error fetching school profile:", error);
      res.status(500).json({ error: "Failed to fetch school profile" });
    }
  });

  // Get school by code for public page - MUST BE AFTER specific routes
  app.get('/api/schools/:code', async (req, res) => {
    try {
      const { code } = req.params;
      console.log('Getting school by code:', code);
      
      const school = await db.query.schools.findFirst({
        where: eq(schools.schoolCode, code)
      });

      if (!school) {
        return res.status(404).json({ error: "School not found" });
      }

      res.json(school);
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

      if (!schoolName || !schoolName.trim()) {
        return res.status(400).json({ error: "School name is required" });
      }

      // Calculate completion percentage
      const requiredFields = [schoolName, description, phoneNumber, address].filter(Boolean);
      const optionalFields = [website, establishedYear, studentCount].filter(Boolean);
      const completionPercentage = Math.round(
        ((requiredFields.length * 20) + (optionalFields.length * 10)) / 1
      );

      // Check if school exists
      let school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      if (school) {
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

        res.json(updatedSchool);
      } else {
        // Create new school record
        const schoolCode = schoolName.trim()
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, '')
          .replace(/\s+/g, '-')
          .substring(0, 50);

        // Get user email for school record
        const user = await db.query.users.findFirst({
          where: eq(users.id, userId),
          columns: { email: true }
        });

        if (!user) {
          return res.status(404).json({ error: "User not found" });
        }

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

        res.json(newSchool);
      }
    } catch (error) {
      console.error("Error updating school profile:", error);
      res.status(500).json({ error: "Failed to update school profile" });
    }
  });

  // Duplicate route removed - moved to top of file before dynamic routes

  // Setup or update school page customization
  app.post('/api/schools/page-setup', requireSchoolAdmin, async (req: any, res) => {
    try {
      const userId = req.session.userId;
      const { heroTitle, heroSubtitle, aboutContent, primaryColor, secondaryColor } = req.body;

      // Get school record
      const school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      if (!school) {
        return res.status(404).json({ error: "School not found" });
      }

      // Update or create school page
      const page = await schoolService.updateSchoolPage(school.id, {
        heroTitle: heroTitle || `Welcome to ${school.schoolName}`,
        heroSubtitle: heroSubtitle || "Capturing memories, creating lasting moments",
        aboutContent: aboutContent || `${school.schoolName} is committed to providing exceptional educational experiences and memorable moments for our students.`,
        primaryColor: primaryColor || "#f97316",
        secondaryColor: secondaryColor || "#1e3a8a",
        lastEditedBy: userId
      });

      res.json(page);
    } catch (error) {
      console.error("Error setting up school page:", error);
      res.status(500).json({ error: "Failed to setup school page" });
    }
  });

  // Send email verification for school account
  app.post('/api/schools/send-verification', requireSchoolAdmin, async (req: any, res) => {
    try {
      const userId = req.session.userId;
      
      // Get user email
      const user = await db.query.users.findFirst({
        where: eq(users.id, userId)
      });

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // For now, simulate email verification being sent
      // In production, this would send actual verification email
      console.log(`Verification email would be sent to: ${user.email}`);
      
      res.json({ message: "Verification email sent successfully" });
    } catch (error) {
      console.error("Error sending verification email:", error);
      res.status(500).json({ error: "Failed to send verification email" });
    }
  });

  // Upload hero image for school page
  app.post('/api/schools/upload-hero-image', requireSchoolAdmin, async (req: any, res) => {
    try {
      // This endpoint would handle file upload to cloud storage
      // For now, return mock response structure
      const mockImage = {
        url: "https://via.placeholder.com/800x450?text=Hero+Image",
        key: `hero-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      };
      
      res.json(mockImage);
    } catch (error) {
      console.error("Error uploading hero image:", error);
      res.status(500).json({ error: "Failed to upload hero image" });
    }
  });

  // Verify email token (would be called from email link)
  app.get('/api/schools/verify-email/:token', async (req, res) => {
    try {
      const { token } = req.params;
      
      // In production, this would verify the token and update user's email verification status
      console.log(`Email verification token received: ${token}`);
      
      // For demonstration, redirect to success page
      res.redirect('/auth?verified=true');
    } catch (error) {
      console.error("Error verifying email:", error);
      res.redirect('/auth?verified=false');
    }
  });
}