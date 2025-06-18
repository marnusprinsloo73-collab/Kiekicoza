import nodemailer from 'nodemailer';
import { storage } from './storage';

export interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
}

export interface OrderEmailData {
  orderId: string;
  buyerName: string;
  buyerEmail: string;
  photoIds: number[];
  total: string;
  currency: string;
  downloadLinks: { photoId: number; photoTitle: string; downloadUrl: string; expiresAt: Date }[];
}

export interface AbandonedCartEmailData {
  sessionId: string;
  buyerEmail?: string;
  buyerName?: string;
  photoIds: number[];
  total: string;
  cartUrl: string;
  reminderType: '1hour' | '24hours' | '3days' | '7days';
}

export class EmailService {
  private transporter: nodemailer.Transporter | null = null;
  private isConfigured = false;

  constructor() {
    this.setupTransporter();
  }

  private setupTransporter() {
    try {
      const config: EmailConfig = {
        host: process.env.SMTP_HOST || '',
        port: parseInt(process.env.SMTP_PORT || '465'),
        secure: process.env.SMTP_SECURE === 'true',
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || ''
      };

      if (!config.host || !config.user || !config.pass) {
        console.warn('SMTP configuration incomplete. Email features disabled.');
        return;
      }

      this.transporter = nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: {
          user: config.user,
          pass: config.pass
        },
        tls: {
          rejectUnauthorized: false // Allow self-signed certificates
        }
      });

      this.isConfigured = true;
      console.log('Email service configured successfully');
    } catch (error) {
      console.error('Failed to configure email service:', error);
    }
  }

  async testConnection(): Promise<boolean> {
    if (!this.isConfigured || !this.transporter) return false;

    try {
      await this.transporter.verify();
      console.log('SMTP connection verified successfully');
      return true;
    } catch (error) {
      console.error('SMTP connection failed:', error);
      return false;
    }
  }

  async sendOrderConfirmation(orderData: OrderEmailData): Promise<boolean> {
    if (!this.isConfigured || !this.transporter) {
      console.warn('Email not configured, skipping order confirmation');
      return false;
    }

    try {
      const emailHtml = this.generateOrderConfirmationHTML(orderData);
      
      const mailOptions = {
        from: `"Kieki Photo Marketplace" <${process.env.SMTP_USER}>`,
        to: orderData.buyerEmail,
        subject: `Your Kieki Photo Order Confirmation - ${orderData.orderId}`,
        html: emailHtml
      };

      await this.transporter.sendMail(mailOptions);
      console.log(`Order confirmation email sent to ${orderData.buyerEmail}`);
      return true;
    } catch (error) {
      console.error('Failed to send order confirmation email:', error);
      return false;
    }
  }

  async sendAbandonedCartReminder(cartData: AbandonedCartEmailData): Promise<boolean> {
    if (!this.isConfigured || !this.transporter) {
      console.warn('Email not configured, skipping abandoned cart reminder');
      return false;
    }

    if (!cartData.buyerEmail) {
      console.warn('No email address for abandoned cart reminder');
      return false;
    }

    try {
      const emailHtml = this.generateAbandonedCartHTML(cartData);
      const subject = this.getAbandonedCartSubject(cartData.reminderType);
      
      const mailOptions = {
        from: `"Kieki Photo Marketplace" <${process.env.SMTP_USER}>`,
        to: cartData.buyerEmail,
        subject,
        html: emailHtml
      };

      await this.transporter.sendMail(mailOptions);
      console.log(`Abandoned cart reminder (${cartData.reminderType}) sent to ${cartData.buyerEmail}`);
      return true;
    } catch (error) {
      console.error('Failed to send abandoned cart reminder:', error);
      return false;
    }
  }

  private getAbandonedCartSubject(reminderType: string): string {
    switch (reminderType) {
      case '1hour':
        return 'You left some photos in your cart - Complete your order';
      case '24hours':
        return 'Still interested in those photos? Your cart is waiting';
      case '3days':
        return 'Don\'t miss out on your selected photos';
      case '7days':
        return 'Last chance - Your photos are still available';
      default:
        return 'Complete your photo purchase';
    }
  }

  private generateOrderConfirmationHTML(orderData: OrderEmailData): string {
    const baseUrl = process.env.REPLIT_DOMAINS 
      ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` 
      : 'http://localhost:5000';

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Order Confirmation - Kieki</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f8f9fa; }
        .container { max-width: 600px; margin: 0 auto; background: white; }
        .header { background: #F39C12; color: white; padding: 20px; text-align: center; }
        .content { padding: 30px; }
        .order-details { background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .download-section { border: 2px solid #F39C12; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .download-item { background: white; padding: 15px; margin: 10px 0; border-radius: 5px; border-left: 4px solid #F39C12; }
        .download-button { display: inline-block; background: #F39C12; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 10px 0; }
        .footer { background: #2C3E50; color: white; padding: 20px; text-align: center; font-size: 14px; }
        .important { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 15px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Thank you for your purchase!</h1>
            <p>Your photos are ready for download</p>
        </div>
        
        <div class="content">
            <h2>Hi ${orderData.buyerName},</h2>
            <p>Thank you for purchasing photos from Kieki! Your order has been processed successfully and your high-quality photos are now available for download.</p>
            
            <div class="order-details">
                <h3>Order Details</h3>
                <p><strong>Order ID:</strong> ${orderData.orderId}</p>
                <p><strong>Total Amount:</strong> ${orderData.currency}${orderData.total}</p>
                <p><strong>Number of Photos:</strong> ${orderData.photoIds.length}</p>
                <p><strong>Order Date:</strong> ${new Date().toLocaleDateString()}</p>
            </div>

            <div class="important">
                <h4>⏰ Important Download Information</h4>
                <ul>
                    <li>Download links expire in <strong>30 days</strong></li>
                    <li>Each photo can be downloaded up to <strong>5 times</strong></li>
                    <li>Save your photos to your device immediately</li>
                </ul>
            </div>

            <div class="download-section">
                <h3>🖼️ Your Photo Downloads</h3>
                <p>Click the download buttons below to get your high-quality photos:</p>
                
                ${orderData.downloadLinks.map(link => `
                    <div class="download-item">
                        <h4>${link.photoTitle}</h4>
                        <p>Expires: ${link.expiresAt.toLocaleDateString()}</p>
                        <a href="${baseUrl}${link.downloadUrl}" class="download-button">Download Photo</a>
                    </div>
                `).join('')}
                
                <p style="margin-top: 20px;">
                    <a href="${baseUrl}/downloads?orderId=${orderData.orderId}" class="download-button">
                        View All Downloads
                    </a>
                </p>
            </div>

            <p>If you have any issues downloading your photos or need assistance, please contact our support team.</p>
            
            <p>Thank you for choosing Kieki for your event photography needs!</p>
        </div>
        
        <div class="footer">
            <p><strong>Kieki Photo Marketplace</strong></p>
            <p>The ultimate platform for event photographers to showcase and sell their work</p>
            <p>📧 info@kieki.co.za | 🌐 kieki.co.za</p>
        </div>
    </div>
</body>
</html>`;
  }

  private generateAbandonedCartHTML(cartData: AbandonedCartEmailData): string {
    const baseUrl = process.env.REPLIT_DOMAINS 
      ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` 
      : 'http://localhost:5000';

    const messages = {
      '1hour': {
        title: 'You left some photos in your cart',
        message: 'We noticed you were browsing some amazing photos but didn\'t complete your purchase. Your selected photos are still waiting for you!'
      },
      '24hours': {
        title: 'Still thinking about those photos?',
        message: 'Those beautiful photos you selected are still available. Don\'t let someone else grab them first!'
      },
      '3days': {
        title: 'Your photos miss you!',
        message: 'It\'s been a few days since you visited your cart. Your selected photos are patiently waiting for their new home.'
      },
      '7days': {
        title: 'Last chance for your photos',
        message: 'We\'ve been holding your selected photos for a week now. This is your final reminder before we release them back to the gallery.'
      }
    };

    const content = messages[cartData.reminderType];

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Complete Your Purchase - Kieki</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f8f9fa; }
        .container { max-width: 600px; margin: 0 auto; background: white; }
        .header { background: #F39C12; color: white; padding: 20px; text-align: center; }
        .content { padding: 30px; }
        .cart-details { background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .cta-button { display: inline-block; background: #F39C12; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; font-size: 18px; font-weight: bold; }
        .footer { background: #2C3E50; color: white; padding: 20px; text-align: center; font-size: 14px; }
        .urgency { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 15px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>${content.title}</h1>
        </div>
        
        <div class="content">
            <h2>Hi ${cartData.buyerName || 'there'},</h2>
            <p>${content.message}</p>
            
            <div class="cart-details">
                <h3>Your Cart Summary</h3>
                <p><strong>Photos Selected:</strong> ${cartData.photoIds.length}</p>
                <p><strong>Total Value:</strong> R${cartData.total}</p>
            </div>

            ${cartData.reminderType === '7days' ? `
                <div class="urgency">
                    <h4>⚠️ Final Notice</h4>
                    <p>This is our last reminder. After this, your cart will be cleared and these photos may no longer be available at the current price.</p>
                </div>
            ` : ''}

            <div style="text-align: center;">
                <a href="${cartData.cartUrl}" class="cta-button">Complete Your Purchase</a>
            </div>

            <p>Why choose Kieki photos?</p>
            <ul>
                <li>📸 High-quality event photography</li>
                <li>💾 Instant digital downloads</li>
                <li>🔒 Secure payment processing</li>
                <li>⭐ Professional photographers</li>
            </ul>

            <p>Questions? Reply to this email or contact our support team.</p>
        </div>
        
        <div class="footer">
            <p><strong>Kieki Photo Marketplace</strong></p>
            <p>📧 info@kieki.co.za | 🌐 kieki.co.za</p>
            <p><small>You're receiving this because you added photos to your cart. <a href="${baseUrl}/unsubscribe" style="color: #F39C12;">Unsubscribe</a></small></p>
        </div>
    </div>
</body>
</html>`;
  }

  getConfig() {
    return {
      configured: this.isConfigured,
      host: process.env.SMTP_HOST || 'Not configured',
      port: process.env.SMTP_PORT || 'Not configured',
      user: process.env.SMTP_USER || 'Not configured'
    };
  }
}

export const emailService = new EmailService();