const CACHE = 'pdoc-v1';
const SHELL = ['/', '/index.html', '/css/style.css', '/data/materials.json', '/apple-touch-icon.png'];

self.addEventListener('install', function(e) {
    e.waitUntil(caches.open(CACHE).then(function(c) {
        return Promise.all(SHELL.map(function(u) {
            return caches.match(u).then(function(hit) {
                return hit ? null : c.add(u).catch(function(){});
            });
        }));
    }).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener('activate', function(e) {
    e.waitUntil(caches.keys().then(function(keys) {
        return Promise.all(keys.filter(function(k) { return k !== CACHE; }).map(function(k) {
            return caches.delete(k);
        }));
    }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener('fetch', function(e) {
    var req = e.request;
    if (req.method !== 'GET') return;
    var url = new URL(req.url);
    if (url.origin !== location.origin) return;
    var p = url.pathname;

    if (p === '/data/materials.json' || p === '/data/search-keywords.json') {
        e.respondWith(
            caches.open(CACHE).then(function(c) {
                return c.match(req).then(function(hit) {
                    var net = fetch(req).then(function(res) {
                        if (res && res.ok) c.put(req, res.clone());
                        return res;
                    }).catch(function(){ return hit; });
                    return hit || net;
                });
            })
        );
        return;
    }

    if (req.mode === 'navigate' || /^\/articles\//.test(p)) {
        e.respondWith(
            fetch(req).then(function(res) {
                if (res && res.ok) {
                    var copy = res.clone();
                    caches.open(CACHE).then(function(c) { c.put(req, copy); });
                }
                return res;
            }).catch(function() {
                return caches.match(req).then(function(hit) {
                    return hit || caches.match('/index.html');
                });
            })
        );
        return;
    }

    e.respondWith(
        caches.match(req).then(function(hit) {
            return hit || fetch(req).then(function(res) {
                if (res && res.ok) {
                    var copy = res.clone();
                    caches.open(CACHE).then(function(c) { c.put(req, copy); });
                }
                return res;
            }).catch(function(){ return hit; });
        })
    );
});
