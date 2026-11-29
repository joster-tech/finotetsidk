const CACHE_NAME = 'poems-app-v228'; // Bumped version to force an update

// List ALL files that need to work offline
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './data/poems.json',
  './images/logo.png',
  './images/bg1.jpg',
  './images/bg2.jpg',
  './images/bg3.jpg',
  './images/bg4.jpg',
  './audio/poem-1.mp3',
  './audio/poem-2.mp3',
  './audio/poem-3.mp3',
  './audio/poem-4.mp3',
  './audio/poem-5.mp3',
  './audio/poem-6.mp3',
  './audio/poem-7.mp3',
  './audio/poem-8.mp3',
  './audio/poem-9.mp3',
  './audio/poem-10.mp3',
  './audio/poem-12.mp3',
  './audio/poem-13.mp3',
  './audio/poem-13.mp3',
  './audio/poem-14.mp3',
  './audio/poem-15.mp3',
  './audio/poem-16.mp3',
  './audio/poem-17.mp3',
  './audio/poem-18.mp3',
  './audio/poem-19.mp3',
  './audio/poem-20.mp3',
  './audio/poem-21.mp3',
  './audio/poem-22.mp3',
  './audio/poem-23.mp3',
  './audio/poem-24.mp3',
  './audio/poem-25.mp3',
  './audio/poem-26.mp3',
  './audio/poem-27.mp3',
  './audio/poem-28.mp3',
  './audio/poem-29.mp3',
  './audio/poem-30.mp3',
  './audio/poem-31.mp3',
  './audio/poem-32.mp3',
  './audio/poem-33.mp3',
  './audio/poem-34.mp3',
  './audio/poem-35.mp3',
  './audio/poem-36.mp3',
  './audio/poem-37.mp3',
  './audio/poem-38.mp3',
  './audio/poem-39.mp3',
  './audio/poem-40.mp3',
  './audio/poem-41.mp3',
  './audio/poem-42.mp3',
  './audio/poem-43.mp3',
  './audio/poem-44.mp3',
  './audio/poem-45.mp3',
  './audio/poem-46.mp3',
  './audio/poem-47.mp3',
  './audio/poem-48.mp3',
  './audio/poem-49.mp3',
  './audio/poem-50.mp3',
  './audio/poem-51.mp3',
  
];

// 1. Install Event: Cache all the files (Safely)
self.addEventListener('install', (event) => {
  self.skipWaiting(); 
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Caching app assets...');
      // This loop tries to cache each file individually. 
      // If one is missing, it skips it instead of crashing the whole app!
      return Promise.all(
        ASSETS_TO_CACHE.map((url) => {
          return cache.add(url).catch((err) => {
            console.warn('Failed to cache:', url, err);
          });
        })
      );
    })
  );
});

// 2. Activate Event: Clean up old caches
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

// 3. Fetch Event: Serve from cache first, fallback to network
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      // Return the cached file if we have it
      if (response) {
        return response;
      }
      // Otherwise, fetch from the internet and cache the new file
      return fetch(event.request).then((networkResponse) => {
        // Don't cache if it's not a valid response (e.g., 404)
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return networkResponse;
      });
    }).catch(() => {
      // If offline and file not in cache, you can show a fallback page here if you want
      console.log('Offline: Could not fetch', event.request.url);
    })
  );
});