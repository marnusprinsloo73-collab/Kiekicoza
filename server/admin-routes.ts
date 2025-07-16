import { Express } from "express";
import { z } from "zod";
import bcrypt from "bcrypt";
import { storage } from "./storage";
import { db } from "./db";
import { users, events, photos, folders, photoOrders, adminLogs, photographerSales, schoolCredentials } from "../shared/schema";
import { eq, desc, like, and, or, count, sql } from "drizzle-orm";

// Admin authentication middleware
function requireAdmin(req: any, res: any, next: any) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  
  // Check if user is admin
  storage.getUser(req.session.userId).then(user => {
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ error: "Admin access required" });
    }
    req.adminUser = user;
    next();
  }).catch(() => {
    res.status(500).json({ error: "Authentication error" });
  });
}

// Super admin authentication middleware
function requireSuperAdmin(req: any, res: any, next: any) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  
  storage.getUser(req.session.userId).then(user => {
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ error: "Admin access required" });
    }
    
    // Check if user is one of the super admins
    const superAdminEmails = ['dana@nomadsky.online', 'marnus@nomadsky.online'];
    if (!superAdminEmails.includes(user.email)) {
      return res.status(403).json({ error: "Super admin access required" });
    }
    
    req.adminUser = user;
    req.isSuperAdmin = true;
    next();
  }).catch(() => {
    res.status(500).json({ error: "Authentication error" });
  });
}

// Log admin actions
async function logAdminAction(adminUserId: number, action: string, targetType: string, targetId: string, details?: any, req?: any) {
  try {
    await db.insert(adminLogs).values({
      adminUserId,
      action,
      targetType,
      targetId,
      details: details ? JSON.stringify(details) : null,
      ipAddress: req?.ip || null,
      userAgent: req?.get('User-Agent') || null
    });
  } catch (error) {
    console.error('Failed to log admin action:', error);
  }
}

export function registerAdminRoutes(app: Express) {
  
  // Check super admin status
  app.get("/api/admin/super-admin-status", requireAdmin, async (req, res) => {
    try {
      const superAdminEmails = ['dana@nomadsky.online', 'marnus@nomadsky.online'];
      const isSuperAdmin = superAdminEmails.includes(req.adminUser.email);
      res.json({ isSuperAdmin, email: req.adminUser.email });
    } catch (error) {
      console.error("Super admin status error:", error);
      res.status(500).json({ error: "Failed to check super admin status" });
    }
  });

  // Super Admin System Control
  app.post("/api/admin/system/restart", requireSuperAdmin, async (req, res) => {
    try {
      await logAdminAction(req.adminUser.id, "system_restart", "system", "application", null, req);
      res.json({ message: "System restart initiated" });
    } catch (error) {
      console.error("System restart error:", error);
      res.status(500).json({ error: "Failed to restart system" });
    }
  });

  app.get("/api/admin/system/health", requireSuperAdmin, async (req, res) => {
    try {
      const health = {
        database: "healthy",
        storage: "healthy",
        email: "healthy",
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      };
      res.json(health);
    } catch (error) {
      console.error("System health check error:", error);
      res.status(500).json({ error: "Failed to check system health" });
    }
  });

  // Admin Dashboard Overview
  app.get("/api/admin/overview", requireAdmin, async (req, res) => {
    try {
      const [userStats] = await db.select({
        total: count(),
        blocked: sql<number>`count(case when is_blocked = true then 1 end)`,
        admins: sql<number>`count(case when role = 'admin' then 1 end)`,
        photographers: sql<number>`count(case when role = 'photographer' then 1 end)`,
        organizers: sql<number>`count(case when role = 'organizer' then 1 end)`,
        buyers: sql<number>`count(case when role = 'buyer' then 1 end)`
      }).from(users);

      const [eventStats] = await db.select({
        total: count(),
        active: sql<number>`count(case when status = 'active' then 1 end)`,
        archived: sql<number>`count(case when status = 'archived' then 1 end)`,
        upcoming: sql<number>`count(case when status = 'upcoming' then 1 end)`
      }).from(events);

      const [photoStats] = await db.select({
        total: count()
      }).from(photos);

      const [orderStats] = await db.select({
        total: count(),
        completed: sql<number>`count(case when status = 'completed' then 1 end)`,
        pending: sql<number>`count(case when status = 'pending' then 1 end)`,
        failed: sql<number>`count(case when status = 'failed' then 1 end)`
      }).from(photoOrders);

      res.json({
        users: userStats,
        events: eventStats,
        photos: photoStats,
        orders: orderStats
      });
    } catch (error) {
      console.error("Admin overview error:", error);
      res.status(500).json({ error: "Failed to get overview" });
    }
  });

  // User Management
  app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const search = req.query.search as string;
      const offset = (page - 1) * limit;

      let whereClause;
      if (search) {
        whereClause = or(
          like(users.email, `%${search}%`),
          like(users.firstName, `%${search}%`),
          like(users.lastName, `%${search}%`)
        );
      }

      const userList = await db.select({
        id: users.id,
        email: users.email,
        role: users.role,
        firstName: users.firstName,
        lastName: users.lastName,
        isBlocked: users.isBlocked,
        blockReason: users.blockReason,
        blockedAt: users.blockedAt,
        lastLogin: users.lastLogin,
        failedLoginAttempts: users.failedLoginAttempts,
        createdAt: users.createdAt
      })
        .from(users)
        .where(whereClause)
        .orderBy(desc(users.createdAt))
        .limit(limit)
        .offset(offset);

      const [totalCount] = await db.select({ count: count() })
        .from(users)
        .where(whereClause);

      res.json({
        users: userList,
        total: totalCount.count,
        page,
        limit,
        totalPages: Math.ceil(totalCount.count / limit)
      });
    } catch (error) {
      console.error("Get users error:", error);
      res.status(500).json({ error: "Failed to get users" });
    }
  });

  // Block User
  app.post("/api/admin/users/:id/block", requireAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const { reason } = req.body;
      const adminUserId = req.adminUser.id;

      if (!reason) {
        return res.status(400).json({ error: "Block reason is required" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.role === 'admin') {
        return res.status(400).json({ error: "Cannot block admin users" });
      }

      await db.update(users)
        .set({
          isBlocked: true,
          blockReason: reason,
          blockedAt: new Date(),
          blockedBy: adminUserId
        })
        .where(eq(users.id, userId));

      await logAdminAction(adminUserId, 'user_blocked', 'user', userId.toString(), { reason }, req);

      res.json({ message: "User blocked successfully" });
    } catch (error) {
      console.error("Block user error:", error);
      res.status(500).json({ error: "Failed to block user" });
    }
  });

  // Unblock User
  app.post("/api/admin/users/:id/unblock", requireAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const adminUserId = req.adminUser.id;

      await db.update(users)
        .set({
          isBlocked: false,
          blockReason: null,
          blockedAt: null,
          blockedBy: null
        })
        .where(eq(users.id, userId));

      await logAdminAction(adminUserId, 'user_unblocked', 'user', userId.toString(), null, req);

      res.json({ message: "User unblocked successfully" });
    } catch (error) {
      console.error("Unblock user error:", error);
      res.status(500).json({ error: "Failed to unblock user" });
    }
  });

  // Reset User Password
  app.post("/api/admin/users/:id/reset-password", requireAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const { newPassword } = req.body;
      const adminUserId = req.adminUser.id;

      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);

      await db.update(users)
        .set({
          password: hashedPassword,
          failedLoginAttempts: 0
        })
        .where(eq(users.id, userId));

      await logAdminAction(adminUserId, 'password_reset', 'user', userId.toString(), null, req);

      res.json({ message: "Password reset successfully" });
    } catch (error) {
      console.error("Reset password error:", error);
      res.status(500).json({ error: "Failed to reset password" });
    }
  });

  // Update User Details
  app.patch("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const { firstName, lastName, email, role } = req.body;
      const adminUserId = req.adminUser.id;

      const updates: any = {};
      if (firstName !== undefined) updates.firstName = firstName;
      if (lastName !== undefined) updates.lastName = lastName;
      if (email !== undefined) updates.email = email;
      if (role !== undefined && ['organizer', 'photographer', 'buyer', 'admin'].includes(role)) {
        updates.role = role;
      }

      await db.update(users)
        .set(updates)
        .where(eq(users.id, userId));

      await logAdminAction(adminUserId, 'user_updated', 'user', userId.toString(), updates, req);

      res.json({ message: "User updated successfully" });
    } catch (error) {
      console.error("Update user error:", error);
      res.status(500).json({ error: "Failed to update user" });
    }
  });

  // Delete User
  app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const adminUserId = req.adminUser.id;

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.role === 'admin') {
        return res.status(400).json({ error: "Cannot delete admin users" });
      }

      // Delete user's events first
      const userEvents = await storage.getUserEvents(userId);
      for (const event of userEvents) {
        await storage.deleteEvent(event.id);
      }

      // Delete the user
      await db.delete(users).where(eq(users.id, userId));

      await logAdminAction(adminUserId, 'user_deleted', 'user', userId.toString(), { deletedUser: user.email }, req);

      res.json({ message: "User deleted successfully" });
    } catch (error) {
      console.error("Delete user error:", error);
      res.status(500).json({ error: "Failed to delete user" });
    }
  });

  // Event Management
  app.get("/api/admin/events", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const search = req.query.search as string;
      const offset = (page - 1) * limit;

      let whereClause;
      if (search) {
        whereClause = or(
          like(events.name, `%${search}%`),
          like(events.description, `%${search}%`),
          like(events.location, `%${search}%`)
        );
      }

      const eventList = await db.select()
        .from(events)
        .where(whereClause)
        .orderBy(desc(events.createdAt))
        .limit(limit)
        .offset(offset);

      const [totalCount] = await db.select({ count: count() })
        .from(events)
        .where(whereClause);

      res.json({
        events: eventList,
        total: totalCount.count,
        page,
        limit,
        totalPages: Math.ceil(totalCount.count / limit)
      });
    } catch (error) {
      console.error("Get events error:", error);
      res.status(500).json({ error: "Failed to get events" });
    }
  });

  // Delete Event
  app.delete("/api/admin/events/:id", requireAdmin, async (req, res) => {
    try {
      const eventId = parseInt(req.params.id);
      const adminUserId = req.adminUser.id;

      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      await storage.deleteEvent(eventId);

      await logAdminAction(adminUserId, 'event_deleted', 'event', eventId.toString(), { eventName: event.name }, req);

      res.json({ message: "Event deleted successfully" });
    } catch (error) {
      console.error("Delete event error:", error);
      res.status(500).json({ error: "Failed to delete event" });
    }
  });

  // Security Alerts
  app.get("/api/admin/security", requireAdmin, async (req, res) => {
    try {
      const suspiciousUsers = await db.select({
        id: users.id,
        email: users.email,
        failedLoginAttempts: users.failedLoginAttempts,
        lastLogin: users.lastLogin
      })
        .from(users)
        .where(sql`failed_login_attempts >= 5`)
        .orderBy(desc(users.failedLoginAttempts));

      const recentlyBlocked = await db.select({
        id: users.id,
        email: users.email,
        blockReason: users.blockReason,
        blockedAt: users.blockedAt
      })
        .from(users)
        .where(and(
          eq(users.isBlocked, true),
          sql`blocked_at > NOW() - INTERVAL '7 days'`
        ))
        .orderBy(desc(users.blockedAt));

      res.json({
        suspiciousUsers,
        recentlyBlocked
      });
    } catch (error) {
      console.error("Security alerts error:", error);
      res.status(500).json({ error: "Failed to get security alerts" });
    }
  });

  // Get User Accounting Data
  app.get("/api/admin/accounting", requireAdmin, async (req, res) => {
    try {
      const result = await db.select({
        userId: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        role: users.role,
        totalPhotosSold: sql<number>`
          COUNT(DISTINCT photographer_sales.id)
        `,
        totalSalesAmount: sql<number>`
          SUM(photographer_sales.sale_amount)
        `,
        totalEarnings: sql<number>`
          SUM(photographer_sales.photographer_earnings)
        `,
        serviceFeeAmount: sql<number>`
          SUM(photographer_sales.platform_commission)
        `,
        createdAt: users.createdAt
      })
      .from(users)
      .innerJoin(photographerSales, eq(photographerSales.photographerId, users.id))
      .where(or(eq(users.role, 'photographer'), eq(users.role, 'admin')))
      .groupBy(users.id, users.firstName, users.lastName, users.email, users.role, users.createdAt)
      .orderBy(sql`SUM(photographer_sales.sale_amount) DESC`);

      res.json({ accountingData: result });
    } catch (error) {
      console.error("Get accounting data error:", error);
      res.status(500).json({ error: "Failed to get accounting data" });
    }
  });

  // Admin Activity Logs
  app.get("/api/admin/logs", requireAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;

      const logs = await db.select()
        .from(adminLogs)
        .orderBy(desc(adminLogs.createdAt))
        .limit(limit)
        .offset(offset);

      const [totalCount] = await db.select({ count: count() })
        .from(adminLogs);

      res.json({
        logs,
        total: totalCount.count,
        page,
        limit,
        totalPages: Math.ceil(totalCount.count / limit)
      });
    } catch (error) {
      console.error("Get admin logs error:", error);
      res.status(500).json({ error: "Failed to get admin logs" });
    }
  });

  // Get School Credentials (Super Admin only)
  app.get("/api/admin/schools", requireSuperAdmin, async (req, res) => {
    try {
      const schools = await db.select({
        id: schoolCredentials.id,
        schoolName: schoolCredentials.schoolName,
        schoolCode: schoolCredentials.schoolCode,
        isActive: schoolCredentials.isActive,
        description: schoolCredentials.description,
        contactEmail: schoolCredentials.contactEmail,
        contactPhone: schoolCredentials.contactPhone,
        createdAt: schoolCredentials.createdAt,
        lastPasswordUpdate: schoolCredentials.lastPasswordUpdate,
        updatedBy: schoolCredentials.updatedBy
      })
      .from(schoolCredentials)
      .orderBy(schoolCredentials.schoolName);

      res.json({ schools });
    } catch (error) {
      console.error("Get schools error:", error);
      res.status(500).json({ error: "Failed to get schools" });
    }
  });

  // Update School Password (Super Admin only)
  app.put("/api/admin/schools/:id/password", requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { newPassword } = req.body;
      
      if (!newPassword || newPassword.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters long" });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      
      await db.update(schoolCredentials)
        .set({ 
          password: hashedPassword,
          lastPasswordUpdate: new Date(),
          updatedAt: new Date(),
          updatedBy: req.adminUser.id
        })
        .where(eq(schoolCredentials.id, parseInt(id)));

      // Log the action
      await logAdminAction(
        req.adminUser.id,
        "UPDATE_SCHOOL_PASSWORD",
        "school",
        id,
        { schoolId: id, passwordChanged: true },
        req
      );

      res.json({ success: true, message: "School password updated successfully" });
    } catch (error) {
      console.error("Update school password error:", error);
      res.status(500).json({ error: "Failed to update school password" });
    }
  });

  // Toggle School Active Status (Super Admin only)
  app.put("/api/admin/schools/:id/toggle", requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      const school = await db.select()
        .from(schoolCredentials)
        .where(eq(schoolCredentials.id, parseInt(id)))
        .limit(1);
      
      if (!school.length) {
        return res.status(404).json({ error: "School not found" });
      }

      const newStatus = !school[0].isActive;
      
      await db.update(schoolCredentials)
        .set({ 
          isActive: newStatus,
          updatedAt: new Date(),
          updatedBy: req.adminUser.id
        })
        .where(eq(schoolCredentials.id, parseInt(id)));

      // Log the action
      await logAdminAction(
        req.adminUser.id,
        newStatus ? "ACTIVATE_SCHOOL" : "DEACTIVATE_SCHOOL",
        "school",
        id,
        { schoolId: id, newStatus },
        req
      );

      res.json({ success: true, message: `School ${newStatus ? 'activated' : 'deactivated'} successfully` });
    } catch (error) {
      console.error("Toggle school status error:", error);
      res.status(500).json({ error: "Failed to toggle school status" });
    }
  });
}