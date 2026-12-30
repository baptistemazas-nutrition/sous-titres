'use strict';
const Colis = {
  base: new URL('.', location.href).pathname,
  octets: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
  normer: c => String(c || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
  lireCode() { try { return localStorage.getItem('cambodge.code') || ''; } catch { return ''; } },
  garderCode(c) { try { localStorage.setItem('cambodge.code', this.normer(c)); } catch { } },
  async etat() { try { const r = await (await caches.open('cambodge-etat')).match(this.base + '__etat'); return r ? await r.json() : null; } catch { return null; } },
  async poserEtat(e) { await (await caches.open('cambodge-etat')).put(this.base + '__etat', new Response(JSON.stringify(e), { headers: { 'content-type': 'application/json' } })); navigator.serviceWorker?.controller?.postMessage('etat'); },
  async annonce() { const r = await fetch(this.base + 'version.json', { cache: 'no-store' }); if (!r.ok) throw Object.assign(new Error('reseau'), { quoi: 'reseau' }); return r.json(); },
  async cle(code, sel) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(this.normer(code)), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: this.octets(sel), iterations: 600000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  },
  async ouvrir(k, o) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: o.subarray(0, 12) }, k, o.subarray(12))); },
  async degonfler(o) {
    if (self.DecompressionStream) return new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if (!self.fflate) await new Promise((r, x) => { const s = document.createElement('script'); s.src = this.base + 'fflate.js'; s.onload = r; s.onerror = x; document.head.append(s); });
    return self.fflate.gunzipSync(o);
  },
  async tirer(p, plus) {
    const c = await caches.open('cambodge-colis'), u = this.base + 'c/' + p.n, deja = await c.match(u);
    if (deja) { plus(p.o); return new Uint8Array(await deja.arrayBuffer()); }
    for (let essai = 0; ; essai++) {
      let recu = 0;
      try {
        const r = await fetch(u); if (!r.ok) throw new Error('reseau');
        const o = new Uint8Array(p.o);
        if (r.body?.getReader) { const l = r.body.getReader(); for (;;) { const { done, value } = await l.read(); if (done) break; o.set(value, recu); recu += value.length; plus(value.length); } }
        else { const a = new Uint8Array(await r.arrayBuffer()); o.set(a); recu = a.length; plus(recu); }
        if (recu !== p.o) throw new Error('reseau');
        await c.put(u, new Response(o)).catch(() => { }); return o;
      } catch (e) { plus(-recu); if (essai >= 4) throw Object.assign(new Error('reseau'), { quoi: 'reseau' }); await new Promise(r => setTimeout(r, 700 * 2 ** essai)); }
    }
  },
  async installer(code, sur = () => { }) {
    const A = await this.annonce(), k = await this.cle(code, A.sel);
    try { await this.ouvrir(k, this.octets(A.temoin)); } catch { throw Object.assign(new Error('code'), { quoi: 'code' }); }
    this.garderCode(code);
    const E = await this.etat(), la = new Set(E?.lots || []), F = A.lots.filter(l => !la.has(l.id)), total = F.reduce((s, l) => s + l.p.reduce((a, p) => a + p.o, 0), 0) || 1; let fait = 0;
    const plus = n => { fait += n; sur(Math.min(1, Math.max(0, fait / total)), total); }; plus(0);
    for (const l of F) {
      const R = [], file = l.p.map((p, i) => [p, i]), un = async () => { while (file.length) { const [p, i] = file.shift(); R[i] = await this.ouvrir(k, await this.tirer(p, plus)); } };
      await Promise.all([un(), un(), un()]);
      let o = new Uint8Array(R.reduce((s, x) => s + x.length, 0)), q = 0; for (const x of R) { o.set(x, q); q += x.length; } R.length = 0;
      if (l.g) o = await this.degonfler(o);
      const n = new DataView(o.buffer, o.byteOffset).getUint32(0), T = JSON.parse(new TextDecoder().decode(o.subarray(4, 4 + n))), nom = 'cambodge-lot-' + l.id;
      await caches.delete(nom); const c = await caches.open(nom); q = 4 + n; let L = [];
      for (const [f, t, z] of T) { L.push(c.put(this.base + f, new Response(o.slice(q, q + z), { headers: { 'content-type': t, 'content-length': String(z) } }))); q += z; if (L.length > 15) { await Promise.all(L); L = []; } }
      await Promise.all(L);
    }
    await this.poserEtat({ v: A.v, lots: A.lots.map(l => l.id), le: Date.now() });
    const G = new Set(A.lots.map(l => 'cambodge-lot-' + l.id)); for (const n of await caches.keys()) if (n === 'cambodge-colis' || (n.startsWith('cambodge-lot-') && !G.has(n))) await caches.delete(n);
    navigator.storage?.persist?.().catch(() => { }); return A.v;
  },
  async verifier() { const [A, E] = [await this.annonce(), await this.etat()], c = this.lireCode(); if (!E || !c || A.v === E.v) return false; await this.installer(c); return true; }
};
