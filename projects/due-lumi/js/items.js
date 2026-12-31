/* I DUE LUMI — Oggetti / inventario */
const ITEMS = {
  luminoso: { effect: 'heal', power: 30 },
  miele: { effect: 'heal', power: 20 },
  runa: { effect: 'noxia', power: 20 },
  oscurum: { effect: 'heal', power: 15 }
};

function itemName(id){
  const key = 'item_' + id;
  const label = typeof t === 'function' ? t(key) : key;
  return label === key ? (ITEMS[id] ? id : String(id)) : label;
}

function itemDesc(id){
  const key = 'item_' + id + '_desc';
  const label = typeof t === 'function' ? t(key) : key;
  return label === key ? '' : label;
}

function useItem(id){
  const item = ITEMS[id];
  if (!item) return false;
  let changed = false;
  if (item.effect === 'heal'){
    const next = Math.min(PLAYER.maxLife, PLAYER.life + item.power);
    changed = next !== PLAYER.life;
    PLAYER.life = next;
  } else if (item.effect === 'noxia'){
    const next = Math.min(PLAYER.maxNoxia, PLAYER.noxia + item.power);
    changed = next !== PLAYER.noxia;
    PLAYER.noxia = next;
  }
  const idx = STATE.inventory.indexOf(id);
  if (idx >= 0) STATE.inventory.splice(idx, 1);
  if (typeof sfx === 'function') sfx('pick');
  if (typeof toast === 'function') toast((typeof t === 'function' ? t('itemUsed') : 'Oggetto usato') + ': ' + itemName(id));
  if (typeof markDirty === 'function') markDirty();
  if (typeof updateMenu === 'function' && typeof menuOpen !== 'undefined' && menuOpen) updateMenu();
  if (typeof syncHud === 'function') syncHud();
  return changed || true;
}
