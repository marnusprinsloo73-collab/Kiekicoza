import { Express } from 'express';
import { eq, and, sql } from 'drizzle-orm';
import { db } from './db';
import { photographerProfiles, users, photos, events, photoOrders, photographerSales } from '@shared/schema';
import { photographerProfileService } from './photographer-profile-service';
import { cloudStorage } from './cloud-storage';
import { storage } from './storage';
import multer from 'multer';

const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 } // 25MB limit
});

function requireAuth(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
}

// Helper function to check if user is a Super Admin
function isSuperAdmin(userEmail: string): boolean {
  const superAdminEmails = ['dana@nomadsky.online', 'marnus@nomadsky.online'];
  return superAdminEmails.includes(userEmail);
}

async function requirePhotographer(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  
  try {
    // Get user data to check email for Super Admin status
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }
    
    // Allow access for photographer, admin, school, school_admin roles
    const allowedRoles = ['photographer', 'admin', 'school', 'school_admin'];
    const hasRoleAccess = allowedRoles.includes(user.role);
    
    // Also allow Super Admin users (specific email addresses with admin role)
    const isSuperAdminUser = user.role === 'admin' && isSuperAdmin(user.email);
    
    if (!hasRoleAccess && !isSuperAdminUser) {
      return res.status(403).json({ error: 'Photographer access required' });
    }
    
    next();
  } catch (error) {
    console.error('Error checking photographer access:', error);
    return res.status(500).json({ error: 'Authentication error' });
  }
}

export function registerPhotographerProfileRoutes(app: Express) {
  // Get photographer profile (public)
  app.get('/api/photographer-profiles/:userId', async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }

      // Check if user exists and is a photographer
      const photographer = await db.query.users.findFirst({
        where: eq(users.id, userId),
        columns: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true
        }
      });

      if (!photographer) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Allow access for photographer, admin, school, school_admin roles, or Super Admin users
      const allowedRoles = ['photographer', 'admin', 'school', 'school_admin'];
      const hasRoleAccess = allowedRoles.includes(photographer.role);
      const isSuperAdminUser = photographer.role === 'admin' && isSuperAdmin(photographer.email);
      
      if (!hasRoleAccess && !isSuperAdminUser) {
        return res.status(403).json({ error: 'Not a photographer' });
      }

      // Use the service to get or create profile
      let profile = await photographerProfileService.getProfile(userId);

      if (!profile) {
        return res.status(404).json({ error: 'Profile not found' });
      }

      // Check if profile is completed - required for public viewing
      if (!profile.onboardingCompleted && req.session?.userId !== userId) {
        return res.status(403).json({ 
          error: 'Profile not available',
          message: 'This photographer profile is not yet complete and available for public viewing.'
        });
      }

      // Increment profile view count
      await db.update(photographerProfiles)
        .set({ 
          profileViews: sql`${photographerProfiles.profileViews} + 1` 
        })
        .where(eq(photographerProfiles.userId, userId));

      res.json({
        ...profile,
        user: photographer
      });
    } catch (error) {
      console.error('Error fetching photographer profile:', error);
      res.status(500).json({ error: 'Failed to fetch profile' });
    }
  });

  // Update photographer profile (authenticated)
  app.put('/api/photographer-profiles/:userId', requireAuth, requirePhotographer, upload.fields([
    { name: 'profileImage', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 }
  ]), async (req: any, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId) || userId !== req.session.userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const updateData = { ...req.body };
      const files = req.files as any;

      // Handle file uploads
      console.log('Files received:', files);
      if (files?.profileImage?.[0]) {
        console.log('Processing profile image:', files.profileImage[0]);
        try {
          const uploadResult = await cloudStorage.uploadPhoto(files.profileImage[0], 'photo');
          updateData.profileImageUrl = uploadResult.url;
          updateData.profileImageKey = uploadResult.key;
          console.log('Profile image uploaded successfully:', uploadResult.url);
        } catch (error) {
          console.error('Profile image upload failed:', error);
          // Continue without failing the entire update
        }
      }

      if (files?.coverImage?.[0]) {
        console.log('Processing cover image:', files.coverImage[0]);
        try {
          const uploadResult = await cloudStorage.uploadPhoto(files.coverImage[0], 'cover');
          updateData.coverImageUrl = uploadResult.url;
          updateData.coverImageKey = uploadResult.key;
          console.log('Cover image uploaded successfully:', uploadResult.url);
        } catch (error) {
          console.error('Cover image upload failed:', error);
          // Continue without failing the entire update
        }
      }

      // Parse JSON fields and handle arrays
      const arrayFields = ['specialties', 'equipmentList', 'servicesOffered', 'languages', 'certifications', 'awards', 'portfolioUrls', 'verificationBadges'];
      
      for (const field of arrayFields) {
        if (updateData[field]) {
          if (typeof updateData[field] === 'string') {
            try {
              updateData[field] = JSON.parse(updateData[field]);
            } catch (error) {
              console.error(`Failed to parse ${field}:`, error);
              updateData[field] = [];
            }
          }
          // Ensure it's an array
          if (!Array.isArray(updateData[field])) {
            updateData[field] = [];
          }
        } else {
          // Set to empty array if not provided
          updateData[field] = [];
        }
      }

      // Handle numeric fields that are coming as strings
      const numericFields = ['completionPercentage', 'profileViews', 'totalPhotos', 'avgRating', 'totalReviews', 'bookingLeadTime', 'maxBookingsPerDay'];
      for (const field of numericFields) {
        if (updateData[field] && typeof updateData[field] === 'string') {
          const numValue = parseFloat(updateData[field]);
          if (!isNaN(numValue)) {
            updateData[field] = numValue;
          }
        }
      }

      // Handle boolean fields that are coming as strings
      const booleanFields = ['isAvailableForBooking', 'isVerified', 'equipmentRental', 'onboardingCompleted'];
      for (const field of booleanFields) {
        if (updateData[field] === 'true') {
          updateData[field] = true;
        } else if (updateData[field] === 'false') {
          updateData[field] = false;
        }
      }

      // Handle decimal fields that are coming as strings
      if (updateData.totalSales && typeof updateData.totalSales === 'string') {
        updateData.totalSales = parseFloat(updateData.totalSales) || 0;
      }

      // Handle date fields that are coming as strings
      const dateFields = ['createdAt', 'updatedAt'];
      for (const field of dateFields) {
        if (updateData[field] && typeof updateData[field] === 'string') {
          updateData[field] = new Date(updateData[field]);
        }
      }

      // Convert string booleans to actual booleans
      if (updateData.termsAccepted === 'true') updateData.termsAccepted = true;
      if (updateData.termsAccepted === 'false') updateData.termsAccepted = false;
      if (updateData.privacyPolicyAccepted === 'true') updateData.privacyPolicyAccepted = true;
      if (updateData.privacyPolicyAccepted === 'false') updateData.privacyPolicyAccepted = false;

      // Add timestamps for legal acceptance
      if (updateData.termsAccepted) {
        updateData.termsAcceptedAt = new Date();
      }
      if (updateData.privacyPolicyAccepted) {
        updateData.privacyPolicyAcceptedAt = new Date();
      }

      // Remove undefined values, null values, and fields that shouldn't be updated
      const fieldsToExclude = ['id', 'userId', 'createdAt'];
      Object.keys(updateData).forEach(key => {
        if (updateData[key] === undefined || updateData[key] === null || fieldsToExclude.includes(key)) {
          delete updateData[key];
        }
      });

      console.log('Final update data:', JSON.stringify(updateData, null, 2));

      // Update the profile
      const [updatedProfile] = await db.update(photographerProfiles)
        .set({
          ...updateData,
          updatedAt: new Date()
        })
        .where(eq(photographerProfiles.userId, userId))
        .returning();

      // Recalculate completion percentage
      await photographerProfileService.calculateCompletionPercentage(userId);

      res.json(updatedProfile);
    } catch (error) {
      console.error('Error updating photographer profile:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  });

  // Get photographer's photos (public)
  app.get('/api/photographer-profiles/:userId/photos', async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      
      if (isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }

      const photographerPhotos = await db.query.photos.findMany({
        where: eq(photos.photographerId, userId),
        limit,
        offset,
        orderBy: sql`${photos.createdAt} DESC`,
        with: {
          event: {
            columns: {
              id: true,
              name: true,
              startDate: true,
              location: true,
            }
          }
        }
      });

      res.json(photographerPhotos);
    } catch (error) {
      console.error('Error fetching photographer photos:', error);
      res.status(500).json({ error: 'Failed to fetch photos' });
    }
  });

  // Get photographer's events (public)
  app.get('/api/photographer-profiles/:userId/events', async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const limit = parseInt(req.query.limit as string) || 10;
      const offset = parseInt(req.query.offset as string) || 0;
      
      if (isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }

      const photographerEvents = await db.query.events.findMany({
        where: eq(events.organizerId, userId),
        limit,
        offset,
        orderBy: sql`${events.startDate} DESC`,
        columns: {
          id: true,
          name: true,
          description: true,
          location: true,
          startDate: true,
          endDate: true,
          coverImageUrl: true,
          isPublic: true,
          createdAt: true,
        }
      });

      res.json(photographerEvents);
    } catch (error) {
      console.error('Error fetching photographer events:', error);
      res.status(500).json({ error: 'Failed to fetch events' });
    }
  });

  // Get photographer's reviews (public)
  app.get('/api/photographer-profiles/:userId/reviews', async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const limit = parseInt(req.query.limit as string) || 10;
      const offset = parseInt(req.query.offset as string) || 0;
      
      if (isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }

      // For now, return empty array as reviews system is not implemented
      // TODO: Implement reviews system
      res.json([]);
    } catch (error) {
      console.error('Error fetching photographer reviews:', error);
      res.status(500).json({ error: 'Failed to fetch reviews' });
    }
  });

  // Get photographer statistics (public)
  app.get('/api/photographer-profiles/:userId/stats', async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }

      // Get total photos
      const totalPhotos = await db.select({ count: sql`COUNT(*)` })
        .from(photos)
        .where(eq(photos.photographerId, userId));

      // Get total events
      const totalEvents = await db.select({ count: sql`COUNT(*)` })
        .from(events)
        .where(eq(events.organizerId, userId));

      // Get total sales from photographer sales table
      const totalSales = await db.select({ 
        count: sql`COUNT(*)`,
        total: sql`SUM(${photographerSales.saleAmount})` 
      })
        .from(photographerSales)
        .where(eq(photographerSales.photographerId, userId));

      res.json({
        totalPhotos: parseInt(totalPhotos[0]?.count as string) || 0,
        totalEvents: parseInt(totalEvents[0]?.count as string) || 0,
        totalSales: parseInt(totalSales[0]?.count as string) || 0,
        totalEarnings: parseFloat(totalSales[0]?.total as string) || 0,
      });
    } catch (error) {
      console.error('Error fetching photographer stats:', error);
      res.status(500).json({ error: 'Failed to fetch statistics' });
    }
  });

  // Search photographers (public)
  app.get('/api/photographers', async (req, res) => {
    try {
      const search = req.query.search as string;
      const specialty = req.query.specialty as string;
      const location = req.query.location as string;
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;

      let whereConditions = [];
      
      if (search) {
        whereConditions.push(
          sql`(${photographerProfiles.displayName} ILIKE ${`%${search}%`} OR 
               ${photographerProfiles.bio} ILIKE ${`%${search}%`})`
        );
      }
      
      if (specialty) {
        whereConditions.push(
          sql`${specialty} = ANY(${photographerProfiles.specialties})`
        );
      }
      
      if (location) {
        whereConditions.push(
          sql`${photographerProfiles.location} ILIKE ${`%${location}%`}`
        );
      }

      const whereClause = whereConditions.length > 0 
        ? sql`WHERE ${sql.join(whereConditions, sql` AND `)}`
        : sql``;

      const photographers = await db.select({
        id: photographerProfiles.id,
        userId: photographerProfiles.userId,
        displayName: photographerProfiles.displayName,
        bio: photographerProfiles.bio,
        location: photographerProfiles.location,
        specialties: photographerProfiles.specialties,
        profileImageUrl: photographerProfiles.profileImageUrl,
        coverImageUrl: photographerProfiles.coverImageUrl,
        yearsExperience: photographerProfiles.yearsExperience,
        avgRating: photographerProfiles.avgRating,
        totalReviews: photographerProfiles.totalReviews,
        totalPhotos: photographerProfiles.totalPhotos,
        isVerified: photographerProfiles.isVerified,
        isAvailableForBooking: photographerProfiles.isAvailableForBooking,
        createdAt: photographerProfiles.createdAt,
      })
        .from(photographerProfiles)
        .where(whereClause)
        .limit(limit)
        .offset(offset)
        .orderBy(sql`${photographerProfiles.avgRating} DESC, ${photographerProfiles.totalReviews} DESC`);

      res.json(photographers);
    } catch (error) {
      console.error('Error searching photographers:', error);
      res.status(500).json({ error: 'Failed to search photographers' });
    }
  });

  // Get onboarding status (authenticated)
  app.get('/api/photographer-profiles/:userId/onboarding-status', requireAuth, async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId) || userId !== req.session.userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const profile = await db.query.photographerProfiles.findFirst({
        where: eq(photographerProfiles.userId, userId),
        columns: {
          onboardingCompleted: true,
          onboardingStep: true,
          completionPercentage: true,
          termsAccepted: true,
          privacyPolicyAccepted: true,
        }
      });

      if (!profile) {
        return res.status(404).json({ error: 'Profile not found' });
      }

      res.json(profile);
    } catch (error) {
      console.error('Error fetching onboarding status:', error);
      res.status(500).json({ error: 'Failed to fetch onboarding status' });
    }
  });

  // Recalculate profile completion percentage (for troubleshooting)
  app.post('/api/photographer-profile/:userId/recalculate', async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }

      const completionPercentage = await photographerProfileService.calculateCompletionPercentage(userId);
      
      res.json({ 
        userId, 
        completionPercentage,
        message: 'Profile completion percentage recalculated' 
      });
    } catch (error) {
      console.error('Error recalculating profile completion:', error);
      res.status(500).json({ error: 'Failed to recalculate profile completion' });
    }
  });
}