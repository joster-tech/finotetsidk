const CACHE_NAME = 'poems-app-v230';

// We only cache the core files here. Images and Audio will be cached automatically as they load.
const ASSETS_TO_CACHE = [
  // Core Files
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './data/poems.json',
  
  // Images
  './images/logo.png',
  './images/bg1.jpg',
  './images/bg2.jpg',
  './images/bg3.jpg',
  './images/bg4.jpg',
];

self.addEventListener('install', (event) => {
  self.skipWaiting(); 
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Caching core assets...');
      return Promise.all(
        ASSETS_TO_CACHE.map((url) => {
          return cache.add(url).catch((err) => {
            console.warn('Skipping missing file:', url);
          });
        })
      ).then(() => {
        console.log('✅ All core assets cached successfully! Ready for offline.');
      });
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log('Deleting old cache:', cache);
            return caches.delete(cache);
          }
        })
      );
    })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      // Return cached file if we have it
      if (response) return response;
      
      // Otherwise fetch from network and save it to cache for next time
      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return networkResponse;
      }).catch(() => {
        // If offline and file is missing, just fail silently
      });
    })
  );
});