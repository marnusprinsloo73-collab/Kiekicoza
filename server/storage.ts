import { 
  users, events, folders, photos, orders,
  type User, type InsertUser,
  type Event, type InsertEvent,
  type Folder, type InsertFolder,
  type Photo, type InsertPhoto,
  type Order, type InsertOrder
} from "@shared/schema";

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
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private events: Map<number, Event>;
  private folders: Map<number, Folder>;
  private photos: Map<number, Photo>;
  private orders: Map<number, Order>;
  private currentUserId: number;
  private currentEventId: number;
  private currentFolderId: number;
  private currentPhotoId: number;
  private currentOrderId: number;

  constructor() {
    this.users = new Map();
    this.events = new Map();
    this.folders = new Map();
    this.photos = new Map();
    this.orders = new Map();
    this.currentUserId = 1;
    this.currentEventId = 1;
    this.currentFolderId = 1;
    this.currentPhotoId = 1;
    this.currentOrderId = 1;
    
    this.seedData();
  }

  private seedData() {
    // Create sample photographer user
    const photographer: User = {
      id: this.currentUserId++,
      email: "photographer@kieki.com",
      password: "password123",
      role: "photographer",
      firstName: "John",
      lastName: "Smith",
      createdAt: new Date(),
    };
    this.users.set(photographer.id, photographer);

    // Create sample event
    const sampleEvent: Event = {
      id: this.currentEventId++,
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
      createdAt: new Date(),
    };
    this.events.set(sampleEvent.id, sampleEvent);

    // Create sample folders
    const ceremonyFolder: Folder = {
      id: this.currentFolderId++,
      name: "Ceremony",
      eventId: sampleEvent.id,
      parentFolderId: null,
      isPublic: true,
      createdAt: new Date(),
    };
    this.folders.set(ceremonyFolder.id, ceremonyFolder);

    const receptionFolder: Folder = {
      id: this.currentFolderId++,
      name: "Reception",
      eventId: sampleEvent.id,
      parentFolderId: null,
      isPublic: true,
      createdAt: new Date(),
    };
    this.folders.set(receptionFolder.id, receptionFolder);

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

    samplePhotos.forEach(photoData => {
      const photo: Photo = {
        id: this.currentPhotoId++,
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
        createdAt: new Date(),
      };
      this.photos.set(photo.id, photo);
    });
  }

  // User operations
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.email === email);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const user: User = {
      ...insertUser,
      id: this.currentUserId++,
      firstName: insertUser.firstName || null,
      lastName: insertUser.lastName || null,
      createdAt: new Date(),
    };
    this.users.set(user.id, user);
    return user;
  }

  // Event operations
  async getEvent(id: number): Promise<Event | undefined> {
    return this.events.get(id);
  }

  async getEvents(isPublic?: boolean): Promise<Event[]> {
    const allEvents = Array.from(this.events.values());
    if (isPublic === undefined) return allEvents;
    return allEvents.filter(event => event.isPublic === isPublic);
  }

  async getUserEvents(userId: number): Promise<Event[]> {
    return Array.from(this.events.values()).filter(
      event => event.organizerId === userId || (event.collaboratorIds || []).includes(userId)
    );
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

    const event: Event = {
      ...insertEvent,
      id: this.currentEventId++,
      status,
      description: insertEvent.description || null,
      location: insertEvent.location || null,
      isPublic: insertEvent.isPublic ?? true,
      tags: insertEvent.tags || null,
      collaboratorIds: insertEvent.collaboratorIds || null,
      createdAt: new Date(),
    };
    this.events.set(event.id, event);
    return event;
  }

  async updateEvent(id: number, eventUpdate: Partial<Event>): Promise<Event | undefined> {
    const event = this.events.get(id);
    if (!event) return undefined;

    const updatedEvent = { ...event, ...eventUpdate };
    this.events.set(id, updatedEvent);
    return updatedEvent;
  }

  async deleteEvent(id: number): Promise<boolean> {
    return this.events.delete(id);
  }

  // Folder operations
  async getFolder(id: number): Promise<Folder | undefined> {
    return this.folders.get(id);
  }

  async getEventFolders(eventId: number): Promise<Folder[]> {
    return Array.from(this.folders.values()).filter(folder => folder.eventId === eventId);
  }

  async createFolder(insertFolder: InsertFolder): Promise<Folder> {
    const folder: Folder = {
      ...insertFolder,
      id: this.currentFolderId++,
      isPublic: insertFolder.isPublic ?? true,
      parentFolderId: insertFolder.parentFolderId || null,
      createdAt: new Date(),
    };
    this.folders.set(folder.id, folder);
    return folder;
  }

  async updateFolder(id: number, folderUpdate: Partial<Folder>): Promise<Folder | undefined> {
    const folder = this.folders.get(id);
    if (!folder) return undefined;

    const updatedFolder = { ...folder, ...folderUpdate };
    this.folders.set(id, updatedFolder);
    return updatedFolder;
  }

  async deleteFolder(id: number): Promise<boolean> {
    return this.folders.delete(id);
  }

  // Photo operations
  async getPhoto(id: number): Promise<Photo | undefined> {
    return this.photos.get(id);
  }

  async getEventPhotos(eventId: number, folderId?: number): Promise<Photo[]> {
    const eventPhotos = Array.from(this.photos.values()).filter(photo => photo.eventId === eventId);
    if (folderId) {
      return eventPhotos.filter(photo => photo.folderId === folderId);
    }
    return eventPhotos;
  }

  async getFolderPhotos(folderId: number): Promise<Photo[]> {
    return Array.from(this.photos.values()).filter(photo => photo.folderId === folderId);
  }

  async getUserPhotos(userId: number): Promise<Photo[]> {
    return Array.from(this.photos.values()).filter(photo => photo.uploaderId === userId);
  }

  async createPhoto(insertPhoto: InsertPhoto): Promise<Photo> {
    const photo: Photo = {
      ...insertPhoto,
      id: this.currentPhotoId++,
      title: insertPhoto.title || null,
      thumbnailUrl: insertPhoto.thumbnailUrl || null,
      watermarkUrl: insertPhoto.watermarkUrl || null,
      folderId: insertPhoto.folderId || null,
      tags: insertPhoto.tags || null,
      metadata: insertPhoto.metadata || null,
      createdAt: new Date(),
    };
    this.photos.set(photo.id, photo);
    return photo;
  }

  async updatePhoto(id: number, photoUpdate: Partial<Photo>): Promise<Photo | undefined> {
    const photo = this.photos.get(id);
    if (!photo) return undefined;

    const updatedPhoto = { ...photo, ...photoUpdate };
    this.photos.set(id, updatedPhoto);
    return updatedPhoto;
  }

  async deletePhoto(id: number): Promise<boolean> {
    return this.photos.delete(id);
  }

  async searchPhotos(query: string): Promise<Photo[]> {
    const searchTerm = query.toLowerCase();
    return Array.from(this.photos.values()).filter(photo => {
      return (
        photo.title?.toLowerCase().includes(searchTerm) ||
        photo.tags?.some(tag => tag.toLowerCase().includes(searchTerm))
      );
    });
  }

  // Order operations
  async getOrder(id: number): Promise<Order | undefined> {
    return this.orders.get(id);
  }

  async getUserOrders(email: string): Promise<Order[]> {
    return Array.from(this.orders.values()).filter(order => order.buyerEmail === email);
  }

  async createOrder(insertOrder: InsertOrder): Promise<Order> {
    const order: Order = {
      ...insertOrder,
      id: this.currentOrderId++,
      currency: insertOrder.currency || null,
      createdAt: new Date(),
    };
    this.orders.set(order.id, order);
    return order;
  }

  async updateOrder(id: number, orderUpdate: Partial<Order>): Promise<Order | undefined> {
    const order = this.orders.get(id);
    if (!order) return undefined;

    const updatedOrder = { ...order, ...orderUpdate };
    this.orders.set(id, updatedOrder);
    return updatedOrder;
  }
}

export const storage = new MemStorage();
