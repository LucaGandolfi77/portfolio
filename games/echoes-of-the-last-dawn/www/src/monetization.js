/* ═══════════════ FULL FREE ACCESS ═══════════════ */
/* All 5 zones, 5 bosses, 8 NPCs, Memory Shards, and all endings are 100% unlocked. */

export function isFullGame() { return true; }
export function isNoAds() { return true; }
export function unlockFullGame() {}
export function unlockNoAds() {}
export function restorePurchases() { return { fullGame: true, noAds: true }; }
export function isZoneUnlocked() { return true; }
export function canAccessFeature() { return true; }
export function showPurchaseOverlay() { return Promise.resolve(true); }
