import type { Express } from "express";
import { photographerPartnershipsService } from "./photographer-partnerships";
import { emailService } from "./email-service";

function requireAuth(req: any, res: any, next: any) {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

function requirePhotographer(req: any, res: any, next: any) {
  if (!req.user || req.user.role !== 'photographer') {
    return res.status(403).json({ error: "Photographer access required" });
  }
  next();
}

export function registerCollaborationRoutes(app: Express) {
  // Partnership Management Routes
  
  // Send partnership request
  app.post('/api/partnerships/request', requirePhotographer, async (req, res) => {
    try {
      const { partnerEmail, message } = req.body;
      const requesterId = req.user.id;

      if (!partnerEmail) {
        return res.status(400).json({ error: "Partner email is required" });
      }

      const success = await photographerPartnershipsService.sendPartnershipRequest(
        requesterId, 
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
      res.status(500).json({ error: error.message || "Failed to send partnership request" });
    }
  });

  // Respond to partnership request
  app.post('/api/partnerships/respond/:requestId', requirePhotographer, async (req, res) => {
    try {
      const { requestId } = req.params;
      const { response } = req.body; // 'accept' or 'decline'
      const userId = req.user.id;

      if (!['accept', 'decline'].includes(response)) {
        return res.status(400).json({ error: "Invalid response. Must be 'accept' or 'decline'" });
      }

      const success = await photographerPartnershipsService.respondToPartnershipRequest(
        parseInt(requestId), 
        userId, 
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
      res.status(500).json({ error: error.message || "Failed to respond to partnership request" });
    }
  });

  // Get photographer's partnerships
  app.get('/api/partnerships', requirePhotographer, async (req, res) => {
    try {
      const userId = req.user.id;
      const partnerships = await photographerPartnershipsService.getPhotographerPartnerships(userId);
      res.json(partnerships);
    } catch (error) {
      console.error("Error fetching partnerships:", error);
      res.status(500).json({ error: "Failed to fetch partnerships" });
    }
  });

  // Search photographers for partnership
  app.get('/api/partnerships/search', requirePhotographer, async (req, res) => {
    try {
      const userId = req.user.id;
      const { query, specialty, location } = req.query;
      
      const photographers = await photographerPartnershipsService.searchPhotographersForPartnership(
        userId,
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
      const userId = req.user.id;
      const recommended = await photographerPartnershipsService.getRecommendedPartners(userId);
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
      
      const inviterId = req.user.id;

      if (!partnerId || !eventId || !role || !permissions) {
        return res.status(400).json({ 
          error: "Partner ID, event ID, role, and permissions are required" 
        });
      }

      const success = await photographerPartnershipsService.invitePartnerToEvent(
        inviterId,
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
      res.status(500).json({ error: error.message || "Failed to send collaboration invite" });
    }
  });

  // Respond to collaboration invite
  app.post('/api/collaborations/respond/:inviteId', requirePhotographer, async (req, res) => {
    try {
      const { inviteId } = req.params;
      const { response } = req.body; // 'accept' or 'decline'
      const userId = req.user.id;

      if (!['accept', 'decline'].includes(response)) {
        return res.status(400).json({ error: "Invalid response. Must be 'accept' or 'decline'" });
      }

      const success = await photographerPartnershipsService.respondToCollaborationInvite(
        parseInt(inviteId),
        userId,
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
      res.status(500).json({ error: error.message || "Failed to respond to collaboration invite" });
    }
  });

  // Get pending partnership requests for user
  app.get('/api/partnerships/requests/pending', requirePhotographer, async (req, res) => {
    try {
      const userId = req.user.id;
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
      const userId = req.user.id;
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
      const userId = req.user.id;
      // This would need to be implemented in the partnerships service
      res.json([]);
    } catch (error) {
      console.error("Error fetching collaboration history:", error);
      res.status(500).json({ error: "Failed to fetch collaboration history" });
    }
  });
}