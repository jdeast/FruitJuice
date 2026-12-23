// Python in the page runs in a worker, and has to be able to stop and wait for
// Minecraft's answer. Browsers only allow that (SharedArrayBuffer) on a page
// served with the two headers below, and GitHub Pages cannot send headers. So
// this adds them on the way in. It covers this folder only, not the Scratch page.
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
    if (new URL(e.request.url).origin !== self.location.origin) return;
    e.respondWith(fetch(e.request).then(function (r) {
        if (r.status === 0) return r;
        const h = new Headers(r.headers);
        h.set("Cross-Origin-Opener-Policy", "same-origin");
        h.set("Cross-Origin-Embedder-Policy", "require-corp");
        h.set("Cross-Origin-Resource-Policy", "same-origin");
        return new Response(r.body, {status: r.status, statusText: r.statusText, headers: h});
    }));
});
