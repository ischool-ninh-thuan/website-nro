const CACHE_NAME = "ninja-auto-pwa-v2";
const ENGINE_CACHE_NAME = "ninja-auto-engine-v1";

self.addEventListener("install", (event) => {
    event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== ENGINE_CACHE_NAME).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    if (event.request.method !== "GET") return;
    const url = new URL(event.request.url);

    // Cache-first cho các file tĩnh lớn của Battle Engine (game.js, nrpatch.js, config.json)
    if (url.pathname.includes("/engine/game.js") || url.pathname.includes("/engine/nrpatch.js") || url.pathname.includes("/engine/config.json")) {
        event.respondWith(
            caches.open(ENGINE_CACHE_NAME).then((cache) =>
                cache.match(event.request).then((cached) => {
                    if (cached) return cached;
                    return fetch(event.request).then((res) => {
                        if (res && res.status === 200) cache.put(event.request, res.clone()).catch(() => {});
                        return res;
                    });
                })
            )
        );
        return;
    }

    // Network-first cho HTML/CSS/JS ứng dụng
    event.respondWith(
        fetch(event.request)
            .then((res) => {
                if (res && res.status === 200 && res.type === "basic") {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
                }
                return res;
            })
            .catch(() => caches.match(event.request))
    );
});
