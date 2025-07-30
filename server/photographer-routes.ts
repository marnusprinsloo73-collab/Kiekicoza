import type { Express } from "express";
import multer from "multer";
import { photographerProfileService } from "./photographer-profile-service";
import { aiDiscoveryService } from "./ai-discovery";
import { jobProcessor } from "./job-processor";
import { storage } from "./storage";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

function requireAuth(req: any, res: any, next: any) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

// Helper function to check if user is a Super Admin
function isSuperAdmin(userEmail: string): boolean {
  const superAdminEmails = ['dana@nomadsky.online', 'marnus@nomadsky.online'];
  return superAdminEmails.includes(userEmail);
}

async function requirePhotographer(req: any, res: any, next: any) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  
  try {
    // Get user data to check email for Super Admin status
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }
    
    // Allow access for photographer, admin, school, school_admin roles
    const allowedRoles = ['photographer', 'admin', 'school', 'school_admin'];
    const hasRoleAccess = allowedRoles.includes(user.role);
    
    // Also allow Super Admin users (specific email addresses with admin role)
    const isSuperAdminUser = user.role === 'admin' && isSuperAdmin(user.email);
    
    if (!hasRoleAccess && !isSuperAdminUser) {
      return res.status(403).json({ error: "Photographer access required" });
    }
    
    next();
  } catch (error) {
    console.error("Error checking photographer access:", error);
    return res.status(500).json({ error: "Authentication error" });
  }
}

export function registerPhotographerRoutes(app: Express) {
  
  // Get photographer profile
  app.get('/api/photographer/profile', requireAuth, async (req: any, res) => {
    try {
      const profile = await photographerProfileService.getProfile(req.session.userId);
      
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }

      // Increment profile view if not own profile
      if (req.query.view === 'public') {
        await photographerProfileService.incrementProfileView(req.session.userId);
      }

      res.json(profile);
    } catch (error) {
      console.error("Error fetching photographer profile:", error);
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });

  // Update photographer profile
  app.patch('/api/photographer/profile', requireAuth, async (req: any, res) => {
    try {
      const success = await photographerProfileService.updateProfile(req.session.userId, req.body);
      
      if (success) {
        // Get updated profile with completion percentage
        const updatedProfile = await photographerProfileService.getProfile(req.session.userId);
        res.json(updatedProfile);
      } else {
        res.status(500).json({ error: "Failed to update profile" });
      }
    } catch (error) {
      console.error("Error updating photographer profile:", error);
      res.status(500).json({ error: "Failed to update profile" });
    }
  });

  // Upload profile/cover image
  app.post('/api/photographer/profile/image', requireAuth, upload.single('image'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No image file provided" });
      }

      const { type } = req.body;
      if (!type || !['profile', 'cover'].includes(type)) {
        return res.status(400).json({ error: "Invalid image type. Must be 'profile' or 'cover'" });
      }

      const imageUrl = await photographerProfileService.uploadImage(req.session.userId, req.file, type);
      
      if (imageUrl) {
        res.json({ 
          success: true, 
          imageUrl,
          type 
        });
      } else {
        res.status(500).json({ error: "Failed to upload image" });
      }
    } catch (error) {
      console.error("Error uploading profile image:", error);
      res.status(500).json({ error: "Failed to upload image" });
    }
  });

  // Get photographer statistics
  app.get('/api/photographer/stats', requireAuth, async (req: any, res) => {
    try {
      const stats = await photographerProfileService.getPhotographerStats(req.session.userId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching photographer stats:", error);
      res.status(500).json({ error: "Failed to fetch statistics" });
    }
  });

  // Search photographer profiles (public)
  app.get('/api/photographers/search', async (req, res) => {
    try {
      const { query, specialty, location, limit } = req.query;
      
      const profiles = await photographerProfileService.searchProfiles(
        query as string,
        specialty as string,
        location as string,
        parseInt(limit as string) || 20
      );

      res.json(profiles);
    } catch (error) {
      console.error("Error searching photographers:", error);
      res.status(500).json({ error: "Failed to search photographers" });
    }
  });

  // Get featured photographers (public)
  app.get('/api/photographers/featured', async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 12;
      const featured = await photographerProfileService.getFeaturedPhotographers(limit);
      res.json(featured);
    } catch (error) {
      console.error("Error fetching featured photographers:", error);
      res.status(500).json({ error: "Failed to fetch featured photographers" });
    }
  });

  // Get photographer profile by ID (public)
  app.get('/api/photographers/:id', async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) {
        return res.status(400).json({ error: "Invalid photographer ID" });
      }

      const profile = await photographerProfileService.getProfile(userId);
      
      if (!profile) {
        return res.status(404).json({ error: "Photographer not found" });
      }

      // Increment view count for public access
      await photographerProfileService.incrementProfileView(userId);

      res.json(profile);
    } catch (error) {
      console.error("Error fetching photographer by ID:", error);
      res.status(500).json({ error: "Failed to fetch photographer" });
    }
  });

  // Get similar photos using AI
  app.get('/api/photos/:photoId/similar', async (req, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      const limit = parseInt(req.query.limit as string) || 10;
      
      if (isNaN(photoId)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      const similarPhotos = await aiDiscoveryService.findSimilarPhotos(photoId, limit);
      res.json(similarPhotos);
    } catch (error) {
      console.error("Error finding similar photos:", error);
      res.status(500).json({ error: "Failed to find similar photos" });
    }
  });

  // Get personalized photo recommendations
  app.get('/api/photos/recommendations', async (req, res) => {
    try {
      const userId = req.session?.userId || 0;
      const eventId = req.query.eventId ? parseInt(req.query.eventId as string) : undefined;
      const limit = parseInt(req.query.limit as string) || 15;
      
      const recommendations = await aiDiscoveryService.getPersonalizedRecommendations(userId, eventId, limit);
      res.json(recommendations);
    } catch (error) {
      console.error("Error getting photo recommendations:", error);
      res.status(500).json({ error: "Failed to get recommendations" });
    }
  });

  // Track photo sharing
  app.post('/api/photos/:photoId/share', async (req: any, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      const { platform, eventId, shareUrl, referralCode } = req.body;
      
      if (isNaN(photoId)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      // Add job to track the share
      await jobProcessor.addJob("track_social_share", {
        photoId,
        eventId,
        platform,
        shareUrl,
        referralCode,
        sharedBy: req.session?.userId || null,
        sessionId: req.sessionID
      });

      res.json({ success: true, message: "Share tracked successfully" });
    } catch (error) {
      console.error("Error tracking photo share:", error);
      res.status(500).json({ error: "Failed to track share" });
    }
  });

  // Trigger AI analysis for a photo
  app.post('/api/photos/:photoId/analyze', requirePhotographer, async (req: any, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      if (isNaN(photoId)) {
        return res.status(400).json({ error: "Invalid photo ID" });
      }

      // Add job for AI analysis
      const jobId = await jobProcessor.addJob("ai_analysis", {
        photoId,
        photoUrl: req.body.photoUrl,
        photoTitle: req.body.photoTitle
      }, 5); // High priority

      res.json({ 
        success: true, 
        message: "AI analysis queued", 
        jobId 
      });
    } catch (error) {
      console.error("Error queuing AI analysis:", error);
      res.status(500).json({ error: "Failed to queue analysis" });
    }
  });

  // Get job queue status (admin/photographer only)
  app.get('/api/jobs/status', requireAuth, async (req: any, res) => {
    try {
      const stats = await jobProcessor.getQueueStats();
      const status = jobProcessor.getStatus();
      
      res.json({
        queue: stats,
        processor: status
      });
    } catch (error) {
      console.error("Error getting job status:", error);
      res.status(500).json({ error: "Failed to get job status" });
    }
  });

  // Process AI discovery batch (admin only)
  app.post('/api/ai/process-batch', requireAuth, async (req: any, res) => {
    try {
      // Check if user is admin
      if (req.session.role !== 'admin') {
        return res.status(403).json({ error: "Admin access required" });
      }

      const batchSize = parseInt(req.body.batchSize) || 5;
      const result = await aiDiscoveryService.processPhotoQueue(batchSize);
      
      res.json({
        success: true,
        processed: result.processed,
        failed: result.failed,
        message: `Processed ${result.processed} photos, ${result.failed} failed`
      });
    } catch (error) {
      console.error("Error processing AI batch:", error);
      res.status(500).json({ error: "Failed to process batch" });
    }
  });

  // Get AI service status
  app.get('/api/ai/status', requireAuth, async (req, res) => {
    try {
      const status = aiDiscoveryService.getStatus();
      res.json(status);
    } catch (error) {
      console.error("Error getting AI status:", error);
      res.status(500).json({ error: "Failed to get AI status" });
    }
  });

  // Send profile completion reminders (admin only)
  app.post('/api/photographers/completion-reminders', requireAuth, async (req: any, res) => {
    try {
      if (req.session.role !== 'admin') {
        return res.status(403).json({ error: "Admin access required" });
      }

      const sentCount = await photographerProfileService.sendCompletionReminders();
      
      res.json({
        success: true,
        sent: sentCount,
        message: `Sent ${sentCount} completion reminders`
      });
    } catch (error) {
      console.error("Error sending completion reminders:", error);
      res.status(500).json({ error: "Failed to send reminders" });
    }
  });
}