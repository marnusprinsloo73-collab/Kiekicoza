import { db } from "./db";
import { schools, schoolPages, users } from "@shared/schema";
import type { InsertSchool, School } from "@shared/schema"; 
import { eq, and } from "drizzle-orm";

export class SchoolService {
  
  /**
   * Create or get school record for a school user
   */
  async getOrCreateSchoolRecord(userId: number, schoolName?: string): Promise<School | null> {
    try {
      console.log('🏫 [SCHOOL-SERVICE] Getting/creating school record:', {
        userId: userId,
        schoolName: schoolName,
        timestamp: new Date().toISOString()
      });
      
      // Check if school record already exists
      let school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      if (school) {
        console.log('🏫 [SCHOOL-SERVICE] School record already exists:', {
          schoolId: school.id,
          schoolName: school.schoolName,
          schoolCode: school.schoolCode,
          timestamp: new Date().toISOString()
        });
      }

      if (!school && schoolName) {
        console.log('🏫 [SCHOOL-SERVICE] Creating new school record:', {
          userId: userId,
          schoolName: schoolName,
          timestamp: new Date().toISOString()
        });
        
        // Create new school record
        const schoolCode = this.generateSchoolCode(schoolName);
        
        console.log('🏫 [SCHOOL-SERVICE] Generated school code:', {
          schoolName: schoolName,
          schoolCode: schoolCode,
          timestamp: new Date().toISOString()
        });
        
        const user = await db.query.users.findFirst({
          where: eq(users.id, userId)
        });

        if (!user) {
          console.error('🏫 [SCHOOL-SERVICE] User not found:', {
            userId: userId,
            timestamp: new Date().toISOString()
          });
          throw new Error("User not found");
        }

        const newSchool: InsertSchool = {
          userId,
          schoolName,
          schoolCode,
          email: user.email,
          isActive: true,
          completionPercentage: 25 // Basic info provided
        };

        console.log('🏫 [SCHOOL-SERVICE] Inserting school record:', {
          schoolData: newSchool,
          timestamp: new Date().toISOString()
        });

        const [created] = await db
          .insert(schools)
          .values(newSchool)
          .returning();

        school = created;
        
        console.log('🏫 [SCHOOL-SERVICE] School record created successfully:', {
          schoolId: school.id,
          schoolName: school.schoolName,
          schoolCode: school.schoolCode,
          completionPercentage: school.completionPercentage,
          timestamp: new Date().toISOString()
        });

        // Create initial school page
        console.log('🏫 [SCHOOL-SERVICE] Creating initial school page:', {
          schoolId: school.id,
          timestamp: new Date().toISOString()
        });
        
        await this.createInitialSchoolPage(school.id);
      }

      return school || null;
    } catch (error) {
      console.error("🏫 [SCHOOL-SERVICE] Error getting/creating school record:", {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined,
        userId: userId,
        schoolName: schoolName,
        timestamp: new Date().toISOString()
      });
      return null;
    }
  }

  /**
   * Update school information
   */
  async updateSchool(userId: number, updates: Partial<School>): Promise<boolean> {
    try {
      await db
        .update(schools)
        .set({
          ...updates,
          updatedAt: new Date()
        })
        .where(eq(schools.userId, userId));

      return true;
    } catch (error) {
      console.error("Error updating school:", error);
      return false;
    }
  }

  /**
   * Get all active schools for dropdown
   */
  async getActiveSchools(): Promise<School[]> {
    try {
      console.log('🏫 [SCHOOL-SERVICE] getActiveSchools called - filtering for active AND public schools');
      const result = await db.query.schools.findMany({
        where: and(eq(schools.isActive, true), eq(schools.isPublic, true)),
        orderBy: (schools, { asc }) => [asc(schools.schoolName)]
      });
      console.log('🏫 [SCHOOL-SERVICE] getActiveSchools result:', {
        totalFound: result.length,
        schools: result.map(s => ({ name: s.schoolName, isActive: s.isActive, isPublic: s.isPublic }))
      });
      return result;
    } catch (error) {
      console.error("Error fetching active schools:", error);
      return [];
    }
  }

  /**
   * Generate URL-friendly school code
   */
  private generateSchoolCode(schoolName: string): string {
    return schoolName
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 50);
  }

  /**
   * Update or create school page
   */
  async updateSchoolPage(schoolId: number, updates: any): Promise<any> {
    try {
      console.log('🔧 [SCHOOL-SERVICE] updateSchoolPage called with:', {
        schoolId,
        updates,
        heroImagesLength: updates.heroImages?.length || 0,
        heroImagesData: updates.heroImages
      });
      
      // Check if page exists
      const existingPage = await db.query.schoolPages.findFirst({
        where: eq(schoolPages.schoolId, schoolId)
      });

      if (existingPage) {
        console.log('🔧 [SCHOOL-SERVICE] Updating existing page:', {
          existingPageId: existingPage.id,
          existingHeroImagesLength: Array.isArray(existingPage.heroImages) ? existingPage.heroImages.length : 0
        });
        
        // Update existing page
        const [updatedPage] = await db
          .update(schoolPages)
          .set({
            ...updates,
            updatedAt: new Date()
          })
          .where(eq(schoolPages.schoolId, schoolId))
          .returning();
          
        console.log('🔧 [SCHOOL-SERVICE] Updated page result:', {
          updatedPageId: updatedPage.id,
          heroImagesLength: Array.isArray(updatedPage.heroImages) ? updatedPage.heroImages.length : 0,
          heroImagesData: updatedPage.heroImages
        });
        
        return updatedPage;
      } else {
        // Create new page
        const [newPage] = await db
          .insert(schoolPages)
          .values({
            schoolId,
            ...updates
          })
          .returning();
        return newPage;
      }
    } catch (error) {
      console.error("Error updating school page:", error);
      throw error;
    }
  }

  /**
   * Create initial school page
   */
  private async createInitialSchoolPage(schoolId: number): Promise<void> {
    try {
      console.log('🏫 [SCHOOL-SERVICE] Creating initial school page:', {
        schoolId: schoolId,
        timestamp: new Date().toISOString()
      });
      
      const school = await db.query.schools.findFirst({
        where: eq(schools.id, schoolId)
      });

      if (!school) {
        console.error('🏫 [SCHOOL-SERVICE] School not found for page creation:', {
          schoolId: schoolId,
          timestamp: new Date().toISOString()
        });
        return;
      }

      const pageData = {
        schoolId,
        heroTitle: `Welcome to ${school.schoolName}`,
        heroSubtitle: "Capturing memories, creating lasting moments",
        aboutTitle: `About ${school.schoolName}`,
        aboutContent: `${school.schoolName} is committed to providing exceptional educational experiences and memorable moments for our students.`,
        showUpcomingEvents: true,
        eventsPerPage: 6
      };
      
      console.log('🏫 [SCHOOL-SERVICE] Inserting school page data:', {
        schoolId: schoolId,
        pageData: pageData,
        timestamp: new Date().toISOString()
      });

      await db.insert(schoolPages).values(pageData);
      
      console.log('🏫 [SCHOOL-SERVICE] Initial school page created successfully:', {
        schoolId: schoolId,
        schoolName: school.schoolName,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error("🏫 [SCHOOL-SERVICE] Error creating initial school page:", {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined,
        schoolId: schoolId,
        timestamp: new Date().toISOString()
      });
    }
  }
}

export const schoolService = new SchoolService();