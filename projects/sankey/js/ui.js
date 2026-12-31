/* Sankey Studio — toast and accessible modal */

const $ = (id) => document.getElementById(id);

let toastTimer = 0;
let lastFocus = null;
let modalKeyHandler = null;

export function toast(message, ms = 2400) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), ms);
}

function focusable(container) {
  return Array.from(container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
    .filter((el) => !el.disabled && !el.hidden && el.getClientRects().length > 0);
}

export function closeModal(restore = true) {
  const modal = $('modal');
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  document.documentElement.classList.remove('sk-modal-open');
  if (modalKeyHandler) {
    document.removeEventListener('keydown', modalKeyHandler);
    modalKeyHandler = null;
  }
  if (restore && lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  lastFocus = null;
}

export function openModal({ title, body, actions = [] }) {
  const modal = $('modal');
  const box = modal && modal.querySelector('.sk-modal-box');
  const titleEl = $('modalTitle');
  const bodyEl = $('modalBody');
  const actionsEl = $('modalActions');
  if (!modal || !box || !titleEl || !bodyEl || !actionsEl) return;

  lastFocus = document.activeElement;
  titleEl.textContent = title || '';
  bodyEl.innerHTML = body || '';
  actionsEl.innerHTML = '';

  let settled = false;
  const finish = (fn, restore = true) => {
    if (settled) return;
    settled = true;
    closeModal(restore);
    if (typeof fn === 'function') fn();
  };

  actions.forEach((action, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sk-btn ' + (action.primary ? 'sk-btn--primary' : 'sk-btn--ghost');
    button.textContent = action.label;
    button.addEventListener('click', () => finish(action.fn));
    actionsEl.appendChild(button);
    if (index === 0) setTimeout(() => button.focus(), 0);
  });

  modal.classList.remove('hidden');
  document.documentElement.classList.add('sk-modal-open');
  if (!actions.length) box.focus();

  modal.onclick = (event) => {
    if (event.target === modal) finish(null);
  };

  modalKeyHandler = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      finish(null);
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusable(box);
    if (!items.length) {
      event.preventDefault();
      box.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };
  document.addEventListener('keydown', modalKeyHandler);
}

export const ui = { toast, openModal, closeModal };
