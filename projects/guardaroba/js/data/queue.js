/*
 * The import queue. Two passes: `intake` (read, check for duplicates, keep a reduced copy) and `cut` (slow).
 * After intake the original file is no longer needed, so closing the app loses nothing that was already read.
 * State lives in the store: {id, name, order, state, hash, look, error}. States: waiting → ready → done | error | twin.
 */
export class ImportQueue {
  /** io: {save(rec), remove(id), intake(file, rec), cut(rec), known(): Promise<{hash, look}[]>, now()}; onChange(state) */
  constructor(io, onChange = () => {}) { this.io = io; this.onChange = onChange; this.recs = []; this.files = new Map(); this.paused = false; this.running = false; this.current = null; }

  restore(recs) { this.recs = recs.filter((r) => r.state !== 'waiting' && r.state !== 'done').sort((a, b) => a.order - b.order); this.tell(); return recs.filter((r) => r.state === 'waiting'); }
  get stats() { const n = (s) => this.recs.filter((r) => r.state === s).length, done = n('done'), error = n('error'), twin = n('twin'), total = this.recs.length; return { total, waiting: n('waiting'), ready: n('ready'), done, error, twin, left: n('waiting') + n('ready'), at: total - n('waiting') - n('ready'), running: this.running, paused: this.paused, current: this.current }; }
  tell() { this.onChange(this.stats, this.recs); }

  async add(files) {
    if (!this.stats.left && !this.running) this.recs = this.recs.filter((r) => r.state === 'error' || r.state === 'twin'); // a new batch starts counting afresh
    const base = this.recs.reduce((m, r) => Math.max(m, r.order), 0) + 1;
    files.forEach((f, i) => { const r = { id: this.io.id(), name: f.webkitRelativePath || f.path || f.name || `foto-${i + 1}`, order: base + i, state: 'waiting', tries: 0 }; this.files.set(r.id, f); this.recs.push(r); }); this.tell(); return this.run();
  }
  pause() { this.paused = true; this.tell(); }
  resume() { this.paused = false; this.tell(); return this.run(); }
  async retry(id, force = false) { const r = this.recs.find((x) => x.id === id); if (!r) return; r.error = null; r.force = force; r.state = r.kept ? 'ready' : 'waiting'; if (!r.kept && !this.files.has(id)) { r.state = 'error'; r.error = 'gone'; } this.tell(); return this.run(); }
  async drop(id) { this.recs = this.recs.filter((r) => r.id !== id); this.files.delete(id); await this.io.remove(id); this.tell(); }
  async dropAll() { for (const r of [...this.recs]) if (r !== this.active && r.state !== 'done') await this.drop(r.id); }

  async run() {
    if (this.running) return this.loop; this.running = true;
    this.loop = (async () => {
      try {
        for (;;) {
          if (this.paused) break; const r = this.recs.find((x) => x.state === 'waiting') || this.recs.find((x) => x.state === 'ready'); if (!r) break;
          this.active = r; this.current = r.name; this.tell(); await this.step(r);
        }
      } finally { this.running = false; this.active = null; this.current = null; this.tell(); }
    })(); return this.loop;
  }
  async step(r) {
    try {
      if (r.state === 'waiting') {
        const got = await this.io.intake(this.files.get(r.id), r); Object.assign(r, got); r.kept = true; this.files.delete(r.id);
        const others = [...(await this.io.known()), ...this.recs.filter((x) => x !== r && x.state !== 'error' && x.hash)]; if (!r.force && others.some((o) => o.hash === r.hash || (o.look && r.look && near(o.look, r.look)))) r.state = 'twin'; else r.state = 'ready';
        await this.io.save(r);
      } else { await this.io.cut(r); r.state = 'done'; await this.io.remove(r.id); }
    } catch (e) {
      if (e?.message === 'stopped') { this.paused = true; return; }
      if (e?.name === 'QuotaExceededError') { this.paused = true; this.full = true; r.error = 'full'; r.state = r.kept ? 'ready' : 'waiting'; return; }
      r.tries++; r.error = e?.message || 'unknown'; r.state = r.tries < 2 && r.kept && /worker|out of memory|allocation/i.test(r.error) ? 'ready' : 'error'; if (r.kept) await this.io.save(r).catch(() => {}); else this.files.delete(r.id);
    }
    this.tell();
  }
}

/** 64-bit difference hash as 16 hex digits, from a 9×8 grey picture. */
export function dhash(grey) { let out = ''; for (let y = 0; y < 8; y++) { let b = 0; for (let x = 0; x < 8; x++) b = (b << 1) | (grey[y * 9 + x] > grey[y * 9 + x + 1] ? 1 : 0); out += b.toString(16).padStart(2, '0'); } return out; }
/** Same picture saved twice: hash almost equal and the mean colours too. `look` = dhash + '-' + rrggbb. */
export function near(a, b) { const [h1, c1] = a.split('-'), [h2, c2] = b.split('-'); let d = 0; for (let i = 0; i < 16; i++) { let x = parseInt(h1[i], 16) ^ parseInt(h2[i], 16); while (x) { d += x & 1; x >>= 1; } } if (d > 2) return false; const v = (c, i) => parseInt(c.slice(i, i + 2), 16); return [0, 2, 4].every((i) => Math.abs(v(c1, i) - v(c2, i)) < 5); }
