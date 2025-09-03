/**
 * URL utilities for generating SEO-friendly slugs and managing event URLs
 */

import { db } from "./db";
import { events } from "@shared/schema";
import { eq, sql } from "drizzle-orm";

/**
 * Generate a URL-safe slug from a string
 */
export function createSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/[\s_-]+/g, '-') // Replace spaces and underscores with hyphens
    .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
}

/**
 * Generate a unique slug for an event
 */
export async function generateUniqueEventSlug(name: string, eventId?: number): Promise<string> {
  const baseSlug = createSlug(name);
  let slug = baseSlug;
  let counter = 1;
  const maxAttempts = 100; // Prevent infinite loops

  while (counter <= maxAttempts) {
    try {
      // Check if slug exists (excluding current event if updating)
      const existingEvent = await db
        .select({ id: events.id })
        .from(events)
        .where(
          eventId 
            ? sql`${events.slug} = ${slug} AND ${events.id} != ${eventId}`
            : eq(events.slug, slug)
        )
        .limit(1);

      if (existingEvent.length === 0) {
        return slug;
      }

      // If slug exists, try with counter
      slug = `${baseSlug}-${counter}`;
      counter++;
    } catch (error) {
      console.error("Slug generation error:", error);
      // Fallback to timestamp-based slug
      return `${baseSlug}-${Date.now()}`;
    }
  }
  
  // Fallback if max attempts reached
  return `${baseSlug}-${Date.now()}`;
}

/**
 * Get event by slug or ID (for backward compatibility)
 */
export async function getEventBySlugOrId(identifier: string) {
  // First try to parse as number (ID)
  const numericId = parseInt(identifier);
  if (!isNaN(numericId)) {
    const eventById = await db
      .select()
      .from(events)
      .where(eq(events.id, numericId))
      .limit(1);
    
    if (eventById.length > 0) {
      return eventById[0];
    }
  }

  // If not a number or not found by ID, try slug
  const eventBySlug = await db
    .select()
    .from(events)
    .where(eq(events.slug, identifier))
    .limit(1);

  return eventBySlug.length > 0 ? eventBySlug[0] : null;
}

/**
 * Generate shareable photo URL
 */
export function generatePhotoShareUrl(photoId: number, eventSlug?: string, baseUrl?: string): string {
  const base = baseUrl || process.env.REPLIT_DEV_DOMAIN || 'localhost:5000';
  const protocol = base.includes('replit.dev') ? 'https' : 'http';
  
  if (eventSlug) {
    return `${protocol}://${base}/events/${eventSlug}/photo/${photoId}`;
  }
  
  return `${protocol}://${base}/photo/${photoId}`;
}

/**
 * Generate shareable event URL
 */
export function generateEventShareUrl(eventSlug: string, baseUrl?: string): string {
  const base = baseUrl || process.env.REPLIT_DEV_DOMAIN || 'localhost:5000';
  const protocol = base.includes('replit.dev') ? 'https' : 'http';
  
  return `${protocol}://${base}/events/${eventSlug}`;
}

/**
 * Extract event identifier from URL path
 */
export function extractEventIdentifier(path: string): string | null {
  const eventMatch = path.match(/\/events\/([^\/]+)/);
  return eventMatch ? eventMatch[1] : null;
}

/**
 * Extract photo ID from URL path
 */
export function extractPhotoId(path: string): number | null {
  const photoMatch = path.match(/\/photo\/(\d+)/);
  return photoMatch ? parseInt(photoMatch[1]) : null;
}