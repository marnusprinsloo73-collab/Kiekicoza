import { storage } from "./storage";
import { createCloudStorageService } from "./cloud-storage";
import { securityService } from "./security-service";
import fs from 'fs';
import path from 'path';

export interface BulkUploadJob {
  id: string;
  files: Array<{
    id: string;
    file: Express.Multer.File;
    metadata: any;
    status: 'pending' | 'processing' | 'completed' | 'failed' | 'security_rejected';
    progress: number;
    error?: string;
    photoId?: number;
    securityResult?: any;
  }>;
  eventId: number;
  folderId?: number;
  userId: number;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'partial';
  totalFiles: number;
  completedFiles: number;
  failedFiles: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface BulkDeleteJob {
  id: string;
  photoIds: number[];
  userId: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  deletedCount: number;
  failedCount: number;
  createdAt: Date;
}

export interface BulkTagJob {
  id: string;
  photoIds: number[];
  tags: string[];
  operation: 'add' | 'remove' | 'replace';
  userId: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  processedCount: number;
  createdAt: Date;
}

export interface BulkMoveJob {
  id: string;
  photoIds: number[];
  targetFolderId: number;
  userId: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  movedCount: number;
  createdAt: Date;
}

export class BulkOperationsService {
  private activeJobs = new Map<string, BulkUploadJob | BulkDeleteJob | BulkTagJob | BulkMoveJob>();
  private cloudStorage = createCloudStorageService();
  private jobHistory = new Map<string, any>();

  // Generate unique job ID
  private generateJobId(): string {
    return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Resume capability - save job state to disk
  private async saveJobState(job: any): Promise<void> {
    const jobsDir = path.join(process.cwd(), 'jobs');
    if (!fs.existsSync(jobsDir)) {
      fs.mkdirSync(jobsDir, { recursive: true });
    }
    
    const jobFile = path.join(jobsDir, `${job.id}.json`);
    fs.writeFileSync(jobFile, JSON.stringify(job, null, 2));
  }

  // Load job state from disk
  private async loadJobState(jobId: string): Promise<any | null> {
    const jobFile = path.join(process.cwd(), 'jobs', `${jobId}.json`);
    if (fs.existsSync(jobFile)) {
      const jobData = fs.readFileSync(jobFile, 'utf-8');
      return JSON.parse(jobData);
    }
    return null;
  }

  // Cleanup completed job files
  private async cleanupJobFile(jobId: string): Promise<void> {
    const jobFile = path.join(process.cwd(), 'jobs', `${jobId}.json`);
    if (fs.existsSync(jobFile)) {
      fs.unlinkSync(jobFile);
    }
  }

  // Bulk upload with resume capability
  async startBulkUpload(
    files: Express.Multer.File[],
    metadata: any,
    userId: number,
    eventId: number,
    folderId?: number
  ): Promise<string> {
    const jobId = this.generateJobId();
    
    const job: BulkUploadJob = {
      id: jobId,
      files: files.map((file, index) => ({
        id: `file_${index}_${Date.now()}`,
        file,
        metadata: { ...metadata, title: file.originalname.replace(/\.[^/.]+$/, "") },
        status: 'pending',
        progress: 0
      })),
      eventId,
      folderId,
      userId,
      status: 'pending',
      totalFiles: files.length,
      completedFiles: 0,
      failedFiles: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.activeJobs.set(jobId, job);
    await this.saveJobState(job);

    // Process files asynchronously
    this.processBulkUpload(jobId).catch(error => {
      console.error(`Bulk upload job ${jobId} failed:`, error);
    });

    return jobId;
  }

  private async processBulkUpload(jobId: string): Promise<void> {
    const job = this.activeJobs.get(jobId) as BulkUploadJob;
    if (!job) return;

    job.status = 'processing';
    job.updatedAt = new Date();
    await this.saveJobState(job);

    for (const fileItem of job.files) {
      if (fileItem.status !== 'pending') continue; // Skip already processed files

      try {
        fileItem.status = 'processing';
        fileItem.progress = 10;
        await this.saveJobState(job);

        // Step 1: Security scan
        const securityResult = await securityService.scanFile(fileItem.file.path, fileItem.file.originalname);
        fileItem.securityResult = securityResult;
        
        if (!securityResult.safe) {
          fileItem.status = 'security_rejected';
          fileItem.error = `Security threats: ${securityResult.threats.join(', ')}`;
          job.failedFiles++;
          continue;
        }

        fileItem.progress = 30;
        await this.saveJobState(job);

        // Step 2: Upload to cloud storage
        const fileBuffer = fs.readFileSync(fileItem.file.path);
        const uploadResult = await this.cloudStorage.uploadFile(
          fileBuffer,
          fileItem.file.originalname,
          {
            generateThumbnail: true,
            thumbnailSize: { width: 400, height: 400 },
            quality: 80,
            folder: `events/${job.eventId}/photos`
          }
        );

        fileItem.progress = 70;
        await this.saveJobState(job);

        // Step 3: Save to database
        const photoData = {
          ...fileItem.metadata,
          eventId: job.eventId,
          folderId: job.folderId,
          url: uploadResult.url,
          thumbnailUrl: uploadResult.thumbnailUrl || uploadResult.url,
          uploaderId: job.userId,
          fileHash: securityResult.fileHash,
          fileSize: uploadResult.size,
          mimeType: uploadResult.mimeType,
          storageKey: uploadResult.key,
          price: fileItem.metadata.price || "10.00"
        };

        const photo = await storage.createPhoto(photoData);
        fileItem.photoId = photo.id;

        // Step 4: Cleanup
        if (fs.existsSync(fileItem.file.path)) {
          fs.unlinkSync(fileItem.file.path);
        }

        fileItem.status = 'completed';
        fileItem.progress = 100;
        job.completedFiles++;

      } catch (error) {
        fileItem.status = 'failed';
        fileItem.error = error instanceof Error ? error.message : String(error);
        job.failedFiles++;

        // Cleanup on error
        if (fs.existsSync(fileItem.file.path)) {
          fs.unlinkSync(fileItem.file.path);
        }
      }

      job.updatedAt = new Date();
      await this.saveJobState(job);
    }

    // Update final job status
    if (job.failedFiles === 0) {
      job.status = 'completed';
    } else if (job.completedFiles > 0) {
      job.status = 'partial';
    } else {
      job.status = 'failed';
    }

    job.updatedAt = new Date();
    await this.saveJobState(job);

    // Move to history and cleanup
    this.jobHistory.set(jobId, { ...job, completedAt: new Date() });
    setTimeout(() => {
      this.activeJobs.delete(jobId);
      this.cleanupJobFile(jobId);
    }, 300000); // Keep for 5 minutes
  }

  // Resume interrupted upload
  async resumeBulkUpload(jobId: string): Promise<boolean> {
    const savedJob = await this.loadJobState(jobId);
    if (!savedJob) return false;

    this.activeJobs.set(jobId, savedJob);
    
    // Continue processing from where it left off
    this.processBulkUpload(jobId).catch(error => {
      console.error(`Resume bulk upload job ${jobId} failed:`, error);
    });

    return true;
  }

  // Bulk delete photos
  async startBulkDelete(photoIds: number[], userId: number): Promise<string> {
    const jobId = this.generateJobId();
    
    const job: BulkDeleteJob = {
      id: jobId,
      photoIds,
      userId,
      status: 'pending',
      deletedCount: 0,
      failedCount: 0,
      createdAt: new Date()
    };

    this.activeJobs.set(jobId, job);
    this.processBulkDelete(jobId);

    return jobId;
  }

  private async processBulkDelete(jobId: string): Promise<void> {
    const job = this.activeJobs.get(jobId) as BulkDeleteJob;
    if (!job) return;

    job.status = 'processing';

    for (const photoId of job.photoIds) {
      try {
        const photo = await storage.getPhoto(photoId);
        if (!photo) {
          job.failedCount++;
          continue;
        }

        // Check ownership
        if (photo.uploaderId !== job.userId) {
          job.failedCount++;
          continue;
        }

        // Delete from cloud storage
        if (photo.storageKey) {
          await this.cloudStorage.deleteFile(photo.storageKey);
        }

        // Delete from database
        await storage.deletePhoto(photoId);
        job.deletedCount++;

      } catch (error) {
        console.error(`Failed to delete photo ${photoId}:`, error);
        job.failedCount++;
      }
    }

    job.status = job.failedCount === 0 ? 'completed' : 'failed';
    this.jobHistory.set(jobId, { ...job, completedAt: new Date() });
    this.activeJobs.delete(jobId);
  }

  // Bulk tag operations
  async startBulkTagOperation(
    photoIds: number[], 
    tags: string[], 
    operation: 'add' | 'remove' | 'replace',
    userId: number
  ): Promise<string> {
    const jobId = this.generateJobId();
    
    const job: BulkTagJob = {
      id: jobId,
      photoIds,
      tags,
      operation,
      userId,
      status: 'pending',
      processedCount: 0,
      createdAt: new Date()
    };

    this.activeJobs.set(jobId, job);
    this.processBulkTagOperation(jobId);

    return jobId;
  }

  private async processBulkTagOperation(jobId: string): Promise<void> {
    const job = this.activeJobs.get(jobId) as BulkTagJob;
    if (!job) return;

    job.status = 'processing';

    for (const photoId of job.photoIds) {
      try {
        const photo = await storage.getPhoto(photoId);
        if (!photo || photo.uploaderId !== job.userId) {
          continue;
        }

        let newTags = photo.tags || [];

        switch (job.operation) {
          case 'add':
            newTags = Array.from(new Set([...newTags, ...job.tags]));
            break;
          case 'remove':
            newTags = newTags.filter(tag => !job.tags.includes(tag));
            break;
          case 'replace':
            newTags = job.tags;
            break;
        }

        await storage.updatePhoto(photoId, { tags: newTags });
        job.processedCount++;

      } catch (error) {
        console.error(`Failed to update tags for photo ${photoId}:`, error);
      }
    }

    job.status = 'completed';
    this.jobHistory.set(jobId, { ...job, completedAt: new Date() });
    this.activeJobs.delete(jobId);
  }

  // Bulk move photos
  async startBulkMove(photoIds: number[], targetFolderId: number, userId: number): Promise<string> {
    const jobId = this.generateJobId();
    
    const job: BulkMoveJob = {
      id: jobId,
      photoIds,
      targetFolderId,
      userId,
      status: 'pending',
      movedCount: 0,
      createdAt: new Date()
    };

    this.activeJobs.set(jobId, job);
    this.processBulkMove(jobId);

    return jobId;
  }

  private async processBulkMove(jobId: string): Promise<void> {
    const job = this.activeJobs.get(jobId) as BulkMoveJob;
    if (!job) return;

    job.status = 'processing';

    for (const photoId of job.photoIds) {
      try {
        const photo = await storage.getPhoto(photoId);
        if (!photo || photo.uploaderId !== job.userId) {
          continue;
        }

        await storage.updatePhoto(photoId, { folderId: job.targetFolderId });
        job.movedCount++;

      } catch (error) {
        console.error(`Failed to move photo ${photoId}:`, error);
      }
    }

    job.status = 'completed';
    this.jobHistory.set(jobId, { ...job, completedAt: new Date() });
    this.activeJobs.delete(jobId);
  }

  // Get job status
  getJobStatus(jobId: string): any {
    const activeJob = this.activeJobs.get(jobId);
    if (activeJob) return activeJob;

    const historyJob = this.jobHistory.get(jobId);
    if (historyJob) return historyJob;

    return null;
  }

  // Get all active jobs for a user
  getUserJobs(userId: number): Array<BulkUploadJob | BulkDeleteJob | BulkTagJob | BulkMoveJob> {
    const userJobs: Array<BulkUploadJob | BulkDeleteJob | BulkTagJob | BulkMoveJob> = [];
    
    this.activeJobs.forEach((job, jobId) => {
      if (job.userId === userId) {
        userJobs.push(job);
      }
    });

    this.jobHistory.forEach((job, jobId) => {
      if (job.userId === userId && 
          Date.now() - new Date(job.completedAt).getTime() < 3600000) { // Last hour
        userJobs.push(job);
      }
    });

    return userJobs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // Cancel active job
  async cancelJob(jobId: string, userId: number): Promise<boolean> {
    const job = this.activeJobs.get(jobId);
    if (!job || job.userId !== userId) {
      return false;
    }

    // Mark as cancelled and cleanup
    job.status = 'failed';
    this.activeJobs.delete(jobId);
    await this.cleanupJobFile(jobId);

    return true;
  }

  // Retry failed files in upload job
  async retryFailedUploads(jobId: string, userId: number): Promise<boolean> {
    const job = this.jobHistory.get(jobId) as BulkUploadJob;
    if (!job || job.userId !== userId) {
      return false;
    }

    // Reset failed files to pending
    for (const fileItem of job.files) {
      if (fileItem.status === 'failed' || fileItem.status === 'security_rejected') {
        fileItem.status = 'pending';
        fileItem.progress = 0;
        fileItem.error = undefined;
      }
    }

    job.status = 'pending';
    job.failedFiles = 0;
    job.updatedAt = new Date();

    // Move back to active jobs
    this.activeJobs.set(jobId, job);
    this.jobHistory.delete(jobId);

    // Restart processing
    this.processBulkUpload(jobId);

    return true;
  }
}

export const bulkOperationsService = new BulkOperationsService();