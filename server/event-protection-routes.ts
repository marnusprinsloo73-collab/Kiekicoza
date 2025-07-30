import { Express } from "express";
import { db } from "./db";
import { events, eventProtection, users } from "@shared/schema";
import { eq, and } from "drizzle-orm";
import bcrypt from "bcrypt";
import crypto from "crypto";

export function registerEventProtectionRoutes(app: Express) {
  
  // Get event protection settings
  app.get('/api/events/:eventId/protection', async (req: any, res) => {
    try {
      const { eventId } = req.params;
      const userId = req.session.userId;

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      // Check if user has permission to view protection settings
      const event = await db.query.events.findFirst({
        where: eq(events.id, parseInt(eventId)),
        with: {
          organizer: true
        }
      });

      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Only event organizer can view protection settings
      if (event.organizerId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Get protection settings
      const protection = await db.query.eventProtection.findFirst({
        where: eq(eventProtection.eventId, parseInt(eventId))
      });

      if (!protection) {
        // Return default settings
        return res.json({
          isProtected: false,
          requiresPassword: false,
          allowsGuestAccess: true,
          passwordStrength: "medium",
          accessLevel: "public",
          allowedDomains: [],
          maxAttempts: 3,
          autoLockDuration: 24,
          parentalConsent: false,
          ageVerification: false,
          downloadRestrictions: false,
          accessMessage: ""
        });
      }

      res.json({
        isProtected: protection.isProtected,
        requiresPassword: protection.requiresPassword,
        allowsGuestAccess: protection.allowsGuestAccess,
        passwordStrength: protection.passwordStrength,
        accessLevel: protection.accessLevel,
        allowedDomains: protection.allowedDomains || [],
        maxAttempts: protection.maxAttempts,
        autoLockDuration: protection.autoLockDuration,
        parentalConsent: protection.parentalConsent,
        ageVerification: protection.ageVerification,
        downloadRestrictions: protection.downloadRestrictions,
        accessMessage: protection.accessMessage
      });
    } catch (error) {
      console.error("Error fetching protection settings:", error);
      res.status(500).json({ error: "Failed to fetch protection settings" });
    }
  });

  // Update event protection settings
  app.post('/api/events/:eventId/protection', async (req: any, res) => {
    try {
      const { eventId } = req.params;
      const userId = req.session.userId;
      const {
        isProtected,
        requiresPassword,
        password,
        allowsGuestAccess,
        passwordStrength,
        accessLevel,
        allowedDomains,
        maxAttempts,
        autoLockDuration,
        parentalConsent,
        ageVerification,
        downloadRestrictions,
        accessMessage
      } = req.body;

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      // Check if user has permission to update protection settings
      const event = await db.query.events.findFirst({
        where: eq(events.id, parseInt(eventId)),
        with: {
          organizer: true
        }
      });

      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Only event organizer can update protection settings
      if (event.organizerId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Validate password strength requirements
      if (requiresPassword && password) {
        const minLength = passwordStrength === "weak" ? 6 : passwordStrength === "medium" ? 8 : 12;
        
        if (password.length < minLength) {
          return res.status(400).json({ 
            error: `Password must be at least ${minLength} characters for ${passwordStrength} security` 
          });
        }

        // Additional validation for strong passwords
        if (passwordStrength === "strong") {
          if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/.test(password)) {
            return res.status(400).json({ 
              error: "Strong passwords must contain uppercase, lowercase, numbers, and symbols" 
            });
          }
        }
      }

      // Hash password if provided
      let hashedPassword = null;
      if (requiresPassword && password) {
        hashedPassword = await bcrypt.hash(password, 12);
      }

      // Check if protection settings exist
      const existingProtection = await db.query.eventProtection.findFirst({
        where: eq(eventProtection.eventId, parseInt(eventId))
      });

      let updatedProtection;

      if (existingProtection) {
        // Update existing settings
        [updatedProtection] = await db.update(eventProtection)
          .set({
            isProtected,
            requiresPassword,
            passwordHash: hashedPassword || existingProtection.passwordHash,
            allowsGuestAccess,
            passwordStrength,
            accessLevel,
            allowedDomains: allowedDomains || [],
            maxAttempts: maxAttempts || 3,
            autoLockDuration: autoLockDuration || 24,
            parentalConsent: parentalConsent || false,
            ageVerification: ageVerification || false,
            downloadRestrictions: downloadRestrictions || false,
            accessMessage: accessMessage || "",
            updatedAt: new Date(),
            updatedBy: userId
          })
          .where(eq(eventProtection.eventId, parseInt(eventId)))
          .returning();
      } else {
        // Create new protection settings
        [updatedProtection] = await db.insert(eventProtection).values({
          eventId: parseInt(eventId),
          isProtected,
          requiresPassword,
          passwordHash: hashedPassword,
          allowsGuestAccess,
          passwordStrength: passwordStrength || "medium",
          accessLevel: accessLevel || "public",
          allowedDomains: allowedDomains || [],
          maxAttempts: maxAttempts || 3,
          autoLockDuration: autoLockDuration || 24,
          parentalConsent: parentalConsent || false,
          ageVerification: ageVerification || false,
          downloadRestrictions: downloadRestrictions || false,
          accessMessage: accessMessage || "",
          updatedBy: userId
        }).returning();
      }

      // Return updated settings (without password hash)
      res.json({
        isProtected: updatedProtection.isProtected,
        requiresPassword: updatedProtection.requiresPassword,
        allowsGuestAccess: updatedProtection.allowsGuestAccess,
        passwordStrength: updatedProtection.passwordStrength,
        accessLevel: updatedProtection.accessLevel,
        allowedDomains: updatedProtection.allowedDomains,
        maxAttempts: updatedProtection.maxAttempts,
        autoLockDuration: updatedProtection.autoLockDuration,
        parentalConsent: updatedProtection.parentalConsent,
        ageVerification: updatedProtection.ageVerification,
        downloadRestrictions: updatedProtection.downloadRestrictions,
        accessMessage: updatedProtection.accessMessage
      });
    } catch (error) {
      console.error("Error updating protection settings:", error);
      res.status(500).json({ error: "Failed to update protection settings" });
    }
  });

  // Generate secure password
  app.post('/api/events/:eventId/generate-password', async (req: any, res) => {
    try {
      const { eventId } = req.params;
      const { strength } = req.body;
      const userId = req.session.userId;

      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      // Check if user has permission
      const event = await db.query.events.findFirst({
        where: eq(events.id, parseInt(eventId)),
        with: {
          organizer: true
        }
      });

      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      if (event.organizerId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Generate password based on strength
      let password = "";
      
      switch (strength) {
        case "weak":
          password = generatePassword(6, "alphanumeric");
          break;
        case "medium":
          password = generatePassword(8, "alphanumeric");
          break;
        case "strong":
          password = generatePassword(12, "full");
          break;
        default:
          password = generatePassword(8, "alphanumeric");
      }

      res.json({ password });
    } catch (error) {
      console.error("Error generating password:", error);
      res.status(500).json({ error: "Failed to generate password" });
    }
  });

  // Verify event password for access
  app.post('/api/events/:eventId/verify-password', async (req: any, res) => {
    try {
      const { eventId } = req.params;
      const { password, userEmail } = req.body;

      // Get protection settings
      const protection = await db.query.eventProtection.findFirst({
        where: eq(eventProtection.eventId, parseInt(eventId))
      });

      if (!protection || !protection.isProtected || !protection.requiresPassword) {
        return res.json({ success: true, message: "Event is not password protected" });
      }

      // Check for rate limiting (max attempts)
      const sessionKey = `password_attempts_${eventId}_${req.session.id}`;
      const attempts = req.session[sessionKey] || 0;

      if (attempts >= protection.maxAttempts) {
        return res.status(429).json({ 
          error: `Too many failed attempts. Try again later.`,
          lockoutTime: protection.autoLockDuration 
        });
      }

      // Verify password
      const isValid = protection.passwordHash ? await bcrypt.compare(password, protection.passwordHash) : false;

      if (!isValid) {
        // Increment failed attempts
        req.session[sessionKey] = attempts + 1;
        return res.status(401).json({ 
          error: "Invalid password",
          attemptsRemaining: protection.maxAttempts - (attempts + 1)
        });
      }

      // Check domain restrictions if applicable
      if (protection.accessLevel === "restricted" && userEmail) {
        const emailDomain = userEmail.split('@')[1];
        const allowedDomains = protection.allowedDomains || [];
        if (!allowedDomains.includes(emailDomain)) {
          return res.status(403).json({ 
            error: "Access restricted to approved email domains" 
          });
        }
      }

      // Success - clear failed attempts and grant access
      delete req.session[sessionKey];
      req.session[`event_access_${eventId}`] = {
        granted: true,
        timestamp: new Date(),
        email: userEmail
      };

      res.json({ 
        success: true, 
        message: "Access granted",
        restrictions: {
          parentalConsent: protection.parentalConsent,
          ageVerification: protection.ageVerification,
          downloadRestrictions: protection.downloadRestrictions
        }
      });
    } catch (error) {
      console.error("Error verifying password:", error);
      res.status(500).json({ error: "Failed to verify password" });
    }
  });

  // Check event access status
  app.get('/api/events/:eventId/access-status', async (req: any, res) => {
    try {
      const { eventId } = req.params;

      // Get protection settings
      const protection = await db.query.eventProtection.findFirst({
        where: eq(eventProtection.eventId, parseInt(eventId))
      });

      // If not protected, allow access
      if (!protection || !protection.isProtected) {
        return res.json({ 
          hasAccess: true, 
          isProtected: false,
          message: "Event is publicly accessible"
        });
      }

      // Check if user has already been granted access
      const accessKey = `event_access_${eventId}`;
      const accessData = req.session[accessKey];

      if (accessData && accessData.granted) {
        // Check if access hasn't expired
        const grantTime = new Date(accessData.timestamp);
        const expiryTime = new Date(grantTime.getTime() + (protection.autoLockDuration * 60 * 60 * 1000));
        
        if (new Date() < expiryTime) {
          return res.json({ 
            hasAccess: true, 
            isProtected: true,
            message: "Access previously granted",
            restrictions: {
              parentalConsent: protection.parentalConsent,
              ageVerification: protection.ageVerification,
              downloadRestrictions: protection.downloadRestrictions
            }
          });
        } else {
          // Access expired
          delete req.session[accessKey];
        }
      }

      // Access required
      res.json({ 
        hasAccess: false, 
        isProtected: true,
        requiresPassword: protection.requiresPassword,
        accessLevel: protection.accessLevel,
        accessMessage: protection.accessMessage || "This event is password protected",
        restrictions: {
          parentalConsent: protection.parentalConsent,
          ageVerification: protection.ageVerification,
          downloadRestrictions: protection.downloadRestrictions
        }
      });
    } catch (error) {
      console.error("Error checking access status:", error);
      res.status(500).json({ error: "Failed to check access status" });
    }
  });
}

// Password generation helper
function generatePassword(length: number, type: "alphanumeric" | "full"): string {
  const lowercase = "abcdefghijklmnopqrstuvwxyz";
  const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const numbers = "0123456789";
  const symbols = "!@#$%^&*()_+-=[]{}|;:,.<>?";
  
  let charset = lowercase + uppercase + numbers;
  if (type === "full") {
    charset += symbols;
  }
  
  let password = "";
  
  // Ensure at least one character from each required set
  if (type === "full") {
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    password += symbols[Math.floor(Math.random() * symbols.length)];
  } else {
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
  }
  
  // Fill remaining length
  for (let i = password.length; i < length; i++) {
    password += charset[Math.floor(Math.random() * charset.length)];
  }
  
  // Shuffle the password
  return password.split('').sort(() => Math.random() - 0.5).join('');
}