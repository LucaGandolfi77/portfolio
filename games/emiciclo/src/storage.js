/* ===== EMICICLO · Persistenza LocalStorage ===== */
const KEY = "emiciclo-save-v1";

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(KEY);
    const base = { soundEnabled: true, bestPassed: 0, totalVotes: 0 };
    return raw ? { ...base, ...JSON.parse(raw) } : base;
  } catch {
    return { soundEnabled: true, bestPassed: 0, totalVotes: 0 };
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch (e) {}
}
