import { db } from "./db";
import { schools, schoolPages, users } from "@shared/schema";
import type { InsertSchool, School } from "@shared/schema"; 
import { eq } from "drizzle-orm";

export class SchoolService {
  
  /**
   * Create or get school record for a school user
   */
  async getOrCreateSchoolRecord(userId: number, schoolName?: string): Promise<School | null> {
    try {
      // Check if school record already exists
      let school = await db.query.schools.findFirst({
        where: eq(schools.userId, userId)
      });

      if (!school && schoolName) {
        // Create new school record
        const schoolCode = this.generateSchoolCode(schoolName);
        
        const user = await db.query.users.findFirst({
          where: eq(users.id, userId)
        });

        if (!user) {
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

        const [created] = await db
          .insert(schools)
          .values(newSchool)
          .returning();

        school = created;

        // Create initial school page
        await this.createInitialSchoolPage(school.id);
      }

      return school;
    } catch (error) {
      console.error("Error getting/creating school record:", error);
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
      return await db.query.schools.findMany({
        where: eq(schools.isActive, true),
        orderBy: (schools, { asc }) => [asc(schools.schoolName)]
      });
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
   * Create initial school page
   */
  private async createInitialSchoolPage(schoolId: number): Promise<void> {
    try {
      const school = await db.query.schools.findFirst({
        where: eq(schools.id, schoolId)
      });

      if (!school) return;

      await db.insert(schoolPages).values({
        schoolId,
        heroTitle: `Welcome to ${school.schoolName}`,
        heroSubtitle: "Capturing memories, creating lasting moments",
        aboutTitle: `About ${school.schoolName}`,
        aboutContent: `${school.schoolName} is committed to providing exceptional educational experiences and memorable moments for our students.`,
        showUpcomingEvents: true,
        eventsPerPage: 6
      });
    } catch (error) {
      console.error("Error creating initial school page:", error);
    }
  }
}

export const schoolService = new SchoolService();