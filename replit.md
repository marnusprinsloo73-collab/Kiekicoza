# Kieki - Photo Marketplace Platform

## Overview
Kieki is a comprehensive photography event marketplace designed to connect photographers with clients, offering advanced collaboration features, enhanced photographer attribution, and a sophisticated email marketing system. The platform aims to provide a robust solution for managing photography events, showcasing portfolios, and facilitating sales. Key capabilities include multi-photographer collaboration, secure event management with child protection features for school events, and a streamlined client-photographer communication flow. The business vision is to be the leading platform for photography events in the South African market, expanding globally, by offering a seamless and secure experience for both photographers and clients, enhancing visibility for photographers, and simplifying event-based photo sales.

## User Preferences
- Focus on real data integration (no mock/placeholder data)
- Comprehensive solutions over incremental updates
- Technical accuracy with professional communication
- Automated systems for photographer revenue tracking
- Extensive feature analysis and systematic improvement planning
- Data-driven optimization recommendations with ROI analysis

## Recent Changes (August 2025)
- **Account Type Icons Added**: Enhanced authentication interface with visual icons (User, Camera, Graduation Cap) for Customer, Photographer, and School account types
- **React Hook Violations Resolved**: Fixed persistent "Cannot read properties of null (reading 'useState')" errors by implementing direct React hook imports and proper authentication system
- **Session Persistence Fixed**: Implemented explicit session saving in authentication routes to ensure proper login state maintenance
- **Database Cleanup Completed**: Removed all test accounts and incomplete registrations, database now contains only legitimate users
- **School Account System**: 100% complete implementation with email verification, profile completion, and proper authentication flow
- **Super Admin Full Access**: Implemented comprehensive super admin privileges allowing full photographer and admin access throughout the system including folder creation, photo uploads, and all photographer features
- **Free Photo Download Analytics**: Implemented comprehensive tracking system for R0.00 value photos including download counts, user attribution, and real-time analytics dashboard. System captures download events, user sessions, and provides detailed reporting for photographers to understand free photo usage patterns

## System Architecture
The platform is built with a modern tech stack focusing on scalability and performance.
-   **Frontend**: React 18 with PWA capabilities, utilizing Radix UI components for a consistent and accessible user interface. The UI/UX design emphasizes a clean, intuitive experience with brand-consistent navy blue and orange color schemes. Responsive design is prioritized for seamless viewing across mobile and desktop devices, including a clean bottom navigation bar for mobile. Image galleries are optimized for visual impact with larger images and responsive grid layouts, incorporating lazy loading for performance.
-   **Backend**: Express server developed with TypeScript, ensuring type safety and maintainability.
-   **Database**: PostgreSQL is used as the relational database, managed efficiently with Drizzle ORM.
-   **Technical Implementations**:
    -   **Authentication & Authorization**: Robust role-based access control (RBAC) supporting photographers, school admins, super admins, and general users, with secure session management and password reset functionality.
    -   **Image Management**: Cloudinary integration for image storage, optimization, and watermarking. Watermarking is applied to all displayed images for copyright protection, alongside screenshot protection mechanisms.
    -   **Email System**: Enhanced SMTP using Nodemailer for transactional emails, including advanced templates for order confirmations, abandoned cart recovery, collaboration invitations, and subscription notifications.
    -   **Payment Processing**: Integration with PayFast for secure transactions within the South African market.
    -   **Sales & Analytics**: Real-time photographer earnings and sales tracking, with an analytics dashboard providing insights into photo performance and conversion rates. Comprehensive sales report generation is available for photographers.
    -   **Collaboration**: A sophisticated system for multi-photographer event collaboration, including partnership requests, role-based permissions, and revenue sharing configuration.
    -   **School Account System**: Dedicated features for schools including registration, customizable pages, multi-admin support, and password-protected events for child safety.
    -   **Performance & Security**: Implementation of Helmet.js for security headers, CORS configuration, rate limiting, and compression middleware. PWA capabilities include offline support and optimized caching strategies.
    -   **UI/UX Decisions**:
        -   Consistent brand identity with new Kieki logo, navy blue and orange color palette.
        -   User-friendly interfaces with intuitive navigation (e.g., bottom mobile navigation, hierarchical folder selector).
        -   Interactive onboarding flows with progress indicators and visual guidance.
        -   Clear visual cues like photo count badges, optimized image grids, and simplified add-to-cart buttons.
        -   Toast notification system optimized for mobile display to prevent UI overlap.
        -   Event display utilizes dynamic status calculation and user-friendly labels (Upcoming, In Progress, Past).
        -   Photo modals include enhanced navigation, keyboard support, and backdrop blur effects.

## External Dependencies
-   **Cloudinary**: For image storage, optimization, watermarking, and serving.
-   **PayFast**: Payment gateway for processing transactions in the South African market.
-   **Nodemailer**: Email sending service for all platform notifications and marketing communications.
-   **PostgreSQL**: Relational database.
-   **WhatsApp**: Integration for direct client-photographer communication from profile pages.
-   **Helmet.js**: Security middleware for Express applications.
-   **Drizzle ORM**: Object-Relational Mapper for PostgreSQL.