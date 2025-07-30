import type { Express } from "express";
import { photographerPartnershipsService } from "./photographer-partnerships";
import { emailService } from "./email-service";
import { db } from "./db";
import { storage } from "./storage";
import { events, users, eventCollaborators, collaboratorInvites, photographerSales, folders, folderPermissions, photos } from "../shared/schema";
import { eq, and } from "drizzle-orm";
import type { InsertEventCollaborator, InsertCollaboratorInvite } from "../shared/schema";
import crypto from "crypto";

function requireAuth(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

// Helper function to check if user is a Super Admin
function isSuperAdmin(userEmail: string): boolean {
  const superAdminEmails = ['dana@nomadsky.online', 'marnus@nomadsky.online'];
  return superAdminEmails.includes(userEmail);
}

async function requirePhotographer(req: any, res: any, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  
  try {
    // Get user data to check email for Super Admin status
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }
    
    // Allow access for photographer, admin, school, school_admin roles
    const allowedRoles = ['photographer', 'admin', 'school', 'school_admin'];
    const hasRoleAccess = allowedRoles.includes(user.role);
    
    // Also allow Super Admin users (specific email addresses with admin role)
    const isSuperAdminUser = user.role === 'admin' && isSuperAdmin(user.email);
    
    if (!hasRoleAccess && !isSuperAdminUser) {
      return res.status(403).json({ error: "Photographer access required" });
    }
    
    next();
  } catch (error) {
    console.error("Error checking photographer access:", error);
    return res.status(500).json({ error: "Authentication error" });
  }
}

export function registerCollaborationRoutes(app: Express) {
  // Event Collaboration Invitation Routes
  
  // Get invitation details for display
  app.get('/api/events/:eventId/invite-details/:token', async (req, res) => {
    try {
      const { eventId, token } = req.params;

      // Find the invitation with event and inviter details
      const invitation = await db.select({
        id: collaboratorInvites.id,
        eventId: collaboratorInvites.eventId,
        inviterUserId: collaboratorInvites.inviterUserId,
        inviteeEmail: collaboratorInvites.inviteeEmail,
        status: collaboratorInvites.status,
        expiresAt: collaboratorInvites.expiresAt,
        createdAt: collaboratorInvites.createdAt,
        message: collaboratorInvites.message,
        eventName: events.name,
        eventDate: events.startDate,
        location: events.location,
        inviterFirstName: users.firstName,
        inviterLastName: users.lastName,
        inviterEmail: users.email
      })
      .from(collaboratorInvites)
      .leftJoin(events, eq(collaboratorInvites.eventId, events.id))
      .leftJoin(users, eq(collaboratorInvites.inviterUserId, users.id))
      .where(and(
        eq(collaboratorInvites.eventId, parseInt(eventId)),
        eq(collaboratorInvites.inviteToken, token)
      ))
      .limit(1);

      if (!invitation.length) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      const invite = invitation[0];
      const inviterName = `${invite.inviterFirstName || ''} ${invite.inviterLastName || ''}`.trim() || invite.inviterEmail;

      res.json({
        id: invite.id,
        eventId: invite.eventId,
        inviterUserId: invite.inviterUserId,
        inviteeEmail: invite.inviteeEmail,
        status: invite.status,
        expiresAt: invite.expiresAt,
        createdAt: invite.createdAt,
        message: invite.message,
        eventName: invite.eventName,
        eventDate: invite.eventDate,
        location: invite.location,
        inviterName
      });
    } catch (error) {
      console.error("Error getting invitation details:", error);
      res.status(500).json({ error: "Failed to get invitation details" });
    }
  });
  
  // Send collaboration invitation to email
  app.post('/api/events/:eventId/invite', requireAuth, async (req, res) => {
    try {
      const { eventId } = req.params;
      const { inviteeEmail, message, role = 'collaborator' } = req.body;
      const inviterId = req.session.userId;

      if (!inviteeEmail) {
        return res.status(400).json({ error: "Invitee email is required" });
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(inviteeEmail)) {
        return res.status(400).json({ error: "Invalid email format" });
      }

      // Check if inviter has permission to invite others to this event
      const event = await db.select().from(events).where(eq(events.id, parseInt(eventId))).limit(1);
      if (!event.length) {
        return res.status(404).json({ error: "Event not found" });
      }

      const eventData = event[0];
      if (eventData.organizerId !== inviterId) {
        // Check if user is a collaborator with invite permissions
        const collaborator = await db.select().from(eventCollaborators)
          .where(and(
            eq(eventCollaborators.eventId, parseInt(eventId)),
            eq(eventCollaborators.photographerId, inviterId!)
          )).limit(1);

        if (!collaborator.length) {
          return res.status(403).json({ error: "Not authorized to invite to this event" });
        }
      }

      // Generate unique invite token
      const inviteToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry

      // Check if user already exists
      const existingUser = await db.select().from(users).where(eq(users.email, inviteeEmail)).limit(1);
      const inviteeUserId = existingUser.length ? existingUser[0].id : null;

      // Check for existing pending invitations
      const existingInvitation = await db.select().from(collaboratorInvites)
        .where(and(
          eq(collaboratorInvites.eventId, parseInt(eventId)),
          eq(collaboratorInvites.inviteeEmail, inviteeEmail),
          eq(collaboratorInvites.status, 'pending')
        )).limit(1);

      if (existingInvitation.length) {
        return res.status(409).json({ error: "A pending invitation already exists for this email" });
      }

      // Check if user is already a collaborator
      if (inviteeUserId) {
        const existingCollaborator = await db.select().from(eventCollaborators)
          .where(and(
            eq(eventCollaborators.eventId, parseInt(eventId)),
            eq(eventCollaborators.photographerId, inviteeUserId)
          )).limit(1);

        if (existingCollaborator.length) {
          return res.status(409).json({ error: "User is already a collaborator for this event" });
        }
      }

      // Create invitation
      const invitation: InsertCollaboratorInvite = {
        eventId: parseInt(eventId),
        inviterUserId: inviterId!,
        inviteeEmail,
        inviteeUserId,
        inviteToken,
        expiresAt,
        status: 'pending'
      };

      await db.insert(collaboratorInvites).values(invitation);

      // Get inviter details
      const inviter = await db.select().from(users).where(eq(users.id, inviterId!)).limit(1);
      const inviterName = inviter[0] ? `${inviter[0].firstName || ''} ${inviter[0].lastName || ''}`.trim() || inviter[0].email : 'Unknown';

      // Send invitation email
      const baseUrl = process.env.REPLIT_DOMAINS 
        ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` 
        : 'http://localhost:5000';

      const acceptUrl = `${baseUrl}/events/${eventId}/accept-invite/${inviteToken}`;

      const emailData = {
        inviterName,
        partnerName: inviteeEmail.split('@')[0], // Use part before @ as display name
        partnerEmail: inviteeEmail, // The actual email address
        eventName: eventData.name,
        eventDate: eventData.startDate,
        location: eventData.location || undefined,
        role,
        permissions: {
          canUpload: true,
          canManageFolders: role === 'owner',
          canInviteOthers: role === 'owner',
          revenueShare: 0 // Revenue share not displayed to users
        },
        message,
        acceptUrl,
        expiresAt,
        eventDetails: {
          description: eventData.description || undefined,
          coverImageUrl: eventData.coverImageUrl || undefined,
          estimatedPhotos: 100 // Could be calculated from existing photos
        }
      };

      console.log('📤 Attempting to send collaboration invitation email...');
      console.log('📧 Email data:', {
        to: emailData.partnerEmail,
        event: emailData.eventName,
        inviter: emailData.inviterName,
        role: emailData.role
      });
      
      const emailSent = await emailService.sendCollaborationInvite(emailData);
      
      if (!emailSent) {
        console.error('❌ Failed to send collaboration invitation email');
        return res.status(500).json({ error: "Failed to send invitation email" });
      }
      
      console.log('✅ Collaboration invitation email sent successfully');

      res.json({ 
        success: true, 
        message: "Collaboration invitation sent successfully",
        inviteToken,
        expiresAt 
      });
    } catch (error) {
      console.error("Error sending collaboration invitation:", error);
      res.status(500).json({ error: "Failed to send collaboration invitation" });
    }
  });

  // Accept collaboration invitation
  app.post('/api/events/:eventId/accept-invite/:token', requireAuth, async (req, res) => {
    try {
      const { eventId, token } = req.params;
      const userId = req.session.userId;

      console.log(`🔍 Accepting collaboration invite - EventID: ${eventId}, Token: ${token}, UserID: ${userId}`);

      // Find the invitation
      const invitation = await db.select().from(collaboratorInvites)
        .where(and(
          eq(collaboratorInvites.eventId, parseInt(eventId)),
          eq(collaboratorInvites.inviteToken, token),
          eq(collaboratorInvites.status, 'pending')
        )).limit(1);

      console.log(`🔍 Found invitations: ${invitation.length}`);

      if (!invitation.length) {
        console.log('❌ Invitation not found or already processed');
        return res.status(404).json({ error: "Invitation not found or already processed" });
      }

      const invite = invitation[0];
      console.log(`🔍 Invitation details: ID=${invite.id}, Email=${invite.inviteeEmail}, Status=${invite.status}`);

      // Check if invitation has expired
      if (new Date() > new Date(invite.expiresAt)) {
        console.log('❌ Invitation has expired');
        return res.status(400).json({ error: "Invitation has expired" });
      }

      // Check if the accepting user matches the invited email
      const user = await db.select().from(users).where(eq(users.id, userId!)).limit(1);
      console.log(`🔍 User found: ${user.length ? user[0].email : 'none'}`);
      
      if (!user.length || user[0].email !== invite.inviteeEmail) {
        console.log(`❌ Email mismatch - User: ${user[0]?.email}, Invited: ${invite.inviteeEmail}`);
        return res.status(403).json({ error: "You are not authorized to accept this invitation" });
      }

      console.log('✅ All validations passed, adding collaborator...');

      // Add user as collaborator
      const collaborator: InsertEventCollaborator = {
        eventId: parseInt(eventId),
        photographerId: userId!,
        role: 'collaborator',
        permissions: JSON.stringify({
          canCreateFolders: true,
          canUploadToOwn: true,
          canViewAllPhotos: false,
          canManageEvent: false
        }),
        invitedBy: invite.inviterUserId!,
        status: 'active'
      };

      await db.insert(eventCollaborators).values(collaborator);
      console.log('✅ Collaborator added to event_collaborators table');

      // Update invitation status
      await db.update(collaboratorInvites)
        .set({ 
          status: 'accepted', 
          respondedAt: new Date(),
          inviteeUserId: userId!
        })
        .where(eq(collaboratorInvites.id, invite.id));

      console.log('✅ Invitation status updated to accepted');

      res.json({ 
        success: true, 
        message: "Collaboration invitation accepted successfully"
      });
    } catch (error) {
      console.error("❌ Error accepting collaboration invitation:", error);
      res.status(500).json({ error: "Failed to accept collaboration invitation" });
    }
  });

  // Decline collaboration invitation
  app.post('/api/events/:eventId/decline-invite/:token', async (req, res) => {
    try {
      const { eventId, token } = req.params;

      // Find the invitation
      const invitation = await db.select().from(collaboratorInvites)
        .where(and(
          eq(collaboratorInvites.eventId, parseInt(eventId)),
          eq(collaboratorInvites.inviteToken, token),
          eq(collaboratorInvites.status, 'pending')
        )).limit(1);

      if (!invitation.length) {
        return res.status(404).json({ error: "Invitation not found or already processed" });
      }

      const invite = invitation[0];

      // Update invitation status
      await db.update(collaboratorInvites)
        .set({ 
          status: 'declined', 
          respondedAt: new Date()
        })
        .where(eq(collaboratorInvites.id, invite.id));

      res.json({ 
        success: true, 
        message: "Collaboration invitation declined"
      });
    } catch (error) {
      console.error("Error declining collaboration invitation:", error);
      res.status(500).json({ error: "Failed to decline collaboration invitation" });
    }
  });

  // Get invitation details (for the acceptance page)
  app.get('/api/events/:eventId/invite-details/:token', async (req, res) => {
    try {
      const { eventId, token } = req.params;

      // Find the invitation with event and inviter details
      const invitation = await db.select({
        id: collaboratorInvites.id,
        eventId: collaboratorInvites.eventId,
        inviterUserId: collaboratorInvites.inviterUserId,
        inviteeEmail: collaboratorInvites.inviteeEmail,
        status: collaboratorInvites.status,
        expiresAt: collaboratorInvites.expiresAt,
        createdAt: collaboratorInvites.createdAt,
        eventName: events.name,
        eventDate: events.startDate,
        location: events.location,
        inviterFirstName: users.firstName,
        inviterLastName: users.lastName,
        inviterEmail: users.email
      })
      .from(collaboratorInvites)
      .innerJoin(events, eq(collaboratorInvites.eventId, events.id))
      .innerJoin(users, eq(collaboratorInvites.inviterUserId, users.id))
      .where(and(
        eq(collaboratorInvites.eventId, parseInt(eventId)),
        eq(collaboratorInvites.inviteToken, token)
      ))
      .limit(1);

      if (!invitation.length) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      const invite = invitation[0];
      const inviterName = `${invite.inviterFirstName || ''} ${invite.inviterLastName || ''}`.trim() || invite.inviterEmail;

      res.json({
        ...invite,
        inviterName
      });
    } catch (error) {
      console.error("Error fetching invitation details:", error);
      res.status(500).json({ error: "Failed to fetch invitation details" });
    }
  });

  // Get event collaborators
  app.get('/api/events/:eventId/collaborators', requireAuth, async (req, res) => {
    try {
      const { eventId } = req.params;
      const userId = req.session.userId!;

      // Check if user has access to this event
      const event = await db.select().from(events).where(eq(events.id, parseInt(eventId))).limit(1);
      if (!event.length) {
        return res.status(404).json({ error: "Event not found" });
      }

      const eventData = event[0];
      const isOwner = eventData.organizerId === userId;
      
      if (!isOwner) {
        const collaborator = await db.select().from(eventCollaborators)
          .where(and(
            eq(eventCollaborators.eventId, parseInt(eventId)),
            eq(eventCollaborators.photographerId, userId!)
          )).limit(1);

        if (!collaborator.length) {
          return res.status(403).json({ error: "Not authorized to view collaborators" });
        }
      }

      // Get collaborators with user details
      const collaborators = await db.select({
        id: eventCollaborators.id,
        role: eventCollaborators.role,
        permissions: eventCollaborators.permissions,
        joinedAt: eventCollaborators.joinedAt,
        status: eventCollaborators.status,
        userId: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName
      })
      .from(eventCollaborators)
      .innerJoin(users, eq(eventCollaborators.photographerId, users.id))
      .where(eq(eventCollaborators.eventId, parseInt(eventId)));

      // Get pending invitations
      const pendingInvites = await db.select().from(collaboratorInvites)
        .where(and(
          eq(collaboratorInvites.eventId, parseInt(eventId)),
          eq(collaboratorInvites.status, 'pending')
        ));

      res.json({
        eventId: parseInt(eventId),
        eventName: eventData.name,
        collaborators,
        pendingInvites,
        isOwner
      });
    } catch (error) {
      console.error("Error fetching event collaborators:", error);
      res.status(500).json({ error: "Failed to fetch collaborators" });
    }
  });

  // Remove collaborator from event
  app.delete('/api/events/:eventId/collaborators/:collaboratorId', requireAuth, async (req, res) => {
    try {
      const { eventId, collaboratorId } = req.params;
      const userId = req.session.userId;

      // Check if user is the event organizer
      const event = await db.select().from(events).where(eq(events.id, parseInt(eventId))).limit(1);
      if (!event.length) {
        return res.status(404).json({ error: "Event not found" });
      }

      if (event[0].organizerId !== userId) {
        return res.status(403).json({ error: "Only event organizers can remove collaborators" });
      }

      // Remove the collaborator
      const result = await db.delete(eventCollaborators)
        .where(and(
          eq(eventCollaborators.eventId, parseInt(eventId)),
          eq(eventCollaborators.photographerId, parseInt(collaboratorId))
        ));

      if (result.rowCount === 0) {
        return res.status(404).json({ error: "Collaborator not found" });
      }

      res.json({ success: true, message: "Collaborator removed successfully" });
    } catch (error) {
      console.error("Error removing collaborator:", error);
      res.status(500).json({ error: "Failed to remove collaborator" });
    }
  });

  // Partnership Management Routes
  
  // Send partnership request
  app.post('/api/partnerships/request', requirePhotographer, async (req, res) => {
    try {
      const { partnerEmail, message } = req.body;
      const requesterId = req.session.userId;

      if (!partnerEmail) {
        return res.status(400).json({ error: "Partner email is required" });
      }

      const success = await photographerPartnershipsService.sendPartnershipRequest(
        requesterId!, 
        partnerEmail, 
        message
      );

      if (success) {
        res.json({ success: true, message: "Partnership request sent successfully" });
      } else {
        res.status(400).json({ error: "Failed to send partnership request" });
      }
    } catch (error) {
      console.error("Error sending partnership request:", error);
      res.status(500).json({ error: (error as Error).message || "Failed to send partnership request" });
    }
  });

  // Respond to partnership request
  app.post('/api/partnerships/respond/:requestId', requirePhotographer, async (req, res) => {
    try {
      const { requestId } = req.params;
      const { response } = req.body; // 'accept' or 'decline'
      const userId = req.session.userId;

      if (!['accept', 'decline'].includes(response)) {
        return res.status(400).json({ error: "Invalid response. Must be 'accept' or 'decline'" });
      }

      const success = await photographerPartnershipsService.respondToPartnershipRequest(
        parseInt(requestId), 
        userId!, 
        response
      );

      if (success) {
        res.json({ 
          success: true, 
          message: `Partnership request ${response}ed successfully` 
        });
      } else {
        res.status(400).json({ error: "Failed to respond to partnership request" });
      }
    } catch (error) {
      console.error("Error responding to partnership request:", error);
      res.status(500).json({ error: (error as Error).message || "Failed to respond to partnership request" });
    }
  });

  // Get photographer's partnerships
  app.get('/api/partnerships', requirePhotographer, async (req, res) => {
    try {
      const userId = req.session.userId;
      const partnerships = await photographerPartnershipsService.getPhotographerPartnerships(userId!);
      res.json(partnerships);
    } catch (error) {
      console.error("Error fetching partnerships:", error);
      res.status(500).json({ error: "Failed to fetch partnerships" });
    }
  });

  // Search photographers for partnership
  app.get('/api/partnerships/search', requirePhotographer, async (req, res) => {
    try {
      const userId = req.session.userId;
      const { query, specialty, location } = req.query;
      
      const photographers = await photographerPartnershipsService.searchPhotographersForPartnership(
        userId!,
        query as string,
        specialty as string,
        location as string
      );
      
      res.json(photographers);
    } catch (error) {
      console.error("Error searching photographers:", error);
      res.status(500).json({ error: "Failed to search photographers" });
    }
  });

  // Get recommended partners
  app.get('/api/partnerships/recommended', requirePhotographer, async (req, res) => {
    try {
      const userId = req.session.userId;
      const recommended = await photographerPartnershipsService.getRecommendedPartners(userId!);
      res.json(recommended);
    } catch (error) {
      console.error("Error fetching recommended partners:", error);
      res.status(500).json({ error: "Failed to fetch recommended partners" });
    }
  });

  // Event Collaboration Routes

  // Invite partner to collaborate on event
  app.post('/api/collaborations/invite', requirePhotographer, async (req, res) => {
    try {
      const {
        partnerId,
        eventId,
        role,
        permissions,
        message
      } = req.body;
      
      const inviterId = req.session.userId;

      if (!partnerId || !eventId || !role || !permissions) {
        return res.status(400).json({ 
          error: "Partner ID, event ID, role, and permissions are required" 
        });
      }

      const success = await photographerPartnershipsService.invitePartnerToEvent(
        inviterId!,
        partnerId,
        eventId,
        role,
        permissions,
        message
      );

      if (success) {
        res.json({ success: true, message: "Collaboration invite sent successfully" });
      } else {
        res.status(400).json({ error: "Failed to send collaboration invite" });
      }
    } catch (error) {
      console.error("Error sending collaboration invite:", error);
      res.status(500).json({ error: (error as Error).message || "Failed to send collaboration invite" });
    }
  });

  // Respond to collaboration invite
  app.post('/api/collaborations/respond/:inviteId', requirePhotographer, async (req, res) => {
    try {
      const { inviteId } = req.params;
      const { response } = req.body; // 'accept' or 'decline'
      const userId = req.session.userId;

      if (!['accept', 'decline'].includes(response)) {
        return res.status(400).json({ error: "Invalid response. Must be 'accept' or 'decline'" });
      }

      const success = await photographerPartnershipsService.respondToCollaborationInvite(
        parseInt(inviteId),
        userId!,
        response
      );

      if (success) {
        res.json({ 
          success: true, 
          message: `Collaboration invite ${response}ed successfully` 
        });
      } else {
        res.status(400).json({ error: "Failed to respond to collaboration invite" });
      }
    } catch (error) {
      console.error("Error responding to collaboration invite:", error);
      res.status(500).json({ error: (error as Error).message || "Failed to respond to collaboration invite" });
    }
  });

  // Get pending partnership requests for user
  app.get('/api/partnerships/requests/pending', requirePhotographer, async (req, res) => {
    try {
      const userId = req.session.userId;
      // This would need to be implemented in the partnerships service
      res.json([]);
    } catch (error) {
      console.error("Error fetching pending requests:", error);
      res.status(500).json({ error: "Failed to fetch pending requests" });
    }
  });

  // Get pending collaboration invites for user
  app.get('/api/collaborations/invites/pending', requirePhotographer, async (req, res) => {
    try {
      const userId = req.session.userId;
      // This would need to be implemented in the partnerships service
      res.json([]);
    } catch (error) {
      console.error("Error fetching pending invites:", error);
      res.status(500).json({ error: "Failed to fetch pending invites" });
    }
  });

  // Get collaboration history for user
  app.get('/api/collaborations/history', requirePhotographer, async (req, res) => {
    try {
      const userId = req.session.userId;
      // This would need to be implemented in the partnerships service
      res.json([]);
    } catch (error) {
      console.error("Error fetching collaboration history:", error);
      res.status(500).json({ error: "Failed to fetch collaboration history" });
    }
  });

  // Create photographer-specific folder
  app.post('/api/events/:eventId/folders/create', requireAuth, requirePhotographer, async (req: any, res) => {
    const { eventId } = req.params;
    const { name, description, isPrivate } = req.body;
    const photographerId = req.session.userId;

    try {
      // Verify photographer is collaborator on event or event owner
      const event = await db.select().from(events).where(eq(events.id, parseInt(eventId))).limit(1);
      if (!event.length) {
        return res.status(404).json({ error: 'Event not found' });
      }

      const isOwner = event[0].organizerId === photographerId;
      
      if (!isOwner) {
        // Check if photographer is an active collaborator
        const collaboration = await db.select()
          .from(eventCollaborators)
          .where(and(
            eq(eventCollaborators.eventId, parseInt(eventId)),
            eq(eventCollaborators.photographerId, photographerId),
            eq(eventCollaborators.status, "active")
          ))
          .limit(1);

        if (!collaboration.length) {
          return res.status(403).json({ error: 'You are not authorized to create folders for this event' });
        }

        const permissions = JSON.parse(collaboration[0].permissions || '{}');
        if (!permissions.canCreateFolders) {
          return res.status(403).json({ error: 'You do not have permission to create folders' });
        }
      }

      // Create photographer-specific folder with unique identifier
      const folderData = {
        name: `${name} - Photographer ${photographerId}`,
        description: description || `Photos by Photographer ${photographerId}`,
        eventId: parseInt(eventId),
        photographerId,
        isPrivate: isPrivate || false,
        type: "folder" as const,
        isPublic: !isPrivate
      };

      const result = await db.insert(folders).values(folderData).returning();
      const folderId = result[0].id;

      // Grant full permissions to photographer for their folder
      await db.insert(folderPermissions).values({
        folderId,
        photographerId,
        canUpload: true,
        canView: true,
        canManage: true,
        grantedBy: photographerId
      });

      res.json({ 
        folderId,
        message: 'Photographer folder created successfully',
        folder: result[0]
      });
    } catch (error) {
      console.error('Error creating photographer folder:', error);
      res.status(500).json({ error: 'Failed to create folder' });
    }
  });

  // Get photographer's folders for an event
  app.get('/api/events/:eventId/photographer-folders', requireAuth, async (req: any, res) => {
    const { eventId } = req.params;
    const photographerId = req.session.userId;

    try {
      const photographerFolders = await db.select()
        .from(folders)
        .where(and(
          eq(folders.eventId, parseInt(eventId)),
          eq(folders.photographerId, photographerId)
        ))
        .orderBy(folders.createdAt);

      res.json(photographerFolders);
    } catch (error) {
      console.error('Error fetching photographer folders:', error);
      res.status(500).json({ error: 'Failed to fetch photographer folders' });
    }
  });

  // Track sales for photographer attribution
  app.post('/api/sales/record', requireAuth, async (req: any, res) => {
    const { photoId, orderId, saleAmount } = req.body;

    try {
      // Get photo details including photographer ID
      const photo = await db.select()
        .from(photos)
        .where(eq(photos.id, photoId))
        .limit(1);

      if (!photo.length) {
        return res.status(404).json({ error: 'Photo not found' });
      }

      const photoData = photo[0];
      const photographerId = photoData.photographerId || photoData.uploaderId;

      // Calculate commission (commission rate configured internally)
      const commissionRate = 90.00;
      const photographerEarnings = (parseFloat(saleAmount) * commissionRate) / 100;
      const platformCommission = parseFloat(saleAmount) - photographerEarnings;

      // Record the sale
      const saleRecord = {
        photoId,
        photographerId,
        orderId,
        saleAmount: saleAmount,
        commissionRate: commissionRate.toString(),
        photographerEarnings: photographerEarnings.toString(),
        platformCommission: platformCommission.toString(),
        eventId: photoData.eventId
      };

      await db.insert(photographerSales).values([saleRecord]);

      res.json({ 
        success: true, 
        message: 'Sale recorded successfully',
        photographerEarnings,
        platformCommission
      });
    } catch (error) {
      console.error('Error recording sale:', error as Error);
      res.status(500).json({ error: 'Failed to record sale' });
    }
  });

  // Get photographer earnings for an event
  app.get('/api/events/:eventId/photographer-earnings', requireAuth, async (req: any, res) => {
    const { eventId } = req.params;
    const photographerId = req.session.userId;

    try {
      const earnings = await db.select()
        .from(photographerSales)
        .where(and(
          eq(photographerSales.eventId, parseInt(eventId)),
          eq(photographerSales.photographerId, photographerId!)
        ))
        .orderBy(photographerSales.createdAt);

      const totalEarnings = earnings.reduce((sum, sale) => sum + parseFloat(sale.photographerEarnings), 0);
      const totalSales = earnings.length;

      res.json({
        earnings,
        totalEarnings,
        totalSales,
        commissionRate: 90.00
      });
    } catch (error) {
      console.error('Error fetching photographer earnings:', error);
      res.status(500).json({ error: 'Failed to fetch photographer earnings' });
    }
  });

  // Test email endpoint (for debugging)
  app.post('/api/test-email', requireAuth, async (req, res) => {
    try {
      const { recipientEmail } = req.body;
      
      if (!recipientEmail) {
        return res.status(400).json({ error: "Recipient email is required" });
      }

      const emailSent = await emailService.sendTestEmail(recipientEmail);
      
      if (emailSent) {
        res.json({ success: true, message: "Test email sent successfully" });
      } else {
        res.status(500).json({ error: "Failed to send test email" });
      }
    } catch (error) {
      console.error("Error sending test email:", error);
      res.status(500).json({ error: "Failed to send test email" });
    }
  });
}