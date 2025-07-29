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
}