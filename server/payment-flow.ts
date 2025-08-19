import { storage } from "./storage";
import { emailService } from "./email-service";
import { collaborationService } from "./collaboration-service";

/**
 * Complete payment processing workflow
 * Handles order completion and download link generation
 */
export class PaymentFlowService {
  
  /**
   * Process successful payment and create download links
   */
  async completePayment(orderId: string, paymentId: string): Promise<boolean> {
    try {
      console.log(`=== Starting payment completion for order: ${orderId} ===`);
      
      // 1. Get the order
      const order = await storage.getOrder(orderId);
      if (!order) {
        console.error(`❌ Order ${orderId} not found`);
        return false;
      }

      console.log(`✅ Order found: ${order.id}, status: ${order.status}, total: ${order.total}`);

      // Check if already completed
      if (order.status === 'completed') {
        console.log(`⚠️ Order ${orderId} already completed, skipping`);
        return true;
      }

      // 2. Update order status to completed
      console.log(`Step 1: Updating order status to completed...`);
      await storage.updateOrderStatus(orderId, 'completed', paymentId);
      console.log(`✅ Order ${orderId} marked as completed`);

      // 3. Create download links and record sales for all photos in the order
      console.log(`Step 2: Creating download links and recording sales...`);
      await this.createDownloadLinks(order);
      console.log(`✅ Download links created and sales recorded for order ${orderId}`);

      // 4. Send order confirmation email
      console.log(`Step 3: Sending order confirmation email...`);
      await this.sendOrderConfirmationEmail(order);
      console.log(`✅ Order confirmation email sent for order ${orderId}`);

      console.log(`=== Payment completion successful for order: ${orderId} ===`);
      return true;
    } catch (error) {
      console.error(`❌ Error completing payment for order ${orderId}:`, error);
      console.error(`Error stack:`, (error as Error).stack);
      return false;
    }
  }

  /**
   * Manual order completion for testing or failed webhook scenarios
   */
  async manualCompleteOrder(orderId: string): Promise<boolean> {
    try {
      console.log(`Manual completion requested for order: ${orderId}`);
      
      const order = await storage.getOrder(orderId);
      if (!order) {
        console.error(`Order ${orderId} not found for manual completion`);
        return false;
      }

      if (order.status === 'completed') {
        console.log(`Order ${orderId} already completed`);
        return true;
      }

      // Use a synthetic payment ID for manual completion
      const syntheticPaymentId = `manual_${Date.now()}`;
      return await this.completePayment(orderId, syntheticPaymentId);
      
    } catch (error) {
      console.error(`Error in manual order completion for ${orderId}:`, error);
      return false;
    }
  }

  /**
   * Create download links for order photos and record photographer sales
   */
  private async createDownloadLinks(order: any): Promise<void> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days expiry

    // Calculate price per photo for sales attribution
    const totalAmount = parseFloat(order.total);
    const pricePerPhoto = totalAmount / order.photoIds.length;

    for (const photoId of order.photoIds) {
      // Check if download link already exists
      const existingDownload = await storage.getDownload(order.id, photoId);
      if (existingDownload) {
        console.log(`Download link already exists for photo ${photoId}`);
        continue;
      }

      const downloadData = {
        orderId: order.id,
        photoId,
        downloadUrl: `/api/downloads/${order.id}/${photoId}`,
        expiresAt,
        downloadCount: 0,
        maxDownloads: 5
      };
      
      await storage.createDownload(downloadData);
      console.log(`Created download link for photo ${photoId}`);

      // Record photographer sale for revenue tracking
      await this.recordPhotographerSale(photoId, order.id, pricePerPhoto);
    }
  }

  /**
   * Record photographer sale for revenue sharing
   */
  private async recordPhotographerSale(photoId: number, orderId: string, saleAmount: number): Promise<void> {
    try {
      // Get photo details to find photographer
      const photo = await storage.getPhoto(photoId);
      if (!photo) {
        console.error(`Photo ${photoId} not found for sale recording`);
        return;
      }

      const photographerId = photo.photographerId || photo.uploaderId;
      if (!photographerId) {
        console.error(`No photographer ID found for photo ${photoId}`);
        return;
      }

      // Calculate commission (90% to photographer, 10% to platform)
      const commissionRate = 90.00;
      const photographerEarnings = (saleAmount * commissionRate) / 100;
      const platformCommission = saleAmount - photographerEarnings;

      // Record the sale using collaboration service
      const success = await collaborationService.recordPhotographerSale(
        photoId,
        orderId,
        saleAmount
      );

      if (success) {
        console.log(`Photographer sale recorded: Photo ${photoId}, Photographer ${photographerId}, Earnings: R${photographerEarnings.toFixed(2)}`);
      } else {
        console.error(`Failed to record photographer sale for photo ${photoId}`);
      }
    } catch (error) {
      console.error(`Error recording photographer sale for photo ${photoId}:`, error);
    }
  }

  /**
   * Send order confirmation email with download links
   */
  private async sendOrderConfirmationEmail(order: any): Promise<void> {
    try {
      // Get download links for the order
      const downloads = await storage.getOrderDownloads(order.id);
      
      // Get photo details for email
      const photos = await storage.getPhotosByIds(order.photoIds);
      
      const downloadLinks = downloads.map((download: any) => {
        const photo = photos.find((p: any) => p.id === download.photoId);
        return {
          photoId: download.photoId,
          photoTitle: photo?.title || `Photo ${download.photoId}`,
          downloadUrl: download.downloadUrl,
          expiresAt: download.expiresAt
        };
      });

      const emailData = {
        orderId: order.id,
        buyerName: order.buyerName,
        buyerEmail: order.buyerEmail,
        photoIds: order.photoIds,
        total: order.total,
        currency: 'R',
        downloadLinks
      };

      const success = await emailService.sendOrderConfirmation(emailData);
      if (success) {
        console.log(`Order confirmation email sent to ${order.buyerEmail}`);
      } else {
        console.error(`Failed to send order confirmation email to ${order.buyerEmail}`);
      }
    } catch (error) {
      console.error('Error sending order confirmation email:', error);
    }
  }

  /**
   * Manual order completion for testing/admin purposes
   */
  async manualCompleteOrder(orderId: string): Promise<boolean> {
    return this.completePayment(orderId, 'MANUAL_COMPLETION');
  }
}

export const paymentFlowService = new PaymentFlowService();