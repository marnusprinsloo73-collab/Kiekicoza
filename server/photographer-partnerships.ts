import { db } from "./db";
import { eq, and, or, inArray, sql, desc } from "drizzle-orm";
import { 
  users, 
  photographerProfiles, 
  events,
  partnershipRequests,
  photographerPartnerships,
  collaborationInvites,
  eventCollaborators,
  type InsertPartnershipRequest,
  type InsertPhotographerPartnership,
  type InsertCollaborationInvite 
} from "@shared/schema";
import { jobProcessor } from "./job-processor";

export interface PartnershipRequest {
  id: number;
  requesterId: number;
  partnerId: number;
  status: 'pending' | 'accepted' | 'declined' | 'blocked';
  message?: string;
  createdAt: Date;
  respondedAt?: Date;
}

export interface Partnership {
  id: number;
  photographer1Id: number;
  photographer2Id: number;
  status: 'active' | 'inactive';
  partnershipType: 'regular' | 'preferred' | 'exclusive';
  collaborationCount: number;
  totalEarnings: number;
  avgRating: number;
  createdAt: Date;
  lastCollaboration?: Date;
}

export interface CollaborationInvite {
  id: number;
  eventId: number;
  inviterId: number;
  inviteeId: number;
  status: 'pending' | 'accepted' | 'declined';
  role: 'collaborator' | 'lead' | 'assistant';
  message?: string;
  permissions: {
    canUpload: boolean;
    canManageFolders: boolean;
    canInviteOthers: boolean;
    revenueShare: number; // percentage
  };
  createdAt: Date;
  expiresAt: Date;
  respondedAt?: Date;
}

export class PhotographerPartnershipsService {

  /**
   * Send partnership request between photographers
   */
  async sendPartnershipRequest(requesterId: number, partnerEmail: string, message?: string): Promise<boolean> {
    try {
      // Find the partner by email
      const partner = await db.query.users.findFirst({
        where: and(
          eq(users.email, partnerEmail),
          eq(users.role, 'photographer')
        )
      });

      if (!partner) {
        throw new Error("Photographer not found with that email");
      }

      if (partner.id === requesterId) {
        throw new Error("Cannot send partnership request to yourself");
      }

      // Check if partnership already exists
      const existingPartnership = await db.query.photographerPartnerships?.findFirst({
        where: or(
          and(
            eq(photographerPartnerships.photographer1Id, requesterId),
            eq(photographerPartnerships.photographer2Id, partner.id)
          ),
          and(
            eq(photographerPartnerships.photographer1Id, partner.id),
            eq(photographerPartnerships.photographer2Id, requesterId)
          )
        )
      });

      if (existingPartnership) {
        throw new Error("Partnership already exists with this photographer");
      }

      // Check for pending requests
      const pendingRequest = await db.query.partnershipRequests?.findFirst({
        where: and(
          or(
            and(
              eq(partnershipRequests.requesterId, requesterId),
              eq(partnershipRequests.partnerId, partner.id)
            ),
            and(
              eq(partnershipRequests.requesterId, partner.id),
              eq(partnershipRequests.partnerId, requesterId)
            )
          ),
          eq(partnershipRequests.status, 'pending')
        )
      });

      if (pendingRequest) {
        throw new Error("Partnership request already pending");
      }

      // Create partnership request
      await db.insert(partnershipRequests).values({
        requesterId,
        partnerId: partner.id,
        status: 'pending',
        message,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
      });

      // Send email notification
      await jobProcessor.addJob("email_send", {
        type: "partnership_request",
        to: partner.email,
        data: {
          requesterName: await this.getPhotographerName(requesterId),
          partnerName: `${partner.firstName} ${partner.lastName}`,
          message,
          acceptUrl: `${process.env.FRONTEND_URL}/partnerships/respond`,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        }
      });

      return true;
    } catch (error) {
      console.error("Error sending partnership request:", error);
      throw error;
    }
  }

  /**
   * Respond to partnership request
   */
  async respondToPartnershipRequest(requestId: number, userId: number, response: 'accept' | 'decline'): Promise<boolean> {
    try {
      const [request] = await db.select()
        .from(partnershipRequests)
        .where(and(
          eq(partnershipRequests.id, requestId),
          eq(partnershipRequests.partnerId, userId),
          eq(partnershipRequests.status, 'pending')
        ))
        .limit(1);

      if (!request) {
        throw new Error("Partnership request not found or already responded to");
      }

      // Update request status
      await db.update(partnershipRequests)
        .set({
          status: response === 'accept' ? 'accepted' : 'declined',
          respondedAt: new Date()
        })
        .where(eq(partnershipRequests.id, requestId));

      if (response === 'accept') {
        // Create partnership
        await db.insert(photographerPartnerships).values({
          photographer1Id: Math.min(request.requesterId, userId),
          photographer2Id: Math.max(request.requesterId, userId)
        });

        // Send confirmation emails to both parties
        await this.sendPartnershipConfirmationEmails(request.requesterId, userId);
      }

      return true;
    } catch (error) {
      console.error("Error responding to partnership request:", error);
      throw error;
    }
  }

  /**
   * Invite partner to collaborate on event
   */
  async invitePartnerToEvent(
    inviterId: number, 
    partnerId: number, 
    eventId: number, 
    role: 'collaborator' | 'lead' | 'assistant',
    permissions: CollaborationInvite['permissions'],
    message?: string
  ): Promise<boolean> {
    try {
      // Verify partnership exists
      const partnership = await this.getPartnership(inviterId, partnerId);
      if (!partnership) {
        throw new Error("No partnership exists with this photographer");
      }

      // Check if already invited to this event
      const [existingInvite] = await db.select()
        .from(collaborationInvites)
        .where(and(
          eq(collaborationInvites.eventId, eventId),
          eq(collaborationInvites.inviteeId, partnerId),
          inArray(collaborationInvites.status, ['pending', 'accepted'])
        ))
        .limit(1);

      if (existingInvite) {
        throw new Error("Photographer already invited to this event");
      }

      // Get event details
      const [event] = await db.select()
        .from(events)
        .where(eq(events.id, eventId))
        .limit(1);

      if (!event) {
        throw new Error("Event not found");
      }

      // Create collaboration invite
      const [invite] = await db.insert(collaborationInvites).values({
        eventId,
        inviterId,
        inviteeId: partnerId,
        status: 'pending',
        role,
        message,
        permissions: JSON.stringify(permissions),
        expiresAt: new Date(event.startDate.getTime() - 24 * 60 * 60 * 1000) // 24 hours before event
      }).returning();

      // Send email invitation
      const inviterName = await this.getPhotographerName(inviterId);
      const partnerUser = await db.query.users.findFirst({
        where: eq(users.id, partnerId)
      });

      if (partnerUser) {
        await jobProcessor.addJob("email_send", {
          type: "collaboration_invite",
          to: partnerUser.email,
          data: {
            inviterName,
            partnerName: `${partnerUser.firstName} ${partnerUser.lastName}`,
            eventName: event.name,
            eventDate: event.startDate,
            location: event.location,
            role,
            permissions,
            message,
            acceptUrl: `${process.env.FRONTEND_URL}/events/${eventId}/collaborate?invite=${invite.id}`,
            expiresAt: invite.expiresAt
          }
        });
      }

      return true;
    } catch (error) {
      console.error("Error inviting partner to event:", error);
      throw error;
    }
  }

  /**
   * Respond to collaboration invite
   */
  async respondToCollaborationInvite(inviteId: number, userId: number, response: 'accept' | 'decline'): Promise<boolean> {
    try {
      const [invite] = await db.select().from(collaborationInvites)
        .where(and(
          eq(collaborationInvites.id, inviteId),
          eq(collaborationInvites.inviteeId, userId),
          eq(collaborationInvites.status, 'pending')
        ))
        .limit(1);

      if (!invite) {
        throw new Error("Collaboration invite not found or already responded to");
      }

      // Update invite status
      await db.update(collaborationInvites)
        .set({
          status: response === 'accept' ? 'accepted' : 'declined',
          respondedAt: new Date()
        })
        .where(eq(collaborationInvites.id, inviteId));

      if (response === 'accept') {
        // Add to event collaborators
        await db.insert(eventCollaborators).values({
          eventId: invite.eventId,
          photographerId: userId,
          role: invite.role,
          permissions: JSON.stringify(invite.permissions),
          invitedBy: invite.inviterId
        });

        // Update partnership collaboration count
        await this.incrementCollaborationCount(invite.inviterId, userId);
      }

      // Send confirmation notification
      await jobProcessor.addJob("notification_send", {
        userId: invite.inviterId,
        type: "collaboration_response",
        title: response === 'accept' ? "Collaboration Accepted!" : "Collaboration Declined",
        message: `Your collaboration invite was ${response === 'accept' ? 'accepted' : 'declined'}.`,
        eventId: invite.eventId
      });

      return true;
    } catch (error) {
      console.error("Error responding to collaboration invite:", error);
      throw error;
    }
  }

  /**
   * Get photographer's partnerships
   */
  async getPhotographerPartnerships(userId: number): Promise<Partnership[]> {
    try {
      const partnerships = await db.select().from(photographerPartnerships)
        .where(or(
          eq(photographerPartnerships.photographer1Id, userId),
          eq(photographerPartnerships.photographer2Id, userId)
        ));

      return partnerships.map(p => ({
        ...p,
        status: (p.status as 'active' | 'inactive') || 'active',
        partnershipType: (p.partnershipType as 'regular' | 'preferred' | 'exclusive') || 'regular',
        collaborationCount: p.collaborationCount || 0,
        totalEarnings: parseFloat(p.totalEarnings || '0'),
        avgRating: parseFloat(p.avgRating || '0')
      })) as Partnership[];
    } catch (error) {
      console.error("Error getting photographer partnerships:", error);
      return [];
    }
  }

  /**
   * Get partnership between two photographers
   */
  async getPartnership(photographer1Id: number, photographer2Id: number): Promise<Partnership | null> {
    try {
      const [partnership] = await db.select().from(photographerPartnerships)
        .where(and(
          eq(photographerPartnerships.photographer1Id, Math.min(photographer1Id, photographer2Id)),
          eq(photographerPartnerships.photographer2Id, Math.max(photographer1Id, photographer2Id))
        ))
        .limit(1);

      return partnership ? {
        ...partnership,
        status: (partnership.status as 'active' | 'inactive') || 'active',
        partnershipType: (partnership.partnershipType as 'regular' | 'preferred' | 'exclusive') || 'regular',
        collaborationCount: partnership.collaborationCount || 0,
        totalEarnings: parseFloat(partnership.totalEarnings || '0'),
        avgRating: parseFloat(partnership.avgRating || '0')
      } as Partnership : null;
    } catch (error) {
      console.error("Error getting partnership:", error);
      return null;
    }
  }

  /**
   * Search for photographers to partner with
   */
  async searchPhotographersForPartnership(userId: number, query?: string, specialty?: string, location?: string): Promise<any[]> {
    try {
      // Get existing partnerships to exclude
      const existingPartnerships = await this.getPhotographerPartnerships(userId);
      const partnerIds = existingPartnerships.flatMap(p => 
        [p.photographer1Id, p.photographer2Id].filter(id => id !== userId)
      );

      let whereConditions = [
        sql`${users.id} != ${userId}`,
        eq(users.role, 'photographer'),
        sql`${photographerProfiles.completionPercentage} >= 50` // Only well-established photographers
      ];

      if (partnerIds.length > 0) {
        whereConditions.push(sql`${users.id} NOT IN (${partnerIds.join(',')})`);
      }

      if (query) {
        whereConditions.push(
          sql`(${photographerProfiles.displayName} ILIKE ${'%' + query + '%'} OR ${users.firstName} ILIKE ${'%' + query + '%'} OR ${users.lastName} ILIKE ${'%' + query + '%'})`
        );
      }

      if (specialty) {
        whereConditions.push(
          sql`${specialty} = ANY(${photographerProfiles.specialties})`
        );
      }

      if (location) {
        whereConditions.push(
          sql`${photographerProfiles.location} ILIKE ${'%' + location + '%'}`
        );
      }

      const photographers = await db
        .select({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          displayName: photographerProfiles.displayName,
          bio: photographerProfiles.bio,
          location: photographerProfiles.location,
          specialties: photographerProfiles.specialties,
          profileImageUrl: photographerProfiles.profileImageUrl,
          avgRating: photographerProfiles.avgRating,
          totalPhotos: photographerProfiles.totalPhotos,
          isVerified: photographerProfiles.isVerified,
          completionPercentage: photographerProfiles.completionPercentage
        })
        .from(users)
        .innerJoin(photographerProfiles, eq(users.id, photographerProfiles.userId))
        .where(and(...whereConditions))
        .orderBy(
          desc(photographerProfiles.isVerified),
          desc(photographerProfiles.avgRating),
          desc(photographerProfiles.totalPhotos)
        )
        .limit(20);

      return photographers;
    } catch (error) {
      console.error("Error searching photographers for partnership:", error);
      return [];
    }
  }

  /**
   * Get recommended partnerships based on collaboration history and preferences
   */
  async getRecommendedPartners(userId: number): Promise<any[]> {
    try {
      const userProfile = await db.query.photographerProfiles.findFirst({
        where: eq(photographerProfiles.userId, userId)
      });

      if (!userProfile) return [];

      // Find photographers with similar specialties and location
      const recommended = await db
        .select({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          displayName: photographerProfiles.displayName,
          bio: photographerProfiles.bio,
          location: photographerProfiles.location,
          specialties: photographerProfiles.specialties,
          profileImageUrl: photographerProfiles.profileImageUrl,
          avgRating: photographerProfiles.avgRating,
          totalPhotos: photographerProfiles.totalPhotos,
          isVerified: photographerProfiles.isVerified,
          matchScore: sql<number>`
            CASE 
              WHEN ${photographerProfiles.location} = ${userProfile.location} THEN 3
              ELSE 0 
            END +
            CASE 
              WHEN ${photographerProfiles.specialties} && ${userProfile.specialties} THEN 2
              ELSE 0 
            END +
            CASE 
              WHEN ${photographerProfiles.avgRating} >= 4.0 THEN 1
              ELSE 0 
            END
          `.as('matchScore')
        })
        .from(users)
        .innerJoin(photographerProfiles, eq(users.id, photographerProfiles.userId))
        .where(
          and(
            sql`${users.id} != ${userId}`,
            eq(users.role, 'photographer'),
            sql`${photographerProfiles.completionPercentage} >= 70`,
            eq(photographerProfiles.isAvailableForBooking, true)
          )
        )
        .orderBy(desc(sql`matchScore`), desc(photographerProfiles.avgRating))
        .limit(10);

      return recommended.filter(p => p.matchScore > 0);
    } catch (error) {
      console.error("Error getting recommended partners:", error);
      return [];
    }
  }

  // Helper methods
  private async getPhotographerName(userId: number): Promise<string> {
    const [profile] = await db.select()
      .from(photographerProfiles)
      .leftJoin(users, eq(photographerProfiles.userId, users.id))
      .where(eq(photographerProfiles.userId, userId))
      .limit(1);

    if (profile?.photographer_profiles?.displayName) {
      return profile.photographer_profiles.displayName;
    }
    
    if (profile?.users?.firstName || profile?.users?.lastName) {
      return `${profile.users.firstName || ''} ${profile.users.lastName || ''}`.trim();
    }
    
    return 'Photographer';
  }

  private async sendPartnershipConfirmationEmails(photographer1Id: number, photographer2Id: number): Promise<void> {
    const [photographer1] = await db.select().from(users)
      .where(eq(users.id, photographer1Id))
      .limit(1);
    const [photographer2] = await db.select().from(users)
      .where(eq(users.id, photographer2Id))
      .limit(1);

    if (photographer1 && photographer2) {
      // Email to photographer 1
      await jobProcessor.addJob("email_send", {
        type: "partnership_confirmed",
        to: photographer1.email,
        data: {
          yourName: `${photographer1.firstName} ${photographer1.lastName}`,
          partnerName: `${photographer2.firstName} ${photographer2.lastName}`,
          dashboardUrl: `${process.env.FRONTEND_URL}/partnerships`
        }
      });

      // Email to photographer 2
      await jobProcessor.addJob("email_send", {
        type: "partnership_confirmed",
        to: photographer2.email,
        data: {
          yourName: `${photographer2.firstName} ${photographer2.lastName}`,
          partnerName: `${photographer1.firstName} ${photographer1.lastName}`,
          dashboardUrl: `${process.env.FRONTEND_URL}/partnerships`
        }
      });
    }
  }

  private async incrementCollaborationCount(photographer1Id: number, photographer2Id: number): Promise<void> {
    await db.update(photographerPartnerships)
      .set({
        collaborationCount: sql`collaboration_count + 1`,
        lastCollaboration: new Date()
      })
      .where(and(
        eq(photographerPartnerships.photographer1Id, Math.min(photographer1Id, photographer2Id)),
        eq(photographerPartnerships.photographer2Id, Math.max(photographer1Id, photographer2Id))
      ));
  }
}

export const photographerPartnershipsService = new PhotographerPartnershipsService();