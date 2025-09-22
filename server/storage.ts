import { 
  users, events, folders, photos, orders, carts, downloads, notifications, collaboratorInvites,
  photoOrders, photoDownloads, abandonedCarts, adminLogs, eventCollaborators, passwordResetTokens,
  eventSubscriptions, jobQueue, schools, schoolAdmins, schoolPages, photoAnalytics,
  type User, type InsertUser,
  type Event, type InsertEvent,
  type Folder, type InsertFolder,
  type Photo, type InsertPhoto,
  type Order, type InsertOrder,
  type PhotoOrder, type InsertPhotoOrder,
  type Cart, type InsertCart,
  type Download, type InsertDownload,
  type PhotoDownload, type InsertPhotoDownload,
  type Notification, type InsertNotification,
  type CollaboratorInvite, type InsertCollaboratorInvite,
  type AbandonedCart, type InsertAbandonedCart,
  type AdminLog, type InsertAdminLog,
  type PasswordResetToken, type InsertPasswordResetToken,
  type EventSubscription, type InsertEventSubscription,
  type School, type InsertSchool,
  type SchoolAdmin, type InsertSchoolAdmin,
  type SchoolPage, type InsertSchoolPage
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, like, desc, isNull, isNotNull, count, sql, gt, lt, gte, inArray } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<User>): Promise<User | undefined>;
  
  // Password reset operations
  createPasswordResetToken(token: InsertPasswordResetToken): Promise<PasswordResetToken>;
  getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined>;
  markPasswordResetTokenAsUsed(token: string): Promise<boolean>;
  cleanupExpiredPasswordResetTokens(): Promise<number>;
  
  // Event operations
  getEvent(id: number): Promise<Event | undefined>;
  getEvents(isPublic?: boolean): Promise<Event[]>;
  getUserEvents(userId: number): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;
  updateEvent(id: number, event: Partial<Event>): Promise<Event | undefined>;
  deleteEvent(id: number): Promise<boolean>;
  
  // Folder operations
  getFolder(id: number): Promise<Folder | undefined>;
  getEventFolders(eventId: number, includeArchived?: boolean): Promise<Folder[]>;
  getFolderChildren(folderId: number): Promise<Folder[]>;
  getFoldersByType(eventId: number, type: 'folder' | 'gallery', parentFolderId?: number): Promise<Folder[]>;
  getFolderPath(folderId: number): Promise<Folder[]>;
  getFolderStats(folderId: number): Promise<{ photoCount: number; childCount: number; lastModified: Date | null }>;
  createFolder(folder: InsertFolder): Promise<Folder>;
  updateFolder(id: number, folder: Partial<Folder>): Promise<Folder | undefined>;
  moveFolder(folderId: number, newParentId: number | null): Promise<Folder | undefined>;
  duplicateFolder(folderId: number, newEventId?: number, newParentId?: number): Promise<Folder>;
  archiveFolder(id: number): Promise<boolean>;
  deleteFolder(id: number): Promise<boolean>;
  searchFolders(eventId: number, query: string): Promise<Folder[]>;
  bulkCreateFolders(folders: InsertFolder[]): Promise<Folder[]>;
  validateFolderStructure(folderId: number, newParentId: number | null): Promise<boolean>;
  
  // Photo operations
  getPhoto(id: number): Promise<Photo | undefined>;
  getPhotosByIds(ids: number[]): Promise<Photo[]>;
  getEventPhotos(eventId: number, folderId?: number): Promise<Photo[]>;
  getEventPhotoCount(eventId: number): Promise<number>;
  getFolderPhotos(folderId: number): Promise<Photo[]>;
  getUserPhotos(userId: number): Promise<Photo[]>;
  createPhoto(photo: InsertPhoto): Promise<Photo>;
  updatePhoto(id: number, photo: Partial<Photo>): Promise<Photo | undefined>;
  deletePhoto(id: number): Promise<boolean>;
  searchPhotos(query: string): Promise<Photo[]>;
  getPhotosByValidationStatus(status: string): Promise<Photo[]>;
  
  // Price management operations
  updatePhotoPrice(id: number, price: string): Promise<Photo | undefined>;
  bulkUpdateEventPrices(eventId: number, price: string): Promise<number>;
  bulkUpdateFolderPrices(folderId: number, price: string): Promise<number>;
  bulkUpdatePhotoPrices(photoIds: number[], price: string): Promise<number>;
  getEventPricingSummary(eventId: number): Promise<{ minPrice: string; maxPrice: string; avgPrice: string; totalPhotos: number }>;
  getFolderPricingSummary(folderId: number): Promise<{ minPrice: string; maxPrice: string; avgPrice: string; totalPhotos: number }>;
  
  // Order operations
  getOrder(id: string): Promise<PhotoOrder | undefined>;
  getUserOrders(email: string): Promise<PhotoOrder[]>;
  createOrder(order: InsertPhotoOrder): Promise<PhotoOrder>;
  updateOrder(id: string, order: Partial<PhotoOrder>): Promise<PhotoOrder | undefined>;
  updateOrderStatus(id: string, status: string, paymentId?: string): Promise<PhotoOrder | undefined>;
  
  // Cart operations
  getCart(sessionId: string): Promise<Cart | undefined>;
  createCart(cart: InsertCart): Promise<Cart>;
  updateCart(sessionId: string, cart: Partial<Cart>): Promise<Cart | undefined>;
  addToCart(sessionId: string, photoId: number): Promise<Cart>;
  removeFromCart(sessionId: string, photoId: number): Promise<Cart>;
  clearCart(sessionId: string): Promise<boolean>;
  
  // Download operations
  getDownload(orderId: string, photoId: number): Promise<PhotoDownload | undefined>;
  getOrderDownloads(orderId: string): Promise<PhotoDownload[]>;
  createDownload(download: InsertPhotoDownload): Promise<PhotoDownload>;
  updateDownload(id: number, download: Partial<PhotoDownload>): Promise<PhotoDownload | undefined>;
  incrementDownloadCount(id: number): Promise<PhotoDownload | undefined>;
  validateDownload(downloadUrl: string): Promise<PhotoDownload | undefined>;
  
  // Notification operations
  getNotifications(userId: number): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationRead(id: number): Promise<Notification | undefined>;
  markAllNotificationsRead(userId: number): Promise<boolean>;
  
  // Collaborator invite operations
  createCollaboratorInvite(invite: InsertCollaboratorInvite): Promise<CollaboratorInvite>;
  getCollaboratorInvite(token: string): Promise<CollaboratorInvite | undefined>;
  getEventCollaboratorInvites(eventId: number): Promise<CollaboratorInvite[]>;
  getUserPendingInvites(email: string): Promise<CollaboratorInvite[]>;
  respondToCollaboratorInvite(token: string, status: 'accepted' | 'declined', userId?: number): Promise<CollaboratorInvite | undefined>;
  getEventCollaborators(eventId: number): Promise<User[]>;
  
  // Abandoned cart operations
  createAbandonedCart(cart: any): Promise<any>;
  getAbandonedCartBySession(sessionId: string): Promise<any>;
  getAbandonedCartByRecoveryToken(token: string): Promise<any>;
  updateAbandonedCart(id: number, updates: any): Promise<any>;
  getAbandonedCartsForReminders(): Promise<any[]>;
  getAbandonedCartStats(): Promise<{ totalAbandoned: number; converted: number; conversionRate: number; remindersSent: number }>;
  
  // Event subscription operations
  createEventSubscription(subscription: InsertEventSubscription): Promise<EventSubscription>;
  getEventSubscription(eventId: number, email: string): Promise<EventSubscription | undefined>;
  getEventSubscriptions(eventId: number): Promise<EventSubscription[]>;
  updateEventSubscriptionLastNotification(subscriptionId: number, timestamp: Date): Promise<void>;
  getEventPhotosInDateRange(eventId: number, startDate: Date, endDate: Date): Promise<Photo[]>;
  getUserSubscriptions(userId: number): Promise<EventSubscription[]>;
  unsubscribeFromEvent(token: string): Promise<boolean>;
  updateSubscriptionStatus(id: number, isActive: boolean): Promise<EventSubscription | undefined>;
  
  // Job queue operations
  createJobQueueItem(jobData: any): Promise<any>;
  
  // School operations
  getSchool(id: number): Promise<School | undefined>;
  getSchoolByUserId(userId: number): Promise<School | undefined>;
  getSchoolByCode(schoolCode: string): Promise<School | undefined>;
  getAllSchools(): Promise<School[]>;
  createSchool(school: InsertSchool): Promise<School>;
  updateSchool(id: number, school: Partial<School>): Promise<School | undefined>;
  
  // School admin operations
  getSchoolAdmins(schoolId: number): Promise<SchoolAdmin[]>;
  isSchoolAdmin(userId: number, schoolId: number): Promise<boolean>;
  addSchoolAdmin(admin: InsertSchoolAdmin): Promise<SchoolAdmin>;
  removeSchoolAdmin(schoolId: number, userId: number): Promise<boolean>;
  getAdminSchools(userId: number): Promise<School[]>;
  
  // School page operations
  getSchoolPage(schoolId: number): Promise<SchoolPage | undefined>;
  createSchoolPage(page: InsertSchoolPage): Promise<SchoolPage>;
  updateSchoolPage(schoolId: number, page: Partial<SchoolPage>): Promise<SchoolPage | undefined>;
}

export class DatabaseStorage implements IStorage {
  async seedData() {
    // Check if data already exists
    const existingUsers = await db.select().from(users).limit(1);
    if (existingUsers.length > 0) return;

    // Create sample photographer user
    const [photographer] = await db.insert(users).values({
      email: "photographer@kieki.com",
      password: "password123",
      role: "photographer",
      firstName: "John",
      lastName: "Smith",
    }).returning();

    // No sample data created - users will create authentic events and photos
  }

  // User operations
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUser(id: number, user: Partial<User>): Promise<User | undefined> {
    const [updatedUser] = await db
      .update(users)
      .set(user)
      .where(eq(users.id, id))
      .returning();
    return updatedUser;
  }

  // Password reset operations
  async createPasswordResetToken(token: InsertPasswordResetToken): Promise<PasswordResetToken> {
    const [resetToken] = await db
      .insert(passwordResetTokens)
      .values(token)
      .returning();
    return resetToken;
  }

  async getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined> {
    const [resetToken] = await db
      .select()
      .from(passwordResetTokens)
      .where(and(
        eq(passwordResetTokens.token, token),
        gt(passwordResetTokens.expiresAt, new Date()),
        isNull(passwordResetTokens.usedAt)
      ));
    return resetToken;
  }

  async markPasswordResetTokenAsUsed(token: string): Promise<boolean> {
    const [updatedToken] = await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.token, token))
      .returning();
    return !!updatedToken;
  }

  async cleanupExpiredPasswordResetTokens(): Promise<number> {
    const deleted = await db
      .delete(passwordResetTokens)
      .where(or(
        lt(passwordResetTokens.expiresAt, new Date()),
        isNotNull(passwordResetTokens.usedAt)
      ))
      .returning();
    return deleted.length;
  }

  // Event operations
  async getEvent(id: number): Promise<Event | undefined> {
    const [event] = await db.select().from(events).where(eq(events.id, id));
    return event || undefined;
  }

  async getEvents(isPublic?: boolean): Promise<Event[]> {
    if (isPublic !== undefined) {
      return await db.select().from(events).where(eq(events.isPublic, isPublic));
    }
    return await db.select().from(events);
  }

  async getUserEvents(userId: number): Promise<Event[]> {
    return await db.select().from(events).where(eq(events.organizerId, userId));
  }

  async getEventsBySchoolAffiliation(schoolCode: string): Promise<Event[]> {
    return await db.select().from(events)
      .where(eq(events.schoolAffiliation, schoolCode))
      .orderBy(desc(events.createdAt));
  }

  async getSchoolAnalytics(schoolCode: string): Promise<any> {
    const now = new Date();
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    
    // Get total events for this school
    const totalEvents = await db.select({ count: count() })
      .from(events)
      .where(eq(events.schoolAffiliation, schoolCode));
    
    // Get events this month
    const eventsThisMonth = await db.select({ count: count() })
      .from(events)
      .where(and(
        eq(events.schoolAffiliation, schoolCode),
        gte(events.createdAt, thisMonth)
      ));
    
    // Get events last month for growth calculation
    const eventsLastMonth = await db.select({ count: count() })
      .from(events)
      .where(and(
        eq(events.schoolAffiliation, schoolCode),
        gte(events.createdAt, lastMonth),
        lt(events.createdAt, thisMonth)
      ));

    // Get total photos for school events
    const totalPhotos = await db.select({ count: count() })
      .from(photos)
      .innerJoin(folders, eq(photos.folderId, folders.id))
      .innerJoin(events, eq(folders.eventId, events.id))
      .where(eq(events.schoolAffiliation, schoolCode));

    // Get photos this month
    const photosThisMonth = await db.select({ count: count() })
      .from(photos)
      .innerJoin(folders, eq(photos.folderId, folders.id))
      .innerJoin(events, eq(folders.eventId, events.id))
      .where(and(
        eq(events.schoolAffiliation, schoolCode),
        gte(photos.createdAt, thisMonth)
      ));

    // Get photos last month
    const photosLastMonth = await db.select({ count: count() })
      .from(photos)
      .innerJoin(folders, eq(photos.folderId, folders.id))
      .innerJoin(events, eq(folders.eventId, events.id))
      .where(and(
        eq(events.schoolAffiliation, schoolCode),
        gte(photos.createdAt, lastMonth),
        lt(photos.createdAt, thisMonth)
      ));

    // Get top events with photo counts
    const topEvents = await db.select({
      id: events.id,
      name: events.name,
      photoCount: count(photos.id)
    })
      .from(events)
      .leftJoin(folders, eq(events.id, folders.eventId))
      .leftJoin(photos, eq(folders.id, photos.folderId))
      .where(eq(events.schoolAffiliation, schoolCode))
      .groupBy(events.id, events.name)
      .orderBy(desc(count(photos.id)))
      .limit(5);

    // Calculate growth percentages
    const eventsGrowth = eventsLastMonth[0]?.count > 0 
      ? Math.round(((eventsThisMonth[0]?.count || 0) - eventsLastMonth[0].count) / eventsLastMonth[0].count * 100)
      : eventsThisMonth[0]?.count > 0 ? 100 : 0;

    const photosGrowth = photosLastMonth[0]?.count > 0
      ? Math.round(((photosThisMonth[0]?.count || 0) - photosLastMonth[0].count) / photosLastMonth[0].count * 100)
      : photosThisMonth[0]?.count > 0 ? 100 : 0;

    return {
      totalEvents: totalEvents[0]?.count || 0,
      totalPhotos: totalPhotos[0]?.count || 0,
      totalViews: 0, // TODO: Implement view tracking
      totalDownloads: 0, // TODO: Implement download tracking
      eventsThisMonth: eventsThisMonth[0]?.count || 0,
      photosThisMonth: photosThisMonth[0]?.count || 0,
      viewsThisMonth: 0,
      downloadsThisMonth: 0,
      monthlyGrowth: {
        events: eventsGrowth,
        photos: photosGrowth,
        views: 0
      },
      topEvents: topEvents.map(event => ({
        ...event,
        views: 0 // TODO: Implement view tracking
      }))
    };
  }

  async createEvent(insertEvent: InsertEvent): Promise<Event> {
    // Use provided status if explicitly set, otherwise auto-calculate based on dates
    let status = insertEvent.status;
    
    if (!status) {
      const now = new Date();
      const startDate = new Date(insertEvent.startDate);
      status = "upcoming";
      
      if (startDate <= now && now <= new Date(insertEvent.endDate)) {
        status = "active";
      } else if (new Date(insertEvent.endDate) < now) {
        status = "archived";
      }
    }

    // ARCHITECT FIX: Explicitly pass fields without truthiness filtering
    const values: any = {
      name: insertEvent.name,
      slug: insertEvent.slug,
      description: insertEvent.description,
      location: insertEvent.location,
      startDate: insertEvent.startDate,
      endDate: insertEvent.endDate,
      isPublic: insertEvent.isPublic, // Include false values explicitly
      status: status,
      category: insertEvent.category, // Include string values explicitly
      schoolAffiliation: insertEvent.schoolAffiliation,
      tags: insertEvent.tags,
      coverImageUrl: insertEvent.coverImageUrl,
      coverStorageProvider: insertEvent.coverStorageProvider,
      coverStorageKey: insertEvent.coverStorageKey,
      organizerId: insertEvent.organizerId,
      collaboratorIds: insertEvent.collaboratorIds,
      defaultPhotoPrice: insertEvent.defaultPhotoPrice,
      schoolPassword: insertEvent.schoolPassword, // Include even if null/undefined
    };

    const [event] = await db
      .insert(events)
      .values(values)
      .returning();
    return event;
  }

  async updateEvent(id: number, eventUpdate: Partial<Event>): Promise<Event | undefined> {
    const [updatedEvent] = await db
      .update(events)
      .set(eventUpdate)
      .where(eq(events.id, id))
      .returning();
    return updatedEvent || undefined;
  }

  async deleteEvent(id: number): Promise<boolean> {
    const result = await db.delete(events).where(eq(events.id, id));
    return (result.rowCount || 0) > 0;
  }

  // Folder operations
  async getFolder(id: number): Promise<Folder | undefined> {
    const [folder] = await db.select().from(folders).where(eq(folders.id, id));
    return folder || undefined;
  }

  async getEventFolders(eventId: number, includeArchived?: boolean): Promise<Folder[]> {
    if (includeArchived) {
      return await db.select().from(folders).where(eq(folders.eventId, eventId)).orderBy(folders.sortOrder, folders.name);
    }
    return await db.select().from(folders).where(
      and(eq(folders.eventId, eventId), eq(folders.isArchived, false))
    ).orderBy(folders.sortOrder, folders.name);
  }

  async getFolderChildren(folderId: number): Promise<Folder[]> {
    return await db.select().from(folders).where(eq(folders.parentFolderId, folderId));
  }

  async getFoldersByType(eventId: number, type: 'folder' | 'gallery', parentFolderId?: number): Promise<Folder[]> {
    if (parentFolderId) {
      return await db.select().from(folders).where(and(
        eq(folders.eventId, eventId),
        eq(folders.type, type),
        eq(folders.parentFolderId, parentFolderId)
      ));
    } else {
      return await db.select().from(folders).where(and(
        eq(folders.eventId, eventId),
        eq(folders.type, type),
        isNull(folders.parentFolderId)
      ));
    }
  }

  async createFolder(insertFolder: InsertFolder): Promise<Folder> {
    // Calculate depth and path for the new folder
    let depth = 0;
    let path = insertFolder.name;
    
    if (insertFolder.parentFolderId) {
      const parentFolder = await this.getFolder(insertFolder.parentFolderId);
      if (parentFolder) {
        depth = parentFolder.depth + 1;
        path = parentFolder.path ? `${parentFolder.path}/${insertFolder.name}` : insertFolder.name;
      }
    }

    const [folder] = await db
      .insert(folders)
      .values({
        ...insertFolder,
        depth,
        path,
        updatedAt: new Date()
      })
      .returning();
    return folder;
  }

  async getFolderPath(folderId: number): Promise<Folder[]> {
    const pathFolders: Folder[] = [];
    let currentFolder = await this.getFolder(folderId);
    
    while (currentFolder) {
      pathFolders.unshift(currentFolder);
      if (currentFolder.parentFolderId) {
        currentFolder = await this.getFolder(currentFolder.parentFolderId);
      } else {
        break;
      }
    }
    
    return pathFolders;
  }

  async getFolderStats(folderId: number): Promise<{ photoCount: number; childCount: number; lastModified: Date | null }> {
    const [photoCount] = await db
      .select({ count: count() })
      .from(photos)
      .where(eq(photos.folderId, folderId));
    
    const [childCount] = await db
      .select({ count: count() })
      .from(folders)
      .where(eq(folders.parentFolderId, folderId));

    const [lastPhoto] = await db
      .select({ updatedAt: photos.createdAt })
      .from(photos)
      .where(eq(photos.folderId, folderId))
      .orderBy(desc(photos.createdAt))
      .limit(1);

    return {
      photoCount: photoCount?.count || 0,
      childCount: childCount?.count || 0,
      lastModified: lastPhoto?.updatedAt || null
    };
  }

  async moveFolder(folderId: number, newParentId: number | null): Promise<Folder | undefined> {
    // Validate the move to prevent circular references
    if (newParentId && !(await this.validateFolderStructure(folderId, newParentId))) {
      throw new Error('Invalid folder move: would create circular reference');
    }

    const folder = await this.getFolder(folderId);
    if (!folder) return undefined;

    // Calculate new depth and path
    let newDepth = 0;
    let newPath = folder.name;
    
    if (newParentId) {
      const newParent = await this.getFolder(newParentId);
      if (newParent) {
        newDepth = newParent.depth + 1;
        newPath = newParent.path ? `${newParent.path}/${folder.name}` : folder.name;
      }
    }

    // Update the folder
    const [updatedFolder] = await db
      .update(folders)
      .set({
        parentFolderId: newParentId,
        depth: newDepth,
        path: newPath,
        updatedAt: new Date()
      })
      .where(eq(folders.id, folderId))
      .returning();

    // Update all descendant folders' paths and depths
    await this.updateDescendantPaths(folderId);

    return updatedFolder;
  }

  async duplicateFolder(folderId: number, newEventId?: number, newParentId?: number): Promise<Folder> {
    const originalFolder = await this.getFolder(folderId);
    if (!originalFolder) {
      throw new Error('Folder not found');
    }

    // Create the new folder
    const newFolder = await this.createFolder({
      name: `${originalFolder.name} (Copy)`,
      description: originalFolder.description,
      eventId: newEventId || originalFolder.eventId,
      parentFolderId: newParentId || originalFolder.parentFolderId,
      type: originalFolder.type,
      isPublic: originalFolder.isPublic,
      sortOrder: originalFolder.sortOrder,
      metadata: originalFolder.metadata
    });

    // Recursively duplicate child folders
    const children = await this.getFolderChildren(folderId);
    for (const child of children) {
      await this.duplicateFolder(child.id, newEventId || originalFolder.eventId, newFolder.id);
    }

    return newFolder;
  }

  async archiveFolder(id: number): Promise<boolean> {
    const [updatedFolder] = await db
      .update(folders)
      .set({ 
        isArchived: true,
        updatedAt: new Date()
      })
      .where(eq(folders.id, id))
      .returning();
    
    return !!updatedFolder;
  }

  async searchFolders(eventId: number, query: string): Promise<Folder[]> {
    const sanitizedQuery = `%${query.replace(/[%_\\]/g, '\\$&')}%`;
    return await db
      .select()
      .from(folders)
      .where(
        and(
          eq(folders.eventId, eventId),
          eq(folders.isArchived, false),
          or(
            like(folders.name, sanitizedQuery),
            like(folders.description, sanitizedQuery),
            like(folders.path, sanitizedQuery)
          )
        )
      )
      .orderBy(folders.sortOrder, folders.name);
  }

  async bulkCreateFolders(folderList: InsertFolder[]): Promise<Folder[]> {
    const createdFolders: Folder[] = [];
    
    for (const insertFolder of folderList) {
      const folder = await this.createFolder(insertFolder);
      createdFolders.push(folder);
    }
    
    return createdFolders;
  }

  async validateFolderStructure(folderId: number, newParentId: number | null): Promise<boolean> {
    if (!newParentId) return true;
    
    // Check if the new parent is a descendant of the folder being moved
    let currentParent = await this.getFolder(newParentId);
    while (currentParent) {
      if (currentParent.id === folderId) {
        return false; // Circular reference detected
      }
      if (currentParent.parentFolderId) {
        currentParent = await this.getFolder(currentParent.parentFolderId);
      } else {
        break;
      }
    }
    
    return true;
  }

  // Helper function to move photos between folders
  async movePhotosToFolder(fromFolderId: number, toFolderId: number): Promise<number> {
    const result = await db
      .update(photos)
      .set({ folderId: toFolderId })
      .where(eq(photos.folderId, fromFolderId))
      .returning();
    
    return result.length;
  }

  // Function to fix orphaned photos by moving them to the correct folder
  async fixOrphanedPhotos(eventId: number): Promise<{ moved: number; fixed: number }> {
    let totalMoved = 0;
    let totalFixed = 0;

    // Get all photos in the event
    const allPhotos = await db.select().from(photos).where(eq(photos.eventId, eventId));
    
    // Get all folders in the event
    const allFolders = await db.select().from(folders).where(eq(folders.eventId, eventId));
    
    // Create a map of folder names to IDs for quick lookup
    const folderNameMap = new Map<string, number>();
    allFolders.forEach(folder => {
      folderNameMap.set(folder.name.toLowerCase(), folder.id);
    });

    // Check for photos that might belong to moved folders
    for (const photo of allPhotos) {
      const currentFolder = allFolders.find(f => f.id === photo.folderId);
      
      if (!currentFolder) {
        // Photo is orphaned - try to find a matching folder by name
        const photoTitle = photo.title || '';
        
        // Look for folder names that might match
        let targetFolderId = null;
        for (const [folderName, folderId] of Array.from(folderNameMap.entries())) {
          if (photoTitle.toLowerCase().includes(folderName) || 
              folderName.includes(photoTitle.toLowerCase().substring(0, 10))) {
            targetFolderId = folderId;
            break;
          }
        }
        
        if (targetFolderId) {
          await db.update(photos).set({ folderId: targetFolderId }).where(eq(photos.id, photo.id));
          totalFixed++;
        }
      }
    }

    return { moved: totalMoved, fixed: totalFixed };
  }

  private async updateDescendantPaths(folderId: number): Promise<void> {
    const children = await this.getFolderChildren(folderId);
    const parentFolder = await this.getFolder(folderId);
    
    if (!parentFolder) return;
    
    for (const child of children) {
      const newPath = parentFolder.path ? `${parentFolder.path}/${child.name}` : child.name;
      const newDepth = parentFolder.depth + 1;
      
      await db
        .update(folders)
        .set({
          path: newPath,
          depth: newDepth,
          updatedAt: new Date()
        })
        .where(eq(folders.id, child.id));
      
      // Recursively update descendants
      await this.updateDescendantPaths(child.id);
    }
  }

  async updateFolder(id: number, folderUpdate: Partial<Folder>): Promise<Folder | undefined> {
    const [updatedFolder] = await db
      .update(folders)
      .set(folderUpdate)
      .where(eq(folders.id, id))
      .returning();
    return updatedFolder || undefined;
  }

  // Enhanced folder rename that handles photo migration
  async renameFolder(id: number, newName: string): Promise<Folder | undefined> {
    const folder = await this.getFolder(id);
    if (!folder) return undefined;

    // Update the folder name
    const [updatedFolder] = await db
      .update(folders)
      .set({ 
        name: newName,
        updatedAt: new Date()
      })
      .where(eq(folders.id, id))
      .returning();

    // Update the path for this folder and all descendants
    if (updatedFolder) {
      await this.updateDescendantPaths(id);
    }

    return updatedFolder;
  }

  async deleteFolder(id: number): Promise<boolean> {
    const result = await db.delete(folders).where(eq(folders.id, id));
    return (result.rowCount || 0) > 0;
  }

  // Photo operations
  async getPhoto(id: number): Promise<Photo | undefined> {
    const [photo] = await db.select().from(photos).where(eq(photos.id, id));
    return photo || undefined;
  }

  async getPhotosByIds(ids: number[]): Promise<Photo[]> {
    if (ids.length === 0) return [];
    return await db.select().from(photos).where(inArray(photos.id, ids));
  }

  async getEventPhotos(eventId: number, folderId?: number): Promise<Photo[]> {
    if (folderId) {
      return await db.select().from(photos).where(
        and(eq(photos.eventId, eventId), eq(photos.folderId, folderId))
      );
    }
    return await db.select().from(photos).where(eq(photos.eventId, eventId));
  }

  async getEventPhotoCount(eventId: number): Promise<number> {
    const [result] = await db
      .select({ count: count() })
      .from(photos)
      .where(eq(photos.eventId, eventId));
    return result?.count || 0;
  }

  async getFolderPhotos(folderId: number): Promise<Photo[]> {
    return await db.select().from(photos).where(eq(photos.folderId, folderId));
  }

  async getUserPhotos(userId: number): Promise<Photo[]> {
    return await db.select().from(photos).where(eq(photos.uploaderId, userId));
  }

  async createPhoto(insertPhoto: InsertPhoto): Promise<Photo> {
    const [photo] = await db
      .insert(photos)
      .values(insertPhoto)
      .returning();
    return photo;
  }

  async updatePhoto(id: number, photoUpdate: Partial<Photo>): Promise<Photo | undefined> {
    const [updatedPhoto] = await db
      .update(photos)
      .set(photoUpdate)
      .where(eq(photos.id, id))
      .returning();
    return updatedPhoto || undefined;
  }

  async deletePhoto(id: number): Promise<boolean> {
    const result = await db.delete(photos).where(eq(photos.id, id));
    return (result.rowCount || 0) > 0;
  }

  async searchPhotos(query: string): Promise<Photo[]> {
    const sanitizedQuery = `%${query.replace(/[%_\\]/g, '\\$&')}%`;
    return await db.select().from(photos).where(
      or(
        like(photos.title, sanitizedQuery)
        // Note: For array field search, would need custom SQL or jsonb operators
      )
    );
  }

  async getPhotosByValidationStatus(status: string): Promise<Photo[]> {
    return await db.select().from(photos).where(eq(photos.validationStatus, status));
  }

  // Price management operations
  async updatePhotoPrice(id: number, price: string): Promise<Photo | undefined> {
    const [updatedPhoto] = await db
      .update(photos)
      .set({ price })
      .where(eq(photos.id, id))
      .returning();
    return updatedPhoto || undefined;
  }

  async bulkUpdateEventPrices(eventId: number, price: string): Promise<number> {
    const result = await db
      .update(photos)
      .set({ price })
      .where(eq(photos.eventId, eventId));
    return result.rowCount || 0;
  }

  async bulkUpdateFolderPrices(folderId: number, price: string): Promise<number> {
    const result = await db
      .update(photos)
      .set({ price })
      .where(eq(photos.folderId, folderId));
    return result.rowCount || 0;
  }

  async bulkUpdatePhotoPrices(photoIds: number[], price: string): Promise<number> {
    if (photoIds.length === 0) return 0;
    
    const result = await db
      .update(photos)
      .set({ price })
      .where(inArray(photos.id, photoIds));
    return result.rowCount || 0;
  }

  async getEventPricingSummary(eventId: number): Promise<{ minPrice: string; maxPrice: string; avgPrice: string; totalPhotos: number }> {
    const [summary] = await db
      .select({
        minPrice: sql<string>`MIN(${photos.price})`,
        maxPrice: sql<string>`MAX(${photos.price})`,
        avgPrice: sql<string>`AVG(${photos.price})`,
        totalPhotos: sql<number>`COUNT(*)`
      })
      .from(photos)
      .where(eq(photos.eventId, eventId));
    
    return {
      minPrice: summary?.minPrice || "0.00",
      maxPrice: summary?.maxPrice || "0.00", 
      avgPrice: parseFloat(summary?.avgPrice || "0").toFixed(2),
      totalPhotos: summary?.totalPhotos || 0
    };
  }

  async getFolderPricingSummary(folderId: number): Promise<{ minPrice: string; maxPrice: string; avgPrice: string; totalPhotos: number }> {
    const [summary] = await db
      .select({
        minPrice: sql<string>`MIN(${photos.price})`,
        maxPrice: sql<string>`MAX(${photos.price})`,
        avgPrice: sql<string>`AVG(${photos.price})`,
        totalPhotos: sql<number>`COUNT(*)`
      })
      .from(photos)
      .where(eq(photos.folderId, folderId));
    
    return {
      minPrice: summary?.minPrice || "0.00",
      maxPrice: summary?.maxPrice || "0.00",
      avgPrice: parseFloat(summary?.avgPrice || "0").toFixed(2),
      totalPhotos: summary?.totalPhotos || 0
    };
  }

  // Order operations - using orders table for compatibility
  async getOrder(id: string): Promise<PhotoOrder | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.id, parseInt(id)));
    return order ? order as unknown as PhotoOrder : undefined;
  }

  async getUserOrders(email: string): Promise<PhotoOrder[]> {
    return await db.select().from(photoOrders).where(eq(photoOrders.buyerEmail, email));
  }

  async createOrder(insertOrder: InsertPhotoOrder): Promise<PhotoOrder> {
    const [order] = await db
      .insert(photoOrders)
      .values(insertOrder)
      .returning();
    return order;
  }

  async updateOrder(id: string, orderUpdate: Partial<PhotoOrder>): Promise<PhotoOrder | undefined> {
    const [updatedOrder] = await db
      .update(photoOrders)
      .set(orderUpdate)
      .where(eq(photoOrders.id, id))
      .returning();
    return updatedOrder || undefined;
  }

  async updateOrderStatus(id: string, status: string, paymentId?: string): Promise<PhotoOrder | undefined> {
    const updateData: any = { status };
    if (paymentId) {
      updateData.paymentIntentId = paymentId;
    }
    
    const [updatedOrder] = await db
      .update(orders)
      .set(updateData)
      .where(eq(orders.id, parseInt(id)))
      .returning();
    return updatedOrder ? updatedOrder as unknown as PhotoOrder : undefined;
  }

  // Cart operations
  async getCart(sessionId: string): Promise<Cart | undefined> {
    const [cart] = await db.select().from(carts).where(eq(carts.sessionId, sessionId));
    return cart || undefined;
  }

  async createCart(insertCart: InsertCart): Promise<Cart> {
    const [cart] = await db
      .insert(carts)
      .values(insertCart)
      .returning();
    return cart;
  }

  async updateCart(sessionId: string, cartUpdate: Partial<Cart>): Promise<Cart | undefined> {
    const [updatedCart] = await db
      .update(carts)
      .set({ ...cartUpdate, updatedAt: new Date() })
      .where(eq(carts.sessionId, sessionId))
      .returning();
    return updatedCart || undefined;
  }

  async addToCart(sessionId: string, photoId: number): Promise<Cart> {
    let cart = await this.getCart(sessionId);
    
    if (!cart) {
      // Create new cart
      cart = await this.createCart({
        sessionId,
        photoIds: [photoId],
        total: "0"
      });
    } else {
      // Update existing cart
      const currentPhotoIds = cart.photoIds || [];
      if (!currentPhotoIds.includes(photoId)) {
        const updatedPhotoIds = [...currentPhotoIds, photoId];
        cart = await this.updateCart(sessionId, {
          photoIds: updatedPhotoIds
        }) as Cart;
      }
    }

    // Calculate total
    const photos = await Promise.all(
      (cart.photoIds || []).map(id => this.getPhoto(id))
    );
    const total = photos
      .filter(photo => photo)
      .reduce((sum, photo) => sum + parseFloat(photo!.price), 0)
      .toFixed(2);

    return await this.updateCart(sessionId, { total }) as Cart;
  }

  async removeFromCart(sessionId: string, photoId: number): Promise<Cart> {
    const cart = await this.getCart(sessionId);
    if (!cart) {
      throw new Error("Cart not found");
    }

    const updatedPhotoIds = (cart.photoIds || []).filter(id => id !== photoId);
    
    // Calculate new total
    const photos = await Promise.all(
      updatedPhotoIds.map(id => this.getPhoto(id))
    );
    const total = photos
      .filter(photo => photo)
      .reduce((sum, photo) => sum + parseFloat(photo!.price), 0)
      .toFixed(2);

    return await this.updateCart(sessionId, {
      photoIds: updatedPhotoIds,
      total
    }) as Cart;
  }

  async clearCart(sessionId: string): Promise<boolean> {
    const result = await db.delete(carts).where(eq(carts.sessionId, sessionId));
    return (result.rowCount || 0) > 0;
  }

  // Download operations - using new photo downloads table
  async getDownload(orderId: string, photoId: number): Promise<PhotoDownload | undefined> {
    const [download] = await db.select().from(photoDownloads).where(
      and(eq(photoDownloads.orderId, orderId), eq(photoDownloads.photoId, photoId))
    );
    return download || undefined;
  }

  async getOrderDownloads(orderId: string): Promise<PhotoDownload[]> {
    return await db.select().from(photoDownloads).where(eq(photoDownloads.orderId, orderId));
  }

  async createDownload(insertDownload: InsertPhotoDownload): Promise<PhotoDownload> {
    const [download] = await db
      .insert(photoDownloads)
      .values(insertDownload)
      .returning();
    return download;
  }

  async updateDownload(id: number, downloadUpdate: Partial<PhotoDownload>): Promise<PhotoDownload | undefined> {
    const [updatedDownload] = await db
      .update(photoDownloads)
      .set(downloadUpdate)
      .where(eq(photoDownloads.id, id))
      .returning();
    return updatedDownload || undefined;
  }

  async incrementDownloadCount(id: number): Promise<PhotoDownload | undefined> {
    const [updatedDownload] = await db
      .update(photoDownloads)
      .set({ downloadCount: sql`${photoDownloads.downloadCount} + 1` })
      .where(eq(photoDownloads.id, id))
      .returning();
    return updatedDownload || undefined;
  }

  async validateDownload(downloadUrl: string): Promise<PhotoDownload | undefined> {
    const [download] = await db.select().from(photoDownloads).where(eq(photoDownloads.downloadUrl, downloadUrl));
    if (!download || new Date() > download.expiresAt || download.downloadCount >= download.maxDownloads) {
      return undefined;
    }
    return download;
  }

  async getNotifications(userId: number): Promise<Notification[]> {
    return await db.select().from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  }

  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const [notification] = await db.insert(notifications).values(insertNotification).returning();
    return notification;
  }

  async markNotificationRead(id: number): Promise<Notification | undefined> {
    const [updatedNotification] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, id))
      .returning();
    return updatedNotification || undefined;
  }

  async markAllNotificationsRead(userId: number): Promise<boolean> {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return true;
  }

  async createCollaboratorInvite(insertInvite: InsertCollaboratorInvite): Promise<CollaboratorInvite> {
    const [invite] = await db.insert(collaboratorInvites)
      .values(insertInvite)
      .returning();
    return invite;
  }

  async getCollaboratorInvite(token: string): Promise<CollaboratorInvite | undefined> {
    const [invite] = await db.select()
      .from(collaboratorInvites)
      .where(eq(collaboratorInvites.inviteToken, token))
      .limit(1);
    return invite;
  }

  async getEventCollaboratorInvites(eventId: number): Promise<CollaboratorInvite[]> {
    return await db.select()
      .from(collaboratorInvites)
      .where(eq(collaboratorInvites.eventId, eventId))
      .orderBy(desc(collaboratorInvites.createdAt));
  }

  async getUserPendingInvites(email: string): Promise<CollaboratorInvite[]> {
    return await db.select()
      .from(collaboratorInvites)
      .where(
        and(
          eq(collaboratorInvites.inviteeEmail, email),
          eq(collaboratorInvites.status, "pending"),
          gt(collaboratorInvites.expiresAt, new Date())
        )
      )
      .orderBy(desc(collaboratorInvites.createdAt));
  }

  async respondToCollaboratorInvite(token: string, status: 'accepted' | 'declined', userId?: number): Promise<CollaboratorInvite | undefined> {
    try {
      const [updatedInvite] = await db.update(collaboratorInvites)
        .set({
          status,
          respondedAt: new Date(),
          ...(userId && { inviteeUserId: userId })
        })
        .where(eq(collaboratorInvites.inviteToken, token))
        .returning();

      // If accepted, add user to event collaborators
      if (status === 'accepted' && updatedInvite && userId) {
        const event = await this.getEvent(updatedInvite.eventId);
        if (event) {
          const currentCollaborators = event.collaboratorIds || [];
          if (!currentCollaborators.includes(userId)) {
            await db.update(events)
              .set({
                collaboratorIds: [...currentCollaborators, userId]
              })
              .where(eq(events.id, updatedInvite.eventId));
          }
        }
      }

      return updatedInvite;
    } catch (error) {
      console.error("Error responding to collaborator invite:", error);
      return undefined;
    }
  }

  async getEventCollaborators(eventId: number): Promise<any[]> {
    try {
      // Use Drizzle SQL template for proper parameter binding
      const result = await db.execute(sql`
        SELECT 
          ec.id,
          ec.photographer_id as photographerId,
          ec.role,
          ec.status,
          ec.joined_at as joinedAt,
          u.first_name as firstName,
          u.last_name as lastName,
          u.email
        FROM event_collaborators ec
        JOIN users u ON ec.photographer_id = u.id
        WHERE ec.event_id = ${eventId} AND ec.status = 'active'
        ORDER BY ec.joined_at DESC
      `);
      return result.rows;
    } catch (error) {
      console.error('Error fetching event collaborators:', error);
      return [];
    }
  }

  // Abandoned cart operations
  async createAbandonedCart(cart: any): Promise<any> {
    const [abandonedCart] = await db
      .insert(abandonedCarts)
      .values(cart)
      .returning();
    return abandonedCart;
  }

  async getAbandonedCartBySession(sessionId: string): Promise<any> {
    const [cart] = await db
      .select()
      .from(abandonedCarts)
      .where(eq(abandonedCarts.sessionId, sessionId));
    return cart || null;
  }

  async getAbandonedCartByRecoveryToken(token: string): Promise<any> {
    const [cart] = await db
      .select()
      .from(abandonedCarts)
      .where(eq(abandonedCarts.recoveryToken, token));
    return cart || null;
  }

  async updateAbandonedCart(id: number, updates: any): Promise<any> {
    const [cart] = await db
      .update(abandonedCarts)
      .set(updates)
      .where(eq(abandonedCarts.id, id))
      .returning();
    return cart || null;
  }

  async getAbandonedCartsForReminders(): Promise<any[]> {
    return await db
      .select()
      .from(abandonedCarts)
      .where(eq(abandonedCarts.converted, false));
  }

  async getAbandonedCartStats(): Promise<{ totalAbandoned: number; converted: number; conversionRate: number; remindersSent: number }> {
    const [totalStats] = await db
      .select({
        total: count(),
        converted: sql<number>`count(case when converted = true then 1 end)`,
      })
      .from(abandonedCarts);

    const [reminderStats] = await db
      .select({
        remindersSent: sql<number>`count(case when array_length(reminders_sent, 1) > 0 then 1 end)`,
      })
      .from(abandonedCarts);

    const totalAbandoned = totalStats.total || 0;
    const converted = totalStats.converted || 0;
    const conversionRate = totalAbandoned > 0 ? (converted / totalAbandoned) * 100 : 0;
    const remindersSent = reminderStats.remindersSent || 0;

    return {
      totalAbandoned,
      converted,
      conversionRate: Math.round(conversionRate * 100) / 100,
      remindersSent
    };
  }

  // Event subscription operations
  async createEventSubscription(subscription: InsertEventSubscription): Promise<EventSubscription> {
    const [newSubscription] = await db
      .insert(eventSubscriptions)
      .values(subscription)
      .returning();
    return newSubscription;
  }

  async getEventSubscription(eventId: number, email: string): Promise<EventSubscription | undefined> {
    const [subscription] = await db
      .select()
      .from(eventSubscriptions)
      .where(and(
        eq(eventSubscriptions.eventId, eventId),
        eq(eventSubscriptions.subscriberEmail, email)
      ));
    return subscription || undefined;
  }

  async getEventSubscriptions(eventId: number): Promise<EventSubscription[]> {
    return await db
      .select()
      .from(eventSubscriptions)
      .where(and(
        eq(eventSubscriptions.eventId, eventId),
        eq(eventSubscriptions.isActive, true)
      ));
  }

  async updateEventSubscriptionLastNotification(subscriptionId: number, timestamp: Date): Promise<void> {
    await db
      .update(eventSubscriptions)
      .set({ 
        lastNotificationSent: timestamp,
        notificationsSent: sql`${eventSubscriptions.notificationsSent} + 1`
      })
      .where(eq(eventSubscriptions.id, subscriptionId));
  }

  async getEventPhotosInDateRange(eventId: number, startDate: Date, endDate: Date): Promise<Photo[]> {
    return await db
      .select()
      .from(photos)
      .innerJoin(folders, eq(photos.folderId, folders.id))
      .where(and(
        eq(folders.eventId, eventId),
        gte(photos.createdAt, startDate),
        lt(photos.createdAt, endDate)
      ))
      .then(results => results.map(r => r.photos));
  }

  async getUserSubscriptions(userId: number): Promise<EventSubscription[]> {
    return await db
      .select()
      .from(eventSubscriptions)
      .where(and(
        eq(eventSubscriptions.userId, userId),
        eq(eventSubscriptions.isActive, true)
      ));
  }

  async unsubscribeFromEvent(token: string): Promise<boolean> {
    const [updated] = await db
      .update(eventSubscriptions)
      .set({ isActive: false })
      .where(eq(eventSubscriptions.unsubscribeToken, token))
      .returning();
    return !!updated;
  }

  async updateSubscriptionStatus(id: number, isActive: boolean): Promise<EventSubscription | undefined> {
    const [updated] = await db
      .update(eventSubscriptions)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(eventSubscriptions.id, id))
      .returning();
    return updated || undefined;
  }

  // Job queue operations
  async createJobQueueItem(jobData: any): Promise<any> {
    const [job] = await db
      .insert(jobQueue)
      .values(jobData)
      .returning();
    return job;
  }

  // School operations
  async getSchool(id: number): Promise<School | undefined> {
    const [school] = await db.select().from(schools).where(eq(schools.id, id));
    return school || undefined;
  }

  async getSchoolByUserId(userId: number): Promise<School | undefined> {
    const [school] = await db.select().from(schools).where(eq(schools.userId, userId));
    return school || undefined;
  }

  async getSchoolByCode(schoolCode: string): Promise<School | undefined> {
    const [school] = await db.select().from(schools).where(eq(schools.schoolCode, schoolCode));
    return school || undefined;
  }

  async getAllSchools(): Promise<School[]> {
    console.log('🔍 [STORAGE] getAllSchools called - applying ACTIVE AND PUBLIC filter');
    
    // Only return schools that are both active AND public
    const result = await db.select()
      .from(schools)
      .where(and(
        eq(schools.isActive, true),
        eq(schools.isPublic, true)
      ))
      .orderBy(schools.schoolName);
    
    console.log('🔍 [STORAGE] getAllSchools result:', {
      totalFound: result.length,
      schools: result.map(s => ({ name: s.schoolName, isActive: s.isActive, isPublic: s.isPublic }))
    });
    
    return result;
  }

  async createSchool(school: InsertSchool): Promise<School> {
    const [newSchool] = await db
      .insert(schools)
      .values(school)
      .returning();
    return newSchool;
  }

  async updateSchool(id: number, school: Partial<School>): Promise<School | undefined> {
    const [updatedSchool] = await db
      .update(schools)
      .set({ ...school, updatedAt: new Date() })
      .where(eq(schools.id, id))
      .returning();
    return updatedSchool || undefined;
  }

  // School admin operations
  async getSchoolAdmins(schoolId: number): Promise<SchoolAdmin[]> {
    return await db
      .select()
      .from(schoolAdmins)
      .where(and(
        eq(schoolAdmins.schoolId, schoolId),
        eq(schoolAdmins.isActive, true)
      ));
  }

  async isSchoolAdmin(userId: number, schoolId: number): Promise<boolean> {
    const [admin] = await db
      .select()
      .from(schoolAdmins)
      .where(and(
        eq(schoolAdmins.userId, userId),
        eq(schoolAdmins.schoolId, schoolId),
        eq(schoolAdmins.isActive, true)
      ));
    return !!admin;
  }

  async addSchoolAdmin(admin: InsertSchoolAdmin): Promise<SchoolAdmin> {
    const [newAdmin] = await db
      .insert(schoolAdmins)
      .values(admin)
      .returning();
    return newAdmin;
  }

  async removeSchoolAdmin(schoolId: number, userId: number): Promise<boolean> {
    const [removed] = await db
      .update(schoolAdmins)
      .set({ isActive: false })
      .where(and(
        eq(schoolAdmins.schoolId, schoolId),
        eq(schoolAdmins.userId, userId)
      ))
      .returning();
    return !!removed;
  }

  async getAdminSchools(userId: number): Promise<School[]> {
    const adminSchools = await db
      .select({ 
        school: schools,
        admin: schoolAdmins 
      })
      .from(schoolAdmins)
      .innerJoin(schools, eq(schoolAdmins.schoolId, schools.id))
      .where(and(
        eq(schoolAdmins.userId, userId),
        eq(schoolAdmins.isActive, true),
        eq(schools.isActive, true)
      ));

    return adminSchools.map(row => row.school);
  }

  // School page operations
  async getSchoolPage(schoolId: number): Promise<SchoolPage | undefined> {
    const [page] = await db.select().from(schoolPages).where(eq(schoolPages.schoolId, schoolId));
    return page || undefined;
  }

  async createSchoolPage(page: InsertSchoolPage): Promise<SchoolPage> {
    const [newPage] = await db
      .insert(schoolPages)
      .values(page)
      .returning();
    return newPage;
  }

  async updateSchoolPage(schoolId: number, page: Partial<SchoolPage>): Promise<SchoolPage | undefined> {
    const [updatedPage] = await db
      .update(schoolPages)
      .set({ ...page, updatedAt: new Date() })
      .where(eq(schoolPages.schoolId, schoolId))
      .returning();
    return updatedPage || undefined;
  }

  // Photo analytics tracking
  async recordPhotoAnalytics(photoId: number, action: string, metadata?: any): Promise<void> {
    try {
      // Get or create photo analytics record
      let [analytics] = await db
        .select()
        .from(photoAnalytics)
        .where(eq(photoAnalytics.photoId, photoId));

      if (!analytics) {
        // Create new analytics record
        [analytics] = await db
          .insert(photoAnalytics)
          .values({
            photoId,
            views: 0,
            likes: 0,
            shares: 0,
            downloads: 0,
            purchases: 0,
            cartAdds: 0,
            searchAppearances: 0
          })
          .returning();
      }

      // Update based on action
      const updates: any = { updatedAt: new Date() };
      
      switch (action) {
        case 'download':
          updates.downloads = (analytics.downloads || 0) + 1;
          updates.lastViewed = new Date();
          break;
        case 'view':
          updates.views = (analytics.views || 0) + 1;
          updates.lastViewed = new Date();
          break;
        case 'like':
          updates.likes = (analytics.likes || 0) + 1;
          break;
        case 'share':
          updates.shares = (analytics.shares || 0) + 1;
          break;
        case 'purchase':
          updates.purchases = (analytics.purchases || 0) + 1;
          break;
        case 'cart_add':
          updates.cartAdds = (analytics.cartAdds || 0) + 1;
          break;
        case 'search_appearance':
          updates.searchAppearances = (analytics.searchAppearances || 0) + 1;
          break;
      }

      await db
        .update(photoAnalytics)
        .set(updates)
        .where(eq(photoAnalytics.photoId, photoId));

      const updatedField = Object.keys(updates).find(k => k !== 'updatedAt' && k !== 'lastViewed');
      console.log(`📊 Analytics updated for photo ${photoId}: ${action} ${updatedField ? `(${updates[updatedField]})` : ''}`);
    } catch (error) {
      console.error(`Error recording analytics for photo ${photoId}:`, error);
      // Don't throw error to prevent breaking the main flow
    }
  }

  async getPhotoAnalytics(photoId: number): Promise<any> {
    const [analytics] = await db
      .select()
      .from(photoAnalytics)
      .where(eq(photoAnalytics.photoId, photoId));
    return analytics || null;
  }
}

export const storage = new DatabaseStorage();
