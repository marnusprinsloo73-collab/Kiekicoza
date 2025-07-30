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

function requireSchoolAdmin(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  
  if (req.session.userRole !== "school" && req.session.userRole !== "admin") {
    return res.status(403).json({ error: "School admin access required" });
  }
  
  next();
}

export function registerSchoolRoutes(app: Express) {
  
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

  // Get school by code for public page
  app.get('/api/schools/:code', async (req, res) => {
    try {
      const { code } = req.params;
      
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
      const { schoolName, description, phoneNumber, address, website } = req.body;

      if (!schoolName) {
        return res.status(400).json({ error: "School name is required" });
      }

      // Get or create school record
      let school = await schoolService.getOrCreateSchoolRecord(userId, schoolName);
      
      if (!school) {
        return res.status(500).json({ error: "Failed to create school record" });
      }

      // Update school information
      const updated = await schoolService.updateSchool(userId, {
        description,
        phoneNumber,
        address,
        website,
        completionPercentage: 75 // More complete profile
      });

      if (!updated) {
        return res.status(500).json({ error: "Failed to update school" });
      }

      // Get updated school record
      school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      res.json(school);
    } catch (error) {
      console.error("Error updating school profile:", error);
      res.status(500).json({ error: "Failed to update school profile" });
    }
  });

  // Get current user's school profile
  app.get('/api/schools/my-profile', requireSchoolAdmin, async (req: any, res) => {
    try {
      const userId = req.session.userId;
      
      const school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      if (!school) {
        return res.status(404).json({ error: "School profile not found" });
      }

      res.json(school);
    } catch (error) {
      console.error("Error fetching school profile:", error);
      res.status(500).json({ error: "Failed to fetch school profile" });
    }
  });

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