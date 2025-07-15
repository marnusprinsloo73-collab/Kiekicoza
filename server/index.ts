import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const ConnectPgSimple = require('connect-pg-simple')(session);
import { registerRoutes } from "./routes";
import { registerPhotographerRoutes } from "./photographer-routes";
import { registerPhotographerProfileRoutes } from "./photographer-profile-routes";
import { setupVite, serveStatic, log } from "./vite";
import { emailService } from "./email-service";
import { abandonedCartService } from "./abandoned-cart-service";
import { jobProcessor } from "./job-processor";
import { aiDiscoveryService } from "./ai-discovery";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Session configuration with PostgreSQL store
app.use(session({
  secret: process.env.SESSION_SECRET || 'kieki-secret-key',
  resave: false,
  saveUninitialized: false,
  rolling: true, // Reset maxAge on each request
  store: new ConnectPgSimple({
    conString: process.env.DATABASE_URL,
    tableName: 'session',
    createTableIfMissing: true
  }),
  cookie: {
    secure: false, // Set to true in production with HTTPS
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    sameSite: 'lax' // Improve session persistence
  }
}));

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

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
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
