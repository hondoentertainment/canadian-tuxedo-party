const CACHE = "ctp-v11";
const ASSETS = [
  "/",
  "/index.html",
  "/css/styles.css",
  "/js/config.js",
  "/js/main.js",
  "/js/qr.js",
  "/js/vote.js",
  "/js/nav.js",
  "/js/poll.js",
  "/js/poll-dates.js",
  "/js/upload-config.js",
  "/js/vendor/blob-client.js",
  "/assets/poster.webp",
  "/assets/poster-hero.jpg",
  "/assets/qr-code.png",
  "/assets/app-icon.png",
  "/gallery.html",
  "/js/gallery.js",
  "/js/slideshow.js",
  "/js/looks.js",
  "/assets/qr-vote.svg",
  "/vote.html",
  "/host.html",
  "/poll-results.html",
  "/qr.html",
  "/numbers.html",
  "/slideshow.html",
  "/admin.html",
  "/poll.html",
  "/ice-breaker.html",
  "/name-that-canadian.html",
  "/manifest.json",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) {
            return key !== CACHE;
          })
          .map(function (key) {
            return caches.delete(key);
          })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") {
    return;
  }

  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  if (url.origin !== self.location.origin) {
    return;
  }

  // Pictures and fonts come from the cache. Pages and code come from the network
  // first, so a new date shows at once, with the cache for when there is no signal.
  event.respondWith(
    url.pathname.startsWith("/assets/") ? cacheFirst(event.request) : networkFirst(event.request)
  );
});

function save(request, response) {
  if (response.ok) {
    const copy = response.clone();
    caches.open(CACHE).then(function (cache) {
      cache.put(request, copy);
    });
  }
  return response;
}

function fromNetwork(request) {
  return fetch(request).then(function (response) {
    return save(request, response);
  });
}

function cacheFirst(request) {
  return caches.match(request).then(function (cached) {
    return cached || fromNetwork(request);
  });
}

function networkFirst(request) {
  return fromNetwork(request).catch(function () {
    return caches.match(request, { ignoreSearch: true }).then(function (cached) {
      return cached || Response.error();
    });
  });
}
