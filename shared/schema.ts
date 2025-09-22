import { pgTable, text, varchar, serial, integer, boolean, timestamp, decimal, jsonb, index } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull(), // "organizer", "photographer", "buyer", "admin", "school", "super_admin"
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

// Password reset tokens table
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"), // Track when token was used
  createdAt: timestamp("created_at").defaultNow(),
});

// Enhanced photographer profiles for marketplace features
export const photographerProfiles = pgTable("photographer_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  displayName: text("display_name"),
  bio: text("bio"),
  specialties: text("specialties").array(), // ["wedding", "portrait", "event", "nature"]
  location: text("location"),
  website: text("website"),
  socialInstagram: text("social_instagram"),
  socialFacebook: text("social_facebook"),
  socialTwitter: text("social_twitter"),
  profileImageUrl: text("profile_image_url"),
  coverImageUrl: text("cover_image_url"),
  profileImageKey: text("profile_image_key"), // Cloud storage key
  coverImageKey: text("cover_image_key"), // Cloud storage key
  yearsExperience: integer("years_experience"),
  equipmentList: text("equipment_list").array(),
  servicesOffered: text("services_offered").array(),
  portfolioUrls: text("portfolio_urls").array(),
  minimumBookingFee: decimal("minimum_booking_fee", { precision: 10, scale: 2 }),
  hourlyRate: decimal("hourly_rate", { precision: 10, scale: 2 }),
  isAvailableForBooking: boolean("is_available_for_booking").default(true),
  completionPercentage: integer("completion_percentage").default(0),
  profileViews: integer("profile_views").default(0),
  totalSales: decimal("total_sales", { precision: 10, scale: 2 }).default("0"),
  totalPhotos: integer("total_photos").default(0),
  avgRating: decimal("avg_rating", { precision: 3, scale: 2 }).default("0"),
  totalReviews: integer("total_reviews").default(0),
  isVerified: boolean("is_verified").default(false),
  verificationBadges: text("verification_badges").array().default([]),
  
  // Banking and payment information
  bankAccountName: text("bank_account_name"),
  bankAccountNumber: text("bank_account_number"),
  bankName: text("bank_name"),
  bankBranch: text("bank_branch"),
  bankBranchCode: text("bank_branch_code"),
  
  // Contact information
  phoneNumber: text("phone_number"),
  whatsappNumber: text("whatsapp_number"),
  businessAddress: text("business_address"),
  businessName: text("business_name"),
  businessType: text("business_type"), // "individual", "company", "partnership"
  taxId: text("tax_id"),
  idNumber: text("id_number"),
  
  // Pricing and services
  packageDetails: jsonb("package_details"), // Array of service packages
  travelFees: decimal("travel_fees", { precision: 10, scale: 2 }),
  equipmentRental: boolean("equipment_rental").default(false),
  equipmentRentalRates: jsonb("equipment_rental_rates"),
  
  // Availability and booking
  workingHours: jsonb("working_hours"), // Daily schedule
  blackoutDates: text("blackout_dates").array(),
  bookingLeadTime: integer("booking_lead_time").default(7), // Days in advance
  maxBookingsPerDay: integer("max_bookings_per_day").default(1),
  
  // Professional details
  certifications: text("certifications").array(),
  awards: text("awards").array(),
  languages: text("languages").array(),
  
  // Legal compliance
  termsAccepted: boolean("terms_accepted").default(false),
  termsAcceptedAt: timestamp("terms_accepted_at"),
  privacyPolicyAccepted: boolean("privacy_policy_accepted").default(false),
  privacyPolicyAcceptedAt: timestamp("privacy_policy_accepted_at"),
  
  // Profile completion tracking
  onboardingCompleted: boolean("onboarding_completed").default(false),
  onboardingStep: integer("onboarding_step").default(1),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Photo analytics for AI-powered discovery
export const photoAnalytics = pgTable("photo_analytics", {
  id: serial("id").primaryKey(),
  photoId: integer("photo_id").notNull(),
  views: integer("views").default(0),
  cartAdds: integer("cart_adds").default(0),
  purchases: integer("purchases").default(0),
  shares: integer("shares").default(0),
  likes: integer("likes").default(0),
  downloads: integer("downloads").default(0),
  searchAppearances: integer("search_appearances").default(0),
  aiTags: text("ai_tags").array(), // AI-generated tags for similarity
  colorPalette: text("color_palette").array(), // Dominant colors
  similarityVector: text("similarity_vector"), // Embedding for similarity search
  lastViewed: timestamp("last_viewed"),
  lastAnalyzed: timestamp("last_analyzed"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Social sharing tracking
export const socialShares = pgTable("social_shares", {
  id: serial("id").primaryKey(),
  photoId: integer("photo_id").notNull(),
  eventId: integer("event_id").notNull(),
  platform: text("platform").notNull(), // "facebook", "instagram", "twitter", "whatsapp"
  sharedBy: text("shared_by"), // User identifier or session
  shareUrl: text("share_url"),
  referralCode: text("referral_code"), // Track conversions from shares
  clickCount: integer("click_count").default(0),
  conversionCount: integer("conversion_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Enhanced event sourcing for audit trails
export const eventLogs = pgTable("event_logs", {
  id: serial("id").primaryKey(),
  eventType: text("event_type").notNull(), // "photo_uploaded", "sale_completed", "profile_updated"
  aggregateId: text("aggregate_id").notNull(), // ID of the entity
  aggregateType: text("aggregate_type").notNull(), // "photo", "user", "order"
  eventData: jsonb("event_data").notNull(),
  userId: integer("user_id"),
  sessionId: text("session_id"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  timestamp: timestamp("timestamp").defaultNow(),
});

// Background job processing queue
export const jobQueue = pgTable("job_queue", {
  id: serial("id").primaryKey(),
  jobType: text("job_type").notNull(), // "image_processing", "email_send", "ai_analysis"
  jobData: jsonb("job_data").notNull(),
  status: text("status").notNull().default("pending"), // "pending", "processing", "completed", "failed"
  priority: integer("priority").default(0), // Higher numbers = higher priority
  attempts: integer("attempts").default(0),
  maxAttempts: integer("max_attempts").default(3),
  processAfter: timestamp("process_after").defaultNow(),
  processedAt: timestamp("processed_at"),
  completedAt: timestamp("completed_at"),
  failedAt: timestamp("failed_at"),
  error: text("error"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").unique(), // SEO-friendly URL slug based on event name
  description: text("description"),
  location: text("location"),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  isPublic: boolean("is_public").default(true),
  status: text("status").notNull(), // "upcoming", "active", "archived"
  category: text("category").default("general"), // For school events: "class", "individual", "sports". For general events: sports, culture, nature, academic, social, general
  schoolAffiliation: text("school_affiliation"), // oranje_meisieskool, general
  tags: text("tags").array(),
  coverImageUrl: text("cover_image_url"),
  // Cloud storage fields for cover image
  coverStorageProvider: text("cover_storage_provider").default("local"),
  coverStorageKey: text("cover_storage_key"),
  organizerId: integer("organizer_id").notNull(),
  collaboratorIds: integer("collaborator_ids").array().default([]),
  defaultPhotoPrice: decimal("default_photo_price", { precision: 10, scale: 2 }).default("25.00"),
  schoolPassword: text("school_password"), // Password protection for school-affiliated events
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  slugIdx: index("events_slug_idx").on(table.slug),
}));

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
  data: jsonb("data"),
  eventId: integer("event_id"),
  photoId: integer("photo_id"),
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
  message: text("message"), // optional message from inviter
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

// Event subscriptions for photo upload notifications
export const eventSubscriptions = pgTable("event_subscriptions", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull(),
  subscriberEmail: text("subscriber_email").notNull(),
  subscriberName: text("subscriber_name"),
  isActive: boolean("is_active").default(true),
  userId: integer("user_id"), // Optional - for registered users
  subscriptionSource: text("subscription_source").default("button"), // "button", "exit_intent", "mobile_prompt"
  unsubscribeToken: text("unsubscribe_token").notNull().unique(),
  notificationsSent: integer("notifications_sent").default(0),
  lastNotificationSent: timestamp("last_notification_sent"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // Unique constraint to prevent duplicate subscriptions
  uniqueSubscription: index('unique_event_subscriber').on(table.eventId, table.subscriberEmail),
}));

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
}).extend({
  email: z.string().email("Please enter a valid email address").min(1, "Email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.string().min(1, "Please select an account type"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
});

export const insertEventSchema = createInsertSchema(events).omit({
  id: true,
  createdAt: true,
}).extend({
  status: z.string().optional(),
  isPublic: z.coerce.boolean().optional(),
  category: z.string().min(1).optional(),
  schoolPassword: z.string().min(1).optional().nullable(),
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

export const insertPhotographerProfileSchema = createInsertSchema(photographerProfiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  // Validation for banking information
  bankAccountNumber: z.string().optional(),
  bankName: z.string().optional(),
  
  // Validation for contact information
  phoneNumber: z.string().optional(),
  whatsappNumber: z.string().optional(),
  
  // Validation for business information
  businessType: z.enum(['individual', 'company', 'partnership']).optional(),
  
  // Validation for legal compliance
  termsAccepted: z.boolean().default(false),
  privacyPolicyAccepted: z.boolean().default(false),
});

export const insertPhotoAnalyticsSchema = createInsertSchema(photoAnalytics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSocialShareSchema = createInsertSchema(socialShares).omit({
  id: true,
  createdAt: true,
});

export const insertEventLogSchema = createInsertSchema(eventLogs).omit({
  id: true,
  timestamp: true,
});

export const insertJobQueueSchema = createInsertSchema(jobQueue).omit({
  id: true,
  createdAt: true,
});

export const insertAbandonedCartSchema = createInsertSchema(abandonedCarts).omit({
  id: true,
  createdAt: true,
});

export const insertAdminLogSchema = createInsertSchema(adminLogs).omit({
  id: true,
  createdAt: true,
});

export const insertCollaboratorInviteSchema = createInsertSchema(collaboratorInvites).omit({
  id: true,
  createdAt: true,
});

export const insertPasswordResetTokenSchema = createInsertSchema(passwordResetTokens).omit({
  id: true,
  createdAt: true,
});

export const insertEventSubscriptionSchema = createInsertSchema(eventSubscriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  subscriberEmail: z.string().email(),
  subscriberName: z.string().min(1, "Name is required"),
});

// Types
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
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type InsertPasswordResetToken = z.infer<typeof insertPasswordResetTokenSchema>;
export type EventSubscription = typeof eventSubscriptions.$inferSelect;
export type InsertEventSubscription = z.infer<typeof insertEventSubscriptionSchema>;

// New types for enhanced features
export type PhotographerProfile = typeof photographerProfiles.$inferSelect;
export type InsertPhotographerProfile = z.infer<typeof insertPhotographerProfileSchema>;
export type PhotoAnalytics = typeof photoAnalytics.$inferSelect;
export type InsertPhotoAnalytics = z.infer<typeof insertPhotoAnalyticsSchema>;
export type SocialShare = typeof socialShares.$inferSelect;
export type InsertSocialShare = z.infer<typeof insertSocialShareSchema>;
export type EventLog = typeof eventLogs.$inferSelect;
export type InsertEventLog = z.infer<typeof insertEventLogSchema>;
export type JobQueue = typeof jobQueue.$inferSelect;
export type InsertJobQueue = z.infer<typeof insertJobQueueSchema>;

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
  commissionRate: decimal("commission_rate", { precision: 5, scale: 2 }).notNull().default("90.00"), // 90% to photographer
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

// Sessions table for authentication
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// Photographer Partnership System
export const photographerPartnerships = pgTable("photographer_partnerships", {
  id: serial("id").primaryKey(),
  photographer1Id: integer("photographer_1_id").notNull(),
  photographer2Id: integer("photographer_2_id").notNull(),
  status: text("status").notNull().default("active"),
  partnershipType: text("partnership_type").notNull().default("regular"),
  collaborationCount: integer("collaboration_count").default(0),
  totalEarnings: decimal("total_earnings", { precision: 10, scale: 2 }).default("0"),
  avgRating: decimal("avg_rating", { precision: 3, scale: 2 }).default("0"),
  createdAt: timestamp("created_at").defaultNow(),
  lastCollaboration: timestamp("last_collaboration"),
});

export const partnershipRequests = pgTable("partnership_requests", {
  id: serial("id").primaryKey(),
  requesterId: integer("requester_id").notNull(),
  partnerId: integer("partner_id").notNull(),
  status: text("status").notNull().default("pending"),
  message: text("message"),
  createdAt: timestamp("created_at").defaultNow(),
  respondedAt: timestamp("responded_at"),
  expiresAt: timestamp("expires_at").notNull(),
});

export const collaborationInvites = pgTable("collaboration_invites", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull(),
  inviterId: integer("inviter_id").notNull(),
  inviteeId: integer("invitee_id").notNull(),
  status: text("status").notNull().default("pending"),
  role: text("role").notNull(),
  message: text("message"),
  permissions: jsonb("permissions").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
  respondedAt: timestamp("responded_at"),
});

export type InsertPhotographerPartnership = typeof photographerPartnerships.$inferInsert;
export type PhotographerPartnership = typeof photographerPartnerships.$inferSelect;

export type InsertPartnershipRequest = typeof partnershipRequests.$inferInsert;
export type PartnershipRequest = typeof partnershipRequests.$inferSelect;

export type InsertCollaborationInvite = typeof collaborationInvites.$inferInsert;
export type CollaborationInvite = typeof collaborationInvites.$inferSelect;

// School Management System for Protected Access
export const schoolCredentials = pgTable("school_credentials", {
  id: serial("id").primaryKey(),
  schoolName: text("school_name").notNull().unique(),
  schoolCode: text("school_code").notNull().unique(), // oranje_meisieskool, etc.
  password: text("password").notNull(), // Hashed password for school page access
  isActive: boolean("is_active").default(true),
  description: text("description"), // Brief description of the school
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  lastPasswordUpdate: timestamp("last_password_update"),
  updatedBy: integer("updated_by"), // Admin user ID who last updated
});

export const insertSchoolCredentialsSchema = createInsertSchema(schoolCredentials);
export type InsertSchoolCredentials = z.infer<typeof insertSchoolCredentialsSchema>;
export type SelectSchoolCredentials = typeof schoolCredentials.$inferSelect;

// Comprehensive School Account System
export const schools = pgTable("schools", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(), // The school's main account user
  schoolName: text("school_name").notNull().unique(),
  schoolCode: text("school_code").notNull().unique(), // URL-friendly identifier
  email: text("email").notNull().unique(),
  phoneNumber: text("phone_number"),
  address: text("address"),
  website: text("website"),
  establishedYear: integer("established_year"),
  studentCount: integer("student_count"),
  description: text("description"),
  logoUrl: text("logo_url"),
  logoKey: text("logo_key"), // Cloud storage key
  isActive: boolean("is_active").default(true),
  isVerified: boolean("is_verified").default(false),
  isPublic: boolean("is_public").default(false), // Controls public visibility of school page
  completionPercentage: integer("completion_percentage").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const schoolAdmins = pgTable("school_admins", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").notNull(),
  userId: integer("user_id").notNull(),
  role: text("role").notNull().default("admin"), // "admin", "super_admin", "editor"
  permissions: jsonb("permissions").notNull().default({
    canCreateEvents: true,
    canManageAdmins: false,
    canEditPage: true,
    canUploadPhotos: true,
    canManageCollaborators: true,
    canViewAnalytics: true
  }),
  invitedBy: integer("invited_by"), // User ID who invited this admin
  joinedAt: timestamp("joined_at").defaultNow(),
  isActive: boolean("is_active").default(true),
});

export const schoolPages = pgTable("school_pages", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").notNull().unique(),
  
  // Hero Section - Up to 10 rotating images
  heroImages: jsonb("hero_images").default([]), // Array of {url, key, caption, order}
  heroTitle: text("hero_title"),
  heroSubtitle: text("hero_subtitle"),
  
  // About Section
  aboutTitle: text("about_title").default("About Our School"),
  aboutContent: text("about_content"),
  aboutImages: jsonb("about_images").default([]), // Array of {url, key, caption}
  
  // Custom sections (can be extended)
  customSections: jsonb("custom_sections").default([]), // Array of custom content blocks
  
  // SEO and metadata
  metaTitle: text("meta_title"),
  metaDescription: text("meta_description"),
  keywords: text("keywords").array(),
  
  // Display settings
  showUpcomingEvents: boolean("show_upcoming_events").default(true),
  eventsPerPage: integer("events_per_page").default(6),
  primaryColor: text("primary_color").default("#f97316"), // Orange theme
  secondaryColor: text("secondary_color").default("#1e3a8a"), // Navy theme
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  lastEditedBy: integer("last_edited_by"), // Admin user ID
});

// Insert schemas and types for school tables
export const insertSchoolSchema = createInsertSchema(schools).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSchoolAdminSchema = createInsertSchema(schoolAdmins).omit({
  id: true,
  joinedAt: true,
});

export const insertSchoolPageSchema = createInsertSchema(schoolPages).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type School = typeof schools.$inferSelect;
export type InsertSchool = z.infer<typeof insertSchoolSchema>;

export type SchoolAdmin = typeof schoolAdmins.$inferSelect;
export type InsertSchoolAdmin = z.infer<typeof insertSchoolAdminSchema>;

export type SchoolPage = typeof schoolPages.$inferSelect;
export type InsertSchoolPage = z.infer<typeof insertSchoolPageSchema>;

// Parent notification preferences  
export const parentNotifications = pgTable("parent_notifications", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  newPhotos: boolean("new_photos").default(true).notNull(),
  newEvents: boolean("new_events").default(true).notNull(),
  eventReminders: boolean("event_reminders").default(true).notNull(),
  weeklyDigest: boolean("weekly_digest").default(false).notNull(),
  schoolUpdates: boolean("school_updates").default(true).notNull(),
  frequency: text("frequency").default("immediate").notNull(), // "immediate", "daily", "weekly"
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type ParentNotification = typeof parentNotifications.$inferSelect;

// Event protection settings for enhanced security
export const eventProtection = pgTable("event_protection", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").references(() => events.id).notNull().unique(),
  isProtected: boolean("is_protected").default(false).notNull(),
  requiresPassword: boolean("requires_password").default(false).notNull(),
  passwordHash: text("password_hash"), // Hashed password
  allowsGuestAccess: boolean("allows_guest_access").default(true).notNull(),
  passwordStrength: text("password_strength").default("medium").notNull(), // "weak", "medium", "strong"
  accessLevel: text("access_level").default("public").notNull(), // "public", "restricted", "private"
  allowedDomains: text("allowed_domains").array().default([]), // Email domains for restricted access
  maxAttempts: integer("max_attempts").default(3).notNull(),
  autoLockDuration: integer("auto_lock_duration").default(24).notNull(), // Hours
  parentalConsent: boolean("parental_consent").default(false).notNull(),
  ageVerification: boolean("age_verification").default(false).notNull(),
  downloadRestrictions: boolean("download_restrictions").default(false).notNull(),
  accessMessage: text("access_message"), // Custom message for protected events
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by").references(() => users.id), // Admin who last updated
});

export type EventProtection = typeof eventProtection.$inferSelect;

// =========================================================================
// DRIZZLE ORM RELATIONS - Required for .with() queries and joins
// =========================================================================

// Users relations
export const usersRelations = relations(users, ({ many }) => ({
  schools: many(schools),
  adminLogs: many(adminLogs),
  schoolAdmins: many(schoolAdmins),
}));

// Schools relations  
export const schoolsRelations = relations(schools, ({ one, many }) => ({
  user: one(users, {
    fields: [schools.userId],
    references: [users.id],
  }),
  schoolPage: one(schoolPages, {
    fields: [schools.id],
    references: [schoolPages.schoolId],
  }),
  admins: many(schoolAdmins),
}));

// School pages relations
export const schoolPagesRelations = relations(schoolPages, ({ one }) => ({
  school: one(schools, {
    fields: [schoolPages.schoolId],
    references: [schools.id],
  }),
}));

// School admins relations
export const schoolAdminsRelations = relations(schoolAdmins, ({ one }) => ({
  user: one(users, {
    fields: [schoolAdmins.userId],
    references: [users.id],
  }),
  school: one(schools, {
    fields: [schoolAdmins.schoolId],
    references: [schools.id],
  }),
}));

// Admin logs relations
export const adminLogsRelations = relations(adminLogs, ({ one }) => ({
  adminUser: one(users, {
    fields: [adminLogs.adminUserId],
    references: [users.id],
  }),
}));

// Events relations
export const eventsRelations = relations(events, ({ one, many }) => ({
  organizer: one(users, {
    fields: [events.organizerId],
    references: [users.id],
  }),
  photos: many(photos),
  folders: many(folders),
}));

// Photos relations  
export const photosRelations = relations(photos, ({ one }) => ({
  event: one(events, {
    fields: [photos.eventId],
    references: [events.id],
  }),
  uploader: one(users, {
    fields: [photos.uploaderId],
    references: [users.id],
  }),
  photographer: one(users, {
    fields: [photos.photographerId],  
    references: [users.id],
  }),
  folder: one(folders, {
    fields: [photos.folderId],
    references: [folders.id],
  }),
}));

// Folders relations
export const foldersRelations = relations(folders, ({ one, many }) => ({
  event: one(events, {
    fields: [folders.eventId],
    references: [events.id],
  }),
  photographer: one(users, {
    fields: [folders.photographerId],
    references: [users.id],
  }),
  photos: many(photos),
}));
