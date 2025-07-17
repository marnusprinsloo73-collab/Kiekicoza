# Kieki - Photo Marketplace Platform

## Overview
Comprehensive photography event marketplace with advanced collaboration features, enhanced photographer attribution, and sophisticated email marketing system. Built with React, TypeScript, Express, and PostgreSQL.

## Recent Changes (July 2025)
- **UPDATED**: Commission split changed from 85%/15% to 90%/10% (90% photographer, 10% platform)
- **FIXED**: Admin dashboard now displays only real sales data, removed placeholder R0.00 entries
- **ENHANCED**: Accounting API updated to use INNER JOIN for authentic sales data only
- **SECURED**: Database security audit completed - all critical tables properly constrained
- **NEW**: School management system for super admins - protects school children from unwanted attention
- **NEW**: School password management functionality for Oranje Meisie Skool access control
- **ENHANCED**: School-affiliated events now properly filtered for child protection
- **FIXED**: Collaboration email invite system - fixed email address field mapping issue
- **ENHANCED**: Email service now properly uses partnerEmail field for sending invitations
- **NEW**: Comprehensive photographer profile system with social media-style showcase pages
- **NEW**: Enhanced photographer onboarding with 5-step completion process
- **NEW**: Banking information capture for photographer payouts (account details, tax info)
- **NEW**: WhatsApp integration for direct client communication from profile pages
- **NEW**: Terms and conditions acceptance requirement for photographer registration
- **NEW**: Profile and cover image upload capability with cloud storage integration
- **NEW**: Business information capture (business name, type, address, ID numbers)
- **NEW**: Professional details tracking (certifications, awards, languages, equipment)
- **NEW**: Public photographer profile pages with portfolio, events, and contact info
- **NEW**: Photographer search and discovery with filtering by specialty and location
- **NEW**: Onboarding completion tracking with progress indicators
- **NEW**: Automatic photographer profile creation on registration
- **NEW**: Interactive onboarding tour with playful chalk-style orange arrows
- **NEW**: Photographer profile completion prompt for new accounts
- **NEW**: Orange border styling for unchecked Terms and Conditions checkboxes
- **NEW**: Orange progress bars for image uploads with brand-consistent styling
- **NEW**: Enhanced Public Profile Preview on dashboard with cover images and profile photos
- **NEW**: 404 error handling - all 404 pages now redirect to Home page automatically
- **NEW**: Collaboration invite flow improvements for new and existing users
- **NEW**: Welcome message for new users arriving from collaboration invites
- **NEW**: Updated branding with new Kieki logo image in header and footer
- **ENHANCED**: Logo sizing increased by 20% for better visibility and brand presence
- **ENHANCED**: PWA service worker troubleshooting and optimization completed
- **ENHANCED**: Service worker cache management improved with version control
- **NEW**: Official Kieki mobile icon implemented for PWA icons across all sizes
- **ENHANCED**: PWA icons now use authentic brand camera design with navy blue and orange colors
- **ENHANCED**: Authentication system redirects all users to dashboard for better UX
- **ENHANCED**: Photographer profile completion percentage calculation
- **ENHANCED**: Dashboard now shows collaboration events in separate tab with detailed role and organizer information
- **ENHANCED**: PWA service worker with proper MIME type handling and offline support
- **ENHANCED**: File upload error handling with fallback mechanisms
- **ENHANCED**: Profile update system with improved array data handling
- **ENHANCED**: Profile completion gating - public profiles only viewable after onboarding completion
- **ENHANCED**: Authentication redirect handling to support collaboration invite flows
- **ENHANCED**: Logged-in users accepting collaboration invites now go directly to event page
- **CRITICAL FIX**: Replaced generic folder icons with actual photo thumbnail previews for better client experience
- **ENHANCED**: Implemented responsive image grid (2-6 columns) optimized for mobile and desktop viewing
- **ADDED**: Lazy loading for all images to improve page load performance
- **ADDED**: Photo count badges on folders showing number of images inside
- **OPTIMIZED**: Server-side folder API now fetches preview photos (first 4) for each folder
- **UPDATED**: Header UI redesigned - replaced large orange "Upload" button with upload icon and added orange "+" button for event creation
- **NEW**: CreateEventModal component for quick event creation from header
- **UPDATED**: Removed all revenue share percentages from user-facing content per user requirement
- **REMOVED**: All tag-related UI elements from customer-facing interfaces (event cards, event details, photo modal, search filters, create/edit event forms)
- **UPDATED**: Removed commission rate references from collaboration invitation benefits and UI
- **FIXED**: PWA service worker registration with correct Content-Type headers
- **FIXED**: Profile image upload fallback to prevent system crashes
- **FIXED**: Array field parsing in photographer profile updates
- **FIXED**: Data type conversion issues in profile updates (arrays, booleans, numbers)
- **FIXED**: API response structure to include user information for profile pages
- **FIXED**: JavaScript errors in profile viewing with safe navigation
- **FIXED**: 404 errors now redirect to Home page instead of showing error page
- **FIXED**: Collaboration invite flow for users without accounts - now properly redirects to dashboard after signup
- **ENHANCED**: Event editing functionality - settings gear icon now opens CreateEventModal with pre-populated data
- **ENHANCED**: My Events section now includes settings gear icon for event editing
- **ENHANCED**: Collaboration Events section includes separate settings and collaborator management icons
- **ENHANCED**: Profile tab now prompts existing photographers to create profiles if not set up
- **ENHANCED**: API endpoint updated to support PUT requests for event updates
- **ENHANCED**: Removed old event settings modal in favor of reusable CreateEventModal component
- **NEW**: Collaborator management button added to event owner controls for easier team management
- **REDESIGNED**: Mobile navigation changed from top hamburger menu to bottom navigation bar
- **NEW**: Clean bottom mobile navigation with white background and orange icons
- **ENHANCED**: Mobile UX improved with icon-only navigation for smooth mobile experience
- **NEW**: Dedicated search page accessible from bottom navigation
- **ENHANCED**: Mobile navigation includes Home, Events, Search, Dashboard/Login, and Cart with badge counts
- **NEW**: Upload and Create Event actions available in bottom navigation for authenticated users
- **NEW**: Admin panel access from bottom navigation for administrators
- **HIDDEN**: Footer sections (For Photographers, For Buyers, Support) temporarily hidden for cleaner mobile experience
- **NEW**: Legal page created with comprehensive Terms & Conditions and Privacy Policy
- **ENHANCED**: Footer redesigned with brand logo and legal links layout (Terms, Privacy, Contact Support)
- **COMPLIANT**: Terms & Conditions include POPIA and GDPR compliance, intellectual property protection, and South African jurisdiction
- **REDESIGNED**: Toast notification system optimized for mobile - no longer overlaps buttons and UI elements
- **ENHANCED**: Mobile dashboard layout with improved event cards, responsive design, and touch-friendly interactions
- **OPTIMIZED**: Toast positioning moved from top-0 to top-20 on mobile to avoid header overlap
- **REDUCED**: Toast duration from 1000000ms to 4000ms for better user experience
- **ENHANCED**: Profile completion dialog made scrollable with clickable steps for better mobile UX
- **IMPROVED**: Profile completion progress indicators with real-time completion percentage tracking
- **CLICKABLE**: Profile completion steps now navigate directly to specific onboarding sections
- **FIXED**: Email service configured to send from info@kieki.co.za for all email types
- **ENHANCED**: Collaboration invite system now uses official Kieki email address
- **UPDATED**: All email functions (order confirmations, abandoned cart, partnership) use info@kieki.co.za
- **FIXED**: Collaboration event upload issues - resolved conflicting permission checks for photo uploads
- **ENHANCED**: Added folder deletion functionality - users can delete their own folders and contained photos
- **ENHANCED**: Improved upload permission logging for better debugging of collaboration issues
- **OPTIMIZED**: Mobile dashboard layout - buttons now stay within viewport boundaries with proper touch targets
- **FIXED**: Collaboration event photo upload authentication issue - resolved permission checking logic for collaborators
- **ENHANCED**: Added comprehensive collaboration permission helper function with detailed error handling
- **NEW**: Debug endpoint for collaboration permissions to help troubleshoot future authentication issues
- **IMPROVED**: Photo upload authentication now checks permissions before cloud storage upload for better error handling
- **ENHANCED**: Detailed logging for photo upload permission checks with user role and collaboration status
- **FIXED**: JavaScript runtime errors - removed problematic "_broken" files causing React hook call violations
- **CONSOLIDATED**: Authentication system - unified all components to use single auth hook, removed duplicate authentication files
- **ENHANCED**: React hook implementation - updated authentication provider to use proper JSX syntax and error handling
- **RESOLVED**: Frontend compilation errors - fixed all import references to use consistent authentication system
- **REDESIGNED**: Event structure layout - changed from horizontal grid to stacked/vertical layout for better space utilization
- **ENHANCED**: Folder gallery tree - now uses card-based horizontal grid layout instead of narrow vertical tree
- **IMPROVED**: Photo gallery grid - optimized for full-width display with more responsive columns (up to 7 columns on large screens)
- **OPTIMIZED**: Event detail page layout - folders and photos now use full width with better visual hierarchy
- **CLEANED**: Removed unnecessary UI indicators - removed "Yours" badges, photographer names, and folder type badges from folder cards
- **ENHANCED**: Added arrow indicators to folder cards for better navigation clarity and user understanding
- **SIMPLIFIED**: Folder cards now focus purely on folder/gallery names with minimal visual clutter
- **FIXED**: Collaboration photo upload authentication issues - resolved eventId parsing from FormData metadata
- **ENHANCED**: Added comprehensive logging for upload permission debugging and error tracking
- **RESOLVED**: Database NaN error in collaboration permission checks with proper integer parsing
- **IMPROVED**: Photo upload API now properly handles both metadata JSON and direct field approaches
- **SECURITY**: Implemented Helmet.js for security headers (CSP, XSS protection, etc.)
- **SECURITY**: Added CORS configuration with environment-based allowed origins
- **SECURITY**: Implemented rate limiting (100 req/15min general, 5 req/15min auth, 50 uploads/hour)
- **SECURITY**: Added compression middleware for improved performance
- **SECURITY**: Enhanced session security with production-ready settings and CSRF protection
- **SECURITY**: Created security utilities for input sanitization and validation
- **MONITORING**: Added /health endpoint for load balancer health checks
- **PERFORMANCE**: Added request duration logging with slow request warnings (>1s)
- **ENHANCED**: Photo gallery redesigned with 4x larger images and simplified orange plus icon for add-to-cart (July 16, 2025)
- **IMPROVED**: Gallery grid layout optimized for larger image display (reduced from 7 to 3-4 columns max)
- **SIMPLIFIED**: Add-to-cart button now clean circular orange plus icon without background/border clutter
- **ENHANCED**: Consistent circular button design for all photo actions (add, remove, delete)
- **IMPROVED**: Better visual hierarchy with larger badges, improved spacing, and repositioned elements
- **FIXED**: Event editing API error - resolved fetch method parameter issue in CreateEventModal component
- **ENHANCED**: Event update form now properly handles FormData submissions with correct error handling
- **FIXED**: Event update backend now correctly handles FormData with array fields (tags, collaboratorIds) when no file is uploaded
- **IMPROVED**: CreateEventModal form pre-population with existing event data using useEffect hook
- **ENHANCED**: Event editing validation relaxed - description no longer required, preserves existing data
- **FIXED**: Folder management cleanup - archived duplicate folders and orphaned folder references
- **IMPROVED**: Folder API now properly filters archived folders, preventing deleted folders from appearing in upload dropdown
- **FIXED**: Image quality issues - improved Cloudinary quality settings from 'auto:good' to fixed values (85-90) to reduce excessive blur in event images
- **NEW**: Added price field to create event form - sets default price for all photos in the event
- **ENHANCED**: Photo upload form now uses event default price and allows override with custom price field
- **UPDATED**: Database schema with defaultPhotoPrice field for events table (default R25.00)
- **IMPROVED**: Event creation and update APIs now handle defaultPhotoPrice field for both FormData and JSON requests

## Project Architecture
- **Frontend**: React 18 with PWA capabilities, Radix UI components
- **Backend**: Express server with TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Email**: Enhanced SMTP with nodemailer, advanced templates
- **Storage**: Cloudinary integration for image optimization
- **Payments**: PayFast integration for South African market
- **Analytics**: Real-time photographer earnings and sales tracking

## Key Features
- Multi-photographer collaboration and revenue sharing
- Advanced abandoned cart recovery with email automation
- Interactive dashboard analytics with modal breakdowns
- Cart recovery system with secure token-based restoration
- Urgency-based discount offers in email campaigns
- Comprehensive admin dashboard with user management
- Real-time sales tracking and photographer attribution
- Photographer partnership system for regular collaborators
- Email invites for event collaboration with custom SMTP
- Partnership discovery with search and recommendations
- Role-based collaboration permissions and revenue sharing
- **Social media-style photographer showcase pages** with portfolio display
- **WhatsApp integration** for direct client-photographer communication
- **Comprehensive photographer onboarding** with banking and business details
- **Professional profile management** with certifications, awards, and equipment tracking
- **Terms and conditions acceptance** system for legal compliance
- **Public photographer discovery** with search and filtering capabilities

## Current Status
### Email Enhancement System
- ✅ Enhanced email templates with photo thumbnails
- ✅ Cart recovery tokens and one-click restoration
- ✅ Urgency offers with timed discount codes
- ✅ 30-minute engagement trigger
- ✅ Personalized subject lines with buyer names
- ✅ Recommended photos in email templates
- ✅ Database schema updates completed
- ⏳ Email analytics and A/B testing planned

### Dashboard Enhancement System
- ✅ All 6 improvement steps completed
- ✅ Authentication and session management fixed
- ✅ Performance optimizations implemented
- ✅ Enhanced error handling with retry mechanisms
- ✅ User experience improvements with offline detection
- ✅ Missing API endpoints completed for photographer analytics
- ✅ Dashboard structure reorganized with reusable components
- ✅ Mobile responsiveness and accessibility improved

### Photographer Partnership System
- ✅ Partnership request and response system implemented
- ✅ Email invites for event collaboration using custom SMTP
- ✅ Partnership search and discovery with recommendations
- ✅ Role-based permissions (collaborator, lead, assistant)
- ✅ Revenue sharing configuration and tracking
- ✅ Beautiful email templates for partnership requests and confirmations
- ✅ Integration with existing job processor and background services
- ✅ Resolved TypeScript compilation errors across partnership system
- ✅ Fixed SMTP email configuration and collaboration invitation system
- ✅ Successfully tested collaboration invite emails with real SMTP delivery

### Collaboration Folder Management System
- ✅ Fixed collaboration invitation acceptance bug
- ✅ Added folder ownership tracking with photographerId assignment
- ✅ Enhanced folder display with photographer names and "Yours" badges
- ✅ Implemented hierarchical folder creation system
- ✅ Added permission controls for folder/photo uploads
- ✅ Fixed collaborators API database query issues
- ✅ Resolved frontend runtime errors in folder management UI
- ✅ Fixed collaborator detection and permission logic
- ✅ Restored "Add Folder" button functionality for both organizers and collaborators
- ✅ Ensured proper API data structure mapping for collaborators display
- ✅ Removed "Photographer Folders" section from collaborator view to reduce clutter
- ✅ Fixed collaboration invite email delivery issues with proper email addressing
- ✅ Implemented event settings modal for organizers with collaborator management
- ✅ Added settings gear icon to collaboration event cards for event owners
- ✅ Created comprehensive event settings modal with pre-populated form fields
- ✅ Added collaborator removal functionality with confirmation and proper API integration
- ✅ Enhanced collaboration events API to include isOwner flag for proper permission display
- ✅ Fixed collaboration events API to show ALL events with collaborators (both organizer and collaborator roles)
- ✅ Added settings gear icon display logic for event organizers on collaboration events
- ✅ Fixed photographerSales import error in collaboration routes

## Production Readiness Status
### Security Enhancements (July 16, 2025)
- ✅ Helmet.js security middleware with CSP headers
- ✅ CORS configuration with environment-based origins
- ✅ Rate limiting (API: 100/15min, Auth: 5/15min, Uploads: 50/hour)  
- ✅ Compression middleware for performance
- ✅ Secure session configuration (httpOnly, secure in production)
- ✅ Health check endpoint for load balancers
- ✅ Request duration monitoring
- ⏳ CSRF token implementation (utilities created, integration pending)
- ⏳ Input sanitization across all endpoints
- ⏳ Database transaction support for critical operations

### Remaining Production Tasks
- Add Sentry or error tracking service
- Implement Redis for caching and sessions
- Add database connection pooling
- Implement proper logging service (Winston/Pino)
- Add API documentation (Swagger/OpenAPI)
- Set up automated backups
- Configure CDN for static assets
- Add monitoring dashboard (Grafana/DataDog)

## User Preferences
- Focus on real data integration (no mock/placeholder data)
- Comprehensive solutions over incremental updates
- Technical accuracy with professional communication
- Automated systems for photographer revenue tracking
- Extensive feature analysis and systematic improvement planning
- Data-driven optimization recommendations with ROI analysis