/**
 * sw.js — AI Flix Cameroon Service Worker
 * Strategy: Cache-first for shell/assets, network-only for API/video.
 * This makes all HTML pages, CSS, JS, and images available offline.
 * Internet is only required for: Supabase API calls, video streaming, payments.
 * NO DOWNLOAD MODE - videos are never cached / downloaded.
 */

const CACHE_NAME    = 'aiflix-v1';
const OFFLINE_PAGE  = 'offline.html';

// ── Files to pre-cache (app shell) ──────────────────────────
const SHELL_FILES = [
  './',
  './index.html',
  './services.html',
  './about.html',
  './contact.html',
  './settings.html',
  './admin.html',
  './style.css',
  './script.js',
  './supabase.js',
  './junior.jpg',
  './offline.html',
];

// ── Patterns that must ALWAYS use the network ────────────────
// (Supabase API, videos, external CDN scripts, payment APIs)
const NETWORK_ONLY_PATTERNS = [
  /supabase\.co/,
  /cdn\.jsdelivr\.net/,
  /fonts\.googleapis\.com/,
  /fonts\.gstatic\.com/,
  /placehold\.co/,
  /ui-avatars\.com/,
  /wa\.me/,
  /\.mp4($|\?)/,
  /\.webm($|\?)/,
  /\.mov($|\?)/,
  /ai-videos/,
];

// ── INSTALL: pre-cache the shell ─────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(SHELL_FILES).catch(err => {
        console.warn('[SW] Some shell files failed to cache:', err);
      });
    })
  );
  self.skipWaiting();
});

// ── ACTIVATE: clean old caches ────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        // Also delete old download cache if it exists from previous version
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ── FETCH: routing strategy ───────────────────────────────────
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = request.url;

  // Skip non-GET requests (POST to Supabase etc.) — always go to network
  if (request.method !== 'GET') return;

  // Network-only patterns — don't cache these
  if (NETWORK_ONLY_PATTERNS.some(p => p.test(url))) {
    event.respondWith(
      fetch(request).catch(() =>
        // If offline and tried to access network-only resource, return JSON error
        new Response(
          JSON.stringify({ error: 'offline', message: 'This action requires an internet connection.' }),
          { status: 503, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );
    return;
  }

  // Cache-first for shell files (HTML, CSS, JS, images)
  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) {
        // Serve from cache, update cache in background (stale-while-revalidate)
        const networkFetch = fetch(request).then(response => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(c => c.put(request, clone));
          }
          return response;
        }).catch(() => {});
        return cached;
      }

      // Not in cache — try network, cache successful responses
      return fetch(request).then(response => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const clone = response.clone();
        caches.open(CACHE_NAME).then(c => c.put(request, clone));
        return response;
      }).catch(() =>
        // Totally offline and not cached — show offline page
        caches.match(OFFLINE_PAGE)
      );
    })
  );
});