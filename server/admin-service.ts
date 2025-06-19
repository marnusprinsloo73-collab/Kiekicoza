import { storage } from './storage';
import { users, events, photos, folders, photoOrders, adminLogs, InsertAdminLog, User } from '../shared/schema';
import bcrypt from 'bcrypt';
import { db } from './db';
import { eq, desc, like, and, or, count, sql } from 'drizzle-orm';

export class AdminService {
  
  // Log admin actions for audit trail
  async logAdminAction(adminUserId: number, action: string, targetType: string, targetId: string, details?: any, req?: any): Promise<void> {
    try {
      const logEntry: InsertAdminLog = {
        adminUserId,
        action,
        targetType,
        targetId,
        details: details ? JSON.stringify(details) : null,
        ipAddress: req?.ip || req?.connection?.remoteAddress || null,
        userAgent: req?.get('User-Agent') || null
      };

      await db.insert(adminLogs).values(logEntry);
      console.log(`Admin action logged: ${action} on ${targetType}:${targetId} by user ${adminUserId}`);
    } catch (error) {
      console.error('Failed to log admin action:', error);
    }
  }

  // User Management
  async getAllUsers(page: number = 1, limit: number = 50, search?: string) {
    try {
      const offset = (page - 1) * limit;
      
      let whereClause;
      if (search) {
        whereClause = or(
          like(users.email, `%${search}%`),
          like(users.firstName, `%${search}%`),
          like(users.lastName, `%${search}%`)
        );
      }

      const userList = await db.select()
        .from(users)
        .where(whereClause)
        .orderBy(desc(users.createdAt))
        .limit(limit)
        .offset(offset);

      const [totalCount] = await db.select({ count: count() })
        .from(users)
        .where(whereClause);

      return {
        users: userList.map(user => ({
          ...user,
          password: undefined // Never expose passwords
        })),
        total: totalCount.count,
        page,
        limit,
        totalPages: Math.ceil(totalCount.count / limit)
      };
    } catch (error) {
      console.error('Failed to get users:', error);
      throw error;
    }
  }

  async blockUser(adminUserId: number, userId: number, reason: string, req?: any): Promise<boolean> {
    try {
      const user = await storage.getUser(userId);
      if (!user) {
        throw new Error('User not found');
      }

      if (user.role === 'admin') {
        throw new Error('Cannot block admin users');
      }

      await db.update(storage.users)
        .set({
          isBlocked: true,
          blockReason: reason,
          blockedAt: new Date(),
          blockedBy: adminUserId
        })
        .where(eq(storage.users.id, userId));

      await this.logAdminAction(adminUserId, 'user_blocked', 'user', userId.toString(), { reason }, req);
      
      return true;
    } catch (error) {
      console.error('Failed to block user:', error);
      throw error;
    }
  }

  async unblockUser(adminUserId: number, userId: number, req?: any): Promise<boolean> {
    try {
      await db.update(storage.users)
        .set({
          isBlocked: false,
          blockReason: null,
          blockedAt: null,
          blockedBy: null
        })
        .where(eq(storage.users.id, userId));

      await this.logAdminAction(adminUserId, 'user_unblocked', 'user', userId.toString(), null, req);
      
      return true;
    } catch (error) {
      console.error('Failed to unblock user:', error);
      throw error;
    }
  }

  async resetUserPassword(adminUserId: number, userId: number, newPassword: string, req?: any): Promise<boolean> {
    try {
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      
      await db.update(storage.users)
        .set({
          password: hashedPassword,
          failedLoginAttempts: 0
        })
        .where(eq(storage.users.id, userId));

      await this.logAdminAction(adminUserId, 'password_reset', 'user', userId.toString(), null, req);
      
      return true;
    } catch (error) {
      console.error('Failed to reset password:', error);
      throw error;
    }
  }

  async updateUserDetails(adminUserId: number, userId: number, updates: Partial<User>, req?: any): Promise<boolean> {
    try {
      // Remove sensitive fields that shouldn't be updated this way
      const sanitizedUpdates = { ...updates };
      delete sanitizedUpdates.password;
      delete sanitizedUpdates.id;
      delete sanitizedUpdates.createdAt;
      
      await db.update(storage.users)
        .set(sanitizedUpdates)
        .where(eq(storage.users.id, userId));

      await this.logAdminAction(adminUserId, 'user_updated', 'user', userId.toString(), updates, req);
      
      return true;
    } catch (error) {
      console.error('Failed to update user:', error);
      throw error;
    }
  }

  async deleteUser(adminUserId: number, userId: number, req?: any): Promise<boolean> {
    try {
      const user = await storage.getUser(userId);
      if (!user) {
        throw new Error('User not found');
      }

      if (user.role === 'admin') {
        throw new Error('Cannot delete admin users');
      }

      // First, delete all user's content
      await this.deleteAllUserContent(adminUserId, userId, req);
      
      // Then delete the user
      await db.delete(storage.users).where(eq(storage.users.id, userId));

      await this.logAdminAction(adminUserId, 'user_deleted', 'user', userId.toString(), { deletedUser: user.email }, req);
      
      return true;
    } catch (error) {
      console.error('Failed to delete user:', error);
      throw error;
    }
  }

  // Content Management
  async getAllEvents(page: number = 1, limit: number = 50, search?: string) {
    try {
      const offset = (page - 1) * limit;
      
      let whereClause;
      if (search) {
        whereClause = or(
          like(storage.events.name, `%${search}%`),
          like(storage.events.description, `%${search}%`),
          like(storage.events.location, `%${search}%`)
        );
      }

      const events = await db.select()
        .from(storage.events)
        .where(whereClause)
        .orderBy(desc(storage.events.createdAt))
        .limit(limit)
        .offset(offset);

      const [totalCount] = await db.select({ count: count() })
        .from(storage.events)
        .where(whereClause);

      return {
        events,
        total: totalCount.count,
        page,
        limit,
        totalPages: Math.ceil(totalCount.count / limit)
      };
    } catch (error) {
      console.error('Failed to get events:', error);
      throw error;
    }
  }

  async deleteEvent(adminUserId: number, eventId: number, req?: any): Promise<boolean> {
    try {
      const event = await storage.getEvent(eventId);
      if (!event) {
        throw new Error('Event not found');
      }

      // Delete all photos in the event
      const eventPhotos = await storage.getEventPhotos(eventId);
      for (const photo of eventPhotos) {
        await storage.deletePhoto(photo.id);
      }

      // Delete all folders in the event
      const eventFolders = await storage.getEventFolders(eventId);
      for (const folder of eventFolders) {
        await storage.deleteFolder(folder.id);
      }

      // Delete the event
      await storage.deleteEvent(eventId);

      await this.logAdminAction(adminUserId, 'event_deleted', 'event', eventId.toString(), { eventName: event.name }, req);
      
      return true;
    } catch (error) {
      console.error('Failed to delete event:', error);
      throw error;
    }
  }

  async deletePhoto(adminUserId: number, photoId: number, req?: any): Promise<boolean> {
    try {
      const photo = await storage.getPhoto(photoId);
      if (!photo) {
        throw new Error('Photo not found');
      }

      await storage.deletePhoto(photoId);

      await this.logAdminAction(adminUserId, 'photo_deleted', 'photo', photoId.toString(), { photoTitle: photo.title }, req);
      
      return true;
    } catch (error) {
      console.error('Failed to delete photo:', error);
      throw error;
    }
  }

  async deleteFolder(adminUserId: number, folderId: number, req?: any): Promise<boolean> {
    try {
      const folder = await storage.getFolder(folderId);
      if (!folder) {
        throw new Error('Folder not found');
      }

      await storage.deleteFolder(folderId);

      await this.logAdminAction(adminUserId, 'folder_deleted', 'folder', folderId.toString(), { folderName: folder.name }, req);
      
      return true;
    } catch (error) {
      console.error('Failed to delete folder:', error);
      throw error;
    }
  }

  // Bulk Operations
  async deleteAllUserContent(adminUserId: number, userId: number, req?: any): Promise<boolean> {
    try {
      // Get all user's events
      const userEvents = await storage.getUserEvents(userId);
      
      for (const event of userEvents) {
        await this.deleteEvent(adminUserId, event.id, req);
      }

      await this.logAdminAction(adminUserId, 'user_content_deleted', 'user', userId.toString(), { eventsDeleted: userEvents.length }, req);
      
      return true;
    } catch (error) {
      console.error('Failed to delete user content:', error);
      throw error;
    }
  }

  // System Analytics
  async getSystemStats() {
    try {
      const [userStats] = await db.select({
        total: count(),
        blocked: sql<number>`count(case when is_blocked = true then 1 end)`,
        admins: sql<number>`count(case when role = 'admin' then 1 end)`,
        photographers: sql<number>`count(case when role = 'photographer' then 1 end)`,
        organizers: sql<number>`count(case when role = 'organizer' then 1 end)`,
        buyers: sql<number>`count(case when role = 'buyer' then 1 end)`
      }).from(storage.users);

      const [eventStats] = await db.select({
        total: count(),
        active: sql<number>`count(case when status = 'active' then 1 end)`,
        archived: sql<number>`count(case when status = 'archived' then 1 end)`,
        upcoming: sql<number>`count(case when status = 'upcoming' then 1 end)`
      }).from(storage.events);

      const [photoStats] = await db.select({
        total: count()
      }).from(storage.photos);

      const [orderStats] = await db.select({
        total: count(),
        completed: sql<number>`count(case when status = 'completed' then 1 end)`,
        pending: sql<number>`count(case when status = 'pending' then 1 end)`,
        failed: sql<number>`count(case when status = 'failed' then 1 end)`
      }).from(storage.photoOrders);

      return {
        users: userStats,
        events: eventStats,
        photos: photoStats,
        orders: orderStats
      };
    } catch (error) {
      console.error('Failed to get system stats:', error);
      throw error;
    }
  }

  // Admin Activity Logs
  async getAdminLogs(page: number = 1, limit: number = 50, adminUserId?: number, action?: string) {
    try {
      const offset = (page - 1) * limit;
      
      let whereClause;
      if (adminUserId && action) {
        whereClause = and(
          eq(adminLogs.adminUserId, adminUserId),
          eq(adminLogs.action, action)
        );
      } else if (adminUserId) {
        whereClause = eq(adminLogs.adminUserId, adminUserId);
      } else if (action) {
        whereClause = eq(adminLogs.action, action);
      }

      const logs = await db.select()
        .from(adminLogs)
        .where(whereClause)
        .orderBy(desc(adminLogs.createdAt))
        .limit(limit)
        .offset(offset);

      const [totalCount] = await db.select({ count: count() })
        .from(adminLogs)
        .where(whereClause);

      return {
        logs,
        total: totalCount.count,
        page,
        limit,
        totalPages: Math.ceil(totalCount.count / limit)
      };
    } catch (error) {
      console.error('Failed to get admin logs:', error);
      throw error;
    }
  }

  // Security Features
  async getSecurityAlerts() {
    try {
      // Get users with multiple failed login attempts
      const suspiciousUsers = await db.select()
        .from(storage.users)
        .where(sql`failed_login_attempts >= 5`)
        .orderBy(desc(storage.users.failedLoginAttempts));

      // Get recently blocked users
      const recentlyBlocked = await db.select()
        .from(storage.users)
        .where(and(
          eq(storage.users.isBlocked, true),
          sql`blocked_at > NOW() - INTERVAL '7 days'`
        ))
        .orderBy(desc(storage.users.blockedAt));

      return {
        suspiciousUsers,
        recentlyBlocked
      };
    } catch (error) {
      console.error('Failed to get security alerts:', error);
      throw error;
    }
  }
}

export const adminService = new AdminService();