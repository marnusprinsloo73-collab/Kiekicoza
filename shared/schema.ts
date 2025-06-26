import { pgTable, text, serial, integer, boolean, timestamp, decimal, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull(), // "organizer", "photographer", "buyer", "admin"
  firstName: text("first_name"),
  lastName: text("last_name"),
  isBlocked: boolean("is_blocked").default(false),
  blockReason: text("block_reason"),
  blockedAt: timestamp("blocked_at"),
  blockedBy: integer("blocked_by"), // Admin user ID who blocked this user
  lastLogin: timestamp("last_login"),
  failedLoginAttempts: integer("failed_login_attempts").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  location: text("location"),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  isPublic: boolean("is_public").default(true),
  status: text("status").notNull(), // "upcoming", "active", "archived"
  category: text("category").default("general"), // sports, culture, nature, academic, social, general
  schoolAffiliation: text("school_affiliation"), // oranje_meisieskool, general
  tags: text("tags").array(),
  coverImageUrl: text("cover_image_url"),
  // Cloud storage fields for cover image
  coverStorageProvider: text("cover_storage_provider").default("local"),
  coverStorageKey: text("cover_storage_key"),
  organizerId: integer("organizer_id").notNull(),
  collaboratorIds: integer("collaborator_ids").array().default([]),
  createdAt: timestamp("created_at").defaultNow(),
});

export const folders = pgTable("folders", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  eventId: integer("event_id").notNull(),
  parentFolderId: integer("parent_folder_id"),
  type: text("type").notNull().default("folder"), // "folder" or "gallery"
  isPublic: boolean("is_public").default(true),
  depth: integer("depth").notNull().default(0),
  photographerId: integer("photographer_id"), // Owner of this folder
  isPrivate: boolean("is_private").default(false), // Private to photographer
  path: text("path").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  metadata: text("metadata"), // JSON string for additional properties
  isArchived: boolean("is_archived").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const photos = pgTable("photos", {
  id: serial("id").primaryKey(),
  title: text("title"),
  url: text("url").notNull(),
  thumbnailUrl: text("thumbnail_url"),
  watermarkUrl: text("watermark_url"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  eventId: integer("event_id").notNull(),
  folderId: integer("folder_id"),
  tags: text("tags").array(),
  metadata: text("metadata"), // JSON string
  uploaderId: integer("uploader_id").notNull(),
  photographerId: integer("photographer_id"), // Photo ownership attribution
  folderOwnerId: integer("folder_owner_id"), // Owner of the folder when uploaded
  // Cloud storage fields
  storageProvider: text("storage_provider").default("local"), // "local", "aws", "gcp", etc
  storageKey: text("storage_key"), // Unique key in cloud storage
  thumbnailKey: text("thumbnail_key"), // Thumbnail key in cloud storage
  fileSize: integer("file_size"), // File size in bytes
  contentType: text("content_type"), // MIME type
  // Photo validation and availability
  isAvailable: boolean("is_available").default(true), // Can the photo be sold?
  validationStatus: text("validation_status").default("pending"), // "pending", "approved", "rejected"
  validationNote: text("validation_note"), // Reason for rejection or notes
  lastValidated: timestamp("last_validated"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  buyerEmail: text("buyer_email").notNull(),
  buyerName: text("buyer_name").notNull(),
  photoIds: integer("photo_ids").array().notNull(),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD"),
  status: text("status").notNull(), // "pending", "completed", "failed"
  paymentMethod: text("payment_method"), // "stripe", "paypal", etc.
  paymentIntentId: text("payment_intent_id"),
  shippingAddress: text("shipping_address"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const photoOrders = pgTable("photo_orders", {
  id: text("id").primaryKey(),
  sessionId: text("session_id"),
  buyerEmail: text("buyer_email").notNull(),
  buyerName: text("buyer_name").notNull(),
  phone: text("phone"),
  photoIds: integer("photo_ids").array().notNull(),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("ZAR"),
  status: text("status").notNull(), // "pending", "completed", "failed"
  paymentMethod: text("payment_method").default("payfast"),
  paymentIntentId: text("payment_intent_id"),
  shippingAddress: text("shipping_address"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const carts = pgTable("carts", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull().unique(),
  photoIds: integer("photo_ids").array().notNull().default([]),
  total: decimal("total", { precision: 10, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const downloads = pgTable("downloads", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  photoId: integer("photo_id").notNull(),
  downloadUrl: text("download_url").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  downloadCount: integer("download_count").notNull().default(0),
  maxDownloads: integer("max_downloads").notNull().default(3),
  createdAt: timestamp("created_at").defaultNow(),
});

export const photoDownloads = pgTable("photo_downloads", {
  id: serial("id").primaryKey(),
  orderId: text("order_id").notNull(),
  photoId: integer("photo_id").notNull(),
  downloadUrl: text("download_url").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  downloadCount: integer("download_count").notNull().default(0),
  maxDownloads: integer("max_downloads").notNull().default(5),
  createdAt: timestamp("created_at").defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(), // "collaborator_invite", "event_update", "photo_upload"
  title: text("title").notNull(),
  message: text("message").notNull(),
  eventId: integer("event_id"),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const collaboratorInvites = pgTable("collaborator_invites", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull(),
  inviterUserId: integer("inviter_user_id").notNull(),
  inviteeEmail: text("invitee_email").notNull(),
  inviteeUserId: integer("invitee_user_id"), // null if user doesn't exist yet
  status: text("status").notNull().default("pending"), // "pending", "accepted", "declined"
  inviteToken: text("invite_token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  respondedAt: timestamp("responded_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const abandonedCarts = pgTable("abandoned_carts", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  buyerEmail: text("buyer_email"),
  buyerName: text("buyer_name"),
  photoIds: integer("photo_ids").array().notNull(),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  lastUpdated: timestamp("last_updated").defaultNow(),
  remindersSent: text("reminders_sent").array().default([]), // ['30min', '1hour', '24hours', '3days', '7days']
  converted: boolean("converted").default(false),
  recoveryToken: text("recovery_token"),
  urgencyOffer: text("urgency_offer"), // JSON stored as text for now
  userTimezone: text("user_timezone").default('Africa/Johannesburg'),
  createdAt: timestamp("created_at").defaultNow(),
});

export const adminLogs = pgTable("admin_logs", {
  id: serial("id").primaryKey(),
  adminUserId: integer("admin_user_id").notNull(),
  action: text("action").notNull(), // "user_blocked", "user_unblocked", "password_reset", "content_deleted", etc.
  targetType: text("target_type").notNull(), // "user", "event", "photo", "folder"
  targetId: text("target_id").notNull(),
  details: text("details"), // JSON string with additional details
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertEventSchema = createInsertSchema(events).omit({
  id: true,
  createdAt: true,
}).extend({
  status: z.string().optional(),
});

export const insertFolderSchema = createInsertSchema(folders).omit({
  id: true,
  createdAt: true,
});

export const insertPhotoSchema = createInsertSchema(photos).omit({
  id: true,
  createdAt: true,
});

export const insertOrderSchema = createInsertSchema(orders).omit({
  id: true,
  createdAt: true,
});

export const insertPhotoOrderSchema = createInsertSchema(photoOrders).omit({
  createdAt: true,
});

export const insertCartSchema = createInsertSchema(carts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDownloadSchema = createInsertSchema(downloads).omit({
  id: true,
  createdAt: true,
});

export const insertPhotoDownloadSchema = createInsertSchema(photoDownloads).omit({
  id: true,
  createdAt: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

export const insertCollaboratorInviteSchema = createInsertSchema(collaboratorInvites).omit({
  id: true,
  createdAt: true,
});

// New tables for photographer attribution and collaboration
export const eventCollaborators = pgTable("event_collaborators", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull(),
  photographerId: integer("photographer_id").notNull(),
  role: text("role").notNull().default("collaborator"), // "owner", "collaborator"
  permissions: text("permissions").default('{"canCreateFolders": true, "canUploadToOwn": true}'), // JSON permissions
  joinedAt: timestamp("joined_at").defaultNow(),
  invitedBy: integer("invited_by"), // User who sent the invite
  status: text("status").default("active"), // "active", "pending", "removed"
});

export const photographerSales = pgTable("photographer_sales", {
  id: serial("id").primaryKey(),
  photoId: integer("photo_id").notNull(),
  photographerId: integer("photographer_id").notNull(),
  orderId: text("order_id").notNull(),
  saleAmount: decimal("sale_amount", { precision: 10, scale: 2 }).notNull(),
  commissionRate: decimal("commission_rate", { precision: 5, scale: 2 }).notNull().default("85.00"), // 85% to photographer
  photographerEarnings: decimal("photographer_earnings", { precision: 10, scale: 2 }).notNull(),
  platformCommission: decimal("platform_commission", { precision: 10, scale: 2 }).notNull(),
  eventId: integer("event_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const folderPermissions = pgTable("folder_permissions", {
  id: serial("id").primaryKey(),
  folderId: integer("folder_id").notNull(),
  photographerId: integer("photographer_id").notNull(),
  canUpload: boolean("can_upload").default(false),
  canView: boolean("can_view").default(true),
  canManage: boolean("can_manage").default(false), // Only folder owner
  grantedBy: integer("granted_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas for new tables
export const insertEventCollaboratorSchema = createInsertSchema(eventCollaborators).omit({
  id: true,
  joinedAt: true,
});

export const insertPhotographerSaleSchema = createInsertSchema(photographerSales).omit({
  id: true,
  createdAt: true,
});

export const insertFolderPermissionSchema = createInsertSchema(folderPermissions).omit({
  id: true,
  createdAt: true,
});

// Types for new tables
export type EventCollaborator = typeof eventCollaborators.$inferSelect;
export type InsertEventCollaborator = z.infer<typeof insertEventCollaboratorSchema>;

export type PhotographerSale = typeof photographerSales.$inferSelect;
export type InsertPhotographerSale = z.infer<typeof insertPhotographerSaleSchema>;

export type FolderPermission = typeof folderPermissions.$inferSelect;
export type InsertFolderPermission = z.infer<typeof insertFolderPermissionSchema>;

export const insertAbandonedCartSchema = createInsertSchema(abandonedCarts).omit({
  id: true,
  createdAt: true,
});

export const insertAdminLogSchema = createInsertSchema(adminLogs).omit({
  id: true,
  createdAt: true,
});

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Event = typeof events.$inferSelect;
export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Folder = typeof folders.$inferSelect;
export type InsertFolder = z.infer<typeof insertFolderSchema>;
export type Photo = typeof photos.$inferSelect;
export type InsertPhoto = z.infer<typeof insertPhotoSchema>;
export type Order = typeof orders.$inferSelect;
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type PhotoOrder = typeof photoOrders.$inferSelect;
export type InsertPhotoOrder = z.infer<typeof insertPhotoOrderSchema>;
export type Cart = typeof carts.$inferSelect;
export type InsertCart = z.infer<typeof insertCartSchema>;
export type Download = typeof downloads.$inferSelect;
export type InsertDownload = z.infer<typeof insertDownloadSchema>;
export type PhotoDownload = typeof photoDownloads.$inferSelect;
export type InsertPhotoDownload = z.infer<typeof insertPhotoDownloadSchema>;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type CollaboratorInvite = typeof collaboratorInvites.$inferSelect;
export type InsertCollaboratorInvite = z.infer<typeof insertCollaboratorInviteSchema>;
export type AbandonedCart = typeof abandonedCarts.$inferSelect;
export type InsertAbandonedCart = z.infer<typeof insertAbandonedCartSchema>;
export type AdminLog = typeof adminLogs.$inferSelect;
export type InsertAdminLog = z.infer<typeof insertAdminLogSchema>;
