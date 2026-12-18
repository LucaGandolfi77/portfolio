// One round at a time. Never persist the intent to start another round.
export function bindAuto(spin, canSpin) {
  const button = document.getElementById('auto-spin');
  let session = null;
  let timer;
  function refresh() {
    const running = session !== null;
    button.disabled = !running && !canSpin();
    button.setAttribute('aria-pressed', String(running));
    button.textContent = running ? '■ Stop' : '↻ Auto';
    button.title = document.documentElement.lang === 'en'
      ? (running ? 'Stop after this spin' : 'Start automatic spins')
      : (running ? 'Ferma dopo questo giro' : 'Avvia i giri automatici');
    button.setAttribute('aria-label',button.title);
  }
  function stop() {
    clearTimeout(timer);
    session = null;
    refresh();
  }
  const blocked = () => document.hidden || document.querySelector('dialog[open]') || !canSpin();
  async function next(token) {
    if (session !== token) return;
    if (blocked()) return stop();
    try {
      await spin();
    } catch (error) {
      stop();
      throw error;
    }
    if (session !== token) return;
    if (blocked()) return stop();
    timer = setTimeout(() => next(token), 850);
  }
  button.addEventListener('click', () => {
    if (session) return stop();
    if (blocked()) return;
    session = {};
    refresh();
    next(session);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide',stop);
  window.addEventListener('popstate',stop);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') stop(); });
  document.addEventListener('click', e => {
    if (session && e.target.closest('#spin,#help,#rules-open,.bet button,.bet-control button,[data-gear]')) stop();
  },true);
  refresh();
  return refresh;
}
