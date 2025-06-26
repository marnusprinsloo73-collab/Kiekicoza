import OpenAI from "openai";
import { db } from "./db";
import { photos, photoAnalytics, InsertPhotoAnalytics } from "@shared/schema";
import { eq, sql, desc, and, inArray } from "drizzle-orm";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface PhotoAnalysisResult {
  aiTags: string[];
  colorPalette: string[];
  similarityVector: string;
  description: string;
  category: string;
  mood: string[];
  qualityScore: number;
}

export interface SimilarPhoto {
  id: number;
  title: string;
  url: string;
  thumbnailUrl: string;
  similarity: number;
  eventId: number;
  photographerId: number;
}

export class AIDiscoveryService {
  private isConfigured = false;

  constructor() {
    this.isConfigured = !!process.env.OPENAI_API_KEY;
    if (!this.isConfigured) {
      console.warn("OpenAI API key not configured. AI features will be disabled.");
    }
  }

  /**
   * Analyze a photo using OpenAI Vision API
   */
  async analyzePhoto(photoUrl: string, photoTitle?: string): Promise<PhotoAnalysisResult | null> {
    if (!this.isConfigured) {
      console.warn("AI photo analysis disabled - no API key");
      return null;
    }

    try {
      const prompt = `Analyze this photo and provide detailed insights in JSON format. Include:
      - aiTags: Array of 10-15 specific descriptive tags
      - colorPalette: Array of 5 dominant colors in hex format
      - description: Brief 2-sentence description
      - category: Single category (portrait, landscape, event, sports, wedding, nature, etc.)
      - mood: Array of 3-5 mood descriptors (happy, energetic, peaceful, dramatic, etc.)
      - qualityScore: Technical quality score from 1-10
      
      Focus on visual elements, composition, lighting, subjects, and artistic qualities.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are an expert photography analyst. Analyze photos professionally and provide structured insights in JSON format."
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: prompt
              },
              {
                type: "image_url",
                image_url: {
                  url: photoUrl,
                  detail: "high"
                }
              }
            ]
          }
        ],
        response_format: { type: "json_object" },
        max_tokens: 1000
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      
      // Generate similarity vector (simplified - in production use proper embeddings)
      const vectorComponents = [
        ...result.colorPalette.map((color: string) => this.colorToNumber(color)),
        result.qualityScore || 5,
        result.category === 'portrait' ? 1 : 0,
        result.category === 'landscape' ? 1 : 0,
        result.category === 'event' ? 1 : 0,
        ...result.mood.map((m: string) => this.moodToNumber(m))
      ].slice(0, 50); // Limit to 50 dimensions

      return {
        aiTags: result.aiTags || [],
        colorPalette: result.colorPalette || [],
        similarityVector: JSON.stringify(vectorComponents),
        description: result.description || "",
        category: result.category || "general",
        mood: result.mood || [],
        qualityScore: result.qualityScore || 5
      };

    } catch (error) {
      console.error("Photo analysis failed:", error);
      return null;
    }
  }

  /**
   * Update photo analytics with AI analysis
   */
  async updatePhotoAnalytics(photoId: number, photoUrl: string, photoTitle?: string): Promise<boolean> {
    try {
      const analysis = await this.analyzePhoto(photoUrl, photoTitle);
      if (!analysis) return false;

      const analyticsData: InsertPhotoAnalytics = {
        photoId,
        aiTags: analysis.aiTags,
        colorPalette: analysis.colorPalette,
        similarityVector: analysis.similarityVector,
        lastAnalyzed: new Date(),
      };

      await db.insert(photoAnalytics)
        .values(analyticsData)
        .onConflictDoUpdate({
          target: photoAnalytics.photoId,
          set: {
            aiTags: analysis.aiTags,
            colorPalette: analysis.colorPalette,
            similarityVector: analysis.similarityVector,
            lastAnalyzed: new Date(),
          }
        });

      return true;
    } catch (error) {
      console.error("Failed to update photo analytics:", error);
      return false;
    }
  }

  /**
   * Find similar photos using AI analysis
   */
  async findSimilarPhotos(photoId: number, limit: number = 10): Promise<SimilarPhoto[]> {
    try {
      const targetPhoto = await db
        .select({
          analytics: photoAnalytics,
          photo: photos
        })
        .from(photoAnalytics)
        .innerJoin(photos, eq(photos.id, photoAnalytics.photoId))
        .where(eq(photoAnalytics.photoId, photoId))
        .limit(1);

      if (!targetPhoto.length || !targetPhoto[0].analytics.similarityVector) {
        return [];
      }

      const targetVector = JSON.parse(targetPhoto[0].analytics.similarityVector);
      
      // Find photos with similar tags and categories
      const similarPhotos = await db
        .select({
          id: photos.id,
          title: photos.title,
          url: photos.url,
          thumbnailUrl: photos.thumbnailUrl,
          eventId: photos.eventId,
          photographerId: photos.photographerId,
          aiTags: photoAnalytics.aiTags,
          colorPalette: photoAnalytics.colorPalette,
          similarityVector: photoAnalytics.similarityVector
        })
        .from(photoAnalytics)
        .innerJoin(photos, eq(photos.id, photoAnalytics.photoId))
        .where(
          and(
            sql`${photoAnalytics.photoId} != ${photoId}`,
            sql`${photoAnalytics.aiTags} && ${targetPhoto[0].analytics.aiTags}`, // PostgreSQL array overlap
            eq(photos.isAvailable, true)
          )
        )
        .orderBy(desc(photoAnalytics.views))
        .limit(limit * 2); // Get more to calculate similarity

      // Calculate similarity scores
      const scoredPhotos = similarPhotos
        .map(photo => {
          if (!photo.similarityVector) return null;
          
          const vector = JSON.parse(photo.similarityVector);
          const similarity = this.calculateCosineSimilarity(targetVector, vector);
          
          return {
            id: photo.id,
            title: photo.title || `Photo ${photo.id}`,
            url: photo.url,
            thumbnailUrl: photo.thumbnailUrl || photo.url,
            similarity,
            eventId: photo.eventId,
            photographerId: photo.photographerId || 0
          };
        })
        .filter((photo): photo is SimilarPhoto => photo !== null)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, limit);

      return scoredPhotos;

    } catch (error) {
      console.error("Failed to find similar photos:", error);
      return [];
    }
  }

  /**
   * Get personalized photo recommendations for a user
   */
  async getPersonalizedRecommendations(userId: number, eventId?: number, limit: number = 15): Promise<SimilarPhoto[]> {
    try {
      // Get user's interaction history (views, purchases, cart additions)
      const userInteractions = await db
        .select({
          photoId: photoAnalytics.photoId,
          interactions: sql<number>`${photoAnalytics.views} + ${photoAnalytics.cartAdds} + ${photoAnalytics.purchases}`.as('interactions'),
          aiTags: photoAnalytics.aiTags,
          colorPalette: photoAnalytics.colorPalette
        })
        .from(photoAnalytics)
        .orderBy(desc(sql`interactions`))
        .limit(20);

      if (!userInteractions.length) {
        // Fallback to trending photos
        return this.getTrendingPhotos(eventId, limit);
      }

      // Extract user preferences from interaction history
      const preferredTags = new Map<string, number>();
      const preferredColors = new Map<string, number>();

      userInteractions.forEach(interaction => {
        interaction.aiTags?.forEach(tag => {
          preferredTags.set(tag, (preferredTags.get(tag) || 0) + 1);
        });
        interaction.colorPalette?.forEach(color => {
          preferredColors.set(color, (preferredColors.get(color) || 0) + 1);
        });
      });

      const topTags = Array.from(preferredTags.entries())
        .sort(([,a], [,b]) => b - a)
        .slice(0, 10)
        .map(([tag]) => tag);

      // Find photos matching user preferences
      const recommendations = await db
        .select({
          id: photos.id,
          title: photos.title,
          url: photos.url,
          thumbnailUrl: photos.thumbnailUrl,
          eventId: photos.eventId,
          photographerId: photos.photographerId,
          views: photoAnalytics.views,
          aiTags: photoAnalytics.aiTags
        })
        .from(photoAnalytics)
        .innerJoin(photos, eq(photos.id, photoAnalytics.photoId))
        .where(
          and(
            sql`${photoAnalytics.aiTags} && ${topTags}`, // Match preferred tags
            eq(photos.isAvailable, true),
            eventId ? eq(photos.eventId, eventId) : sql`true`
          )
        )
        .orderBy(desc(photoAnalytics.views), desc(photoAnalytics.cartAdds))
        .limit(limit);

      return recommendations.map(photo => ({
        id: photo.id,
        title: photo.title || `Photo ${photo.id}`,
        url: photo.url,
        thumbnailUrl: photo.thumbnailUrl || photo.url,
        similarity: 0.8, // Default high relevance for personalized
        eventId: photo.eventId,
        photographerId: photo.photographerId || 0
      }));

    } catch (error) {
      console.error("Failed to get personalized recommendations:", error);
      return this.getTrendingPhotos(eventId, limit);
    }
  }

  /**
   * Get trending photos as fallback
   */
  async getTrendingPhotos(eventId?: number, limit: number = 15): Promise<SimilarPhoto[]> {
    try {
      const trending = await db
        .select({
          id: photos.id,
          title: photos.title,
          url: photos.url,
          thumbnailUrl: photos.thumbnailUrl,
          eventId: photos.eventId,
          photographerId: photos.photographerId,
          score: sql<number>`${photoAnalytics.views} + (${photoAnalytics.cartAdds} * 2) + (${photoAnalytics.purchases} * 5)`.as('score')
        })
        .from(photoAnalytics)
        .innerJoin(photos, eq(photos.id, photoAnalytics.photoId))
        .where(
          and(
            eq(photos.isAvailable, true),
            eventId ? eq(photos.eventId, eventId) : sql`true`
          )
        )
        .orderBy(desc(sql`score`))
        .limit(limit);

      return trending.map(photo => ({
        id: photo.id,
        title: photo.title || `Photo ${photo.id}`,
        url: photo.url,
        thumbnailUrl: photo.thumbnailUrl || photo.url,
        similarity: 0.7, // Default relevance for trending
        eventId: photo.eventId,
        photographerId: photo.photographerId || 0
      }));

    } catch (error) {
      console.error("Failed to get trending photos:", error);
      return [];
    }
  }

  /**
   * Process photos in background for AI analysis
   */
  async processPhotoQueue(batchSize: number = 5): Promise<{ processed: number; failed: number }> {
    try {
      // Get photos that haven't been analyzed
      const unanalyzedPhotos = await db
        .select({
          id: photos.id,
          url: photos.url,
          title: photos.title
        })
        .from(photos)
        .leftJoin(photoAnalytics, eq(photos.id, photoAnalytics.photoId))
        .where(
          and(
            eq(photos.isAvailable, true),
            sql`${photoAnalytics.photoId} IS NULL OR ${photoAnalytics.lastAnalyzed} IS NULL`
          )
        )
        .limit(batchSize);

      let processed = 0;
      let failed = 0;

      for (const photo of unanalyzedPhotos) {
        try {
          const success = await this.updatePhotoAnalytics(photo.id, photo.url, photo.title || undefined);
          if (success) {
            processed++;
          } else {
            failed++;
          }
          
          // Add delay to respect API rate limits
          await this.delay(1000);
        } catch (error) {
          console.error(`Failed to process photo ${photo.id}:`, error);
          failed++;
        }
      }

      return { processed, failed };
    } catch (error) {
      console.error("Failed to process photo queue:", error);
      return { processed: 0, failed: 0 };
    }
  }

  // Helper methods
  private colorToNumber(hexColor: string): number {
    return parseInt(hexColor.replace('#', ''), 16) / 16777215; // Normalize to 0-1
  }

  private moodToNumber(mood: string): number {
    const moodMap: Record<string, number> = {
      happy: 0.9, energetic: 0.8, peaceful: 0.3, dramatic: 0.7,
      romantic: 0.6, mysterious: 0.5, bright: 0.8, dark: 0.2,
      vibrant: 0.9, calm: 0.3, intense: 0.8, soft: 0.4
    };
    return moodMap[mood.toLowerCase()] || 0.5;
  }

  private calculateCosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;
    
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    
    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      configured: this.isConfigured,
      model: "gpt-4o",
      features: [
        "Photo analysis and tagging",
        "Visual similarity search",
        "Personalized recommendations",
        "Trend analysis"
      ]
    };
  }
}

export const aiDiscoveryService = new AIDiscoveryService();