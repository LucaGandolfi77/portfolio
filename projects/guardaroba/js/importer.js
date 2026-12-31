/* Joins the queue, the photo pipeline and the store. */
import * as db from './data/store.js';
import { ImportQueue } from './data/queue.js';
import { uid } from './data/model.js';
import * as cut from './cut/client.js';
import { DOWNLOAD, modelsCached } from './cut/models.js';
import { intake, process } from './photo.js';
import { S, emit, item, pic, savePics, today, unsure } from './state.js';

const mem = new Map(); let awake = null;
export const progress = { model: null, ms: 0, n: 0, lost: 0, resumed: 0 };
const store = {
  save: async ({ photo, ...r }) => { if (photo) mem.set(r.id, photo); if (!S.broken) await db.put('queue', { ...r, bytes: photo ? await photo.arrayBuffer() : r.bytes }); }, remove: async (id) => { mem.delete(id); if (!S.broken) await db.del('queue', id); },
  photo: async (id) => { if (mem.has(id)) return mem.get(id); const r = S.broken ? null : await db.get('queue', id); if (!r?.bytes) throw new Error('gone'); return new Blob([r.bytes], { type: 'image/jpeg' }); },
};
async function lock(on) { try { if (on && !awake) { awake = await navigator.wakeLock?.request('screen'); awake?.addEventListener('release', () => { awake = null; }); } else if (!on) { await awake?.release(); awake = null; } } catch { awake = null; } }

export const queue = new ImportQueue({
  id: uid, known: async () => S.items.filter((i) => i.hash).map((i) => ({ hash: i.hash, look: i.look })), remove: store.remove,
  async save(r) { await store.save(r); delete r.photo; delete r.bytes; },
  intake: (file) => intake(file),
  async cut(r) {
    const photo = await store.photo(r.id), t0 = performance.now();
    try { await cut.prepare((p, had) => { if (!had) { progress.model = p; emit('queue'); } }); } catch (e) { throw new Error(/model|fetch|load|network/i.test(e.message) ? 'net' : e.message); } progress.model = null;
    const { pics, size, guess: g, sure, ms } = await process(photo, r.id, r.name), name = '';
    const i = { id: r.id, name, cat: g.cat, sub: /lana|maglion|sweater|jumper|knit/i.test(r.name) && g.cat === 'top' ? 'knit' : '', colours: g.colours, seasons: g.seasons, occasions: [], cutSure: +sure.toFixed(2), catSure: g.sure, also: g.also, ok: false, added: today(), at: Date.now(), hash: r.hash, look: r.look, ...size, rev: 0 };
    await savePics(i, { ...pics, photo }); progress.ms += performance.now() - t0; progress.n++; progress.last = ms;
  },
}, (st) => { emit('queue'); lock(st.running && !st.paused); });

export async function add(files) { files = [...files].filter((f) => f && !/^\.|Thumbs\.db|desktop\.ini/i.test(f.name)); files.sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, { numeric: true })); if (!files.length) return; db.keep(); await queue.add(files); }
/** Work left from last time waits for a tap: nobody wants the phone to heat up by itself. */
export async function restore() { if (S.broken) return; const recs = await db.all('queue').catch(() => []); if (!recs.length) return; const have = new Set(S.items.map((i) => i.id)); for (const r of recs) if (have.has(r.id)) { await store.remove(r.id); r.state = 'done'; } queue.paused = true; queue.restore(recs.map(({ bytes, ...r }) => ({ ...r, kept: !!bytes }))); progress.resumed = queue.stats.left; if (!progress.resumed) queue.paused = false; emit('queue'); }
export const eta = () => (progress.n ? Math.ceil(((progress.ms / progress.n) * queue.stats.left) / 60000) : null);
export const toCheck = () => S.items.filter(unsure);
export { DOWNLOAD, modelsCached, item, pic };

/** Folders dropped on a desktop browser, subfolders included. */
export async function dropped(dt) {
  const out = [], roots = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean); if (!roots.length) return [...dt.files];
  const walk = async (e, path) => { if (e.isFile) { const f = await new Promise((ok) => e.file(ok, () => ok(null))); if (f) { if (path) f.path = path + f.name; out.push(f); } } else { const r = e.createReader(); for (;;) { const l = await new Promise((ok) => r.readEntries(ok, () => ok([]))); if (!l.length) break; for (const x of l) await walk(x, `${path}${e.name}/`); } } };
  for (const e of roots) await walk(e, ''); return out.filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|avif|hei[cf])$/i.test(f.name));
}
export const isPhoto = (f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|avif|hei[cf])$/i.test(f.name);
