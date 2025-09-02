import { db } from "./db";
import { eventCollaborators, photographerSales, folderPermissions, photos, folders, events } from "../shared/schema";
import { eq, and, desc, sum, count } from "drizzle-orm";
import type { InsertEventCollaborator, InsertPhotographerSale, InsertFolderPermission } from "../shared/schema";

export class CollaborationService {
  
  /**
   * Add a photographer as collaborator to an event
   */
  async addCollaborator(eventId: number, photographerId: number, invitedBy: number, role: string = "collaborator"): Promise<boolean> {
    try {
      const permissions = {
        canCreateFolders: true,
        canUploadToOwn: true,
        canViewAllPhotos: role === "owner",
        canManageEvent: role === "owner"
      };

      const collaborator: InsertEventCollaborator = {
        eventId,
        photographerId,
        role,
        permissions: JSON.stringify(permissions),
        invitedBy,
        status: "active"
      };

      await db.insert(eventCollaborators).values(collaborator);
      return true;
    } catch (error) {
      console.error('Error adding collaborator:', error);
      return false;
    }
  }

  /**
   * Remove collaborator from event
   */
  async removeCollaborator(eventId: number, photographerId: number): Promise<boolean> {
    try {
      await db.delete(eventCollaborators)
        .where(and(
          eq(eventCollaborators.eventId, eventId),
          eq(eventCollaborators.photographerId, photographerId)
        ));
      return true;
    } catch (error) {
      console.error('Error removing collaborator:', error);
      return false;
    }
  }

  /**
   * Check if photographer can upload to specific folder
   */
  async canUploadToFolder(photographerId: number, folderId: number): Promise<boolean> {
    try {
      const folder = await db.select()
        .from(folders)
        .where(eq(folders.id, folderId))
        .limit(1);

      if (!folder.length) return false;

      const folderData = folder[0];
      
      // If photographer owns the folder, they can upload
      if (folderData.photographerId === photographerId) return true;

      // Check if photographer is collaborator on the event
      const collaboration = await db.select()
        .from(eventCollaborators)
        .where(and(
          eq(eventCollaborators.eventId, folderData.eventId),
          eq(eventCollaborators.photographerId, photographerId),
          eq(eventCollaborators.status, "active")
        ))
        .limit(1);

      if (!collaboration.length) return false;

      // Check folder-specific permissions
      const permission = await db.select()
        .from(folderPermissions)
        .where(and(
          eq(folderPermissions.folderId, folderId),
          eq(folderPermissions.photographerId, photographerId)
        ))
        .limit(1);

      return permission.length > 0 ? permission[0].canUpload : false;
    } catch (error) {
      console.error('Error checking folder upload permission:', error);
      return false;
    }
  }

  /**
   * Create folder with photographer ownership
   */
  async createPhotographerFolder(eventId: number, photographerId: number, name: string, description?: string): Promise<number | null> {
    try {
      // Verify photographer is collaborator on event
      const collaboration = await db.select()
        .from(eventCollaborators)
        .where(and(
          eq(eventCollaborators.eventId, eventId),
          eq(eventCollaborators.photographerId, photographerId),
          eq(eventCollaborators.status, "active")
        ))
        .limit(1);

      if (!collaboration.length) return null;

      const permissions = JSON.parse(collaboration[0].permissions || '{}');
      if (!permissions.canCreateFolders) return null;

      const folderData = {
        name,
        description: description || `${name} - Photos by Photographer ${photographerId}`,
        eventId,
        photographerId,
        isPrivate: false, // Can be made configurable
        type: "folder" as const,
        depth: 0,
        isPublic: true
      };

      const result = await db.insert(folders).values(folderData).returning({ id: folders.id });
      return result[0]?.id || null;
    } catch (error) {
      console.error('Error creating photographer folder:', error);
      return null;
    }
  }

  /**
   * Record photographer sale when photo is purchased
   */
  async recordPhotographerSale(photoId: number, orderId: string, saleAmount: number): Promise<boolean> {
    try {
      const photo = await db.select()
        .from(photos)
        .where(eq(photos.id, photoId))
        .limit(1);

      if (!photo.length) return false;

      const photoData = photo[0];
      const commissionRate = 90.00; // 90% to photographer, 10% platform
      const photographerEarnings = (saleAmount * commissionRate) / 100;
      const platformCommission = saleAmount - photographerEarnings;

      // Check if photographer ID is valid
      if (!photoData.photographerId) {
        console.warn(`Photo ${photoId} has no photographer assigned`);
        return false;
      }

      const saleRecord: InsertPhotographerSale = {
        photoId,
        photographerId: photoData.photographerId,
        orderId,
        saleAmount: saleAmount.toString(),
        commissionRate: commissionRate.toString(),
        photographerEarnings: photographerEarnings.toString(),
        platformCommission: platformCommission.toString(),
        eventId: photoData.eventId
      };

      await db.insert(photographerSales).values(saleRecord);
      return true;
    } catch (error) {
      console.error('Error recording photographer sale:', error);
      return false;
    }
  }

  /**
   * Get photographer earnings summary
   */
  async getPhotographerEarnings(photographerId: number, eventId?: number) {
    try {
      let baseQuery = db.select({
        totalEarnings: sum(photographerSales.photographerEarnings),
        totalSales: sum(photographerSales.saleAmount),
        salesCount: count(photographerSales.id),
      })
      .from(photographerSales);

      if (eventId) {
        baseQuery = baseQuery.where(and(
          eq(photographerSales.photographerId, photographerId),
          eq(photographerSales.eventId, eventId)
        ));
      } else {
        baseQuery = baseQuery.where(eq(photographerSales.photographerId, photographerId));
      }

      const result = await baseQuery;
      return result[0] || { totalEarnings: 0, totalSales: 0, salesCount: 0 };
    } catch (error) {
      console.error('Error getting photographer earnings:', error);
      return { totalEarnings: 0, totalSales: 0, salesCount: 0 };
    }
  }

  /**
   * Get event collaborators
   */
  async getEventCollaborators(eventId: number) {
    try {
      const collaborators = await db.select({
        id: eventCollaborators.id,
        photographerId: eventCollaborators.photographerId,
        role: eventCollaborators.role,
        permissions: eventCollaborators.permissions,
        status: eventCollaborators.status,
        joinedAt: eventCollaborators.joinedAt
      })
      .from(eventCollaborators)
      .where(and(
        eq(eventCollaborators.eventId, eventId),
        eq(eventCollaborators.status, "active")
      ))
      .orderBy(desc(eventCollaborators.joinedAt));

      return collaborators;
    } catch (error) {
      console.error('Error getting event collaborators:', error);
      return [];
    }
  }

  /**
   * Get photographer's folders in an event
   */
  async getPhotographerFolders(eventId: number, photographerId: number) {
    try {
      const photographerFolders = await db.select()
        .from(folders)
        .where(and(
          eq(folders.eventId, eventId),
          eq(folders.photographerId, photographerId)
        ))
        .orderBy(desc(folders.createdAt));

      return photographerFolders;
    } catch (error) {
      console.error('Error getting photographer folders:', error);
      return [];
    }
  }

  /**
   * Get sales breakdown for an event
   */
  async getEventSalesBreakdown(eventId: number) {
    try {
      const salesBreakdown = await db.select({
        photographerId: photographerSales.photographerId,
        totalEarnings: sum(photographerSales.photographerEarnings),
        totalSales: sum(photographerSales.saleAmount),
        salesCount: sum(photographerSales.id),
      })
      .from(photographerSales)
      .where(eq(photographerSales.eventId, eventId))
      .groupBy(photographerSales.photographerId);

      return salesBreakdown;
    } catch (error) {
      console.error('Error getting event sales breakdown:', error);
      return [];
    }
  }
}

export const collaborationService = new CollaborationService();