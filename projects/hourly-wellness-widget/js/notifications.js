/* Hourly Wellness — notifications, scheduled on clock-aligned slots. */

import { nextReminder } from './wellness-core.js';
import { t } from './i18n.js';

export function notificationSupport() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function currentPermission() {
  if (!notificationSupport()) return 'unsupported';
  try { return Notification.permission; } catch (e) { return 'unsupported'; }
}

async function registration() {
  if (typeof navigator === 'undefined' || !navigator.serviceWorker) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    return reg || null;
  } catch (e) { return null; }
}

async function show(title, options) {
  const opts = {
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: 'hourly-wellness',
    ...options
  };
  try {
    const reg = await registration();
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(title, opts);
      return true;
    }
  } catch (e) {
    /* fall through to the window Notification */
  }
  try {
    if (notificationSupport()) {
      new Notification(title, opts);
      return true;
    }
  } catch (e) {
    /* ignore */
  }
  return false;
}

export function createNotifier({ getFrequency, onStatus } = {}) {
  let timer = 0;
  let token = 0;
  const frequency = () => (typeof getFrequency === 'function' ? getFrequency() : '1h');
  const emit = () => { if (typeof onStatus === 'function') onStatus(currentPermission()); };

  function clear() {
    token += 1;
    if (timer) { clearTimeout(timer); timer = 0; }
  }

  async function trySystemTrigger(next) {
    if (typeof window === 'undefined' || typeof window.TimestampTrigger !== 'function') return false;
    try {
      const reg = await registration();
      if (!reg || typeof reg.showNotification !== 'function') return false;
      await reg.showNotification(t('notifyTitle'), {
        body: t('notifyBody'),
        icon: './icons/icon-192.png',
        badge: './icons/icon-192.png',
        tag: 'hourly-wellness',
        showTrigger: new window.TimestampTrigger(next.getTime())
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  async function schedule() {
    clear();
    const myToken = token;
    if (currentPermission() !== 'granted') { emit(); return; }
    const now = new Date();
    const next = nextReminder(now, frequency());
    if (!next) { emit(); return; }
    const delay = Math.max(1000, next.getTime() - now.getTime());
    const system = await trySystemTrigger(next);
    if (myToken !== token) return;
    if (!system) {
      timer = setTimeout(() => {
        timer = 0;
        show(t('notifyTitle'), { body: t('notifyBody'), data: { url: './' } });
        schedule();
      }, delay);
    }
    emit();
  }

  async function requestPermission() {
    if (!notificationSupport()) { emit(); return 'unsupported'; }
    let result = 'denied';
    try { result = await Notification.requestPermission(); } catch (e) { result = 'denied'; }
    if (result === 'granted') schedule();
    else clear();
    emit();
    return result;
  }

  async function sendTest() {
    if (currentPermission() !== 'granted') return false;
    return show(t('notifyTestTitle'), { body: t('notifyTestBody'), tag: 'hourly-wellness-test' });
  }

  function init() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) schedule();
      });
    }
    if (currentPermission() === 'granted') schedule();
    else emit();
  }

  return {
    init,
    refresh: schedule,
    requestPermission,
    sendTest,
    status: currentPermission,
    stop: clear
  };
}
