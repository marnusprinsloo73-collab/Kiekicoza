import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

// Input validation and sanitization utilities
export function sanitizeInput(input: string): string {
  if (!input) return '';
  
  // Remove any HTML tags
  const htmlStripped = input.replace(/<[^>]*>/g, '');
  
  // Escape special characters
  const escaped = htmlStripped
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
  
  // Trim whitespace
  return escaped.trim();
}

// Validate email format
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Validate URL format
export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

// Generate secure random tokens
export function generateSecureToken(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex');
}

// CSRF token middleware
export function generateCSRFToken(req: Request, res: Response, next: NextFunction) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = generateSecureToken();
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

export function validateCSRFToken(req: Request, res: Response, next: NextFunction) {
  // Skip CSRF validation for GET requests
  if (req.method === 'GET') {
    return next();
  }
  
  const token = req.body._csrf || req.headers['x-csrf-token'];
  
  if (!token || token !== req.session.csrfToken) {
    return res.status(403).json({ error: 'Invalid CSRF token' });
  }
  
  next();
}

// Enhanced error logging
export function logSecurityEvent(eventType: string, details: any, req?: Request) {
  const timestamp = new Date().toISOString();
  const ip = req ? (req.headers['x-forwarded-for'] || req.socket.remoteAddress) : 'system';
  const userAgent = req ? req.headers['user-agent'] : 'system';
  
  console.log(`[SECURITY] ${timestamp} - ${eventType}`, {
    ip,
    userAgent,
    details,
    userId: req?.session?.userId,
    method: req?.method,
    path: req?.path
  });
}

// Validate file upload security
export function validateFileUpload(file: Express.Multer.File): { valid: boolean; error?: string } {
  const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB
  const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'];
  const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
  
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, error: 'File size exceeds 25MB limit' };
  }
  
  // Check file extension
  const ext = file.originalname.toLowerCase().substring(file.originalname.lastIndexOf('.'));
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return { valid: false, error: `Invalid file extension. Allowed: ${ALLOWED_EXTENSIONS.join(', ')}` };
  }
  
  // Check MIME type
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    return { valid: false, error: 'Invalid file type' };
  }
  
  // Check for double extensions
  const doubleExtRegex = /\.(jpg|jpeg|png|webp|heic|heif)\.(exe|js|php|asp|jsp)$/i;
  if (doubleExtRegex.test(file.originalname)) {
    logSecurityEvent('SUSPICIOUS_FILE_UPLOAD', { 
      filename: file.originalname,
      reason: 'Double extension detected'
    });
    return { valid: false, error: 'Suspicious filename detected' };
  }
  
  return { valid: true };
}

// SQL injection prevention helper
export function sanitizeSQLInput(input: any): string | number | null {
  if (input === null || input === undefined) return null;
  
  if (typeof input === 'number') {
    return isNaN(input) ? null : input;
  }
  
  if (typeof input === 'string') {
    // Remove any SQL keywords and special characters
    return input
      .replace(/['";\\]/g, '')
      .replace(/--/g, '')
      .replace(/\/\*/g, '')
      .replace(/\*\//g, '')
      .trim();
  }
  
  return null;
}

// Enhanced authentication check
export function requireSecureAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    logSecurityEvent('UNAUTHORIZED_ACCESS_ATTEMPT', { 
      path: req.path,
      method: req.method
    }, req);
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  // Check session freshness (require re-authentication after 24 hours)
  const sessionAge = Date.now() - (req.session.createdAt || 0);
  const MAX_SESSION_AGE = 24 * 60 * 60 * 1000; // 24 hours
  
  if (sessionAge > MAX_SESSION_AGE) {
    logSecurityEvent('SESSION_EXPIRED', { 
      userId: req.session.userId,
      sessionAge: sessionAge
    }, req);
    req.session.destroy(() => {});
    return res.status(401).json({ error: 'Session expired. Please login again.' });
  }
  
  next();
}