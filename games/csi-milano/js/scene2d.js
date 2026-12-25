/* 2D plan view: the fallback when WebGL is missing, and a quality option for very old phones.
   Same interface as scene3d.js. */
const BG = {
  fog:  'radial-gradient(120% 80% at 50% 10%, #8fa0a6 0%, #4f5f66 55%, #2a3438 100%)',
  rain: 'linear-gradient(180deg, #1d2633 0%, #2b3a4d 60%, #121820 100%)',
  sun:  'linear-gradient(180deg, #f3d9a6 0%, #d7a86e 55%, #6b4a2e 100%)',
  snow: 'linear-gradient(180deg, #2b3550 0%, #59627d 60%, #c9cfdc 100%)'
};

export function createScene2D(container) {
  const root = document.createElement('div'); root.className = 'plan2d';
  container.append(root);
  let pick = () => {}, c = null;
  const icons = { case: '🎻', door: '🚪', shoe: '👣', book: '📒', lamp: '💡', glove: '🧤', cup: '☕', window: '🪟', glass: '🍷', cam: '📹', rail: '🪜', phone: '📱', bottle: '🧪', paper: '📄', key: '🔑', box: '📦', coat: '🧥', badge: '🪪', pen: '🖊️', flask: '⚗️', snow: '❄️', plant: '🪴', drawer: '🗄️' };
  return {
    kind: '2d',
    async load(cs) {
      c = cs; root.innerHTML = ''; root.style.background = BG[cs.weather] || BG.fog;
      const plan = document.createElement('div'); plan.className = 'plan2d-room'; root.append(plan);
      const label = document.createElement('div'); label.className = 'plan2d-label'; root.append(label);
      for (const it of cs.items) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'poi2d'; b.dataset.id = it.id;
        b.style.left = `${it.fallback[0] * 100}%`; b.style.top = `${it.fallback[1] * 100}%`;
        b.innerHTML = `<span aria-hidden="true">${icons[it.icon] || '•'}</span>`;
        b.addEventListener('click', () => pick(it.id));
        plan.append(b);
      }
    },
    setLabels(fn) { root.querySelectorAll('.poi2d').forEach((b) => { const t = fn(b.dataset.id); b.setAttribute('aria-label', t); b.title = t; }); },
    setItemState(id, st) { const b = root.querySelector(`.poi2d[data-id="${id}"]`); if (b) { b.classList.toggle('done', st.done); b.classList.toggle('hl', !!st.highlight); } },
    onPick(fn) { pick = fn; },
    focusItem() {}, focusPerson() {}, gesture() {}, overview() {}, setPeopleVisible() {},
    setQuality() {}, setReducedMotion() {}, resize() {}, dispose() { root.remove(); }
  };
}
