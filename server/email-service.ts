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

export interface PartnershipRequestEmailData {
  requesterName: string;
  partnerName: string;
  message?: string;
  acceptUrl: string;
  expiresAt: Date;
  requesterProfile?: {
    profileImageUrl?: string;
    specialties: string[];
    location?: string;
    avgRating: number;
    totalPhotos: number;
  };
}

export interface CollaborationInviteEmailData {
  inviterName: string;
  partnerName: string;
  partnerEmail: string;
  eventName: string;
  eventDate: Date;
  location?: string;
  role: string;
  permissions: {
    canUpload: boolean;
    canManageFolders: boolean;
    canInviteOthers: boolean;
    revenueShare: number;
  };
  message?: string;
  acceptUrl: string;
  expiresAt: Date;
  eventDetails?: {
    description?: string;
    coverImageUrl?: string;
    estimatedPhotos?: number;
  };
}

export interface PartnershipConfirmedEmailData {
  yourName: string;
  partnerName: string;
  dashboardUrl: string;
  partnerProfile?: {
    profileImageUrl?: string;
    specialties: string[];
    location?: string;
  };
}

export interface PasswordResetEmailData {
  userName: string;
  userEmail: string;
  resetUrl: string;
}

export interface SchoolVerificationEmailData {
  schoolName: string;
  schoolEmail: string;
  verificationUrl: string;
}
  expiresAt: Date;
}

export interface AbandonedCartEmailData {
  sessionId: string;
  buyerEmail?: string;
  buyerName?: string;
  photoIds: number[];
  total: string;
  cartUrl: string;
  recoveryToken: string;
  reminderType: '30min' | '1hour' | '24hours' | '3days' | '7days';
  photos?: Array<{
    id: number;
    title: string;
    url: string;
    thumbnailUrl: string;
    eventName: string;
    price: number;
    isAvailable: boolean;
    priceChanged?: boolean;
    originalPrice?: number;
  }>;
  recommendedPhotos?: Array<{
    id: number;
    title: string;
    thumbnailUrl: string;
    eventName: string;
    price: number;
  }>;
  urgencyOffer?: {
    discountPercent: number;
    expiresAt: Date;
    offerCode: string;
  };
  userTimezone?: string;
}

export interface EventSubscriptionConfirmationEmailData {
  subscriberName: string;
  subscriberEmail: string;
  eventName: string;
  eventDate: Date;
  eventLocation?: string;
  eventDescription?: string;
  eventUrl: string;
  unsubscribeUrl: string;
  eventCoverImageUrl?: string;
}

export interface PhotoUploadNotificationEmailData {
  subscriberName: string;
  subscriberEmail: string;
  eventName: string;
  eventDate: Date;
  eventLocation?: string;
  newPhotosCount: number;
  totalPhotosCount: number;
  eventUrl: string;
  unsubscribeUrl: string;
  eventCoverImageUrl?: string;
  recentPhotos?: Array<{
    id: number;
    title?: string;
    thumbnailUrl: string;
    price: number;
  }>;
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

  async sendTestEmail(recipientEmail: string): Promise<boolean> {
    if (!this.isConfigured || !this.transporter) {
      console.warn('Email service not configured');
      return false;
    }

    try {
      const result = await this.transporter.sendMail({
        from: `"Kieki Photography" <info@kieki.co.za>`,
        to: recipientEmail,
        subject: 'Test Email from Kieki - Email Service Working',
        html: `
          <h1>Email Service Test</h1>
          <p>This is a test email to verify your email configuration is working correctly.</p>
          <p><strong>Configuration Details:</strong></p>
          <ul>
            <li>SMTP Host: ${process.env.SMTP_HOST}</li>
            <li>SMTP Port: ${process.env.SMTP_PORT}</li>
            <li>SMTP Secure: ${process.env.SMTP_SECURE}</li>
            <li>SMTP User: ${process.env.SMTP_USER}</li>
          </ul>
          <p>If you received this email, your SMTP configuration is working correctly!</p>
        `
      });

      console.log('Test email sent successfully:', result.messageId);
      return true;
    } catch (error) {
      console.error('Test email failed:', error);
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
        from: `"Kieki Photo Marketplace" <info@kieki.co.za>`,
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

  async sendPartnershipRequest(data: PartnershipRequestEmailData): Promise<boolean> {
    if (!this.isConfigured) {
      console.warn("Email service not configured");
      return false;
    }

    try {
      const subject = `Partnership Request from ${data.requesterName}`;
      const html = this.generatePartnershipRequestHTML(data);

      await this.transporter!.sendMail({
        from: `"Kieki Photo Marketplace" <info@kieki.co.za>`,
        to: data.partnerName,
        subject,
        html
      });

      console.log(`Partnership request email sent to ${data.partnerName}`);
      return true;
    } catch (error) {
      console.error("Failed to send partnership request email:", error);
      return false;
    }
  }

  async sendCollaborationInvite(data: CollaborationInviteEmailData): Promise<boolean> {
    if (!this.isConfigured) {
      console.warn("Email service not configured");
      return false;
    }

    try {
      // Test connection first
      console.log('🔍 Testing SMTP connection before sending...');
      const connectionTest = await this.testConnection();
      if (!connectionTest) {
        console.error('❌ SMTP connection test failed');
        return false;
      }
      console.log('✅ SMTP connection verified');

      const subject = `Photography Collaboration Invitation - ${data.eventName}`;
      const html = this.generateCollaborationInviteHTML(data);

      console.log('📧 Sending email with details:');
      console.log(`   From: "Kieki Photography" <info@kieki.co.za>`);
      console.log(`   To: ${data.partnerEmail}`);
      console.log(`   Subject: ${subject}`);
      console.log(`   SMTP Host: ${process.env.SMTP_HOST}`);
      console.log(`   SMTP Port: ${process.env.SMTP_PORT}`);
      console.log(`   SMTP Secure: ${process.env.SMTP_SECURE}`);

      const mailOptions = {
        from: `"Kieki Photography" <info@kieki.co.za>`,
        to: data.partnerEmail, // Email address to send to
        subject,
        html,
        headers: {
          'X-Mailer': 'Kieki Photography Platform',
          'Reply-To': 'info@kieki.co.za',
          'X-Priority': '1',
          'Importance': 'high'
        }
      };

      const result = await this.transporter!.sendMail(mailOptions);
      
      console.log(`✅ Collaboration invite email sent for event: ${data.eventName}`);
      console.log(`📧 Email sent to: ${data.partnerEmail}`);
      console.log(`📅 Event date: ${data.eventDate ? data.eventDate.toLocaleDateString() : 'TBD'}`);
      console.log(`👤 Inviter: ${data.inviterName}`);
      console.log(`🔗 Accept URL: ${data.acceptUrl}`);
      console.log(`📋 Message ID: ${result.messageId}`);
      console.log(`📤 Response: ${result.response}`);
      
      return true;
    } catch (error) {
      console.error("Failed to send collaboration invite email:", error);
      console.error("Error details:", {
        message: (error as any)?.message,
        code: (error as any)?.code,
        command: (error as any)?.command,
        response: (error as any)?.response,
        responseCode: (error as any)?.responseCode
      });
      return false;
    }
  }

  async sendPartnershipConfirmed(data: PartnershipConfirmedEmailData): Promise<boolean> {
    if (!this.isConfigured) {
      console.warn("Email service not configured");
      return false;
    }

    try {
      const subject = `Partnership Confirmed with ${data.partnerName}`;
      const html = this.generatePartnershipConfirmedHTML(data);

      await this.transporter!.sendMail({
        from: `"Kieki Photo Marketplace" <info@kieki.co.za>`,
        to: data.yourName,
        subject,
        html
      });

      console.log(`Partnership confirmation email sent to ${data.yourName}`);
      return true;
    } catch (error) {
      console.error("Failed to send partnership confirmation email:", error);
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
      const subject = this.getAbandonedCartSubject(cartData.reminderType, cartData.buyerName, cartData.urgencyOffer);
      
      const mailOptions = {
        from: `"Kieki Photo Marketplace" <info@kieki.co.za>`,
        to: cartData.buyerEmail,
        subject,
        html: emailHtml,
        headers: {
          'X-Priority': cartData.reminderType === '7days' ? '1' : '3',
          'X-MSMail-Priority': cartData.reminderType === '7days' ? 'High' : 'Normal'
        }
      };

      await this.transporter.sendMail(mailOptions);
      console.log(`Enhanced abandoned cart reminder (${cartData.reminderType}) sent to ${cartData.buyerEmail}`);
      return true;
    } catch (error) {
      console.error('Failed to send abandoned cart reminder:', error);
      return false;
    }
  }

  async sendPasswordResetEmail(resetData: PasswordResetEmailData): Promise<boolean> {
    if (!this.isConfigured || !this.transporter) {
      console.warn('Email not configured, skipping password reset email');
      return false;
    }

    try {
      const subject = 'Reset Your Kieki Password';
      const html = this.generatePasswordResetHTML(resetData);

      const mailOptions = {
        from: `"Kieki Photo Marketplace" <info@kieki.co.za>`,
        to: resetData.userEmail,
        subject,
        html,
        headers: {
          'X-Priority': '1',
          'X-MSMail-Priority': 'High'
        }
      };

      await this.transporter.sendMail(mailOptions);
      console.log(`Password reset email sent to ${resetData.userEmail}`);
      return true;
    } catch (error) {
      console.error('Failed to send password reset email:', error);
      return false;
    }
  }

  async sendEventSubscriptionConfirmation(data: EventSubscriptionConfirmationEmailData): Promise<boolean> {
    if (!this.isConfigured || !this.transporter) {
      console.warn('Email not configured, skipping subscription confirmation');
      return false;
    }

    try {
      const subject = `You're now following ${data.eventName} for photo updates!`;
      const html = this.generateSubscriptionConfirmationHTML(data);

      const mailOptions = {
        from: `"Kieki Photo Marketplace" <info@kieki.co.za>`,
        to: data.subscriberEmail,
        subject,
        html,
        headers: {
          'List-Unsubscribe': `<${data.unsubscribeUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
        }
      };

      await this.transporter.sendMail(mailOptions);
      console.log(`Subscription confirmation sent to ${data.subscriberEmail} for event: ${data.eventName}`);
      return true;
    } catch (error) {
      console.error('Failed to send subscription confirmation:', error);
      return false;
    }
  }

  async sendPhotoUploadNotification(data: PhotoUploadNotificationEmailData): Promise<boolean> {
    if (!this.isConfigured || !this.transporter) {
      console.warn('Email not configured, skipping photo upload notification');
      return false;
    }

    try {
      const subject = `${data.newPhotosCount} new photo${data.newPhotosCount === 1 ? '' : 's'} added to ${data.eventName}! 📸`;
      const html = this.generatePhotoUploadNotificationHTML(data);

      const mailOptions = {
        from: `"Kieki Photo Marketplace" <info@kieki.co.za>`,
        to: data.subscriberEmail,
        subject,
        html,
        headers: {
          'List-Unsubscribe': `<${data.unsubscribeUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          'X-Auto-Response-Suppress': 'OOF, DR, RN, NRN',
          'X-Priority': '3',
          'X-MSMail-Priority': 'Normal'
        }
      };

      await this.transporter.sendMail(mailOptions);
      console.log(`Photo upload notification sent to ${data.subscriberEmail} for event: ${data.eventName}`);
      return true;
    } catch (error) {
      console.error('Failed to send photo upload notification:', error);
      return false;
    }
  }

  private getAbandonedCartSubject(reminderType: string, buyerName?: string, urgencyOffer?: any): string {
    const personalPrefix = buyerName ? `${buyerName}, ` : '';
    
    switch (reminderType) {
      case '30min':
        return `${personalPrefix}Quick reminder: Your photos are waiting`;
      case '1hour':
        return `${personalPrefix}You left some photos in your cart - Complete your order`;
      case '24hours':
        return urgencyOffer ? 
          `${personalPrefix}Special 10% off your selected photos - Limited time!` :
          `${personalPrefix}Still interested in those photos? Your cart is waiting`;
      case '3days':
        return urgencyOffer ?
          `${personalPrefix}15% OFF expires soon - Don't miss out!` :
          `${personalPrefix}Don't miss out on your selected photos`;
      case '7days':
        return urgencyOffer ?
          `${personalPrefix}FINAL CALL: 20% OFF your photos ends today` :
          `${personalPrefix}Last chance - Your photos are still available`;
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

  private generatePartnershipRequestHTML(data: PartnershipRequestEmailData): string {
    const profileSection = data.requesterProfile ? `
      <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <div style="display: flex; align-items: center; margin-bottom: 15px;">
          ${data.requesterProfile.profileImageUrl ? 
            `<img src="${data.requesterProfile.profileImageUrl}" alt="Profile" style="width: 60px; height: 60px; border-radius: 50%; margin-right: 15px; object-fit: cover;">` : 
            '<div style="width: 60px; height: 60px; border-radius: 50%; background: #ddd; margin-right: 15px; display: flex; align-items: center; justify-content: center;">📸</div>'
          }
          <div>
            <h3 style="margin: 0; color: #333;">${data.requesterName}</h3>
            <p style="margin: 5px 0; color: #666;">${data.requesterProfile.location || 'Professional Photographer'}</p>
          </div>
        </div>
        <div style="margin: 10px 0;">
          <strong>Specialties:</strong> ${data.requesterProfile.specialties.join(', ')}
        </div>
        <div style="display: flex; gap: 20px; margin: 10px 0;">
          <span><strong>Rating:</strong> ⭐ ${data.requesterProfile.avgRating.toFixed(1)}</span>
          <span><strong>Photos:</strong> ${data.requesterProfile.totalPhotos}</span>
        </div>
      </div>
    ` : '';

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Partnership Request - Kieki</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #F39C12; margin: 0;">📸 Kieki Partnership Request</h1>
          </div>
          
          <div style="background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
            <h2 style="color: #333; margin-top: 0;">Partnership Invitation</h2>
            
            <p>Hi ${data.partnerName},</p>
            
            <p><strong>${data.requesterName}</strong> would like to partner with you on Kieki! Building photographer partnerships allows you to:</p>
            
            <ul style="background: #f8f9fa; padding: 20px; border-radius: 8px;">
              <li>🤝 Collaborate easily on events</li>
              <li>📈 Expand your client reach</li>
              <li>💰 Share revenue on joint projects</li>
              <li>🎯 Get priority collaboration invites</li>
              <li>⭐ Build your professional network</li>
            </ul>

            ${profileSection}
            
            ${data.message ? `
              <div style="background: #e3f2fd; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2196f3;">
                <strong>Personal Message:</strong><br>
                "${data.message}"
              </div>
            ` : ''}
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${data.acceptUrl}" style="background: #F39C12; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold;">
                Review Partnership Request
              </a>
            </div>
            
            <p style="color: #666; font-size: 14px;">
              This invitation expires on ${data.expiresAt ? data.expiresAt.toLocaleDateString() : 'soon'}. 
              You can accept, decline, or learn more about ${data.requesterName} through the link above.
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 20px; color: #666; font-size: 12px;">
            <p>Kieki - Professional Photography Marketplace</p>
            <p>Building connections in the photography community</p>
          </div>
        </body>
      </html>
    `;
  }

  private generateCollaborationInviteHTML(data: CollaborationInviteEmailData): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Photography Collaboration Invitation</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #F39C12; margin: 0;">Photography Collaboration Invitation</h1>
          </div>
          
          <div style="background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
            <h2 style="color: #333; margin-top: 0;">You're Invited to Collaborate!</h2>
            
            <p>Hi there,</p>
            
            <p><strong>${data.inviterName}</strong> has invited you to collaborate as a <strong>${data.role}</strong> on an upcoming photography event.</p>

            <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="margin: 0 0 10px 0; color: #333;">${data.eventName}</h3>
              <p style="margin: 5px 0;"><strong>Date:</strong> ${data.eventDate ? data.eventDate.toLocaleDateString() : 'Date TBD'}</p>
              ${data.location ? `<p style="margin: 5px 0;"><strong>Location:</strong> ${data.location}</p>` : ''}
            </div>
            
            <div style="background: #e8f5e8; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h4 style="margin: 0 0 15px 0; color: #2e7d32;">Collaboration Details:</h4>
              <ul style="margin: 0; padding-left: 20px;">
                <li><strong>Role:</strong> ${data.role.charAt(0).toUpperCase() + data.role.slice(1)}</li>
                <li><strong>Photo Upload:</strong> ${data.permissions.canUpload ? 'Yes' : 'No'}</li>
                <li><strong>Folder Management:</strong> ${data.permissions.canManageFolders ? 'Yes' : 'No'}</li>
                <li><strong>Earnings:</strong> Earn from your photo sales</li>
              </ul>
            </div>
            
            ${data.message ? `
              <div style="background: #e3f2fd; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <strong>Message from ${data.inviterName}:</strong><br>
                "${data.message}"
              </div>
            ` : ''}
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${data.acceptUrl}" style="background: #4caf50; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold;">
                Accept Collaboration
              </a>
            </div>
            
            <p style="color: #666; font-size: 14px;">
              This invitation expires on ${data.expiresAt.toLocaleDateString()}. 
              Please respond before the event date to secure your collaboration spot.
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 20px; color: #666; font-size: 12px;">
            <p>Kieki - Professional Photography Marketplace</p>
            <p>Connecting photographers for amazing collaborations</p>
          </div>
        </body>
      </html>
    `;
  }

  private generatePartnershipConfirmedHTML(data: PartnershipConfirmedEmailData): string {
    const partnerSection = data.partnerProfile ? `
      <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center;">
        ${data.partnerProfile.profileImageUrl ? 
          `<img src="${data.partnerProfile.profileImageUrl}" alt="Partner" style="width: 80px; height: 80px; border-radius: 50%; margin-bottom: 10px; object-fit: cover;">` : 
          '<div style="width: 80px; height: 80px; border-radius: 50%; background: #ddd; margin: 0 auto 10px; display: flex; align-items: center; justify-content: center;">📸</div>'
        }
        <h3 style="margin: 0; color: #333;">${data.partnerName}</h3>
        <p style="margin: 5px 0; color: #666;">${data.partnerProfile.location || 'Professional Photographer'}</p>
        <p style="margin: 10px 0;"><strong>Specialties:</strong> ${data.partnerProfile.specialties.join(', ')}</p>
      </div>
    ` : '';

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Partnership Confirmed - Kieki</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #F39C12; margin: 0;">🎉 Partnership Confirmed!</h1>
          </div>
          
          <div style="background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
            <h2 style="color: #333; margin-top: 0;">Welcome to Your New Partnership!</h2>
            
            <p>Hi ${data.yourName},</p>
            
            <p>Great news! Your partnership with <strong>${data.partnerName}</strong> is now official on Kieki.</p>

            ${partnerSection}
            
            <div style="background: #e8f5e8; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h4 style="margin: 0 0 15px 0; color: #2e7d32;">What's Next:</h4>
              <ul style="margin: 0; padding-left: 20px;">
                <li>🎯 Start inviting each other to collaborate on events</li>
                <li>💼 Create joint portfolio projects</li>
                <li>📈 Track your collaboration analytics</li>
                <li>💰 Share revenue on joint bookings</li>
                <li>⭐ Build your reputation together</li>
              </ul>
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${data.dashboardUrl}" style="background: #F39C12; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold;">
                Manage Your Partnerships
              </a>
            </div>
            
            <p style="background: #fff3cd; padding: 15px; border-radius: 8px; border-left: 4px solid #ffc107;">
              <strong>💡 Pro Tip:</strong> Successful partnerships communicate regularly and establish clear collaboration agreements. 
              Use the partnership dashboard to set expectations and track your joint success!
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 20px; color: #666; font-size: 12px;">
            <p>Kieki - Professional Photography Marketplace</p>
            <p>Building stronger photography communities</p>
          </div>
        </body>
      </html>
    `;
  }

  private generateAbandonedCartHTML(cartData: AbandonedCartEmailData): string {
    const baseUrl = process.env.REPLIT_DOMAINS 
      ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` 
      : 'http://localhost:5000';

    const messages = {
      '30min': {
        title: 'Quick reminder about your photos',
        message: 'You were just browsing some amazing photos! Don\'t let these memories slip away - complete your purchase now.',
        urgency: 'low'
      },
      '1hour': {
        title: 'You left some photos in your cart',
        message: 'We noticed you were browsing some amazing photos but didn\'t complete your purchase. Your selected photos are still waiting for you!',
        urgency: 'low'
      },
      '24hours': {
        title: 'Still thinking about those photos?',
        message: 'Those beautiful photos you selected are still available. Don\'t let someone else grab them first!',
        urgency: 'medium'
      },
      '3days': {
        title: 'Your photos miss you!',
        message: 'It\'s been a few days since you visited your cart. Your selected photos are patiently waiting for their new home.',
        urgency: 'medium'
      },
      '7days': {
        title: 'Last chance for your photos',
        message: 'We\'ve been holding your selected photos for a week now. This is your final reminder before we release them back to the gallery.',
        urgency: 'high'
      }
    };

    const content = messages[cartData.reminderType] || messages['1hour'];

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
                
                ${cartData.photos && cartData.photos.length > 0 ? `
                    <div style="margin: 20px 0;">
                        <h4>Your Selected Photos:</h4>
                        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px; margin: 15px 0;">
                            ${cartData.photos.slice(0, 6).map(photo => `
                                <div style="text-align: center; background: white; padding: 10px; border-radius: 8px; border: 1px solid #ddd;">
                                    <img src="${photo.thumbnailUrl || photo.url}" alt="${photo.title || 'Photo'}" 
                                         style="width: 100%; height: 100px; object-fit: cover; border-radius: 4px;">
                                    <div style="font-size: 12px; margin-top: 5px; color: #666;">
                                        ${photo.eventName}
                                    </div>
                                    <div style="font-weight: bold; color: ${photo.isAvailable ? '#F39C12' : '#dc3545'};">
                                        ${photo.isAvailable ? 
                                            (photo.priceChanged ? 
                                                `<span style="text-decoration: line-through; color: #999;">R${photo.originalPrice}</span> R${photo.price}` : 
                                                `R${photo.price}`
                                            ) : 
                                            'No longer available'
                                        }
                                    </div>
                                    ${photo.priceChanged ? '<div style="font-size: 11px; color: #dc3545;">Price changed!</div>' : ''}
                                </div>
                            `).join('')}
                        </div>
                        ${cartData.photos.length > 6 ? `<p style="text-align: center; color: #666;">... and ${cartData.photos.length - 6} more photos</p>` : ''}
                    </div>
                ` : ''}
            </div>

            ${cartData.reminderType === '7days' ? `
                <div class="urgency">
                    <h4>⚠️ Final Notice</h4>
                    <p>This is our last reminder. After this, your cart will be cleared and these photos may no longer be available at the current price.</p>
                </div>
            ` : ''}

            ${cartData.urgencyOffer ? `
                <div class="urgency" style="background: linear-gradient(135deg, #F39C12, #E67E22); color: white; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
                    <h3 style="margin: 0 0 10px 0;">🎉 LIMITED TIME OFFER!</h3>
                    <p style="font-size: 18px; margin: 10px 0;"><strong>${cartData.urgencyOffer.discountPercent}% OFF</strong> your entire cart</p>
                    <p style="margin: 10px 0;">Use code: <strong>${cartData.urgencyOffer.offerCode}</strong></p>
                    <p style="font-size: 14px; margin: 5px 0;">⏰ Expires: ${cartData.urgencyOffer.expiresAt.toLocaleDateString()} at ${cartData.urgencyOffer.expiresAt.toLocaleTimeString()}</p>
                </div>
            ` : ''}

            <div style="text-align: center;">
                <a href="${baseUrl}/cart/recover/${cartData.recoveryToken}" class="cta-button" 
                   style="font-size: 18px; padding: 15px 30px;">
                   ${cartData.urgencyOffer ? `Claim ${cartData.urgencyOffer.discountPercent}% OFF Now` : 'Complete Your Purchase'}
                </a>
                <p style="margin: 10px 0; font-size: 14px;">
                    <a href="${cartData.cartUrl}" style="color: #F39C12;">or continue with regular cart</a>
                </p>
            </div>

            <p>Why choose Kieki photos?</p>
            <ul>
                <li>📸 High-quality event photography</li>
                <li>💾 Instant digital downloads</li>
                <li>🔒 Secure payment processing</li>
                <li>⭐ Professional photographers</li>
            </ul>

            ${cartData.recommendedPhotos && cartData.recommendedPhotos.length > 0 ? `
                <div style="margin: 30px 0; padding: 20px; background: #f8f9fa; border-radius: 8px;">
                    <h3>📸 You might also like these photos:</h3>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; margin: 15px 0;">
                        ${cartData.recommendedPhotos.slice(0, 4).map(photo => `
                            <div style="text-align: center; background: white; padding: 10px; border-radius: 6px;">
                                <img src="${photo.thumbnailUrl}" alt="${photo.title || 'Photo'}" 
                                     style="width: 100%; height: 80px; object-fit: cover; border-radius: 4px;">
                                <div style="font-size: 11px; margin: 5px 0; color: #666;">${photo.eventName}</div>
                                <div style="font-weight: bold; color: #F39C12; font-size: 12px;">R${photo.price}</div>
                            </div>
                        `).join('')}
                    </div>
                    <div style="text-align: center; margin-top: 15px;">
                        <a href="${baseUrl}/events" style="color: #F39C12; text-decoration: none; font-size: 14px;">Browse more photos →</a>
                    </div>
                </div>
            ` : ''}

            <div style="background: #e8f4fd; padding: 15px; border-radius: 6px; margin: 20px 0;">
                <h4 style="margin: 0 0 10px 0; color: #2C3E50;">🔒 Secure & Trusted</h4>
                <ul style="margin: 0; padding-left: 20px; font-size: 14px;">
                    <li>✅ Secure payment processing</li>
                    <li>✅ Instant high-quality downloads</li>
                    <li>✅ 30-day download guarantee</li>
                    <li>✅ Professional event photography</li>
                </ul>
            </div>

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

  private generatePasswordResetHTML(resetData: PasswordResetEmailData): string {
    const baseUrl = process.env.REPLIT_DOMAINS 
      ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` 
      : 'http://localhost:5000';

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Password Reset - Kieki</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f8f9fa; }
        .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
        .header { background: linear-gradient(135deg, #F39C12, #E67E22); color: white; padding: 30px; text-align: center; }
        .content { padding: 40px 30px; }
        .reset-button { display: inline-block; background: #F39C12; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; margin: 20px 0; font-size: 16px; font-weight: bold; }
        .security-info { background: #fff3cd; border: 1px solid #ffeaa7; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .footer { background: #2C3E50; color: white; padding: 20px; text-align: center; font-size: 14px; }
        .warning { background: #f8d7da; border: 1px solid #f5c6cb; padding: 15px; border-radius: 5px; margin: 15px 0; color: #721c24; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔒 Password Reset Request</h1>
            <p>Secure your Kieki account</p>
        </div>
        
        <div class="content">
            <h2>Hi ${resetData.userName},</h2>
            <p>We received a request to reset your password for your Kieki account. If you made this request, click the button below to create a new password.</p>
            
            <div style="text-align: center;">
                <a href="${resetData.resetUrl}" class="reset-button">
                    Reset Your Password
                </a>
            </div>
            
            <div class="security-info">
                <h4>⚠️ Important Security Information</h4>
                <ul>
                    <li>This reset link expires in <strong>1 hour</strong> (${resetData.expiresAt.toLocaleTimeString()})</li>
                    <li>The link can only be used once</li>
                    <li>For security, we recommend using a strong, unique password</li>
                </ul>
            </div>

            <div class="warning">
                <h4>🚨 Didn't request this reset?</h4>
                <p>If you didn't request a password reset, please ignore this email. Your account is secure and no changes have been made.</p>
                <p>Consider changing your password if you suspect unauthorized access.</p>
            </div>

            <p>If the button above doesn't work, copy and paste this link into your browser:</p>
            <p style="word-break: break-all; background: #f8f9fa; padding: 10px; border-radius: 5px; font-family: monospace;">
                ${resetData.resetUrl}
            </p>

            <p>For security reasons, this link will expire in 1 hour. After that, you'll need to request a new password reset.</p>
            
            <p>If you need help or have questions, contact our support team by replying to this email.</p>
        </div>
        
        <div class="footer">
            <p><strong>Kieki Photo Marketplace</strong></p>
            <p>Secure • Professional • Trusted</p>
            <p>📧 info@kieki.co.za | 🌐 kieki.co.za</p>
        </div>
    </div>
</body>
</html>`;
  }

  private generateSubscriptionConfirmationHTML(data: EventSubscriptionConfirmationEmailData): string {
    const baseUrl = process.env.REPLIT_DOMAINS 
      ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` 
      : 'http://localhost:5000';

    const eventCoverSection = data.eventCoverImageUrl ? `
      <div style="margin: 20px 0; text-align: center;">
        <img src="${data.eventCoverImageUrl}" alt="${data.eventName}" 
             style="width: 100%; max-width: 500px; height: 200px; object-fit: cover; border-radius: 12px; border: 3px solid #f97316;">
      </div>
    ` : '';

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Subscription Confirmed - Kieki</title>
    <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f8fafc; }
        .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); color: white; padding: 30px 20px; text-align: center; position: relative; }
        .logo { margin-bottom: 15px; }
        .logo-text { font-size: 28px; font-weight: bold; color: white; margin-right: 8px; }
        .logo-icon { display: inline-block; width: 36px; height: 24px; background: #f97316; border-radius: 4px; position: relative; margin-left: 8px; vertical-align: middle; }
        .logo-icon::before { content: ''; position: absolute; top: 6px; left: 6px; width: 12px; height: 12px; background: #1e3a8a; border-radius: 50%; border: 2px solid white; }
        .content { padding: 30px; }
        .event-info { background: linear-gradient(135deg, #fef3e2 0%, #fed7aa 100%); padding: 25px; border-radius: 12px; margin: 25px 0; border-left: 4px solid #f97316; }
        .cta-button { display: inline-block; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; margin: 15px 0; font-weight: 600; box-shadow: 0 4px 12px rgba(249, 115, 22, 0.3); transition: all 0.3s ease; }
        .cta-button:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(249, 115, 22, 0.4); }
        .footer { background: #1e3a8a; color: white; padding: 25px; text-align: center; font-size: 14px; }
        .important { background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%); border: 1px solid #22c55e; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .unsubscribe { text-align: center; margin: 25px 0; font-size: 12px; color: #6b7280; }
        .success-banner { background: linear-gradient(90deg, #f97316 0%, #fed7aa 100%); color: white; padding: 15px; text-align: center; font-weight: 600; margin-bottom: 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="success-banner">
            🎉 You're now following this event!
        </div>
        
        <div class="header">
            <div class="logo">
                <span class="logo-text">kieki</span>
                <span class="logo-icon"></span>
            </div>
            <h1 style="margin: 10px 0 5px 0; font-size: 24px;">Subscription Confirmed!</h1>
            <p style="margin: 5px 0 0 0; opacity: 0.9;">We'll notify you when new photos are added</p>
        </div>
        
        <div class="content">
            <h2 style="color: #1e3a8a; margin-top: 0;">Hi ${data.subscriberName},</h2>
            <p>Thank you for subscribing to photo updates for <strong style="color: #f97316;">${data.eventName}</strong>! You'll be among the first to know when new photos are uploaded.</p>
            
            ${eventCoverSection}
            
            <div class="event-info">
                <h3 style="color: #1e3a8a; margin-top: 0; display: flex; align-items: center;">
                    📅 Event Details
                </h3>
                <p><strong>Event:</strong> ${data.eventName}</p>
                <p><strong>Date:</strong> ${new Date(data.eventDate).toLocaleDateString()}</p>
                ${data.eventLocation ? `<p><strong>Location:</strong> ${data.eventLocation}</p>` : ''}
                ${data.eventDescription ? `<p><strong>Description:</strong> ${data.eventDescription}</p>` : ''}
            </div>

            <div class="important">
                <h4 style="color: #1e3a8a; margin-top: 0;">📸 What happens next?</h4>
                <ul style="margin: 10px 0; padding-left: 20px;">
                    <li>We'll email you when new photos are uploaded</li>
                    <li>Get early access to view and purchase event photos</li>
                    <li>Receive updates on photo availability</li>
                </ul>
            </div>

            <div style="text-align: center;">
                <a href="${data.eventUrl}" class="cta-button">
                    View Event Photos
                </a>
                <br>
                <a href="${data.unsubscribeUrl}" style="display: inline-block; color: #6c757d; font-size: 12px; text-decoration: none; margin-top: 10px; padding: 5px 10px; border: 1px solid #dee2e6; border-radius: 4px;">
                    Change your mind? Unsubscribe
                </a>
            </div>
            
            <p style="color: #6b7280;">Thank you for choosing <strong style="color: #f97316;">Kieki</strong> to capture your special moments!</p>
        </div>
        
        <div class="unsubscribe">
            <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center; border: 1px solid #dee2e6;">
                <h4 style="margin: 0 0 10px 0; color: #495057;">📧 Manage Your Notifications</h4>
                <p style="margin: 0 0 15px 0; color: #6c757d;">We want you to enjoy Kieki! You're in control of your email preferences.</p>
                <a href="${data.unsubscribeUrl}" style="display: inline-block; background: #6c757d; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-size: 14px; margin: 5px;">
                    Unsubscribe from "${data.eventName}"
                </a>
                <p style="margin: 15px 0 0 0; font-size: 12px; color: #868e96;">You'll stop receiving photo notifications for this specific event only.</p>
            </div>
        </div>
        
        <div class="footer">
            <div style="margin-bottom: 10px;">
                <span class="logo-text" style="font-size: 20px;">kieki</span>
                <span class="logo-icon" style="width: 28px; height: 18px;"></span>
            </div>
            <p style="margin: 5px 0; font-weight: 600;">Professional Photo Marketplace</p>
            <p style="margin: 5px 0; opacity: 0.8;">📧 info@kieki.co.za | 🌐 kieki.co.za</p>
        </div>
    </div>
</body>
</html>`;
  }

  private generatePhotoUploadNotificationHTML(data: PhotoUploadNotificationEmailData): string {
    const baseUrl = process.env.REPLIT_DOMAINS 
      ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` 
      : 'http://localhost:5000';

    const eventCoverSection = data.eventCoverImageUrl ? `
      <div style="margin: 20px 0; text-align: center;">
        <img src="${data.eventCoverImageUrl}" alt="${data.eventName}" 
             style="width: 100%; max-width: 500px; height: 200px; object-fit: cover; border-radius: 12px; border: 3px solid #f97316;">
      </div>
    ` : '';

    const recentPhotosSection = data.recentPhotos && data.recentPhotos.length > 0 ? `
      <div style="display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; margin: 25px 0;">
        ${data.recentPhotos.slice(0, 4).map(photo => `
          <div style="text-align: center; flex: 1; min-width: 130px; max-width: 160px; background: linear-gradient(135deg, #fef3e2 0%, #fed7aa 100%); padding: 12px; border-radius: 12px; border: 2px solid #f97316;">
            <img src="${photo.thumbnailUrl}" alt="${photo.title || 'Event Photo'}" 
                 style="width: 100%; height: 120px; object-fit: cover; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
            <p style="font-size: 12px; margin: 8px 0 4px 0; color: #1e3a8a; font-weight: 500;">${photo.title || 'Untitled'}</p>
            <p style="font-size: 16px; font-weight: bold; color: #f97316; margin: 0;">R${photo.price}</p>
          </div>
        `).join('')}
      </div>
    ` : '';

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>New Photos Added - Kieki</title>
    <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f8fafc; }
        .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); color: white; padding: 30px 20px; text-align: center; position: relative; }
        .logo { margin-bottom: 15px; }
        .logo-text { font-size: 28px; font-weight: bold; color: white; margin-right: 8px; }
        .logo-icon { display: inline-block; width: 36px; height: 24px; background: #f97316; border-radius: 4px; position: relative; margin-left: 8px; vertical-align: middle; }
        .logo-icon::before { content: ''; position: absolute; top: 6px; left: 6px; width: 12px; height: 12px; background: #1e3a8a; border-radius: 50%; border: 2px solid white; }
        .content { padding: 30px; }
        .event-info { background: linear-gradient(135deg, #fef3e2 0%, #fed7aa 100%); padding: 25px; border-radius: 12px; margin: 25px 0; border-left: 4px solid #f97316; }
        .photo-count { background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%); border: 1px solid #22c55e; padding: 20px; border-radius: 12px; margin: 20px 0; text-align: center; }
        .cta-button { display: inline-block; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; margin: 15px 0; font-weight: 600; box-shadow: 0 4px 12px rgba(249, 115, 22, 0.3); transition: all 0.3s ease; }
        .cta-button:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(249, 115, 22, 0.4); }
        .footer { background: #1e3a8a; color: white; padding: 25px; text-align: center; font-size: 14px; }
        .unsubscribe { text-align: center; margin: 25px 0; font-size: 12px; color: #6b7280; }
        .notification-banner { background: linear-gradient(90deg, #22c55e 0%, #bbf7d0 100%); color: white; padding: 15px; text-align: center; font-weight: 600; margin-bottom: 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="notification-banner">
            📸 New Photos Added!
        </div>
        
        <div class="header">
            <div class="logo">
                <span class="logo-text">kieki</span>
                <span class="logo-icon"></span>
            </div>
            <h1 style="margin: 10px 0 5px 0; font-size: 24px;">Fresh Photos Available!</h1>
            <p style="margin: 5px 0 0 0; opacity: 0.9;">New memories from ${data.eventName} are ready to view</p>
        </div>
        
        <div class="content">
            <h2 style="color: #1e3a8a; margin-top: 0;">Hi ${data.subscriberName},</h2>
            <p>Great news! <strong style="color: #f97316;">${data.newPhotosCount} new photo${data.newPhotosCount > 1 ? 's have' : ' has'}</strong> been added to <strong style="color: #1e3a8a;">${data.eventName}</strong>.</p>
            
            <div class="photo-count">
                <h3 style="color: #1e3a8a; margin-top: 0;">📊 Photo Update</h3>
                <p style="margin: 5px 0;"><strong>New Photos:</strong> <span style="color: #f97316; font-size: 18px;">${data.newPhotosCount}</span></p>
                <p style="margin: 5px 0;"><strong>Total Available:</strong> <span style="color: #1e3a8a; font-size: 18px;">${data.totalPhotosCount} photos</span></p>
            </div>
            
            ${eventCoverSection}
            
            ${recentPhotosSection}
            
            <div class="event-info">
                <h3 style="color: #1e3a8a; margin-top: 0;">📅 Event Details</h3>
                <p><strong>Event:</strong> ${data.eventName}</p>
                <p><strong>Date:</strong> ${new Date(data.eventDate).toLocaleDateString()}</p>
                ${data.eventLocation ? `<p><strong>Location:</strong> ${data.eventLocation}</p>` : ''}
            </div>

            <div style="text-align: center;">
                <a href="${data.eventUrl}" class="cta-button">
                    Browse New Photos
                </a>
                <br>
                <a href="${data.unsubscribeUrl}" style="display: inline-block; color: #6c757d; font-size: 12px; text-decoration: none; margin-top: 10px; padding: 5px 10px; border: 1px solid #dee2e6; border-radius: 4px;">
                    Not interested? Unsubscribe
                </a>
            </div>
            
            <p style="color: #6b7280;">Don't miss out on capturing your memories! View and purchase your favorite photos today with <strong style="color: #f97316;">Kieki</strong>.</p>
        </div>
        
        <div class="unsubscribe">
            <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center; border: 1px solid #dee2e6;">
                <h4 style="margin: 0 0 10px 0; color: #495057;">📧 Manage Your Notifications</h4>
                <p style="margin: 0 0 15px 0; color: #6c757d;">We respect your inbox! You're in control of your email preferences.</p>
                <a href="${data.unsubscribeUrl}" style="display: inline-block; background: #6c757d; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; font-size: 14px; margin: 5px;">
                    Unsubscribe from "${data.eventName}"
                </a>
                <p style="margin: 15px 0 0 0; font-size: 12px; color: #868e96;">You'll stop receiving photo notifications for this specific event only.</p>
            </div>
        </div>
        
        <div class="footer">
            <div style="margin-bottom: 10px;">
                <span class="logo-text" style="font-size: 20px;">kieki</span>
                <span class="logo-icon" style="width: 28px; height: 18px;"></span>
            </div>
            <p style="margin: 5px 0; font-weight: 600;">Professional Photo Marketplace</p>
            <p style="margin: 5px 0; opacity: 0.8;">📧 info@kieki.co.za | 🌐 kieki.co.za</p>
        </div>
    </div>
</body>
</html>`;
  }

  async sendSchoolVerificationEmail(email: string, schoolName: string, verificationUrl: string): Promise<boolean> {
    if (!this.isConfigured || !this.transporter) {
      console.error('Email service not properly configured');
      return false;
    }

    try {
      const data: SchoolVerificationEmailData = {
        schoolName,
        schoolEmail: email,
        verificationUrl
      };

      const mailOptions = {
        from: `"Kieki School Verification" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `Verify Your School Account - ${schoolName}`,
        html: this.generateSchoolVerificationHTML(data)
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log('School verification email sent:', info.messageId);
      return true;
    } catch (error) {
      console.error('Error sending school verification email:', error);
      return false;
    }
  }

  private generateSchoolVerificationHTML(data: SchoolVerificationEmailData): string {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>School Account Verification - Kieki</title>
    <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f8fafc; }
        .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); color: white; padding: 30px 20px; text-align: center; }
        .logo-text { font-size: 28px; font-weight: bold; color: white; margin-right: 8px; }
        .logo-icon { display: inline-block; width: 36px; height: 24px; background: #f97316; border-radius: 4px; position: relative; margin-left: 8px; vertical-align: middle; }
        .content { padding: 30px; }
        .school-info { background: linear-gradient(135deg, #fef3e2 0%, #fed7aa 100%); padding: 25px; border-radius: 12px; margin: 25px 0; border-left: 4px solid #f97316; }
        .cta-button { display: inline-block; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: white; padding: 18px 36px; text-decoration: none; border-radius: 8px; margin: 20px 0; font-weight: 600; font-size: 16px; box-shadow: 0 4px 12px rgba(249, 115, 22, 0.3); }
        .footer { background: #1e3a8a; color: white; padding: 25px; text-align: center; font-size: 14px; }
        .important { background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%); border: 1px solid #22c55e; padding: 20px; border-radius: 8px; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div style="margin-bottom: 15px;">
                <span class="logo-text">kieki</span>
                <span class="logo-icon"></span>
            </div>
            <h1 style="margin: 10px 0 5px 0; font-size: 24px;">🏫 School Account Verification</h1>
            <p style="margin: 5px 0 0 0; opacity: 0.9;">Complete your school registration</p>
        </div>
        
        <div class="content">
            <h2 style="color: #1e3a8a; margin-top: 0;">Welcome to Kieki!</h2>
            <p>Thank you for registering <strong style="color: #f97316;">${data.schoolName}</strong> with Kieki's School Account platform.</p>
            
            <div class="school-info">
                <h3 style="color: #1e3a8a; margin-top: 0; display: flex; align-items: center;">
                    🎓 ${data.schoolName}
                </h3>
                <p><strong>Account Email:</strong> ${data.schoolEmail}</p>
                <p><strong>Account Type:</strong> School Administrator</p>
            </div>

            <div class="important">
                <h4 style="color: #1e3a8a; margin-top: 0;">📋 To complete your school registration:</h4>
                <ol style="margin: 10px 0; padding-left: 20px;">
                    <li>Click the verification button below</li>
                    <li>Complete your school profile setup</li>
                    <li>Customize your school's public page</li>
                    <li>Start creating and managing school events</li>
                </ol>
            </div>

            <div style="text-align: center; margin: 30px 0;">
                <a href="${data.verificationUrl}" class="cta-button">
                    ✅ Verify School Account
                </a>
            </div>

            <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h4 style="color: #1e3a8a; margin-top: 0;">🎯 School Account Benefits:</h4>
                <ul style="margin: 10px 0; padding-left: 20px;">
                    <li><strong>Dedicated School Page:</strong> Showcase your school's events and activities</li>
                    <li><strong>Event Management:</strong> Create and manage password-protected school events</li>
                    <li><strong>Multi-Admin Support:</strong> Invite multiple staff members to help manage</li>
                    <li><strong>Analytics Dashboard:</strong> Track event engagement and photo performance</li>
                    <li><strong>Custom Branding:</strong> Personalize colors and content for your school</li>
                    <li><strong>Secure Access:</strong> Child-safe, password-protected event access</li>
                </ul>
            </div>
            
            <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
                <strong>Security Note:</strong> This verification link will expire in 24 hours. 
                If you didn't create this account, please ignore this email or contact our support team.
            </p>
            
            <p style="color: #6b7280;">Questions? Contact our school support team at <a href="mailto:schools@kieki.co.za" style="color: #f97316;">schools@kieki.co.za</a></p>
        </div>
        
        <div class="footer">
            <div style="margin-bottom: 10px;">
                <span class="logo-text" style="font-size: 20px;">kieki</span>
                <span class="logo-icon" style="width: 28px; height: 18px;"></span>
            </div>
            <p style="margin: 5px 0; font-weight: 600;">School Photo Management Platform</p>
            <p style="margin: 5px 0; opacity: 0.8;">📧 schools@kieki.co.za | 🌐 kieki.co.za</p>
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