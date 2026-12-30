/* WebLinux — kernel / boot profiles and pure preference logic */

export const APP_ID = 'web-linux';
export const PREFS_KEY = 'pf.weblinux.prefs';
export const IMAGE_CACHE = 'web-linux-images-v1';
export const NETWORK_RELAY_URL = 'wss://relay.widgetry.org/';
export const MAX_CUSTOM_BYTES = 512 * 1024 * 1024;

export const BOOT_DEVICES = Object.freeze(['cdrom', 'hda', 'fda', 'bzimage']);
export const DISPLAY_MODES = Object.freeze(['serial', 'vga']);

export const PROFILES = Object.freeze([
  {
    id: 'dev',
    name: 'Linux 6.8',
    family: 'Buildroot Linux',
    icon: 'cpu',
    accent: '#6ee7ff',
    badge: 'badgeRecommended',
    bootDevice: 'bzimage',
    display: 'serial',
    filesystem: true,
    cmdline: 'tsc=reliable mitigations=off random.trust_cpu=on',
    network: true,
    image: {
      kind: 'bundled',
      file: 'images/buildroot6.bin',
      bytes: 10068480,
      sha256: '507a759c70ab7a490a233be454d0b5b88bc667956a410b531cb4edc091e2eb1c'
    },
    memory: { min: 128, default: 256, max: 512, step: 64 },
    descKey: 'profileDevDesc',
    featureKeys: ['profileDevFeat1', 'profileDevFeat2', 'profileDevFeat3', 'profileDevFeat4'],
    commands: ['sh', 'ls', 'cat', 'grep', 'sed', 'awk', 'vi', 'lua 5.4', 'curl', 'wget', 'telnet', 'ping', 'tcpdump', 'socat', 'links', 'joe', 'tree', 'xz']
  },
  {
    id: 'nano',
    name: 'Linux 4',
    family: 'Buildroot Linux',
    icon: 'terminal',
    accent: '#a594ff',
    badge: 'badgeLightweight',
    bootDevice: 'cdrom',
    display: 'serial',
    filesystem: true,
    cmdline: '',
    network: true,
    image: {
      kind: 'bundled',
      file: 'images/linux4.iso',
      bytes: 7731200,
      sha256: 'a8ea434ab3b177c55f01275dcc1d35f52cfbee9bd44a32e74765c975b58bcc73'
    },
    memory: { min: 64, default: 128, max: 256, step: 32 },
    descKey: 'profileNanoDesc',
    featureKeys: ['profileNanoFeat1', 'profileNanoFeat2', 'profileNanoFeat3', 'profileNanoFeat4'],
    commands: ['sh', 'ls', 'cat', 'cp', 'mv', 'grep', 'sed', 'awk', 'vi', 'tar', 'wget', 'ping', 'telnet', 'gzip', 'mount']
  },
  {
    id: 'kolibri',
    name: 'KolibriOS',
    family: 'KolibriOS',
    icon: 'monitor',
    accent: '#62f5b5',
    badge: 'badgeGui',
    bootDevice: 'fda',
    display: 'vga',
    filesystem: false,
    cmdline: '',
    network: false,
    image: {
      kind: 'bundled',
      file: 'images/kolibri.img',
      bytes: 1474560,
      sha256: 'b1b2e83adee123922b948a2f2e12e7f9a997d7df72e3fb18b7e286337192a8dd'
    },
    memory: { min: 32, default: 64, max: 128, step: 32 },
    descKey: 'profileKolibriDesc',
    featureKeys: ['profileKolibriFeat1', 'profileKolibriFeat2', 'profileKolibriFeat3', 'profileKolibriFeat4'],
    commands: ['desktop', 'giochi', 'editor', 'paint', 'browser', 'file manager']
  },
  {
    id: 'freedos',
    name: 'FreeDOS 7.22',
    family: 'FreeDOS',
    icon: 'floppy',
    accent: '#ffd166',
    badge: 'badgeRetro',
    bootDevice: 'fda',
    display: 'vga',
    filesystem: false,
    cmdline: '',
    network: false,
    image: {
      kind: 'bundled',
      file: 'images/freedos722.img',
      bytes: 737280,
      sha256: '6c7b3c62823d538e20797fecae6dc55d2572455791a573a7de2cdba0b583f6be'
    },
    memory: { min: 32, default: 32, max: 64, step: 32 },
    descKey: 'profileFreedosDesc',
    featureKeys: ['profileFreedosFeat1', 'profileFreedosFeat2', 'profileFreedosFeat3', 'profileFreedosFeat4'],
    commands: ['dir', 'cd', 'copy', 'type', 'nasm', 'vim', 'debug', 'invaders', 'snake', 'tetris']
  },
  {
    id: 'custom',
    name: 'Custom',
    nameKey: 'profileCustomName',
    family: 'ISO · IMG · bzImage',
    icon: 'flask',
    accent: '#ff8fc4',
    badge: 'badgeExperimental',
    bootDevice: 'cdrom',
    display: 'serial',
    filesystem: false,
    cmdline: '',
    network: true,
    image: null,
    memory: { min: 64, default: 256, max: 1024, step: 64 },
    descKey: 'profileCustomDesc',
    featureKeys: ['profileCustomFeat1', 'profileCustomFeat2', 'profileCustomFeat3', 'profileCustomFeat4'],
    commands: ['Alpine', 'SliTaz', 'Debian', 'ReactOS', 'Kolibri', 'FreeDOS', 'any x86']
  }
]);

export const PROFILE_IDS = Object.freeze(PROFILES.map((profile) => profile.id));

export function getProfile(id) {
  return PROFILES.find((profile) => profile.id === id) || null;
}

export function clampMemory(profile, value) {
  const limits = profile && profile.memory;
  if (!limits) return 128;
  const num = Number(value);
  if (!Number.isFinite(num)) return limits.default;
  const snapped = Math.round(num / limits.step) * limits.step;
  return Math.max(limits.min, Math.min(limits.max, snapped));
}

export function defaultPrefs() {
  return {
    profileId: 'dev',
    ram: PROFILES[0].memory.default,
    network: false,
    custom: {
      device: 'cdrom',
      display: 'serial',
      cmdline: ''
    }
  };
}

export function normalizePrefs(raw) {
  const fallback = defaultPrefs();
  let data = raw;
  if (typeof raw === 'string') {
    try { data = JSON.parse(raw); } catch (err) { return fallback; }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fallback;
  const profile = getProfile(data.profileId) || PROFILES[0];
  const customRaw = data.custom && typeof data.custom === 'object' ? data.custom : {};
  return {
    profileId: profile.id,
    ram: clampMemory(profile, data.ram == null ? profile.memory.default : data.ram),
    network: Boolean(data.network),
    custom: {
      device: BOOT_DEVICES.includes(customRaw.device) ? customRaw.device : 'cdrom',
      display: DISPLAY_MODES.includes(customRaw.display) ? customRaw.display : 'serial',
      cmdline: typeof customRaw.cmdline === 'string' ? customRaw.cmdline.slice(0, 200) : ''
    }
  };
}

export function v86ImageKey(bootDevice) {
  return BOOT_DEVICES.includes(bootDevice) ? bootDevice : 'cdrom';
}

export function cacheKeyForUrl(url) {
  return `${IMAGE_CACHE}:${url}`;
}

export function validateCustomSource({ url, file, device, display, bytes }) {
  const errors = [];
  const cleanUrl = typeof url === 'string' ? url.trim() : '';
  if (!file && !cleanUrl) errors.push('customMissing');
  if (cleanUrl && file) errors.push('customBoth');
  if (cleanUrl && !/^(https?:\/\/|\/|\.\/)/i.test(cleanUrl)) errors.push('customUrl');
  if (!BOOT_DEVICES.includes(device)) errors.push('customDevice');
  if (!DISPLAY_MODES.includes(display)) errors.push('customDisplay');
  const size = Number.isFinite(bytes) ? bytes : (file && Number.isFinite(file.size) ? file.size : NaN);
  if (Number.isFinite(size) && size > MAX_CUSTOM_BYTES) errors.push('customTooLarge');
  if (Number.isFinite(size) && size > 0 && size < 512) errors.push('customTooSmall');
  return errors;
}

export function formatBytes(bytes, locale = 'it-IT') {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value < 0) return '\u2014';
  if (value < 1024) return `${Math.round(value)} B`;
  const units = ['KB', 'MB', 'GB'];
  let size = value / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const digits = size >= 100 ? 0 : size >= 10 ? 1 : 2;
  try {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(size)} ${units[unit]}`;
  } catch (err) {
    return `${size.toFixed(digits)} ${units[unit]}`;
  }
}

export function validateProfilesList(list = PROFILES) {
  const errors = [];
  const seen = new Set();
  for (const profile of list) {
    if (!profile || !profile.id) { errors.push('missing id'); continue; }
    if (seen.has(profile.id)) errors.push(`duplicate id ${profile.id}`);
    seen.add(profile.id);
    if (!profile.memory || profile.memory.min > profile.memory.default || profile.memory.default > profile.memory.max) {
      errors.push(`invalid memory ${profile.id}`);
    }
    if (!BOOT_DEVICES.includes(profile.bootDevice)) errors.push(`invalid bootDevice ${profile.id}`);
    if (!DISPLAY_MODES.includes(profile.display)) errors.push(`invalid display ${profile.id}`);
    if (profile.image) {
      if (!/^[0-9a-f]{64}$/i.test(profile.image.sha256 || '')) errors.push(`invalid sha256 ${profile.id}`);
      if (!Number.isFinite(profile.image.bytes) || profile.image.bytes <= 0) errors.push(`invalid bytes ${profile.id}`);
    }
  }
  return errors;
}
