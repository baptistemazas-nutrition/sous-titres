'use strict';
const B = new URL(self.registration.scope).pathname, COQUE = 'cambodge-coque-1';
const F = ['', 'colis.js', 'fflate.js', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'icone-512.png', 'icone-pleine-512.png', 'texte.woff2', 'titre.woff2'];
let memo = null;
const etat = async neuf => { if (memo && !neuf) return memo; const r = await (await caches.open('cambodge-etat')).match(B + '__etat'); return memo = r ? await r.json() : null; };
const chercher = async (chemin, neuf) => { const E = await etat(neuf); for (const id of E?.lots || []) { const n = 'cambodge-lot-' + id; if (!(await caches.has(n))) continue; const r = await (await caches.open(n)).match(chemin, { ignoreSearch: true, ignoreVary: true }); if (r) return r; } return null; };
const coque = async (chemin, req) => {
  const c = await caches.open(COQUE);
  try { const r = await fetch(req, { cache: 'no-cache' }); if (r.ok) c.put(chemin, r.clone()); if (r.ok || r.status !== 404) return r; } catch { }
  return (await c.match(chemin, { ignoreSearch: true })) || Response.error();
};
self.addEventListener('install', e => e.waitUntil(caches.open(COQUE).then(c => c.addAll(F.map(f => new Request(B + f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(n => n.startsWith('cambodge-coque-') && n !== COQUE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'etat') memo = null; });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(B)) return;
  const f = u.pathname.slice(B.length); if (f === 'version.json' || f === 'sw.js' || f.startsWith('c/')) return;
  const page = e.request.mode === 'navigate';
  e.respondWith((async () => {
    if (!(page && u.searchParams.has('installer'))) { const k = page ? B + 'index.html' : u.pathname, r = await chercher(k) || await chercher(k, true); if (r) return r; }
    return coque(page ? B : u.pathname, page ? B : e.request);
  })());
});
