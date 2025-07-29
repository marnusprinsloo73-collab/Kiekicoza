const CACHE_NAME = 'kieki-pwa-v4';
const STATIC_CACHE = 'kieki-static-v4';
const DYNAMIC_CACHE = 'kieki-dynamic-v4';
const IMAGE_CACHE = 'kieki-images-v4';
const API_CACHE = 'kieki-api-v4';

// Essential files to cache for offline functionality
const STATIC_ASSETS = [
  '/',
  '/manifest.json',
  '/offline.html',
  '/icons/icon-192x192.svg',
  '/icons/icon-512x512.svg',
  '/icons/icon-152x152.svg',
  '/icons/icon-144x144.svg',
  '/kieki-logo.png'
];

// Routes that should work offline
const OFFLINE_ROUTES = [
  '/',
  '/events',
  '/dashboard',
  '/cart',
  '/profile'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        console.log('Service Worker: Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('Service Worker: Static assets cached');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('Service Worker: Failed to cache static assets', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== STATIC_CACHE && 
                cacheName !== DYNAMIC_CACHE && 
                cacheName !== IMAGE_CACHE &&
                cacheName !== API_CACHE &&
                cacheName !== CACHE_NAME) {
              console.log('Service Worker: Deleting old cache', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('Service Worker: Activated');
        return self.clients.claim();
      })
  );
});

// Fetch event - handle requests with caching strategies
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests
  if (url.origin !== location.origin) {
    return;
  }

  // Handle API requests
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(handleApiRequest(request));
    return;
  }

  // Handle image requests
  if (request.destination === 'image' || url.pathname.startsWith('/uploads/')) {
    event.respondWith(handleImageRequest(request));
    return;
  }

  // Handle navigation requests
  if (request.mode === 'navigate') {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  // Handle other requests (CSS, JS, etc.)
  event.respondWith(handleStaticRequest(request));
});

// Handle API requests with network-first strategy
async function handleApiRequest(request) {
  const url = new URL(request.url);
  
  try {
    // Try network first
    const networkResponse = await fetch(request);
    
    // Cache successful GET requests
    if (request.method === 'GET' && networkResponse.ok) {
      // Use API_CACHE for API requests, DYNAMIC_CACHE for others
      const cacheName = url.pathname.startsWith('/api/') ? API_CACHE : DYNAMIC_CACHE;
      const cache = await caches.open(cacheName);
      
      // Only cache certain API endpoints to avoid stale data
      const cacheableEndpoints = ['/api/events', '/api/photos', '/api/schools', '/api/analytics'];
      const shouldCache = cacheableEndpoints.some(endpoint => url.pathname.startsWith(endpoint));
      
      if (shouldCache || !url.pathname.startsWith('/api/')) {
        cache.put(request, networkResponse.clone());
      }
    }
    
    return networkResponse;
  } catch (error) {
    console.log('Service Worker: Network failed, trying cache for API request');
    
    // Fall back to cache for GET requests
    if (request.method === 'GET') {
      const cachedResponse = await caches.match(request);
      if (cachedResponse) {
        return cachedResponse;
      }
    }
    
    // Return offline response for failed requests
    return new Response(
      JSON.stringify({ 
        error: 'Offline - Request will be synced when connection is restored',
        offline: true 
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}

// Handle image requests with cache-first strategy
async function handleImageRequest(request) {
  try {
    const cache = await caches.open(IMAGE_CACHE);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
      // Serve from cache
      return cachedResponse;
    }
    
    // Fetch from network and cache
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.log('Service Worker: Failed to load image', error);
    
    // Return a placeholder image or cached version
    const cache = await caches.open(IMAGE_CACHE);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
      return cachedResponse;
    }
    
    // Return a simple SVG placeholder
    return new Response(
      `<svg width="200" height="200" xmlns="http://www.w3.org/2000/svg">
         <rect width="200" height="200" fill="#f0f0f0"/>
         <text x="50%" y="50%" text-anchor="middle" dy=".3em" font-family="Arial" font-size="14" fill="#666">
           Image unavailable offline
         </text>
       </svg>`,
      { headers: { 'Content-Type': 'image/svg+xml' } }
    );
  }
}

// Handle navigation requests
async function handleNavigationRequest(request) {
  const url = new URL(request.url);
  
  try {
    // Try network first for navigation
    const networkResponse = await fetch(request);
    
    // Cache successful navigation responses
    if (networkResponse.ok) {
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.log('Service Worker: Navigation request failed, checking cache');
    
    // For SPA routes, always return the cached root page to let client router handle it
    if (url.pathname !== '/' && !url.pathname.startsWith('/api/') && !url.pathname.includes('.')) {
      const rootResponse = await caches.match('/');
      if (rootResponse) {
        return rootResponse;
      }
    }
    
    // Check if we have a cached version of the requested page
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    
    // Serve offline page
    return caches.match('/offline.html') || 
           caches.match('/') || 
           new Response('Offline - Please check your connection', { 
             status: 503,
             headers: { 'Content-Type': 'text/html' }
           });
  }
}

// Handle static asset requests
async function handleStaticRequest(request) {
  try {
    const cache = await caches.open(STATIC_CACHE);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
      return cachedResponse;
    }
    
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.log('Service Worker: Static asset request failed', error);
    
    return new Response('Resource unavailable offline', { 
      status: 503,
      headers: { 'Content-Type': 'text/plain' }
    });
  }
}

// Background sync for photo uploads
self.addEventListener('sync', (event) => {
  console.log('Service Worker: Background sync triggered', event.tag);
  
  if (event.tag === 'photo-upload') {
    event.waitUntil(syncPhotoUploads());
  }
  
  if (event.tag === 'cart-sync') {
    event.waitUntil(syncCartData());
  }
});

// Sync pending photo uploads
async function syncPhotoUploads() {
  console.log('Service Worker: Syncing photo uploads');
  
  try {
    // Get pending uploads from IndexedDB
    const pendingUploads = await getPendingUploads();
    
    for (const upload of pendingUploads) {
      try {
        const formData = new FormData();
        formData.append('photo', upload.file);
        formData.append('metadata', JSON.stringify(upload.metadata));
        
        const response = await fetch('/api/photos/upload', {
          method: 'POST',
          body: formData,
          credentials: 'include'
        });
        
        if (response.ok) {
          // Remove from pending uploads
          await removePendingUpload(upload.id);
          console.log('Service Worker: Photo upload synced successfully');
          
          // Notify the client
          const clients = await self.clients.matchAll();
          clients.forEach(client => {
            client.postMessage({
              type: 'UPLOAD_SYNCED',
              data: { uploadId: upload.id, success: true }
            });
          });
        }
      } catch (error) {
        console.error('Service Worker: Failed to sync photo upload', error);
      }
    }
  } catch (error) {
    console.error('Service Worker: Background sync failed', error);
  }
}

// Sync cart data
async function syncCartData() {
  console.log('Service Worker: Syncing cart data');
  
  try {
    // Implementation for cart synchronization
    const pendingCartActions = await getPendingCartActions();
    
    for (const action of pendingCartActions) {
      try {
        const response = await fetch(action.url, {
          method: action.method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(action.data),
          credentials: 'include'
        });
        
        if (response.ok) {
          await removePendingCartAction(action.id);
        }
      } catch (error) {
        console.error('Service Worker: Failed to sync cart action', error);
      }
    }
  } catch (error) {
    console.error('Service Worker: Cart sync failed', error);
  }
}

// Push notification handling
self.addEventListener('push', (event) => {
  console.log('Service Worker: Push notification received');
  
  let data = {};
  
  if (event.data) {
    try {
      data = event.data.json();
    } catch (error) {
      data = { title: 'Kieki', body: event.data.text() };
    }
  }
  
  const options = {
    title: data.title || 'Kieki',
    body: data.body || 'You have a new notification',
    icon: '/icons/icon-192x192.svg',
    badge: '/icons/icon-144x144.svg',
    tag: data.tag || 'default',
    data: data.data || {},
    actions: [
      {
        action: 'view',
        title: 'View',
        icon: '/icons/view-icon.png'
      },
      {
        action: 'dismiss',
        title: 'Dismiss',
        icon: '/icons/dismiss-icon.png'
      }
    ],
    requireInteraction: false,
    vibrate: [200, 100, 200]
  };
  
  event.waitUntil(
    self.registration.showNotification(options.title, options)
  );
});

// Notification click handling
self.addEventListener('notificationclick', (event) => {
  console.log('Service Worker: Notification clicked', event);
  
  event.notification.close();
  
  const urlToOpen = event.notification.data.url || '/';
  
  event.waitUntil(
    self.clients.matchAll({ type: 'window' })
      .then((clients) => {
        // Check if app is already open
        for (const client of clients) {
          if (client.url === urlToOpen && 'focus' in client) {
            return client.focus();
          }
        }
        
        // Open new window
        if (self.clients.openWindow) {
          return self.clients.openWindow(urlToOpen);
        }
      })
  );
});

// Message handling for communication with the main app
self.addEventListener('message', (event) => {
  console.log('Service Worker: Message received', event.data);
  
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data.type === 'CACHE_PHOTO') {
    cachePhoto(event.data.url);
  }
  
  if (event.data.type === 'PREFETCH_EVENT') {
    prefetchEventData(event.data.eventId);
  }
});

// Utility functions for IndexedDB operations
async function getPendingUploads() {
  // Implementation would use IndexedDB to store pending uploads
  return [];
}

async function removePendingUpload(id) {
  // Implementation would remove upload from IndexedDB
  console.log('Removing pending upload:', id);
}

async function getPendingCartActions() {
  // Implementation would use IndexedDB to store pending cart actions
  return [];
}

async function removePendingCartAction(id) {
  // Implementation would remove cart action from IndexedDB
  console.log('Removing pending cart action:', id);
}

async function cachePhoto(url) {
  try {
    const cache = await caches.open(IMAGE_CACHE);
    await cache.add(url);
    console.log('Service Worker: Photo cached', url);
  } catch (error) {
    console.error('Service Worker: Failed to cache photo', error);
  }
}

async function prefetchEventData(eventId) {
  try {
    const cache = await caches.open(DYNAMIC_CACHE);
    const requests = [
      `/api/events/${eventId}`,
      `/api/events/${eventId}/photos`,
      `/api/events/${eventId}/folders`
    ];
    
    for (const url of requests) {
      try {
        const response = await fetch(url);
        if (response.ok) {
          await cache.put(url, response);
        }
      } catch (error) {
        console.log('Service Worker: Failed to prefetch', url);
      }
    }
  } catch (error) {
    console.error('Service Worker: Prefetch failed', error);
  }
}