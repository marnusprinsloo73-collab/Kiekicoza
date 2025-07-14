# Kieki - Photo Marketplace Platform

## Overview
Comprehensive photography event marketplace with advanced collaboration features, enhanced photographer attribution, and sophisticated email marketing system. Built with React, TypeScript, Express, and PostgreSQL.

## Recent Changes (June 2025)
- Enhanced SMTP email system with comprehensive abandoned cart recovery
- Added photo thumbnails and recommendations in email templates
- Implemented cart recovery tokens for one-click restoration
- Added urgency offers with discount codes (10%, 15%, 20% based on timing)
- Enhanced photographer dashboard with interactive analytics modals
- Added 30-minute trigger for faster abandoned cart engagement
- Improved email personalization with buyer names and photo details
- Restricted Accounting tab to Super Admin only access
- **COMPLETED**: Comprehensive dashboard improvement implementation with all 6 steps
- **ADDED**: Enhanced error handling, performance optimizations, and user experience improvements
- **FIXED**: Authentication issues and session management problems
- **CREATED**: Reusable dashboard components with proper error states and retry mechanisms
- **NEW**: Photographer partnership system for regular collaborators (Dana van Wyk & Marnus Prinsloo example)
- **NEW**: Email invites for event collaboration using custom SMTP setup
- **NEW**: Partnership management with search, recommendations, and email workflows
- **NEW**: Collaboration invite system with role-based permissions and revenue sharing
- **UPDATED**: Removed all revenue share percentages from user-facing content per user requirement
- **REMOVED**: All tag-related UI elements from customer-facing interfaces (event cards, event details, photo modal, search filters, create/edit event forms)
- **UPDATED**: Removed commission rate references from collaboration invitation benefits and UI
- **ENHANCED**: Dashboard now shows collaboration events in separate tab with detailed role and organizer information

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

## User Preferences
- Focus on real data integration (no mock/placeholder data)
- Comprehensive solutions over incremental updates
- Technical accuracy with professional communication
- Automated systems for photographer revenue tracking
- Extensive feature analysis and systematic improvement planning
- Data-driven optimization recommendations with ROI analysis