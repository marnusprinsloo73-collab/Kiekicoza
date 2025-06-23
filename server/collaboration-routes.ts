import { Express } from "express";
import { collaborationService } from "./collaboration-service";
import { db } from "./db";
import { users, events, eventCollaborators, folders, photos } from "../shared/schema";
import { eq, and } from "drizzle-orm";

function requireAuth(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

function requirePhotographer(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  
  if (req.session.userRole !== "photographer" && req.session.userRole !== "admin") {
    return res.status(403).json({ error: "Photographer access required" });
  }
  
  next();
}

export function registerCollaborationRoutes(app: Express) {
  
  // Add collaborator to event
  app.post("/api/events/:eventId/collaborators", requirePhotographer, async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const { photographerEmail, role = "collaborator" } = req.body;
      const invitedBy = req.session.userId!;

      // Find photographer by email
      const photographer = await db.select()
        .from(users)
        .where(eq(users.email, photographerEmail))
        .limit(1);

      if (!photographer.length) {
        return res.status(404).json({ error: "Photographer not found" });
      }

      const photographerId = photographer[0].id;

      // Check if user can invite collaborators (event owner or admin)
      const event = await db.select()
        .from(events)
        .where(eq(events.id, eventId))
        .limit(1);

      if (!event.length) {
        return res.status(404).json({ error: "Event not found" });
      }

      if (event[0].organizerId !== invitedBy && req.session.userRole !== "admin") {
        return res.status(403).json({ error: "Only event owner can add collaborators" });
      }

      // Check if already collaborator
      const existing = await db.select()
        .from(eventCollaborators)
        .where(and(
          eq(eventCollaborators.eventId, eventId),
          eq(eventCollaborators.photographerId, photographerId)
        ))
        .limit(1);

      if (existing.length) {
        return res.status(400).json({ error: "Photographer is already a collaborator" });
      }

      const success = await collaborationService.addCollaborator(eventId, photographerId, invitedBy, role);

      if (success) {
        res.json({ message: "Collaborator added successfully" });
      } else {
        res.status(500).json({ error: "Failed to add collaborator" });
      }
    } catch (error) {
      console.error('Error adding collaborator:', error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Remove collaborator from event
  app.delete("/api/events/:eventId/collaborators/:photographerId", requirePhotographer, async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const photographerId = parseInt(req.params.photographerId);
      const userId = req.session.userId!;

      // Check if user can remove collaborators (event owner or admin)
      const event = await db.select()
        .from(events)
        .where(eq(events.id, eventId))
        .limit(1);

      if (!event.length) {
        return res.status(404).json({ error: "Event not found" });
      }

      if (event[0].organizerId !== userId && req.session.userRole !== "admin") {
        return res.status(403).json({ error: "Only event owner can remove collaborators" });
      }

      const success = await collaborationService.removeCollaborator(eventId, photographerId);

      if (success) {
        res.json({ message: "Collaborator removed successfully" });
      } else {
        res.status(500).json({ error: "Failed to remove collaborator" });
      }
    } catch (error) {
      console.error('Error removing collaborator:', error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get event collaborators
  app.get("/api/events/:eventId/collaborators", requireAuth, async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const collaborators = await collaborationService.getEventCollaborators(eventId);

      // Get user details for each collaborator
      const collaboratorsWithDetails = await Promise.all(
        collaborators.map(async (collab) => {
          const user = await db.select({
            id: users.id,
            email: users.email,
            firstName: users.firstName,
            lastName: users.lastName
          })
          .from(users)
          .where(eq(users.id, collab.photographerId))
          .limit(1);

          return {
            ...collab,
            photographer: user[0] || null
          };
        })
      );

      res.json(collaboratorsWithDetails);
    } catch (error) {
      console.error('Error getting collaborators:', error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create photographer folder
  app.post("/api/events/:eventId/folders/photographer", requirePhotographer, async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const photographerId = req.session.userId!;
      const { name, description } = req.body;

      if (!name) {
        return res.status(400).json({ error: "Folder name is required" });
      }

      const folderId = await collaborationService.createPhotographerFolder(eventId, photographerId, name, description);

      if (folderId) {
        res.json({ folderId, message: "Photographer folder created successfully" });
      } else {
        res.status(403).json({ error: "Permission denied or invalid event" });
      }
    } catch (error) {
      console.error('Error creating photographer folder:', error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get photographer's folders in event
  app.get("/api/events/:eventId/folders/mine", requirePhotographer, async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const photographerId = req.session.userId!;

      const folders = await collaborationService.getPhotographerFolders(eventId, photographerId);
      res.json(folders);
    } catch (error) {
      console.error('Error getting photographer folders:', error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get photographer earnings
  app.get("/api/photographers/:photographerId/earnings", requireAuth, async (req, res) => {
    try {
      const photographerId = parseInt(req.params.photographerId);
      const eventId = req.query.eventId ? parseInt(req.query.eventId as string) : undefined;
      const userId = req.session.userId!;

      // Check if user can view these earnings (self or admin)
      if (photographerId !== userId && req.session.userRole !== "admin") {
        return res.status(403).json({ error: "Access denied" });
      }

      const earnings = await collaborationService.getPhotographerEarnings(photographerId, eventId);
      res.json(earnings);
    } catch (error) {
      console.error('Error getting photographer earnings:', error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get event sales breakdown
  app.get("/api/events/:eventId/sales-breakdown", requireAuth, async (req, res) => {
    try {
      const eventId = parseInt(req.params.eventId);
      const userId = req.session.userId!;

      // Check if user can view sales breakdown (event owner or admin)
      const event = await db.select()
        .from(events)
        .where(eq(events.id, eventId))
        .limit(1);

      if (!event.length) {
        return res.status(404).json({ error: "Event not found" });
      }

      if (event[0].organizerId !== userId && req.session.userRole !== "admin") {
        return res.status(403).json({ error: "Access denied" });
      }

      const salesBreakdown = await collaborationService.getEventSalesBreakdown(eventId);
      res.json(salesBreakdown);
    } catch (error) {
      console.error('Error getting sales breakdown:', error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Check if can upload to folder
  app.get("/api/folders/:folderId/can-upload", requirePhotographer, async (req, res) => {
    try {
      const folderId = parseInt(req.params.folderId);
      const photographerId = req.session.userId!;

      const canUpload = await collaborationService.canUploadToFolder(photographerId, folderId);
      res.json({ canUpload });
    } catch (error) {
      console.error('Error checking upload permission:', error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
}