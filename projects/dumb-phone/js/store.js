/** store.js — phone data, seeding, battery and small formatting helpers (pure). */

export const STORAGE_KEY = 'pf.dumbphone.v1';

export const THEMES = [
  { id: 'green', name: 'LCD Green' },
  { id: 'amber', name: 'Amber' },
  { id: 'ice', name: 'Ice Blue' }
];

export const RINGTONES = [
  { id: 'chime', name: 'Chime', notes: [660, 784, 988, 784] },
  { id: 'pulse', name: 'Pulse', notes: [440, 0, 440, 0, 660, 0, 880] },
  { id: 'arcade', name: 'Arcade', notes: [523, 659, 784, 1047, 784, 659] }
];

function id(prefix) {
  return prefix + '-' + Math.random().toString(36).slice(2, 9);
}

export function seedPhone(now = Date.now()) {
  const contacts = [
    { id: 'mum', name: 'Mum', number: '+39 333 123 4567', reply: 'OK love <3' },
    { id: 'alex', name: 'Alex', number: '+39 340 555 0199', reply: 'See you at 8' },
    { id: 'bar', name: 'Bar Sport', number: '+39 0524 123 456', reply: 'Table is ready!' },
    { id: 'work', name: 'Work', number: '+39 02 555 0100', reply: 'Got it, thanks.' },
    { id: 'pizza', name: 'Pizza House', number: '+39 0524 987 654', reply: 'Order confirmed' }
  ];
  const threads = [
    {
      id: 'mum',
      contactId: 'mum',
      messages: [
        { from: 'them', text: 'Are you home for dinner?', at: now - 3600000 },
        { from: 'me', text: 'Yes, around 8', at: now - 3300000 },
        { from: 'them', text: 'Bring bread please', at: now - 3000000 }
      ]
    },
    {
      id: 'bar',
      contactId: 'bar',
      messages: [
        { from: 'them', text: 'Your table is ready at 20:30', at: now - 7200000 }
      ]
    },
    {
      id: 'work',
      contactId: 'work',
      messages: [
        { from: 'them', text: 'Standup moved to 10:15', at: now - 86400000 }
      ]
    }
  ];
  const calls = [
    { id: id('call'), contactId: 'mum', type: 'incoming', at: now - 2400000 },
    { id: id('call'), contactId: 'alex', type: 'outgoing', at: now - 7200000 },
    { id: id('call'), contactId: 'pizza', type: 'missed', at: now - 86400000 }
  ];
  return {
    battery: 84,
    lastBatteryAt: now,
    theme: 'green',
    keySounds: true,
    vibration: true,
    batteryDrain: true,
    pinEnabled: false,
    ringtone: 0,
    snakeBest: 0,
    alarm: { enabled: false, time: '07:30' },
    contacts,
    threads,
    calls
  };
}

export function normalizePhone(raw, now = Date.now()) {
  const seed = seedPhone(now);
  if (!raw || typeof raw !== 'object') return seed;
  const phone = {
    ...seed,
    ...raw,
    alarm: { ...seed.alarm, ...(raw.alarm || {}) },
    contacts: Array.isArray(raw.contacts) && raw.contacts.length ? raw.contacts : seed.contacts,
    threads: Array.isArray(raw.threads) ? raw.threads : seed.threads,
    calls: Array.isArray(raw.calls) ? raw.calls : seed.calls
  };
  phone.battery = Math.max(0, Math.min(100, Number(phone.battery)));
  if (!Number.isFinite(phone.battery)) phone.battery = 84;
  phone.lastBatteryAt = Number(phone.lastBatteryAt) || now;
  phone.ringtone = Math.max(0, Math.min(RINGTONES.length - 1, Number(phone.ringtone) || 0));
  phone.theme = THEMES.some((theme) => theme.id === phone.theme) ? phone.theme : 'green';
  phone.snakeBest = Math.max(0, Number(phone.snakeBest) || 0);
  return phone;
}

/** Drain roughly 1% every two minutes, capped per session. */
export function drainBattery(phone, now = Date.now()) {
  if (!phone || phone.batteryDrain === false) {
    if (phone) phone.lastBatteryAt = now;
    return phone;
  }
  const elapsed = Math.max(0, now - (Number(phone.lastBatteryAt) || now));
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 2) return phone;
  const drop = Math.min(12, Math.floor(minutes / 2));
  if (drop > 0) phone.battery = Math.max(0, phone.battery - drop);
  phone.lastBatteryAt = now;
  return phone;
}

export function contactById(phone, contactId) {
  return (phone.contacts || []).find((contact) => contact.id === contactId) || null;
}

export function threadById(phone, threadId) {
  return (phone.threads || []).find((thread) => thread.id === threadId) || null;
}

export function threadForContact(phone, contactId) {
  return (phone.threads || []).find((thread) => thread.contactId === contactId) || null;
}

export function addMessage(phone, contactId, from, text, now = Date.now()) {
  let thread = threadForContact(phone, contactId);
  if (!thread) {
    thread = { id: contactId, contactId, messages: [] };
    phone.threads.unshift(thread);
  }
  thread.messages.push({ from, text: String(text), at: now });
  return thread;
}

export function addCall(phone, contactId, type, now = Date.now()) {
  const call = { id: id('call'), contactId, type, at: now };
  phone.calls.unshift(call);
  phone.calls = phone.calls.slice(0, 30);
  return call;
}

export function formatClock(ts = Date.now()) {
  const date = new Date(ts);
  return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
}

export function formatDate(ts = Date.now()) {
  return new Date(ts).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
}

export function formatWhen(ts = Date.now(), now = Date.now()) {
  const diff = Math.max(0, now - ts);
  if (diff < 60000) return 'now';
  if (diff < 3600000) return Math.floor(diff / 60000) + 'm';
  if (diff < 86400000) return Math.floor(diff / 3600000) + 'h';
  return Math.floor(diff / 86400000) + 'd';
}
