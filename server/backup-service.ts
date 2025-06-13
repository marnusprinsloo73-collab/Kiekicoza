import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import * as chokidar from 'chokidar';
import { storage } from './storage.js';

export interface BackupResult {
  success: boolean;
  originalPath: string;
  backupPath: string;
  checksum: string;
  error?: string;
}

export class ImageBackupService {
  private watcher: chokidar.FSWatcher | null = null;
  private backupDir = './uploads/backup';
  private dailyBackupDir = './uploads/daily-backup';

  constructor() {
    this.initializeDirectories();
    this.setupFileWatcher();
  }

  private async initializeDirectories() {
    try {
      await fs.mkdir('./uploads', { recursive: true });
      await fs.mkdir(this.backupDir, { recursive: true });
      await fs.mkdir(this.dailyBackupDir, { recursive: true });
      console.log('Backup directories initialized');
    } catch (error) {
      console.error('Failed to initialize backup directories:', error);
    }
  }

  private setupFileWatcher() {
    this.watcher = chokidar.watch('./uploads', {
      ignored: [/backup/, /node_modules/, /\.git/],
      persistent: true,
      ignoreInitial: true
    });

    this.watcher.on('add', this.handleNewFile.bind(this));
    this.watcher.on('unlink', this.handleDeletedFile.bind(this));
    
    console.log('File system watcher initialized');
  }

  private async handleNewFile(filePath: string) {
    try {
      // Skip if this is already a backup file
      if (filePath.includes('backup')) return;
      
      console.log(`New file detected: ${filePath}`);
      const result = await this.createImmediateBackup(filePath);
      
      if (result.success) {
        await this.logBackup(filePath, result);
        console.log(`Backup created successfully: ${result.backupPath}`);
      } else {
        console.error(`Backup failed for ${filePath}:`, result.error);
      }
    } catch (error) {
      console.error(`Error handling new file ${filePath}:`, error);
    }
  }

  private async handleDeletedFile(filePath: string) {
    console.log(`File deleted: ${filePath}`);
    // Log deletion for audit purposes
    await this.logDeletion(filePath);
  }

  async createImmediateBackup(originalPath: string): Promise<BackupResult> {
    try {
      const relativePath = path.relative('./uploads', originalPath);
      const backupPath = path.join(this.backupDir, relativePath);
      
      // Ensure backup directory structure exists
      await fs.mkdir(path.dirname(backupPath), { recursive: true });
      
      // Copy file to backup location
      await fs.copyFile(originalPath, backupPath);
      
      // Calculate checksums for verification
      const originalChecksum = await this.calculateChecksum(originalPath);
      const backupChecksum = await this.calculateChecksum(backupPath);
      
      if (originalChecksum !== backupChecksum) {
        throw new Error('Backup verification failed - checksums do not match');
      }

      return {
        success: true,
        originalPath,
        backupPath,
        checksum: originalChecksum
      };
    } catch (error) {
      return {
        success: false,
        originalPath,
        backupPath: '',
        checksum: '',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async calculateChecksum(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('sha256');
      const stream = require('fs').createReadStream(filePath);
      
      stream.on('data', (data: Buffer) => hash.update(data));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  }

  private async logBackup(originalPath: string, result: BackupResult) {
    try {
      // Log to file system
      const logEntry = {
        timestamp: new Date().toISOString(),
        originalPath: result.originalPath,
        backupPath: result.backupPath,
        checksum: result.checksum,
        status: 'success'
      };

      const logFile = path.join(this.backupDir, 'backup-log.json');
      let logs: any[] = [];
      
      try {
        const existingLogs = await fs.readFile(logFile, 'utf-8');
        logs = JSON.parse(existingLogs);
      } catch {
        // File doesn't exist yet, start with empty array
      }

      logs.push(logEntry);
      await fs.writeFile(logFile, JSON.stringify(logs, null, 2));
    } catch (error) {
      console.error('Failed to log backup:', error);
    }
  }

  private async logDeletion(filePath: string) {
    try {
      const logEntry = {
        timestamp: new Date().toISOString(),
        deletedPath: filePath,
        status: 'deleted'
      };

      const logFile = path.join(this.backupDir, 'deletion-log.json');
      let logs: any[] = [];
      
      try {
        const existingLogs = await fs.readFile(logFile, 'utf-8');
        logs = JSON.parse(existingLogs);
      } catch {
        // File doesn't exist yet
      }

      logs.push(logEntry);
      await fs.writeFile(logFile, JSON.stringify(logs, null, 2));
    } catch (error) {
      console.error('Failed to log deletion:', error);
    }
  }

  async verifyBackup(originalPath: string): Promise<boolean> {
    try {
      const relativePath = path.relative('./uploads', originalPath);
      const backupPath = path.join(this.backupDir, relativePath);
      
      // Check if backup exists
      try {
        await fs.access(backupPath);
      } catch {
        return false;
      }

      // Verify checksums match
      const originalChecksum = await this.calculateChecksum(originalPath);
      const backupChecksum = await this.calculateChecksum(backupPath);
      
      return originalChecksum === backupChecksum;
    } catch (error) {
      console.error('Backup verification failed:', error);
      return false;
    }
  }

  async recoverFromBackup(originalPath: string): Promise<boolean> {
    try {
      const relativePath = path.relative('./uploads', originalPath);
      const backupPath = path.join(this.backupDir, relativePath);
      
      // Check if backup exists
      try {
        await fs.access(backupPath);
      } catch {
        throw new Error('Backup file not found');
      }

      // Restore from backup
      await fs.copyFile(backupPath, originalPath);
      
      // Verify restoration
      const verified = await this.verifyBackup(originalPath);
      if (!verified) {
        throw new Error('Restoration verification failed');
      }

      console.log(`Successfully recovered ${originalPath} from backup`);
      return true;
    } catch (error) {
      console.error('Recovery failed:', error);
      return false;
    }
  }

  async getBackupStatus() {
    try {
      const logFile = path.join(this.backupDir, 'backup-log.json');
      const logs = JSON.parse(await fs.readFile(logFile, 'utf-8'));
      
      const totalBackups = logs.length;
      const recentBackups = logs.filter((log: any) => {
        const logDate = new Date(log.timestamp);
        const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        return logDate > dayAgo;
      }).length;

      return {
        totalBackups,
        recentBackups,
        lastBackup: logs[logs.length - 1]?.timestamp || null,
        backupDirectory: this.backupDir
      };
    } catch (error) {
      return {
        totalBackups: 0,
        recentBackups: 0,
        lastBackup: null,
        backupDirectory: this.backupDir,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async createDailyBackup(): Promise<boolean> {
    try {
      const date = new Date().toISOString().split('T')[0];
      const dailyBackupPath = path.join(this.dailyBackupDir, date);
      
      await fs.mkdir(dailyBackupPath, { recursive: true });
      
      // Copy all files from uploads to daily backup
      await this.copyDirectory('./uploads', dailyBackupPath, ['backup', 'daily-backup']);
      
      console.log(`Daily backup completed: ${date}`);
      return true;
    } catch (error) {
      console.error('Daily backup failed:', error);
      return false;
    }
  }

  private async copyDirectory(src: string, dest: string, excludeDirs: string[] = []) {
    const entries = await fs.readdir(src, { withFileTypes: true });
    
    await fs.mkdir(dest, { recursive: true });
    
    for (const entry of entries) {
      if (excludeDirs.includes(entry.name)) continue;
      
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      
      if (entry.isDirectory()) {
        await this.copyDirectory(srcPath, destPath, excludeDirs);
      } else {
        await fs.copyFile(srcPath, destPath);
      }
    }
  }

  destroy() {
    if (this.watcher) {
      this.watcher.close();
      console.log('File system watcher stopped');
    }
  }
}

// Singleton instance
export const backupService = new ImageBackupService();

// Schedule daily backups (runs at 2 AM)
if (typeof setInterval !== 'undefined') {
  const scheduleDaily = () => {
    const now = new Date();
    const tomorrow2AM = new Date(now);
    tomorrow2AM.setDate(tomorrow2AM.getDate() + 1);
    tomorrow2AM.setHours(2, 0, 0, 0);
    
    const msUntil2AM = tomorrow2AM.getTime() - now.getTime();
    
    setTimeout(() => {
      backupService.createDailyBackup();
      // Then schedule every 24 hours
      setInterval(() => backupService.createDailyBackup(), 24 * 60 * 60 * 1000);
    }, msUntil2AM);
  };
  
  scheduleDaily();
}