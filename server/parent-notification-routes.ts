import { Express } from "express";
import { db } from "./db";
import { parentNotifications, eventSubscriptions, events, schools, users } from "@shared/schema";
import { eq, and, desc } from "drizzle-orm";
import { emailService } from "./email-service";

export function registerParentNotificationRoutes(app: Express) {
  
  // Get notification preferences for current user/email
  app.get('/api/parent/notification-preferences', async (req: any, res) => {
    try {
      const { email } = req.query;
      const userEmail = req.session.userId ? 
        (await db.query.users.findFirst({ where: eq(users.id, req.session.userId) }))?.email :
        email;

      if (!userEmail) {
        return res.status(400).json({ error: "Email required" });
      }

      // Get or create notification preferences
      let preferences = await db.query.parentNotifications.findFirst({
        where: eq(parentNotifications.email, userEmail)
      });

      if (!preferences) {
        // Create default preferences
        const [newPreferences] = await db.insert(parentNotifications).values({
          email: userEmail,
          newPhotos: true,
          newEvents: true,
          eventReminders: true,
          weeklyDigest: false,
          schoolUpdates: true,
          frequency: "immediate",
          isActive: true
        }).returning();
        
        preferences = newPreferences;
      }

      res.json(preferences);
    } catch (error) {
      console.error("Error fetching notification preferences:", error);
      res.status(500).json({ error: "Failed to fetch preferences" });
    }
  });

  // Update notification preferences
  app.post('/api/parent/notification-preferences', async (req: any, res) => {
    try {
      const { email, newPhotos, newEvents, eventReminders, weeklyDigest, schoolUpdates, frequency } = req.body;
      
      const userEmail = req.session.userId ? 
        (await db.query.users.findFirst({ where: eq(users.id, req.session.userId) }))?.email :
        email;

      if (!userEmail) {
        return res.status(400).json({ error: "Email required" });
      }

      // Update or create preferences
      const existingPreferences = await db.query.parentNotifications.findFirst({
        where: eq(parentNotifications.email, userEmail)
      });

      let updatedPreferences;

      if (existingPreferences) {
        [updatedPreferences] = await db.update(parentNotifications)
          .set({
            newPhotos: newPhotos ?? existingPreferences.newPhotos,
            newEvents: newEvents ?? existingPreferences.newEvents,
            eventReminders: eventReminders ?? existingPreferences.eventReminders,
            weeklyDigest: weeklyDigest ?? existingPreferences.weeklyDigest,
            schoolUpdates: schoolUpdates ?? existingPreferences.schoolUpdates,
            frequency: frequency ?? existingPreferences.frequency,
            updatedAt: new Date()
          })
          .where(eq(parentNotifications.email, userEmail))
          .returning();
      } else {
        [updatedPreferences] = await db.insert(parentNotifications).values({
          email: userEmail,
          newPhotos: newPhotos ?? true,
          newEvents: newEvents ?? true,
          eventReminders: eventReminders ?? true,
          weeklyDigest: weeklyDigest ?? false,
          schoolUpdates: schoolUpdates ?? true,
          frequency: frequency ?? "immediate",
          isActive: true
        }).returning();
      }

      res.json(updatedPreferences);
    } catch (error) {
      console.error("Error updating notification preferences:", error);
      res.status(500).json({ error: "Failed to update preferences" });
    }
  });

  // Get event subscriptions for current user
  app.get('/api/parent/event-subscriptions', async (req: any, res) => {
    try {
      const { email } = req.query;
      const userEmail = req.session.userId ? 
        (await db.query.users.findFirst({ where: eq(users.id, req.session.userId) }))?.email :
        email;

      if (!userEmail) {
        return res.status(400).json({ error: "Email required" });
      }

      const subscriptions = await db.query.eventSubscriptions.findMany({
        where: eq(eventSubscriptions.parentEmail, userEmail),
        with: {
          event: {
            with: {
              organizer: {
                with: {
                  school: true
                }
              }
            }
          }
        },
        orderBy: desc(eventSubscriptions.createdAt)
      });

      // Transform data for frontend
      const transformedSubscriptions = subscriptions.map(sub => ({
        eventId: sub.eventId,
        eventName: sub.event?.name || 'Unknown Event',
        eventDate: sub.event?.startDate,
        schoolName: sub.event?.organizer?.school?.schoolName || 'Unknown School',
        notificationsEnabled: sub.notificationsEnabled,
        subscribedAt: sub.createdAt
      }));

      res.json(transformedSubscriptions);
    } catch (error) {
      console.error("Error fetching event subscriptions:", error);
      res.status(500).json({ error: "Failed to fetch subscriptions" });
    }
  });

  // Subscribe to event notifications
  app.post('/api/parent/subscribe/:eventId', async (req: any, res) => {
    try {
      const { eventId } = req.params;
      const { email, parentName } = req.body;
      
      const userEmail = req.session.userId ? 
        (await db.query.users.findFirst({ where: eq(users.id, req.session.userId) }))?.email :
        email;

      if (!userEmail) {
        return res.status(400).json({ error: "Email required" });
      }

      // Check if event exists
      const event = await db.query.events.findFirst({
        where: eq(events.id, parseInt(eventId)),
        with: {
          organizer: {
            with: {
              school: true
            }
          }
        }
      });

      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Check if already subscribed
      const existingSubscription = await db.query.eventSubscriptions.findFirst({
        where: and(
          eq(eventSubscriptions.eventId, parseInt(eventId)),
          eq(eventSubscriptions.parentEmail, userEmail)
        )
      });

      if (existingSubscription) {
        // Update existing subscription
        await db.update(eventSubscriptions)
          .set({
            notificationsEnabled: true,
            updatedAt: new Date()
          })
          .where(eq(eventSubscriptions.id, existingSubscription.id));
      } else {
        // Create new subscription
        await db.insert(eventSubscriptions).values({
          eventId: parseInt(eventId),
          parentEmail: userEmail,
          parentName: parentName || 'Parent',
          notificationsEnabled: true,
          subscriptionCode: generateSubscriptionCode()
        });
      }

      // Send confirmation email
      if (emailService.isConfigured()) {
        await emailService.sendEmail({
          to: userEmail,
          subject: `Subscribed to ${event.name} - Photo Notifications`,
          html: `
            <div style="max-width: 600px; margin: 0 auto; font-family: Arial, sans-serif;">
              <h2 style="color: #2C3E50;">Photo Notification Subscription Confirmed</h2>
              
              <p>Hello ${parentName || 'Parent'},</p>
              
              <p>You have successfully subscribed to photo notifications for:</p>
              
              <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="color: #2C3E50; margin: 0 0 10px 0;">${event.name}</h3>
                <p style="margin: 5px 0; color: #6c757d;"><strong>School:</strong> ${event.organizer?.school?.schoolName || 'Unknown School'}</p>
                <p style="margin: 5px 0; color: #6c757d;"><strong>Date:</strong> ${new Date(event.startDate).toLocaleDateString()}</p>
              </div>
              
              <p>You will receive email notifications when:</p>
              <ul>
                <li>New photos are uploaded to this event</li>
                <li>Photos are ready for download</li>
                <li>Important updates about the event</li>
              </ul>
              
              <p style="margin-top: 30px;">
                <a href="${process.env.FRONTEND_URL || 'http://localhost:5000'}/events/${eventId}" 
                   style="background: #F39C12; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
                  View Event Photos
                </a>
              </p>
              
              <p style="color: #6c757d; font-size: 14px; margin-top: 30px;">
                You can unsubscribe from these notifications at any time by clicking 
                <a href="${process.env.FRONTEND_URL || 'http://localhost:5000'}/unsubscribe?email=${encodeURIComponent(userEmail)}&event=${eventId}">here</a>.
              </p>
            </div>
          `
        });
      }

      res.json({ message: "Successfully subscribed to event notifications" });
    } catch (error) {
      console.error("Error subscribing to event:", error);
      res.status(500).json({ error: "Failed to subscribe to event" });
    }
  });

  // Unsubscribe from event notifications
  app.post('/api/parent/unsubscribe/:eventId', async (req: any, res) => {
    try {
      const { eventId } = req.params;
      const { email } = req.body;
      
      const userEmail = req.session.userId ? 
        (await db.query.users.findFirst({ where: eq(users.id, req.session.userId) }))?.email :
        email;

      if (!userEmail) {
        return res.status(400).json({ error: "Email required" });
      }

      // Update subscription to disable notifications
      await db.update(eventSubscriptions)
        .set({
          notificationsEnabled: false,
          updatedAt: new Date()
        })
        .where(and(
          eq(eventSubscriptions.eventId, parseInt(eventId)),
          eq(eventSubscriptions.parentEmail, userEmail)
        ));

      res.json({ message: "Successfully unsubscribed from event notifications" });
    } catch (error) {
      console.error("Error unsubscribing from event:", error);
      res.status(500).json({ error: "Failed to unsubscribe from event" });
    }
  });

  // Global unsubscribe (from URL parameters)
  app.get('/api/parent/unsubscribe', async (req: any, res) => {
    try {
      const { email, event, token } = req.query;

      if (!email) {
        return res.status(400).json({ error: "Email required" });
      }

      if (event) {
        // Unsubscribe from specific event
        await db.update(eventSubscriptions)
          .set({
            notificationsEnabled: false,
            updatedAt: new Date()
          })
          .where(and(
            eq(eventSubscriptions.eventId, parseInt(event)),
            eq(eventSubscriptions.parentEmail, email)
          ));
      } else {
        // Global unsubscribe - disable all notifications
        await db.update(parentNotifications)
          .set({
            isActive: false,
            newPhotos: false,
            newEvents: false,
            eventReminders: false,
            weeklyDigest: false,
            schoolUpdates: false,
            updatedAt: new Date()
          })
          .where(eq(parentNotifications.email, email));
      }

      // Redirect to unsubscribe confirmation page
      res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5000'}/unsubscribe-success?email=${encodeURIComponent(email)}`);
    } catch (error) {
      console.error("Error processing unsubscribe:", error);
      res.status(500).json({ error: "Failed to process unsubscribe request" });
    }
  });

  // Send new photo notification
  app.post('/api/parent/notify-new-photos', async (req: any, res) => {
    try {
      const { eventId, photoCount, schoolName } = req.body;

      if (!eventId) {
        return res.status(400).json({ error: "Event ID required" });
      }

      // Get event details
      const event = await db.query.events.findFirst({
        where: eq(events.id, parseInt(eventId)),
        with: {
          organizer: {
            with: {
              school: true
            }
          }
        }
      });

      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Get active subscribers for this event
      const subscribers = await db.query.eventSubscriptions.findMany({
        where: and(
          eq(eventSubscriptions.eventId, parseInt(eventId)),
          eq(eventSubscriptions.notificationsEnabled, true)
        )
      });

      // Get parent notification preferences for subscribers
      const notificationPromises = subscribers.map(async (subscriber) => {
        const preferences = await db.query.parentNotifications.findFirst({
          where: and(
            eq(parentNotifications.email, subscriber.parentEmail),
            eq(parentNotifications.isActive, true),
            eq(parentNotifications.newPhotos, true)
          )
        });

        if (preferences && emailService.isConfigured()) {
          return emailService.sendEmail({
            to: subscriber.parentEmail,
            subject: `New Photos Available - ${event.name}`,
            html: `
              <div style="max-width: 600px; margin: 0 auto; font-family: Arial, sans-serif;">
                <h2 style="color: #2C3E50;">New Photos Available!</h2>
                
                <p>Hello ${subscriber.parentName},</p>
                
                <p>New photos have been uploaded for the event you're following:</p>
                
                <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                  <h3 style="color: #2C3E50; margin: 0 0 10px 0;">${event.name}</h3>
                  <p style="margin: 5px 0; color: #6c757d;"><strong>School:</strong> ${event.organizer?.school?.schoolName || schoolName}</p>
                  <p style="margin: 5px 0; color: #6c757d;"><strong>New Photos:</strong> ${photoCount || 'Several new'} photos added</p>
                  <p style="margin: 5px 0; color: #6c757d;"><strong>Date:</strong> ${new Date(event.startDate).toLocaleDateString()}</p>
                </div>
                
                <p style="margin-top: 30px;">
                  <a href="${process.env.FRONTEND_URL || 'http://localhost:5000'}/events/${eventId}" 
                     style="background: #F39C12; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
                    View New Photos
                  </a>
                </p>
                
                <p style="color: #6c757d; font-size: 14px; margin-top: 30px;">
                  You can manage your notification preferences or unsubscribe 
                  <a href="${process.env.FRONTEND_URL || 'http://localhost:5000'}/unsubscribe?email=${encodeURIComponent(subscriber.parentEmail)}&event=${eventId}">here</a>.
                </p>
              </div>
            `
          });
        }
        return null;
      });

      await Promise.all(notificationPromises);

      res.json({ 
        message: "Photo notifications sent successfully",
        notificationsSent: subscribers.length
      });
    } catch (error) {
      console.error("Error sending photo notifications:", error);
      res.status(500).json({ error: "Failed to send notifications" });
    }
  });
}

function generateSubscriptionCode(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}