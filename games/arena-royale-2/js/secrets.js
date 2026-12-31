/* Arena Royale 2 — easter eggs and persistent trophies */

export const SECRETS = [
  { id: 'konami', icon: '👑', key: 'secretKonami', hintKey: 'hintKonami', skin: null },
  { id: 'gg', icon: '🎉', key: 'secretGG', hintKey: 'hintGG', skin: null },
  { id: 'chaos', icon: '🌈', key: 'secretChaos', hintKey: 'hintChaos', skin: null },
  { id: 'duck', icon: '🦆', key: 'secretDuck', hintKey: 'hintDuck', skin: 'gold' },
  { id: 'monolith', icon: '🗿', key: 'secretMonolith', hintKey: 'hintMonolith', skin: null },
  { id: 'captain', icon: '🎩', key: 'secretCaptain', hintKey: 'hintCaptain', skin: null }
];
export const SECRET_BY_ID = Object.fromEntries(SECRETS.map(s => [s.id, s]));

export function createProfileDefaults() {
  return { secrets: [], skins: ['standard'] };
}

export function sanitizeSecrets(raw) {
  if (!Array.isArray(raw)) return [];
  const valid = new Set(SECRETS.map(s => s.id));
  return [...new Set(raw.filter(id => valid.has(id)))];
}

export function sanitizeSkins(raw) {
  const valid = new Set(['standard', 'crimson', 'shadow', 'gold']);
  const list = Array.isArray(raw) ? raw.filter(id => valid.has(id)) : [];
  if (!list.includes('standard')) list.unshift('standard');
  return [...new Set(list)];
}

export function discoverSecret(profile, id) {
  const secret = SECRET_BY_ID[id];
  if (!secret || !profile) return { newly: false, secret };
  if (!Array.isArray(profile.secrets)) profile.secrets = [];
  if (!Array.isArray(profile.skins)) profile.skins = ['standard'];
  const newly = !profile.secrets.includes(id);
  if (newly) profile.secrets.push(id);
  if (secret.skin && !profile.skins.includes(secret.skin)) profile.skins.push(secret.skin);
  return { newly, secret };
}

export function secretsFound(profile) {
  return SECRETS.filter(s => profile && Array.isArray(profile.secrets) && profile.secrets.includes(s.id));
}

export function secretCount(profile) {
  return secretsFound(profile).length;
}
