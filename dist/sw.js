// School Bus Tracker - Service Worker for PWA Cache & Push Notifications

const CACHE_NAME = "bus-tracker-v1";
const ASSETS_TO_CACHE = [
  "/",
  "/index.html",
  "/index.css",
  "/app.js",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png"
];

// Install: Cache essential assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[Service Worker] Caching static shell assets");
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => self.skipWaiting())
  );
});

// Activate: Clean up old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log("[Service Worker] Removing old cache:", key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: Serve from cache with network fallback
self.addEventListener("fetch", (event) => {
  // Only cache GET requests
  if (event.request.method !== "GET") return;
  
  // Skip external API calls or CDN calls to allow dynamic data
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api") || url.hostname.includes("script.google.com") || url.hostname.includes("script.googleusercontent.com")) {
    return; // Let browser fetch dynamic data over network
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        // Return cached, and asynchronously fetch update in background (stale-while-revalidate)
        fetch(event.request).then((networkResponse) => {
          if (networkResponse.status === 200) {
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
          }
        }).catch(() => {/* Ignore network offline errors */});
        
        return cachedResponse;
      }
      
      return fetch(event.request);
    })
  );
});

// Push: Display native push notifications from FCM backend
self.addEventListener("push", (event) => {
  console.log("[Service Worker] Push event received:", event);
  
  let data = {
    title: "Bus Operations Summary",
    body: "Daily operations report is ready to view.",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png"
  };
  
  if (event.data) {
    try {
      // FCM payloads can be custom JSON or plain text
      const text = event.data.text();
      data = JSON.parse(text);
    } catch (e) {
      // Fallback if data is raw text
      data.body = event.data.text();
    }
  }
  
  const options = {
    body: data.body,
    icon: data.icon || "/icons/icon-192.png",
    badge: data.badge || "/icons/icon-192.png",
    vibrate: [100, 50, 100],
    data: {
      dateOfNotification: Date.now(),
      primaryKey: 1
    },
    actions: [
      { action: "explore", title: "Open Dashboard" }
    ]
  };
  
  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Notification Click: Focus app window on tap
self.addEventListener("notificationclick", (event) => {
  console.log("[Service Worker] Notification click received");
  event.notification.close();
  
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      // Focus existing window if open
      for (const client of clientList) {
        if (client.url === "/" && "focus" in client) {
          return client.focus();
        }
      }
      // Or open new tab
      if (clients.openWindow) {
        return clients.openWindow("/");
      }
    })
  );
});
