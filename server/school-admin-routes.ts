import { Express } from "express";
import { db } from "./db";
import { schoolAdmins, schools, users, events, photos, adminLogs } from "@shared/schema";
import { eq, and, desc, count, sql } from "drizzle-orm";

function requireAuth(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

function requireSchoolAdmin(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  
  if (req.session.userRole !== "school" && req.session.userRole !== "admin") {
    return res.status(403).json({ error: "School admin access required" });
  }
  
  next();
}

export function registerSchoolAdminRoutes(app: Express) {
  
  // Get school analytics
  app.get('/api/schools/:schoolId/analytics', requireSchoolAdmin, async (req: any, res) => {
    try {
      const { schoolId } = req.params;
      const userId = req.session.userId;

      // Verify user has access to this school
      const school = await db.query.schools.findFirst({
        where: eq(schools.id, parseInt(schoolId))
      });

      if (!school || school.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Get basic counts
      const schoolEvents = await db.select({ count: count() })
        .from(events)
        .where(eq(events.organizerId, school.userId));

      const schoolPhotos = await db.select({ count: count() })
        .from(photos)
        .innerJoin(events, eq(photos.eventId, events.id))
        .where(eq(events.organizerId, school.userId));

      // Mock analytics data for development
      const analytics = {
        totalEvents: schoolEvents[0]?.count || 0,
        totalPhotos: schoolPhotos[0]?.count || 0,
        totalViews: Math.floor(Math.random() * 5000) + 1000,
        totalDownloads: Math.floor(Math.random() * 500) + 100,
        eventsThisMonth: Math.floor(Math.random() * 10) + 1,
        photosThisMonth: Math.floor(Math.random() * 100) + 20,
        viewsThisMonth: Math.floor(Math.random() * 1000) + 200,
        downloadsThisMonth: Math.floor(Math.random() * 50) + 10,
        monthlyGrowth: {
          events: Math.floor(Math.random() * 20) + 5,
          photos: Math.floor(Math.random() * 30) + 10,
          views: Math.floor(Math.random() * 25) + 8
        },
        topEvents: []
      };

      res.json(analytics);
    } catch (error) {
      console.error("Error fetching school analytics:", error);
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  // Get school admins
  app.get('/api/schools/:schoolId/admins', requireSchoolAdmin, async (req: any, res) => {
    try {
      const { schoolId } = req.params;
      const userId = req.session.userId;

      // Verify user has access to this school
      const school = await db.query.schools.findFirst({
        where: eq(schools.id, parseInt(schoolId))
      });

      if (!school || school.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const admins = await db.query.schoolAdmins.findMany({
        where: eq(schoolAdmins.schoolId, parseInt(schoolId)),
        with: {
          user: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              email: true
            }
          }
        }
      });

      res.json(admins);
    } catch (error) {
      console.error("Error fetching school admins:", error);
      res.status(500).json({ error: "Failed to fetch admins" });
    }
  });

  // Invite new admin
  app.post('/api/schools/:schoolId/invite-admin', requireSchoolAdmin, async (req: any, res) => {
    try {
      const { schoolId } = req.params;
      const { email, role } = req.body;
      const userId = req.session.userId;

      // Verify user has access to this school
      const school = await db.query.schools.findFirst({
        where: eq(schools.id, parseInt(schoolId))
      });

      if (!school || school.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Check if user exists
      const inviteeUser = await db.query.users.findFirst({
        where: eq(users.email, email)
      });

      if (!inviteeUser) {
        return res.status(404).json({ error: "User not found. They must register first." });
      }

      // Check if already an admin
      const existingAdmin = await db.query.schoolAdmins.findFirst({
        where: and(
          eq(schoolAdmins.schoolId, parseInt(schoolId)),
          eq(schoolAdmins.userId, inviteeUser.id)
        )
      });

      if (existingAdmin) {
        return res.status(400).json({ error: "User is already an admin of this school" });
      }

      // Create admin record
      const [newAdmin] = await db.insert(schoolAdmins).values({
        schoolId: parseInt(schoolId),
        userId: inviteeUser.id,
        role,
        invitedBy: userId,
        permissions: getDefaultPermissions(role)
      }).returning();

      // Log the action
      await db.insert(adminLogs).values({
        adminUserId: userId,
        action: "admin_invited",
        targetType: "user",
        targetId: inviteeUser.id.toString(),
        details: `Invited ${email} as ${role} for school ${school.schoolName}`
      });

      res.json({ message: "Admin invited successfully", admin: newAdmin });
    } catch (error) {
      console.error("Error inviting admin:", error);
      res.status(500).json({ error: "Failed to invite admin" });
    }
  });

  // Remove admin
  app.delete('/api/schools/:schoolId/admins/:adminId', requireSchoolAdmin, async (req: any, res) => {
    try {
      const { schoolId, adminId } = req.params;
      const userId = req.session.userId;

      // Verify user has access to this school
      const school = await db.query.schools.findFirst({
        where: eq(schools.id, parseInt(schoolId))
      });

      if (!school || school.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Get admin details for logging
      const adminToRemove = await db.query.schoolAdmins.findFirst({
        where: eq(schoolAdmins.id, parseInt(adminId)),
        with: {
          user: true
        }
      });

      if (!adminToRemove) {
        return res.status(404).json({ error: "Admin not found" });
      }

      // Remove admin
      await db.delete(schoolAdmins)
        .where(eq(schoolAdmins.id, parseInt(adminId)));

      // Log the action
      await db.insert(adminLogs).values({
        adminUserId: userId,
        action: "admin_removed",
        targetType: "user",
        targetId: adminToRemove.userId.toString(),
        details: `Removed admin access for ${adminToRemove.user?.email} from school ${school.schoolName}`
      });

      res.json({ message: "Admin removed successfully" });
    } catch (error) {
      console.error("Error removing admin:", error);
      res.status(500).json({ error: "Failed to remove admin" });
    }
  });

  // Get pending photo approvals
  app.get('/api/schools/:schoolId/pending-photos', requireSchoolAdmin, async (req: any, res) => {
    try {
      const { schoolId } = req.params;
      const userId = req.session.userId;

      // Verify user has access to this school
      const school = await db.query.schools.findFirst({
        where: eq(schools.id, parseInt(schoolId))
      });

      if (!school || school.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Get pending photos from school events
      const pendingPhotos = await db.query.photos.findMany({
        where: and(
          eq(photos.validationStatus, "pending"),
          sql`${photos.eventId} IN (SELECT id FROM ${events} WHERE ${events.organizerId} = ${school.userId})`
        ),
        with: {
          event: {
            columns: {
              name: true
            }
          }
        },
        orderBy: desc(photos.createdAt),
        limit: 50
      });

      // Add event name to each photo
      const photosWithEventName = pendingPhotos.map(photo => ({
        ...photo,
        eventName: photo.event?.name || 'Unknown Event'
      }));

      res.json(photosWithEventName);
    } catch (error) {
      console.error("Error fetching pending photos:", error);
      res.status(500).json({ error: "Failed to fetch pending photos" });
    }
  });

  // Approve/reject photo
  app.post('/api/schools/:schoolId/photos/:photoId/:action', requireSchoolAdmin, async (req: any, res) => {
    try {
      const { schoolId, photoId, action } = req.params;
      const userId = req.session.userId;

      if (!['approve', 'reject'].includes(action)) {
        return res.status(400).json({ error: "Invalid action" });
      }

      // Verify user has access to this school
      const school = await db.query.schools.findFirst({
        where: eq(schools.id, parseInt(schoolId))
      });

      if (!school || school.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Update photo status
      const newStatus = action === 'approve' ? 'approved' : 'rejected';
      await db.update(photos)
        .set({
          validationStatus: newStatus,
          lastValidated: new Date(),
          isAvailable: action === 'approve'
        })
        .where(eq(photos.id, parseInt(photoId)));

      // Log the action
      await db.insert(adminLogs).values({
        adminUserId: userId,
        action: `photo_${action}d`,
        targetType: "photo",
        targetId: photoId,
        details: `${action === 'approve' ? 'Approved' : 'Rejected'} photo for school ${school.schoolName}`
      });

      res.json({ message: `Photo ${action}d successfully` });
    } catch (error) {
      console.error(`Error ${req.params.action}ing photo:`, error);
      res.status(500).json({ error: `Failed to ${req.params.action} photo` });
    }
  });

  // Get activity logs
  app.get('/api/schools/:schoolId/activity-logs', requireSchoolAdmin, async (req: any, res) => {
    try {
      const { schoolId } = req.params;
      const userId = req.session.userId;

      // Verify user has access to this school
      const school = await db.query.schools.findFirst({
        where: eq(schools.id, parseInt(schoolId))
      });

      if (!school || school.userId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const logs = await db.query.adminLogs.findMany({
        where: eq(adminLogs.adminUserId, userId),
        with: {
          adminUser: {
            columns: {
              firstName: true,
              lastName: true,
              email: true
            }
          }
        },
        orderBy: desc(adminLogs.createdAt),
        limit: 50
      });

      res.json(logs);
    } catch (error) {
      console.error("Error fetching activity logs:", error);
      res.status(500).json({ error: "Failed to fetch activity logs" });
    }
  });
}

function getDefaultPermissions(role: string) {
  const permissions = {
    admin: {
      canCreateEvents: true,
      canManageAdmins: false,
      canEditPage: true,
      canUploadPhotos: true,
      canManageCollaborators: true,
      canViewAnalytics: true,
      canApprovePhotos: true
    },
    editor: {
      canCreateEvents: false,
      canManageAdmins: false,
      canEditPage: true,
      canUploadPhotos: true,
      canManageCollaborators: false,
      canViewAnalytics: false,
      canApprovePhotos: true
    },
    viewer: {
      canCreateEvents: false,
      canManageAdmins: false,
      canEditPage: false,
      canUploadPhotos: false,
      canManageCollaborators: false,
      canViewAnalytics: true,
      canApprovePhotos: false
    }
  };

  return permissions[role as keyof typeof permissions] || permissions.viewer;
}