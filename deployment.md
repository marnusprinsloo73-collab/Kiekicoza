# Kieki.co.za Deployment Configuration

## Domain Setup
- **Production Domain**: kieki.co.za
- **App Name**: Kieki - Photo Marketplace
- **Environment**: Production

## Deployment Steps

### 1. Domain Configuration
The application is configured to use kieki.co.za as the primary domain:
- PWA manifest includes domain identifier
- Open Graph meta tags reference kieki.co.za URLs
- Social media cards point to production domain

### 2. Environment Variables Required
```bash
# Database
DATABASE_URL=postgresql://[connection_string]

# PayFast Configuration (Production)
PAYFAST_MERCHANT_ID=15460361
PAYFAST_MERCHANT_KEY=glflfofjvv3g6
PAYFAST_PASSPHRASE=kieKie2025_payfast

# Session Configuration
SESSION_SECRET=[generate_random_secret]

# File Upload Path
UPLOAD_PATH=/uploads
```

### 3. Build Commands
```bash
# Production build
npm run build

# Start production server
npm start
```

### 4. Domain Features
- Custom domain: kieki.co.za
- SSL/TLS encryption enabled
- PWA installable from domain
- SEO optimized for South African market
- PayFast integration for ZAR payments

### 5. PWA Configuration
- App ID: https://kieki.co.za/
- Scope: kieki.co.za domain
- Icons and manifest properly configured
- Offline functionality enabled

### 6. Social Media Integration
- Open Graph tags for kieki.co.za
- Twitter cards with @kieki_co_za handle
- Proper image URLs for social sharing

## Production Checklist
- [ ] Domain DNS configured to point to deployment
- [ ] SSL certificate installed
- [ ] Environment variables set
- [ ] Database migrations run
- [ ] PayFast webhook URLs updated to kieki.co.za
- [ ] File upload directory configured
- [ ] PWA manifest accessible at kieki.co.za/manifest.json

## File Structure for Deployment
```
/
├── public/
│   ├── manifest.json (configured for kieki.co.za)
│   ├── icons/ (PWA icons)
│   └── sw.js (service worker)
├── dist/ (built application)
└── uploads/ (user uploaded files)
```

The application is ready for deployment to kieki.co.za with full PWA capabilities, PayFast integration, and offline functionality.