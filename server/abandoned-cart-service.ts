import { storage } from './storage';
import { emailService } from './email-service';
import { InsertAbandonedCart } from '../shared/schema';

export class AbandonedCartService {
  private reminderIntervals = {
    '30min': 30 * 60 * 1000,       // 30 minutes
    '1hour': 60 * 60 * 1000,       // 1 hour
    '24hours': 24 * 60 * 60 * 1000, // 24 hours
    '3days': 3 * 24 * 60 * 60 * 1000, // 3 days
    '7days': 7 * 24 * 60 * 60 * 1000  // 7 days
  };

  async trackAbandonedCart(cartData: {
    sessionId: string;
    buyerEmail?: string;
    buyerName?: string;
    photoIds: number[];
    total: number;
  }): Promise<boolean> {
    try {
      // Skip tracking if no email or no items
      if (!cartData.buyerEmail || cartData.photoIds.length === 0) {
        return false;
      }

      // Check if cart already exists
      const existingCart = await storage.getAbandonedCartBySession(cartData.sessionId);
      
      if (existingCart) {
        // Update existing cart
        await storage.updateAbandonedCart(existingCart.id, {
          photoIds: cartData.photoIds,
          total: cartData.total.toString(),
          lastUpdated: new Date(),
          buyerEmail: cartData.buyerEmail,
          buyerName: cartData.buyerName
        });
      } else {
        // Create new abandoned cart record
        const recoveryToken = this.generateRecoveryToken(cartData.sessionId);
        const abandonedCart: InsertAbandonedCart = {
          sessionId: cartData.sessionId,
          buyerEmail: cartData.buyerEmail,
          buyerName: cartData.buyerName,
          photoIds: cartData.photoIds,
          total: cartData.total.toString(),
          lastUpdated: new Date(),
          remindersSent: [],
          converted: false,
          recoveryToken
        };

        await storage.createAbandonedCart(abandonedCart);
      }

      console.log(`Tracked abandoned cart for session ${cartData.sessionId}`);
      return true;
    } catch (error) {
      console.error('Failed to track abandoned cart:', error);
      return false;
    }
  }

  async markCartAsConverted(sessionId: string): Promise<boolean> {
    try {
      const cart = await storage.getAbandonedCartBySession(sessionId);
      if (cart) {
        await storage.updateAbandonedCart(cart.id, { converted: true });
        console.log(`Marked cart ${sessionId} as converted`);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to mark cart as converted:', error);
      return false;
    }
  }

  async processReminders(): Promise<{ processed: number; sent: number }> {
    let processed = 0;
    let sent = 0;

    try {
      const carts = await storage.getAbandonedCartsForReminders();
      
      for (const cart of carts) {
        processed++;
        
        if (!cart.buyerEmail || cart.converted) {
          continue;
        }

        const remindersSent = cart.remindersSent || [];
        const timeSinceLastUpdate = Date.now() - new Date(cart.lastUpdated!).getTime();

        // Check which reminders to send
        for (const [reminderType, interval] of Object.entries(this.reminderIntervals)) {
          if (timeSinceLastUpdate >= interval && !remindersSent.includes(reminderType)) {
            const success = await this.sendReminder(cart, reminderType as keyof typeof this.reminderIntervals);
            if (success) {
              // Update the cart with the new reminder
              await storage.updateAbandonedCart(cart.id, {
                remindersSent: [...remindersSent, reminderType]
              });
              sent++;
              console.log(`Sent ${reminderType} reminder for cart ${cart.sessionId}`);
            }
          }
        }
      }

      console.log(`Processed ${processed} abandoned carts, sent ${sent} reminders`);
      return { processed, sent };
    } catch (error) {
      console.error('Failed to process abandoned cart reminders:', error);
      return { processed, sent };
    }
  }

  private async sendReminder(cart: any, reminderType: keyof typeof this.reminderIntervals): Promise<boolean> {
    try {
      const baseUrl = process.env.REPLIT_DOMAINS 
        ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` 
        : 'http://localhost:5000';

      const cartUrl = `${baseUrl}/cart?session=${cart.sessionId}`;
      const recoveryToken = this.generateRecoveryToken(cart.sessionId);
      
      // Get detailed photo information
      const photos = await this.getCartPhotosWithDetails(cart.photoIds);
      const recommendedPhotos = await this.getRecommendedPhotos(cart.photoIds);
      
      // Generate urgency offer for later reminders
      const urgencyOffer = this.generateUrgencyOffer(reminderType);
      
      // Store urgency offer in cart if generated
      if (urgencyOffer) {
        await storage.updateAbandonedCart(cart.id, {
          urgencyOffer: JSON.stringify(urgencyOffer)
        });
      }
      
      const emailData = {
        sessionId: cart.sessionId,
        buyerEmail: cart.buyerEmail,
        buyerName: cart.buyerName,
        photoIds: cart.photoIds,
        total: cart.total,
        cartUrl,
        recoveryToken,
        reminderType,
        photos,
        recommendedPhotos,
        urgencyOffer,
        userTimezone: cart.userTimezone || 'Africa/Johannesburg'
      };

      return await emailService.sendAbandonedCartReminder(emailData);
    } catch (error) {
      console.error(`Failed to send ${reminderType} reminder:`, error);
      return false;
    }
  }

  private generateRecoveryToken(sessionId: string): string {
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(`${sessionId}-${Date.now()}`).digest('hex').substring(0, 32);
  }

  private async getCartPhotosWithDetails(photoIds: number[]): Promise<any[]> {
    try {
      const { db } = await import('./db');
      const { photos, events } = await import('../shared/schema');
      const { eq, inArray, sql } = await import('drizzle-orm');

      const photosData = await db.select({
        id: photos.id,
        title: photos.title,
        url: photos.url,
        thumbnailUrl: photos.thumbnailUrl,
        price: photos.price,
        eventName: events.name,
        isAvailable: sql<boolean>`true`
      })
      .from(photos)
      .innerJoin(events, eq(events.id, photos.eventId))
      .where(inArray(photos.id, photoIds));

      return photosData.map(photo => ({
        ...photo,
        isAvailable: photo.isAvailable,
        priceChanged: false, // TODO: Implement price change tracking
        originalPrice: photo.price
      }));
    } catch (error) {
      console.error('Failed to get cart photos details:', error);
      return [];
    }
  }

  private async getRecommendedPhotos(excludePhotoIds: number[], limit: number = 4): Promise<any[]> {
    try {
      const { db } = await import('./db');
      const { photos, events } = await import('../shared/schema');
      const { eq, not, inArray, sql } = await import('drizzle-orm');

      const recommendedPhotos = await db.select({
        id: photos.id,
        title: photos.title,
        thumbnailUrl: photos.thumbnailUrl,
        price: photos.price,
        eventName: events.name
      })
      .from(photos)
      .innerJoin(events, eq(events.id, photos.eventId))
      .where(not(inArray(photos.id, excludePhotoIds)))
      .orderBy(sql`RANDOM()`)
      .limit(limit);

      return recommendedPhotos;
    } catch (error) {
      console.error('Failed to get recommended photos:', error);
      return [];
    }
  }

  private generateUrgencyOffer(reminderType: string): any {
    const offers = {
      '24hours': { discountPercent: 10, hours: 24 },
      '3days': { discountPercent: 15, hours: 48 },
      '7days': { discountPercent: 20, hours: 24 }
    };

    const offer = offers[reminderType as keyof typeof offers];
    if (!offer) return null;

    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + offer.hours);

    return {
      discountPercent: offer.discountPercent,
      expiresAt,
      offerCode: `SAVE${offer.discountPercent}${reminderType.toUpperCase()}`
    };
  }

  async getAbandonedCartStats(): Promise<{
    totalAbandoned: number;
    converted: number;
    conversionRate: number;
    remindersSent: number;
  }> {
    try {
      const stats = await storage.getAbandonedCartStats();
      return stats;
    } catch (error) {
      console.error('Failed to get abandoned cart stats:', error);
      return {
        totalAbandoned: 0,
        converted: 0,
        conversionRate: 0,
        remindersSent: 0
      };
    }
  }

  // Start the reminder processing interval (every 15 minutes)
  startReminderProcessor(): void {
    setInterval(async () => {
      await this.processReminders();
    }, 15 * 60 * 1000); // 15 minutes

    console.log('Abandoned cart reminder processor started');
  }
}

export const abandonedCartService = new AbandonedCartService();