'use strict';
// Claude dışında çalışan sürüm: kayıtlar bu cihazda (IndexedDB), ağ bağlantısı gerekmez.
(() => {
  self.STANDALONE = true; self.PDFJS = 'pdfjs/';
  const T = 'd', apple = /iPad|iPhone/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  const home = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let P; const open = () => P ||= new Promise((ok, no) => { const o = indexedDB.open('paper-reader', 1); o.onupgradeneeded = () => o.result.createObjectStore(T); o.onsuccess = () => { o.result.onclose = o.result.onversionchange = () => { o.result.close(); P = null; }; ok(o.result); }; o.onerror = () => { P = null; no(o.error); }; });
  const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(T, mode), r = fn(t.objectStore(T)); t.oncomplete = () => ok(r?.result); t.onabort = t.onerror = () => no({ code: (t.error || r?.error)?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'unknown', message: String(t.error) }); }); };
  const live = new Map(), chan = self.BroadcastChannel ? new BroadcastChannel('paper-reader') : null; // koleksiyon -> {docs, fns}
  const dir = p => p.slice(0, p.lastIndexOf('/')), key = p => p.slice(p.lastIndexOf('/') + 1), snap = (p, v) => ({ id: key(p), exists: v !== undefined, data: () => v });
  const tell = L => { const docs = [...L.docs.values()]; for (const f of L.fns) f({ docs, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false } }); };
  const touch = (p, v) => { const L = live.get(dir(p)); if (!L) return; v === undefined ? L.docs.delete(key(p)) : L.docs.set(key(p), snap(p, v)); clearTimeout(L.t); L.t = setTimeout(() => tell(L), 30); };
  if (chan) chan.onmessage = async e => { if (live.has(dir(e.data))) touch(e.data, await run('readonly', s => s.get(e.data))); };
  const db = {
    doc: p => ({
      get: async () => snap(p, await run('readonly', s => s.get(p))),
      set: async v => { await run('readwrite', s => s.put(v, p)); touch(p, v); chan?.postMessage(p); },
      delete: async () => { await run('readwrite', s => s.delete(p)); touch(p); chan?.postMessage(p); },
    }),
    collection: p => ({ onSnapshot: (f, bad) => {
      const L = live.get(p) || { docs: new Map(), fns: new Set() }; live.set(p, L); L.fns.add(f);
      (async () => { const R = IDBKeyRange.bound(p + '/', p + '/\uffff'); let vals; const keys = await run('readonly', s => { const k = s.getAllKeys(R); vals = s.getAll(R); return k; }); keys.forEach((k, i) => L.docs.set(key(k), snap(k, vals.result[i]))); tell(L); })().catch(e => bad?.(e));
      return () => L.fns.delete(f);
    } }),
  };
  const downloads = { save({ filename, data }) {
    const file = new File([data], filename, { type: { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', zip: 'application/zip' }[filename.split('.').pop()] || 'application/octet-stream' });
    const link = () => { const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return { status: 'saved' }; };
    // iPad'de paylaşım penceresi: Dosyalar'a Kaydet, Word, Posta
    if (apple && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).then(() => ({ status: 'saved' }), e => { if (e.name === 'AbortError') throw { code: 'declined' }; return link(); });
    return Promise.resolve().then(link);
  } };
  self.claude = { use: async n => ({ db: self.indexedDB ? db : null, user: { id: async () => 'me' }, downloads })[n] || null };

  // ---------- kurulum, çevrimdışı kopya, güncelleme
  const bar = (text, act, go, shut) => { document.querySelector('#say')?.remove(); const b = document.createElement('div'); b.id = 'say'; b.setAttribute('role', 'status'); const t = document.createElement('p'); t.textContent = text; b.append(t); const btn = (n, f) => { const x = document.createElement('button'); x.textContent = n; x.onclick = () => { b.remove(); f?.(); }; b.append(x); }; if (act) btn(act, go); btn('Close', shut); document.body.append(b); };
  addEventListener('load', async () => {
    navigator.storage?.persist?.().catch(() => {});
    if (apple && !home) bar('Install first: tap Share, then Add to Home Screen, and open Paper reader from its icon. Papers you add here in Safari do not move to the installed app.');
    if (!navigator.serviceWorker) return;
    const old = !!navigator.serviceWorker.controller; let going = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (old && going) location.reload(); });
    try {
      const r = await navigator.serviceWorker.register('sw.js'), offer = w => bar('A new version of Paper reader is ready.', 'Update now', () => { going = true; w.postMessage('go'); });
      if (r.waiting && old) offer(r.waiting);
      r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && old) offer(w); if (w.state === 'activated' && !old && (home || !apple)) bar('Ready to use without internet.'); }); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) r.update().catch(() => {}); });
    } catch { /* çevrimdışı kopya kurulamadı; uygulama bağlantı varken yine çalışır */ }
  });
})();
