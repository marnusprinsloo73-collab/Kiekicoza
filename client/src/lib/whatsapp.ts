export interface WhatsAppMessage {
  number: string;
  text: string;
}

export class WhatsAppService {
  /**
   * Generate a WhatsApp chat URL with pre-filled message
   */
  static generateChatUrl(phoneNumber: string, message: string): string {
    // Remove all non-numeric characters from phone number
    const cleanNumber = phoneNumber.replace(/[^0-9]/g, '');
    
    // Ensure number starts with country code (add +27 for SA if needed)
    const formattedNumber = cleanNumber.startsWith('27') ? cleanNumber : `27${cleanNumber}`;
    
    // Encode the message for URL
    const encodedMessage = encodeURIComponent(message);
    
    return `https://wa.me/${formattedNumber}?text=${encodedMessage}`;
  }

  /**
   * Generate a photographer inquiry message
   */
  static generateInquiryMessage(photographerName: string, eventType?: string): string {
    const baseMessage = `Hi ${photographerName}, I found your profile on Kieki and would like to discuss photography services.`;
    
    if (eventType) {
      return `${baseMessage} I'm interested in ${eventType} photography. Could you please share your availability and pricing?`;
    }
    
    return `${baseMessage} Could you please share your availability and pricing?`;
  }

  /**
   * Generate a booking confirmation message
   */
  static generateBookingMessage(photographerName: string, eventDetails: {
    eventName: string;
    date: string;
    location: string;
  }): string {
    return `Hi ${photographerName}, I would like to book your photography services for:

Event: ${eventDetails.eventName}
Date: ${eventDetails.date}
Location: ${eventDetails.location}

Please let me know your availability and we can discuss the details.`;
  }

  /**
   * Generate a photo delivery notification
   */
  static generatePhotoDeliveryMessage(clientName: string, eventName: string, photoCount: number): string {
    return `Hi ${clientName}, your photos from ${eventName} are ready! I've uploaded ${photoCount} photos to the Kieki platform. You can view and download them from your account.`;
  }

  /**
   * Check if WhatsApp is available on the device
   */
  static isWhatsAppAvailable(): boolean {
    // Check if we're on mobile and WhatsApp might be available
    const userAgent = navigator.userAgent || navigator.vendor || (window as any).opera;
    return /android|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent);
  }

  /**
   * Open WhatsApp chat with fallback to web version
   */
  static openChat(phoneNumber: string, message: string): void {
    const chatUrl = this.generateChatUrl(phoneNumber, message);
    
    if (this.isWhatsAppAvailable()) {
      // Try to open WhatsApp app first
      const whatsappAppUrl = chatUrl.replace('https://wa.me/', 'whatsapp://send?phone=');
      
      // Create a temporary link to test if WhatsApp app is available
      const testLink = document.createElement('a');
      testLink.href = whatsappAppUrl;
      testLink.style.display = 'none';
      document.body.appendChild(testLink);
      
      try {
        testLink.click();
        
        // If app doesn't open in 1 second, open web version
        setTimeout(() => {
          window.open(chatUrl, '_blank');
        }, 1000);
      } catch (error) {
        // Fallback to web version
        window.open(chatUrl, '_blank');
      } finally {
        document.body.removeChild(testLink);
      }
    } else {
      // Open web version directly
      window.open(chatUrl, '_blank');
    }
  }

  /**
   * Validate phone number format
   */
  static validatePhoneNumber(phoneNumber: string): boolean {
    // Remove all non-numeric characters
    const cleanNumber = phoneNumber.replace(/[^0-9]/g, '');
    
    // Check if it's a valid length (8-15 digits)
    if (cleanNumber.length < 8 || cleanNumber.length > 15) {
      return false;
    }
    
    // Check if it's a valid South African number (starts with 27 or common prefixes)
    const validPrefixes = ['27', '0'];
    const startsWithValidPrefix = validPrefixes.some(prefix => 
      cleanNumber.startsWith(prefix) || phoneNumber.startsWith('+27')
    );
    
    return startsWithValidPrefix;
  }

  /**
   * Format phone number for display
   */
  static formatPhoneNumber(phoneNumber: string): string {
    const cleanNumber = phoneNumber.replace(/[^0-9]/g, '');
    
    // Format South African numbers
    if (cleanNumber.startsWith('27')) {
      return `+${cleanNumber.slice(0, 2)} ${cleanNumber.slice(2, 4)} ${cleanNumber.slice(4, 7)} ${cleanNumber.slice(7)}`;
    }
    
    if (cleanNumber.startsWith('0')) {
      return `${cleanNumber.slice(0, 3)} ${cleanNumber.slice(3, 6)} ${cleanNumber.slice(6)}`;
    }
    
    return phoneNumber;
  }
}

export default WhatsAppService;