// Where recordings of your voice are kept: on this device, and nowhere else.
const memory = new Map(); let opening = null;
function db() {
  if (!opening) opening = new Promise(done => {
    try {
      const r = indexedDB.open('musicmaker', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('clips', { keyPath: 'id' });
      r.onsuccess = () => done(r.result); r.onerror = r.onblocked = () => done(null);
    } catch { done(null); }
  });
  return opening;
}
async function run(mode, job) {
  const d = await db(); if (!d) return null;
  return new Promise(done => {
    try { const t = d.transaction('clips', mode), r = job(t.objectStore('clips')); t.oncomplete = () => done(r ? r.result ?? true : true); t.onerror = t.onabort = () => done(null); } catch { done(null); }
  });
}
export const clips = {
  // Resolves to false if it could only be remembered until the app closes.
  async put(id, pcm) { memory.set(id, pcm); if (memory.size > 12) memory.delete(memory.keys().next().value); const ok = await run('readwrite', s => s.put({ id, pcm: pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength), at: Date.now() })); if (!ok) memory.set(id, pcm); return !!ok; },
  async get(id) { if (memory.has(id)) return memory.get(id); const r = await run('readonly', s => s.get(id)); if (!r || !r.pcm) return null; const pcm = new Int16Array(r.pcm); memory.set(id, pcm); if (memory.size > 12) memory.delete(memory.keys().next().value); return pcm; },
  // Lets go of recordings no song uses any more. Leaves a day's grace, so undo still works.
  async sweep(used) { const all = await run('readonly', s => s.getAllKeys()); if (!Array.isArray(all)) return; for (const id of all) if (!used.has(id)) { const r = await run('readonly', s => s.get(id)); if (r && Date.now() - r.at > 864e5) await run('readwrite', s => s.delete(id)); } },
};
