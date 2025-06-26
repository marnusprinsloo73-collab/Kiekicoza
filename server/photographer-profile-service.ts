import { db } from "./db";
import { 
  photographerProfiles, 
  users,
  photos, 
  photographerSales,
  notifications
} from "@shared/schema";
import {
  InsertPhotographerProfile,
  PhotographerProfile
} from "@shared/schema";
import { eq, sql, desc, and } from "drizzle-orm";
import { cloudStorage } from "./cloud-storage";
import { jobProcessor } from "./job-processor";

export class PhotographerProfileService {
  
  /**
   * Get or create photographer profile
   */
  async getProfile(userId: number): Promise<PhotographerProfile | null> {
    try {
      let profile = await db.query.photographerProfiles.findFirst({
        where: eq(photographerProfiles.userId, userId)
      });

      if (!profile) {
        // Create initial profile for new photographers
        const user = await db.query.users.findFirst({
          where: eq(users.id, userId)
        });

        if (!user) {
          throw new Error("User not found");
        }

        const newProfile: InsertPhotographerProfile = {
          userId,
          displayName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || undefined,
          specialties: [],
          equipmentList: [],
          servicesOffered: [],
          portfolioUrls: [],
          completionPercentage: 0,
          isAvailableForBooking: true
        };

        const [created] = await db
          .insert(photographerProfiles)
          .values(newProfile)
          .returning();

        profile = created;

        // Schedule profile completion check
        await jobProcessor.addJob("profile_completion_check", { userId });
      }

      return profile;
    } catch (error) {
      console.error("Error getting photographer profile:", error);
      return null;
    }
  }

  /**
   * Update photographer profile
   */
  async updateProfile(userId: number, updates: Partial<PhotographerProfile>): Promise<boolean> {
    try {
      await db
        .update(photographerProfiles)
        .set({
          ...updates,
          updatedAt: new Date()
        })
        .where(eq(photographerProfiles.userId, userId));

      // Schedule profile completion check
      await jobProcessor.addJob("profile_completion_check", { userId });

      return true;
    } catch (error) {
      console.error("Error updating photographer profile:", error);
      return false;
    }
  }

  /**
   * Upload profile or cover image
   */
  async uploadImage(userId: number, file: Express.Multer.File, type: 'profile' | 'cover'): Promise<string | null> {
    try {
      const uploadResult = await cloudStorage.uploadPhoto(file, type);
      
      const updateData = type === 'profile' 
        ? { 
            profileImageUrl: uploadResult.url,
            profileImageKey: uploadResult.key 
          }
        : { 
            coverImageUrl: uploadResult.url,
            coverImageKey: uploadResult.key 
          };

      await db
        .update(photographerProfiles)
        .set({
          ...updateData,
          updatedAt: new Date()
        })
        .where(eq(photographerProfiles.userId, userId));

      // Schedule profile completion check
      await jobProcessor.addJob("profile_completion_check", { userId });

      return uploadResult.url;
    } catch (error) {
      console.error("Error uploading profile image:", error);
      return null;
    }
  }

  /**
   * Calculate profile completion percentage
   */
  async calculateCompletionPercentage(userId: number): Promise<number> {
    try {
      const profile = await this.getProfile(userId);
      if (!profile) return 0;

      const fields = [
        { key: 'displayName', weight: 10 },
        { key: 'bio', weight: 15 },
        { key: 'location', weight: 10 },
        { key: 'profileImageUrl', weight: 15 },
        { key: 'coverImageUrl', weight: 10 },
        { key: 'specialties', weight: 15 },
        { key: 'servicesOffered', weight: 10 },
        { key: 'equipmentList', weight: 5 },
        { key: 'yearsExperience', weight: 10 }
      ];

      let completedWeight = 0;
      let totalWeight = 0;

      fields.forEach(field => {
        totalWeight += field.weight;
        const value = profile[field.key as keyof PhotographerProfile];
        
        if (value) {
          if (Array.isArray(value) && value.length > 0) {
            completedWeight += field.weight;
          } else if (!Array.isArray(value)) {
            completedWeight += field.weight;
          }
        }
      });

      const percentage = Math.round((completedWeight / totalWeight) * 100);

      // Update the stored percentage
      await db
        .update(photographerProfiles)
        .set({ completionPercentage: percentage })
        .where(eq(photographerProfiles.userId, userId));

      return percentage;
    } catch (error) {
      console.error("Error calculating completion percentage:", error);
      return 0;
    }
  }

  /**
   * Get photographer statistics
   */
  async getPhotographerStats(userId: number): Promise<{
    totalSales: number;
    totalEarnings: number;
    totalPhotos: number;
    profileViews: number;
    avgRating: number;
    totalReviews: number;
  }> {
    try {
      const profile = await this.getProfile(userId);
      if (!profile) {
        return {
          totalSales: 0,
          totalEarnings: 0,
          totalPhotos: 0,
          profileViews: 0,
          avgRating: 0,
          totalReviews: 0
        };
      }

      // Get sales statistics
      const salesStats = await db
        .select({
          totalSales: sql<number>`count(*)`.as('totalSales'),
          totalEarnings: sql<number>`sum(${photographerSales.photographerEarnings})`.as('totalEarnings')
        })
        .from(photographerSales)
        .where(eq(photographerSales.photographerId, userId));

      // Get photo count
      const photoStats = await db
        .select({
          totalPhotos: sql<number>`count(*)`.as('totalPhotos')
        })
        .from(photos)
        .where(eq(photos.photographerId, userId));

      const sales = salesStats[0] || { totalSales: 0, totalEarnings: 0 };
      const photoCount = photoStats[0]?.totalPhotos || 0;

      // Update profile with latest stats
      await db
        .update(photographerProfiles)
        .set({
          totalSales: Number(sales.totalEarnings) || 0,
          totalPhotos: Number(photoCount) || 0,
          updatedAt: new Date()
        })
        .where(eq(photographerProfiles.userId, userId));

      return {
        totalSales: Number(sales.totalSales) || 0,
        totalEarnings: Number(sales.totalEarnings) || 0,
        totalPhotos: Number(photoCount) || 0,
        profileViews: profile.profileViews || 0,
        avgRating: Number(profile.avgRating) || 0,
        totalReviews: profile.totalReviews || 0
      };
    } catch (error) {
      console.error("Error getting photographer stats:", error);
      return {
        totalSales: 0,
        totalEarnings: 0,
        totalPhotos: 0,
        profileViews: 0,
        avgRating: 0,
        totalReviews: 0
      };
    }
  }

  /**
   * Search photographer profiles
   */
  async searchProfiles(query?: string, specialty?: string, location?: string, limit: number = 20): Promise<PhotographerProfile[]> {
    try {
      let whereConditions = [];

      if (query) {
        whereConditions.push(
          sql`(${photographerProfiles.displayName} ILIKE ${'%' + query + '%'} OR ${photographerProfiles.bio} ILIKE ${'%' + query + '%'})`
        );
      }

      if (specialty) {
        whereConditions.push(
          sql`${specialty} = ANY(${photographerProfiles.specialties})`
        );
      }

      if (location) {
        whereConditions.push(
          sql`${photographerProfiles.location} ILIKE ${'%' + location + '%'}`
        );
      }

      const whereClause = whereConditions.length > 0 
        ? and(...whereConditions)
        : sql`true`;

      const profiles = await db
        .select()
        .from(photographerProfiles)
        .where(whereClause)
        .orderBy(
          desc(photographerProfiles.isVerified),
          desc(photographerProfiles.avgRating),
          desc(photographerProfiles.totalSales),
          desc(photographerProfiles.completionPercentage)
        )
        .limit(limit);

      return profiles;
    } catch (error) {
      console.error("Error searching photographer profiles:", error);
      return [];
    }
  }

  /**
   * Get featured photographers
   */
  async getFeaturedPhotographers(limit: number = 12): Promise<PhotographerProfile[]> {
    try {
      const featured = await db
        .select()
        .from(photographerProfiles)
        .where(
          and(
            eq(photographerProfiles.isAvailableForBooking, true),
            sql`${photographerProfiles.completionPercentage} >= 70`
          )
        )
        .orderBy(
          desc(photographerProfiles.isVerified),
          desc(photographerProfiles.avgRating),
          desc(photographerProfiles.totalSales)
        )
        .limit(limit);

      return featured;
    } catch (error) {
      console.error("Error getting featured photographers:", error);
      return [];
    }
  }

  /**
   * Increment profile view count
   */
  async incrementProfileView(userId: number): Promise<void> {
    try {
      await db
        .update(photographerProfiles)
        .set({
          profileViews: sql`${photographerProfiles.profileViews} + 1`
        })
        .where(eq(photographerProfiles.userId, userId));
    } catch (error) {
      console.error("Error incrementing profile view:", error);
    }
  }

  /**
   * Update photographer verification status
   */
  async updateVerificationStatus(userId: number, isVerified: boolean, badges: string[] = []): Promise<boolean> {
    try {
      await db
        .update(photographerProfiles)
        .set({
          isVerified,
          verificationBadges: badges,
          updatedAt: new Date()
        })
        .where(eq(photographerProfiles.userId, userId));

      // Send notification about verification status
      await jobProcessor.addJob("notification_send", {
        userId,
        type: "verification_update",
        title: isVerified ? "Profile Verified!" : "Verification Removed",
        message: isVerified 
          ? "Congratulations! Your photographer profile has been verified."
          : "Your profile verification has been removed. Please contact support for details."
      });

      return true;
    } catch (error) {
      console.error("Error updating verification status:", error);
      return false;
    }
  }

  /**
   * Get profiles needing completion
   */
  async getIncompleteProfiles(limit: number = 50): Promise<PhotographerProfile[]> {
    try {
      const incomplete = await db
        .select()
        .from(photographerProfiles)
        .where(sql`${photographerProfiles.completionPercentage} < 80`)
        .orderBy(desc(photographerProfiles.createdAt))
        .limit(limit);

      return incomplete;
    } catch (error) {
      console.error("Error getting incomplete profiles:", error);
      return [];
    }
  }

  /**
   * Send profile completion reminders
   */
  async sendCompletionReminders(): Promise<number> {
    try {
      const incompleteProfiles = await this.getIncompleteProfiles(100);
      let sentCount = 0;

      for (const profile of incompleteProfiles) {
        // Check if reminder was sent recently (within 7 days)
        const recentReminder = await db.query.notifications.findFirst({
          where: and(
            eq(notifications.userId, profile.userId),
            eq(notifications.type, "profile_completion_reminder"),
            sql`${notifications.createdAt} > NOW() - INTERVAL '7 days'`
          )
        });

        if (!recentReminder) {
          await jobProcessor.addJob("notification_send", {
            userId: profile.userId,
            type: "profile_completion_reminder",
            title: "Complete Your Photographer Profile",
            message: `Your profile is ${profile.completionPercentage}% complete. Add more details to attract more clients!`
          });
          sentCount++;
        }
      }

      console.log(`Sent ${sentCount} profile completion reminders`);
      return sentCount;
    } catch (error) {
      console.error("Error sending completion reminders:", error);
      return 0;
    }
  }
}

export const photographerProfileService = new PhotographerProfileService();