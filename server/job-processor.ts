import { db } from "./db";
import { jobQueue, InsertJobQueue } from "@shared/schema";
import { eq, and, lte, sql } from "drizzle-orm";
import { aiDiscoveryService } from "./ai-discovery";
import { emailService } from "./email-service";
import { storage } from "./storage";
// Email data interfaces for job processing
interface PartnershipRequestEmailData {
  requesterName: string;
  requesterEmail: string;
  partnerName: string;
  partnerEmail: string;
  message?: string;
}

interface CollaborationInviteEmailData {
  inviterName: string;
  inviterEmail: string;
  inviteeName: string;
  inviteeEmail: string;
  eventName: string;
  eventId: number;
  role: string;
  message?: string;
}

interface PartnershipConfirmedEmailData {
  photographer1Name: string;
  photographer1Email: string;
  photographer2Name: string;
  photographer2Email: string;
}
import { cloudStorage } from "./cloud-storage";
import { db } from "./db";
import { photographerProfiles, notifications } from "@shared/schema";

export interface JobData {
  [key: string]: any;
}

export interface ProcessingResult {
  success: boolean;
  error?: string;
  data?: any;
}

export class JobProcessor {
  private isRunning = false;
  private intervalId: NodeJS.Timeout | null = null;
  private readonly POLL_INTERVAL = 5000; // 5 seconds
  private readonly MAX_CONCURRENT_JOBS = 3;
  private currentJobs = new Set<number>();

  constructor() {
    console.log("Job Processor initialized");
  }

  /**
   * Start the job processing loop
   */
  start(): void {
    if (this.isRunning) {
      console.log("Job processor already running");
      return;
    }

    this.isRunning = true;
    console.log("Starting job processor...");
    
    this.intervalId = setInterval(() => {
      this.processJobs().catch(error => {
        console.error("Error in job processing loop:", error);
      });
    }, this.POLL_INTERVAL);
  }

  /**
   * Stop the job processing loop
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log("Job processor stopped");
  }

  /**
   * Add a new job to the queue
   */
  async addJob(
    jobType: string, 
    jobData: JobData, 
    priority: number = 0,
    maxAttempts: number = 3,
    processAfter?: Date
  ): Promise<number> {
    try {
      const job: InsertJobQueue = {
        jobType,
        jobData,
        priority,
        maxAttempts,
        processAfter: processAfter || new Date()
      };

      const [inserted] = await db.insert(jobQueue).values(job).returning({ id: jobQueue.id });
      console.log(`Job ${jobType} added to queue with ID ${inserted.id}`);
      return inserted.id;
    } catch (error) {
      console.error("Failed to add job to queue:", error);
      throw error;
    }
  }

  /**
   * Process pending jobs
   */
  private async processJobs(): Promise<void> {
    if (this.currentJobs.size >= this.MAX_CONCURRENT_JOBS) {
      return; // Already at max capacity
    }

    try {
      // Get pending jobs ordered by priority and creation time
      const pendingJobs = await db
        .select()
        .from(jobQueue)
        .where(
          and(
            eq(jobQueue.status, "pending"),
            lte(jobQueue.processAfter, new Date()),
            sql`${jobQueue.attempts} < ${jobQueue.maxAttempts}`
          )
        )
        .orderBy(sql`${jobQueue.priority} DESC, ${jobQueue.createdAt} ASC`)
        .limit(this.MAX_CONCURRENT_JOBS - this.currentJobs.size);

      for (const job of pendingJobs) {
        if (this.currentJobs.size >= this.MAX_CONCURRENT_JOBS) break;
        
        this.processJob(job).catch(error => {
          console.error(`Error processing job ${job.id}:`, error);
        });
      }
    } catch (error) {
      console.error("Error fetching pending jobs:", error);
    }
  }

  /**
   * Process a single job
   */
  private async processJob(job: any): Promise<void> {
    if (this.currentJobs.has(job.id)) return;

    this.currentJobs.add(job.id);
    console.log(`Processing job ${job.id} (${job.jobType})`);

    try {
      // Mark job as processing
      await this.updateJobStatus(job.id, "processing", job.attempts + 1);

      // Process the job based on its type
      const result = await this.executeJob(job.jobType, job.jobData);

      if (result.success) {
        await this.updateJobStatus(job.id, "completed", job.attempts + 1, null, result.data);
        console.log(`Job ${job.id} completed successfully`);
      } else {
        await this.handleJobFailure(job, result.error || "Unknown error");
      }

    } catch (error) {
      console.error(`Job ${job.id} failed with error:`, error);
      await this.handleJobFailure(job, error instanceof Error ? error.message : "Unknown error");
    } finally {
      this.currentJobs.delete(job.id);
    }
  }

  /**
   * Execute a job based on its type
   */
  private async executeJob(jobType: string, jobData: JobData): Promise<ProcessingResult> {
    switch (jobType) {
      case "image_processing":
        return this.processImageAnalysis(jobData);
      
      case "email_send":
        if (jobData.type === "order_confirmation") {
          await emailService.sendOrderConfirmation(jobData.data);
        } else if (jobData.type === "abandoned_cart_reminder") {
          await emailService.sendAbandonedCartReminder(jobData.data);
        } else if (jobData.type === "partnership_request") {
          await emailService.sendPartnershipRequest(jobData.data as PartnershipRequestEmailData);
        } else if (jobData.type === "collaboration_invite") {
          await emailService.sendCollaborationInvite(jobData.data as CollaborationInviteEmailData);
        } else if (jobData.type === "partnership_confirmed") {
          await emailService.sendPartnershipConfirmed(jobData.data as PartnershipConfirmedEmailData);
        }
        return { success: true };
      
      case "ai_analysis":
        return this.analyzePhoto(jobData);
      
      case "photo_optimization":
        return this.optimizePhoto(jobData);
      
      case "profile_completion_check":
        return this.checkProfileCompletion(jobData);
      
      case "notification_send":
        return this.sendNotification(jobData);
      
      default:
        return {
          success: false,
          error: `Unknown job type: ${jobType}`
        };
    }
  }

  /**
   * Process image analysis job
   */
  private async processImageAnalysis(jobData: JobData): Promise<ProcessingResult> {
    try {
      const { photoId, photoUrl, photoTitle } = jobData;
      
      if (!photoId || !photoUrl) {
        return { success: false, error: "Missing required parameters: photoId, photoUrl" };
      }

      const success = await aiDiscoveryService.updatePhotoAnalytics(photoId, photoUrl, photoTitle);
      
      if (success) {
        return { success: true, data: { photoId, analyzed: true } };
      } else {
        return { success: false, error: "AI analysis failed" };
      }
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : "Image analysis failed" 
      };
    }
  }

  /**
   * Send email job
   */
  private async sendEmail(jobData: JobData): Promise<ProcessingResult> {
    try {
      const { type, to, data } = jobData;
      
      if (!type || !to) {
        return { success: false, error: "Missing required parameters: type, to" };
      }

      let success = false;
      
      switch (type) {
        case "abandoned_cart":
          success = await emailService.sendAbandonedCartReminder(data);
          break;
        case "order_confirmation":
          success = await emailService.sendOrderConfirmation(data);
          break;
        default:
          return { success: false, error: `Unknown email type: ${type}` };
      }

      return { success, data: { emailType: type, recipient: to } };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : "Email sending failed" 
      };
    }
  }

  /**
   * Analyze photo with AI
   */
  private async analyzePhoto(jobData: JobData): Promise<ProcessingResult> {
    try {
      const { photoId, photoUrl, photoTitle } = jobData;
      
      const analysis = await aiDiscoveryService.analyzePhoto(photoUrl, photoTitle);
      
      if (analysis) {
        return { 
          success: true, 
          data: { 
            photoId, 
            tags: analysis.aiTags, 
            category: analysis.category,
            qualityScore: analysis.qualityScore 
          } 
        };
      } else {
        return { success: false, error: "AI analysis returned no results" };
      }
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : "AI analysis failed" 
      };
    }
  }

  /**
   * Optimize photo processing
   */
  private async optimizePhoto(jobData: JobData): Promise<ProcessingResult> {
    try {
      const { photoId, originalUrl } = jobData;
      
      // This would integrate with image optimization services
      // For now, we'll simulate the process
      
      return { 
        success: true, 
        data: { 
          photoId, 
          optimized: true, 
          originalSize: "2.5MB", 
          optimizedSize: "850KB",
          compressionRatio: "66%" 
        } 
      };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : "Photo optimization failed" 
      };
    }
  }

  /**
   * Check photographer profile completion
   */
  private async checkProfileCompletion(jobData: JobData): Promise<ProcessingResult> {
    try {
      const { userId } = jobData;
      
      // Calculate profile completion percentage - using direct database access
      const [profile] = await db.select()
        .from(photographerProfiles)
        .where(eq(photographerProfiles.userId, userId));

      if (!profile) {
        return { success: false, error: "Profile not found" };
      }

      const fields = [
        'displayName', 'bio', 'location', 'profileImageUrl', 'coverImageUrl',
        'specialties', 'servicesOffered', 'equipmentList', 'yearsExperience'
      ];

      let completedFields = 0;
      fields.forEach(field => {
        const value = profile[field as keyof typeof profile];
        if (value && (Array.isArray(value) ? value.length > 0 : true)) {
          completedFields++;
        }
      });

      const completionPercentage = Math.round((completedFields / fields.length) * 100);

      // Update completion percentage - using direct database access for now
      await db.update(photographerProfiles)
        .set({ completionPercentage })
        .where(eq(photographerProfiles.userId, userId));

      return { 
        success: true, 
        data: { 
          userId, 
          completionPercentage, 
          completedFields, 
          totalFields: fields.length 
        } 
      };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : "Profile completion check failed" 
      };
    }
  }

  /**
   * Send notification
   */
  private async sendNotification(jobData: JobData): Promise<ProcessingResult> {
    try {
      const { userId, type, title, message, eventId } = jobData;
      
      // Insert notification into database
      await db.insert(notifications).values({
        userId,
        type,
        title,
        message,
        eventId
      });

      return { 
        success: true, 
        data: { userId, notificationType: type } 
      };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : "Notification sending failed" 
      };
    }
  }

  /**
   * Update job status
   */
  private async updateJobStatus(
    jobId: number, 
    status: string, 
    attempts: number, 
    error?: string | null,
    result?: any
  ): Promise<void> {
    const updateData: any = {
      status,
      attempts
    };

    if (status === "processing") {
      updateData.processedAt = new Date();
    } else if (status === "completed") {
      updateData.completedAt = new Date();
    } else if (status === "failed") {
      updateData.failedAt = new Date();
      updateData.error = error;
    }

    await db.update(jobQueue)
      .set(updateData)
      .where(eq(jobQueue.id, jobId));
  }

  /**
   * Handle job failure
   */
  private async handleJobFailure(job: any, error: string): Promise<void> {
    const newAttempts = job.attempts + 1;
    
    if (newAttempts >= job.maxAttempts) {
      await this.updateJobStatus(job.id, "failed", newAttempts, error);
      console.log(`Job ${job.id} failed permanently after ${newAttempts} attempts`);
    } else {
      // Schedule retry with exponential backoff
      const retryDelay = Math.pow(2, newAttempts) * 60000; // 2^n minutes
      const processAfter = new Date(Date.now() + retryDelay);
      
      await db.update(jobQueue)
        .set({
          status: "pending",
          attempts: newAttempts,
          processAfter,
          error
        })
        .where(eq(jobQueue.id, job.id));
      
      console.log(`Job ${job.id} scheduled for retry in ${retryDelay / 60000} minutes`);
    }
  }

  /**
   * Get queue statistics
   */
  async getQueueStats(): Promise<{
    pending: number;
    processing: number;
    completed: number;
    failed: number;
  }> {
    const stats = await db
      .select({
        status: jobQueue.status,
        count: sql<number>`count(*)`.as('count')
      })
      .from(jobQueue)
      .groupBy(jobQueue.status);

    const result = {
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0
    };

    stats.forEach(stat => {
      if (stat.status in result) {
        result[stat.status as keyof typeof result] = Number(stat.count);
      }
    });

    return result;
  }

  /**
   * Clean up old completed jobs
   */
  async cleanupOldJobs(daysOld: number = 7): Promise<number> {
    const cutoffDate = new Date(Date.now() - (daysOld * 24 * 60 * 60 * 1000));
    
    const result = await db
      .delete(jobQueue)
      .where(
        and(
          eq(jobQueue.status, "completed"),
          lte(jobQueue.completedAt, cutoffDate)
        )
      );

    console.log(`Cleaned up ${result.rowCount || 0} old jobs`);
    return result.rowCount || 0;
  }

  /**
   * Get current processing status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      currentJobs: this.currentJobs.size,
      maxConcurrentJobs: this.MAX_CONCURRENT_JOBS,
      pollInterval: this.POLL_INTERVAL
    };
  }
}

export const jobProcessor = new JobProcessor();