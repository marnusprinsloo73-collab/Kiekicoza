import { 
  users, events, folders, photos, orders, carts, downloads,
  type User, type InsertUser,
  type Event, type InsertEvent,
  type Folder, type InsertFolder,
  type Photo, type InsertPhoto,
  type Order, type InsertOrder,
  type Cart, type InsertCart,
  type Download, type InsertDownload
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, like, desc } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Event operations
  getEvent(id: number): Promise<Event | undefined>;
  getEvents(isPublic?: boolean): Promise<Event[]>;
  getUserEvents(userId: number): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;
  updateEvent(id: number, event: Partial<Event>): Promise<Event | undefined>;
  deleteEvent(id: number): Promise<boolean>;
  
  // Folder operations
  getFolder(id: number): Promise<Folder | undefined>;
  getEventFolders(eventId: number): Promise<Folder[]>;
  createFolder(folder: InsertFolder): Promise<Folder>;
  updateFolder(id: number, folder: Partial<Folder>): Promise<Folder | undefined>;
  deleteFolder(id: number): Promise<boolean>;
  
  // Photo operations
  getPhoto(id: number): Promise<Photo | undefined>;
  getEventPhotos(eventId: number, folderId?: number): Promise<Photo[]>;
  getFolderPhotos(folderId: number): Promise<Photo[]>;
  getUserPhotos(userId: number): Promise<Photo[]>;
  createPhoto(photo: InsertPhoto): Promise<Photo>;
  updatePhoto(id: number, photo: Partial<Photo>): Promise<Photo | undefined>;
  deletePhoto(id: number): Promise<boolean>;
  searchPhotos(query: string): Promise<Photo[]>;
  
  // Order operations
  getOrder(id: number): Promise<Order | undefined>;
  getUserOrders(email: string): Promise<Order[]>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrder(id: number, order: Partial<Order>): Promise<Order | undefined>;
  
  // Cart operations
  getCart(sessionId: string): Promise<Cart | undefined>;
  createCart(cart: InsertCart): Promise<Cart>;
  updateCart(sessionId: string, cart: Partial<Cart>): Promise<Cart | undefined>;
  addToCart(sessionId: string, photoId: number): Promise<Cart>;
  removeFromCart(sessionId: string, photoId: number): Promise<Cart>;
  clearCart(sessionId: string): Promise<boolean>;
  
  // Download operations
  getDownload(id: number): Promise<Download | undefined>;
  getOrderDownloads(orderId: number): Promise<Download[]>;
  createDownload(download: InsertDownload): Promise<Download>;
  updateDownload(id: number, download: Partial<Download>): Promise<Download | undefined>;
  validateDownload(downloadUrl: string): Promise<Download | undefined>;
}

export class DatabaseStorage implements IStorage {
  async seedData() {
    // Check if data already exists
    const existingUsers = await db.select().from(users).limit(1);
    if (existingUsers.length > 0) return;

    // Create sample photographer user
    const [photographer] = await db.insert(users).values({
      email: "photographer@kieki.com",
      password: "password123",
      role: "photographer",
      firstName: "John",
      lastName: "Smith",
    }).returning();

    // Create sample event
    const [sampleEvent] = await db.insert(events).values({
      name: "Sarah & Michael Wedding",
      description: "Beautiful outdoor ceremony at Vineyard Estate with stunning sunset photos",
      location: "Napa Valley",
      startDate: new Date("2024-12-15T14:00:00Z"),
      endDate: new Date("2024-12-15T23:00:00Z"),
      isPublic: true,
      status: "active",
      tags: ["wedding", "outdoor", "sunset"],
      organizerId: photographer.id,
      collaboratorIds: [],
    }).returning();

    // Create sample folders
    const [ceremonyFolder] = await db.insert(folders).values({
      name: "Ceremony",
      eventId: sampleEvent.id,
      parentFolderId: null,
      isPublic: true,
    }).returning();

    const [receptionFolder] = await db.insert(folders).values({
      name: "Reception",
      eventId: sampleEvent.id,
      parentFolderId: null,
      isPublic: true,
    }).returning();

    // Create sample photos
    const samplePhotos = [
      {
        title: "Wedding Couple Portrait",
        url: "https://images.unsplash.com/photo-1606800052052-a08af7148866",
        price: "25.00",
        folderId: ceremonyFolder.id,
        tags: ["portrait", "couple", "golden-hour"]
      },
      {
        title: "Bride Walking Down Aisle",
        url: "https://images.unsplash.com/photo-1583939003579-730e3918a45a",
        price: "30.00",
        folderId: ceremonyFolder.id,
        tags: ["ceremony", "bride", "aisle"]
      },
      {
        title: "First Dance",
        url: "https://images.unsplash.com/photo-1527529482837-4698179dc6ce",
        price: "20.00",
        folderId: receptionFolder.id,
        tags: ["reception", "dance", "couple"]
      },
      {
        title: "Wedding Rings Detail",
        url: "https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8",
        price: "15.00",
        folderId: ceremonyFolder.id,
        tags: ["detail", "rings", "close-up"]
      }
    ];

    for (const photoData of samplePhotos) {
      await db.insert(photos).values({
        title: photoData.title,
        url: photoData.url,
        thumbnailUrl: photoData.url,
        watermarkUrl: photoData.url,
        price: photoData.price,
        eventId: sampleEvent.id,
        folderId: photoData.folderId,
        tags: photoData.tags,
        metadata: JSON.stringify({ resolution: "4896x3264", fileSize: "8.2MB" }),
        uploaderId: photographer.id,
      });
    }
  }

  // User operations
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  // Event operations
  async getEvent(id: number): Promise<Event | undefined> {
    const [event] = await db.select().from(events).where(eq(events.id, id));
    return event || undefined;
  }

  async getEvents(isPublic?: boolean): Promise<Event[]> {
    if (isPublic !== undefined) {
      return await db.select().from(events).where(eq(events.isPublic, isPublic));
    }
    return await db.select().from(events);
  }

  async getUserEvents(userId: number): Promise<Event[]> {
    return await db.select().from(events).where(eq(events.organizerId, userId));
  }

  async createEvent(insertEvent: InsertEvent): Promise<Event> {
    const now = new Date();
    const startDate = new Date(insertEvent.startDate);
    let status = "upcoming";
    
    if (startDate <= now && now <= new Date(insertEvent.endDate)) {
      status = "active";
    } else if (new Date(insertEvent.endDate) < now) {
      status = "archived";
    }

    const [event] = await db
      .insert(events)
      .values({
        ...insertEvent,
        status,
      })
      .returning();
    return event;
  }

  async updateEvent(id: number, eventUpdate: Partial<Event>): Promise<Event | undefined> {
    const [updatedEvent] = await db
      .update(events)
      .set(eventUpdate)
      .where(eq(events.id, id))
      .returning();
    return updatedEvent || undefined;
  }

  async deleteEvent(id: number): Promise<boolean> {
    const result = await db.delete(events).where(eq(events.id, id));
    return result.rowCount > 0;
  }

  // Folder operations
  async getFolder(id: number): Promise<Folder | undefined> {
    const [folder] = await db.select().from(folders).where(eq(folders.id, id));
    return folder || undefined;
  }

  async getEventFolders(eventId: number): Promise<Folder[]> {
    return await db.select().from(folders).where(eq(folders.eventId, eventId));
  }

  async createFolder(insertFolder: InsertFolder): Promise<Folder> {
    const [folder] = await db
      .insert(folders)
      .values(insertFolder)
      .returning();
    return folder;
  }

  async updateFolder(id: number, folderUpdate: Partial<Folder>): Promise<Folder | undefined> {
    const [updatedFolder] = await db
      .update(folders)
      .set(folderUpdate)
      .where(eq(folders.id, id))
      .returning();
    return updatedFolder || undefined;
  }

  async deleteFolder(id: number): Promise<boolean> {
    const result = await db.delete(folders).where(eq(folders.id, id));
    return result.rowCount > 0;
  }

  // Photo operations
  async getPhoto(id: number): Promise<Photo | undefined> {
    const [photo] = await db.select().from(photos).where(eq(photos.id, id));
    return photo || undefined;
  }

  async getEventPhotos(eventId: number, folderId?: number): Promise<Photo[]> {
    if (folderId) {
      return await db.select().from(photos).where(
        and(eq(photos.eventId, eventId), eq(photos.folderId, folderId))
      );
    }
    return await db.select().from(photos).where(eq(photos.eventId, eventId));
  }

  async getFolderPhotos(folderId: number): Promise<Photo[]> {
    return await db.select().from(photos).where(eq(photos.folderId, folderId));
  }

  async getUserPhotos(userId: number): Promise<Photo[]> {
    return await db.select().from(photos).where(eq(photos.uploaderId, userId));
  }

  async createPhoto(insertPhoto: InsertPhoto): Promise<Photo> {
    const [photo] = await db
      .insert(photos)
      .values(insertPhoto)
      .returning();
    return photo;
  }

  async updatePhoto(id: number, photoUpdate: Partial<Photo>): Promise<Photo | undefined> {
    const [updatedPhoto] = await db
      .update(photos)
      .set(photoUpdate)
      .where(eq(photos.id, id))
      .returning();
    return updatedPhoto || undefined;
  }

  async deletePhoto(id: number): Promise<boolean> {
    const result = await db.delete(photos).where(eq(photos.id, id));
    return (result.rowCount || 0) > 0;
  }

  async searchPhotos(query: string): Promise<Photo[]> {
    return await db.select().from(photos).where(
      or(
        like(photos.title, `%${query}%`)
        // Note: For array field search, would need custom SQL or jsonb operators
      )
    );
  }

  // Order operations
  async getOrder(id: number): Promise<Order | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    return order || undefined;
  }

  async getUserOrders(email: string): Promise<Order[]> {
    return await db.select().from(orders).where(eq(orders.buyerEmail, email));
  }

  async createOrder(insertOrder: InsertOrder): Promise<Order> {
    const [order] = await db
      .insert(orders)
      .values(insertOrder)
      .returning();
    return order;
  }

  async updateOrder(id: number, orderUpdate: Partial<Order>): Promise<Order | undefined> {
    const [updatedOrder] = await db
      .update(orders)
      .set(orderUpdate)
      .where(eq(orders.id, id))
      .returning();
    return updatedOrder || undefined;
  }

  // Cart operations
  async getCart(sessionId: string): Promise<Cart | undefined> {
    const [cart] = await db.select().from(carts).where(eq(carts.sessionId, sessionId));
    return cart || undefined;
  }

  async createCart(insertCart: InsertCart): Promise<Cart> {
    const [cart] = await db
      .insert(carts)
      .values(insertCart)
      .returning();
    return cart;
  }

  async updateCart(sessionId: string, cartUpdate: Partial<Cart>): Promise<Cart | undefined> {
    const [updatedCart] = await db
      .update(carts)
      .set({ ...cartUpdate, updatedAt: new Date() })
      .where(eq(carts.sessionId, sessionId))
      .returning();
    return updatedCart || undefined;
  }

  async addToCart(sessionId: string, photoId: number): Promise<Cart> {
    let cart = await this.getCart(sessionId);
    
    if (!cart) {
      // Create new cart
      cart = await this.createCart({
        sessionId,
        photoIds: [photoId],
        total: "0"
      });
    } else {
      // Update existing cart
      const currentPhotoIds = cart.photoIds || [];
      if (!currentPhotoIds.includes(photoId)) {
        const updatedPhotoIds = [...currentPhotoIds, photoId];
        cart = await this.updateCart(sessionId, {
          photoIds: updatedPhotoIds
        }) as Cart;
      }
    }

    // Calculate total
    const photos = await Promise.all(
      (cart.photoIds || []).map(id => this.getPhoto(id))
    );
    const total = photos
      .filter(photo => photo)
      .reduce((sum, photo) => sum + parseFloat(photo!.price), 0)
      .toFixed(2);

    return await this.updateCart(sessionId, { total }) as Cart;
  }

  async removeFromCart(sessionId: string, photoId: number): Promise<Cart> {
    const cart = await this.getCart(sessionId);
    if (!cart) {
      throw new Error("Cart not found");
    }

    const updatedPhotoIds = (cart.photoIds || []).filter(id => id !== photoId);
    
    // Calculate new total
    const photos = await Promise.all(
      updatedPhotoIds.map(id => this.getPhoto(id))
    );
    const total = photos
      .filter(photo => photo)
      .reduce((sum, photo) => sum + parseFloat(photo!.price), 0)
      .toFixed(2);

    return await this.updateCart(sessionId, {
      photoIds: updatedPhotoIds,
      total
    }) as Cart;
  }

  async clearCart(sessionId: string): Promise<boolean> {
    const result = await db.delete(carts).where(eq(carts.sessionId, sessionId));
    return (result.rowCount || 0) > 0;
  }

  // Download operations
  async getDownload(id: number): Promise<Download | undefined> {
    const [download] = await db.select().from(downloads).where(eq(downloads.id, id));
    return download || undefined;
  }

  async getOrderDownloads(orderId: number): Promise<Download[]> {
    return await db.select().from(downloads).where(eq(downloads.orderId, orderId));
  }

  async createDownload(insertDownload: InsertDownload): Promise<Download> {
    const [download] = await db
      .insert(downloads)
      .values(insertDownload)
      .returning();
    return download;
  }

  async updateDownload(id: number, downloadUpdate: Partial<Download>): Promise<Download | undefined> {
    const [updatedDownload] = await db
      .update(downloads)
      .set(downloadUpdate)
      .where(eq(downloads.id, id))
      .returning();
    return updatedDownload || undefined;
  }

  async validateDownload(downloadUrl: string): Promise<Download | undefined> {
    const [download] = await db.select().from(downloads).where(eq(downloads.downloadUrl, downloadUrl));
    if (!download || new Date() > download.expiresAt || download.downloadCount >= download.maxDownloads) {
      return undefined;
    }
    return download;
  }
}

export const storage = new DatabaseStorage();
