/* Developer helpers, loaded only with ?dev in the URL (not part of the offline precache). */
const w = (ms) => new Promise((r) => setTimeout(r, ms));
export function install() {
  const click = (sel) => { const e = document.querySelector(sel); if (e) { e.click(); return true; } return false; };
  const byText = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent));
  window.dev = {
    w, byText,
    async autoplay(until = '.mapwrap', maxMs = 60000) {
      const t0 = Date.now();
      while (Date.now() - t0 < maxMs) {
        if (typeof until === 'function' ? until() : document.querySelector(until)) return 'ok';
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        const c = document.querySelector('.choices .btn'), q = document.querySelector('.say');
        if (c) c.click(); else if (q) q.click(); else { const b = document.querySelector('.center .btn.alt, .center .btn'); if (b && !document.querySelector('.sheet')) b.click(); }
        await w(120);
      }
      return 'timeout';
    },
    async newGame(name = 'Sam') { localStorage.clear(); byText(/new game/i)?.click(); await w(800); document.querySelector('.field').value = name; byText(/start/i).click(); await w(1000); return this.autoplay(); },
    click, state: () => window.AfterBell.state,
  };
}
