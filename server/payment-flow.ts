import { storage } from "./storage";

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
      console.log(`Starting payment completion for order: ${orderId}`);
      
      // 1. Get the order
      const order = await storage.getOrder(orderId);
      if (!order) {
        console.error(`Order ${orderId} not found`);
        return false;
      }

      // 2. Update order status to completed
      await storage.updateOrderStatus(orderId, 'completed', paymentId);
      console.log(`Order ${orderId} marked as completed`);

      // 3. Create download links for all photos in the order
      await this.createDownloadLinks(order);
      console.log(`Download links created for order ${orderId}`);

      return true;
    } catch (error) {
      console.error(`Error completing payment for order ${orderId}:`, error);
      return false;
    }
  }

  /**
   * Create download links for order photos
   */
  private async createDownloadLinks(order: any): Promise<void> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days expiry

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