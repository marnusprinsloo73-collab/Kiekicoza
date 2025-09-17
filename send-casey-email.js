// Temporary script to send Casey's confirmation email
const { emailService } = require('./server/email-service.js');

const orderData = {
  orderId: 'KK-1758033722509-C1AI9F7YC',
  buyerName: 'Casey Kooiman',
  buyerEmail: 'casey@guardianproject.co.za',
  photoIds: [6396, 6429, 6404, 6436, 2138, 2153, 2166, 3877, 3879],
  total: '315.00',
  currency: 'R',
  downloadLinks: [
    { photoId: 6396, photoTitle: '_WRP1609', downloadUrl: 'https://kieki.replit.app/api/downloads/KK-1758033722509-C1AI9F7YC/6396', expiresAt: new Date('2025-10-17') },
    { photoId: 6429, photoTitle: '_WRP1729', downloadUrl: 'https://kieki.replit.app/api/downloads/KK-1758033722509-C1AI9F7YC/6429', expiresAt: new Date('2025-10-17') },
    { photoId: 6404, photoTitle: '_WRP1655', downloadUrl: 'https://kieki.replit.app/api/downloads/KK-1758033722509-C1AI9F7YC/6404', expiresAt: new Date('2025-10-17') },
    { photoId: 6436, photoTitle: '_WRP1739', downloadUrl: 'https://kieki.replit.app/api/downloads/KK-1758033722509-C1AI9F7YC/6436', expiresAt: new Date('2025-10-17') },
    { photoId: 2138, photoTitle: '_WRP6496', downloadUrl: 'https://kieki.replit.app/api/downloads/KK-1758033722509-C1AI9F7YC/2138', expiresAt: new Date('2025-10-17') },
    { photoId: 2153, photoTitle: '_WRP6525', downloadUrl: 'https://kieki.replit.app/api/downloads/KK-1758033722509-C1AI9F7YC/2153', expiresAt: new Date('2025-10-17') },
    { photoId: 2166, photoTitle: '_WRP6548', downloadUrl: 'https://kieki.replit.app/api/downloads/KK-1758033722509-C1AI9F7YC/2166', expiresAt: new Date('2025-10-17') },
    { photoId: 3877, photoTitle: '_WRP8723', downloadUrl: 'https://kieki.replit.app/api/downloads/KK-1758033722509-C1AI9F7YC/3877', expiresAt: new Date('2025-10-17') },
    { photoId: 3879, photoTitle: '_WRP8727', downloadUrl: 'https://kieki.replit.app/api/downloads/KK-1758033722509-C1AI9F7YC/3879', expiresAt: new Date('2025-10-17') }
  ]
};

console.log('Sending confirmation email to Casey...');
emailService.sendOrderConfirmation(orderData).then(result => {
  if (result) {
    console.log('✅ Email sent successfully to casey@guardianproject.co.za');
  } else {
    console.log('❌ Failed to send email');
  }
}).catch(error => {
  console.error('Error sending email:', error);
});