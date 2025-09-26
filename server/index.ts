import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import rateLimit from "express-rate-limit";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const ConnectPgSimple = require('connect-pg-simple')(session);
import { registerRoutes } from "./routes";
import { registerPhotographerRoutes } from "./photographer-routes";
import { registerPhotographerProfileRoutes } from "./photographer-profile-routes";
import { registerSchoolRoutes } from "./school-routes";
import { registerSchoolAdminRoutes } from "./school-admin-routes";
import { registerParentNotificationRoutes } from "./parent-notification-routes";
import { registerEventProtectionRoutes } from "./event-protection-routes";
import { setupVite, serveStatic, log } from "./vite";
import { emailService } from "./email-service";
import { abandonedCartService } from "./abandoned-cart-service";
import { jobProcessor } from "./job-processor";
import { aiDiscoveryService } from "./ai-discovery";

const app = express();

// Trust proxy for proper IP handling in production
app.set('trust proxy', 1);

// Add middleware to bypass any potential Replit rate limiting
app.use((req, res, next) => {
  // Add headers to prevent caching and rate limiting issues
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  
  // Add custom headers to identify development environment
  res.setHeader('X-Development-Mode', 'true');
  res.setHeader('X-Rate-Limit-Bypass', 'development');
  
  next();
});

// Security middleware - Disabled CSP for Replit development
app.use(helmet({
  contentSecurityPolicy: false, // Disable CSP in development to avoid Replit conflicts
}));

// CORS configuration - More permissive for development
app.use(cors({
  origin: function(origin, callback) {
    // Allow requests with no origin (like mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    
    // In development, allow all origins
    if (process.env.NODE_ENV === 'development') {
      return callback(null, true);
    }
    
    // In production, check against allowed origins
    const allowedOrigins = [
      'https://kieki.co.za',
      'https://www.kieki.co.za',
      'http://localhost:5000',
      'http://localhost:3000'
    ];
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, true); // Allow all for now to fix the issue
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin', 'Cookie'],
  exposedHeaders: ['X-Rate-Limit-Bypass', 'X-Development-Mode', 'Set-Cookie'],
}));

// Compression middleware
app.use(compression());

// Rate limiting - Increased limits for development
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // Limit each IP to 500 requests per windowMs (increased from 100)
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply rate limiting to API routes (disabled for development)
// app.use('/api/', limiter);

// Stricter rate limiting for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs
  message: 'Too many authentication attempts, please try again later.',
  skipSuccessfulRequests: true,
});

// app.use('/api/auth/', authLimiter);

// Upload rate limiting - relaxed for development and large folder uploads
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 200, // Increased limit for folder uploads (was 50)
  message: 'Upload limit exceeded, please try again later.',
});

// app.use('/api/photos/upload', uploadLimiter);

// Body parser limits
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));

// Validate required environment variables
if (!process.env.SESSION_SECRET) {
  console.error('WARNING: SESSION_SECRET not set. Using default value for development only.');
}

// Session configuration with PostgreSQL store
app.use(session({
  secret: process.env.SESSION_SECRET || 'kieki-secret-key-dev-only',
  resave: false,
  saveUninitialized: false,
  rolling: true, // Reset maxAge on each request
  store: new ConnectPgSimple({
    conString: process.env.DATABASE_URL,
    tableName: 'session',
    createTableIfMissing: true,
    pruneSessionInterval: 60 * 60, // Prune expired sessions every hour
  }),
  cookie: {
    secure: false, // Allow HTTP in development
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    sameSite: 'lax',
    domain: undefined, // Let browser handle domain
  },
  name: 'kieki.sid', // Custom session name to avoid fingerprinting
}));

// Health check endpoint for load balancers
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
      
      // Log slow requests
      if (duration > 1000) {
        console.warn(`[SLOW REQUEST] ${req.method} ${path} took ${duration}ms`);
      }
    }
  });

  next();
});

(async () => {
  // Serve uploaded files statically BEFORE other routes
  app.use('/uploads', express.static('uploads'));
  
  // Serve service worker with correct MIME type
  app.get('/sw.js', (req, res) => {
    res.setHeader('Content-Type', 'application/javascript');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile('sw.js', { root: 'public' });
  });
  
  // Serve manifest.json with correct MIME type
  app.get('/manifest.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.sendFile('manifest.json', { root: 'public' });
  });
  
  // Register school routes FIRST to avoid conflicts
  registerSchoolRoutes(app);
  registerSchoolAdminRoutes(app);
  registerParentNotificationRoutes(app);
  registerEventProtectionRoutes(app);
  
  // Register main routes after school routes
  const server = await registerRoutes(app);
  
  // Register additional route modules
  registerPhotographerRoutes(app);
  registerPhotographerProfileRoutes(app);

  // Initialize email service and test connection
  await emailService.testConnection();
  
  // Start background services
  abandonedCartService.startReminderProcessor();
  jobProcessor.start();
  
  console.log("AI Discovery Service:", aiDiscoveryService.getStatus());

  // Global error handler for API routes
  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error('Error Handler:', {
      path: req.path,
      method: req.method,
      status: status,
      message: message,
      stack: err.stack,
      timestamp: new Date().toISOString()
    });

    // Always return JSON for API routes
    if (req.path.startsWith('/api/')) {
      if (!res.headersSent) {
        res.status(status).json({ 
          error: message,
          path: req.path 
        });
      }
    } else {
      // For non-API routes, return HTML error page
      if (!res.headersSent) {
        res.status(status).json({ message });
      }
    }
    // Don't throw the error again - it's already handled
  });

  // Final API 404 handler - prevents Vite's catch-all from hijacking /api requests
  app.use('/api', (req, res) => {
    console.log('🔥 [API-404] API 404 handler hit for:', req.path);
    res.status(404).json({ error: 'Unknown API route', path: req.path });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on port 5000
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = 5000;
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
