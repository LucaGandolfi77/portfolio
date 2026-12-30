/* I DUE LUMI — Sistema dialoghi (testi localizzati via i18n) */
const DLG = {
  nonna: [
    { lines: ['dlg_nonna_1a', 'dlg_nonna_1b'], item: 'miele' },
    { lines: ['dlg_nonna_2a', 'dlg_nonna_2b'] }
  ],
  bambina: [
    { lines: ['dlg_bambina_1a', 'dlg_bambina_1b', 'dlg_bambina_1c'] },
    { lines: ['dlg_bambina_2'], item: 'miele' }
  ],
  custode: [
    { lines: ['dlg_custode_1'], battle: true },
    { lines: ['dlg_custode_2a', 'dlg_custode_2b'], item: 'runa' }
  ],
  custodeeco: [
    { lines: ['dlg_custodeeco_1', 'dlg_custodeeco_2', 'dlg_custodeeco_3'] }
  ],
  signora: [
    { lines: ['dlg_signora_1', 'dlg_signora_2'], item: 'oscurum' }
  ],
  focascena: [
    { lines: ['dlg_focascena_1', 'dlg_focascena_2'], item: 'miele' }
  ],
  contadina: [
    { lines: ['dlg_contadina_1', 'dlg_contadina_2'], item: 'miele' }
  ],
  falco: [
    { lines: ['dlg_falco_1', 'dlg_falco_2'], item: 'runa' }
  ]
};

function dialogEntry(npcId){
  const entries = DLG[npcId];
  if (!entries || !entries.length) return null;
  const idx = STATE.flags['dlg_' + npcId] || 0;
  return { entries: entries, idx: idx, entry: entries[Math.min(idx, entries.length - 1)] };
}

function interactNPC(npc){
  const info = dialogEntry(npc.id);
  if (!info) return;
  const dlg = info.entry;
  const lines = dlg.lines.map(k => t(k));
  showText(npc.id, lines, () => {
    let picked = null;
    if (dlg.item && !STATE.flags['item_' + npc.id]){
      STATE.inventory.push(dlg.item);
      STATE.flags['item_' + npc.id] = true;
      STATE.flags.justPicked = true;
      picked = dlg.item;
      if (typeof sfx === 'function') sfx('item');
      if (typeof toast === 'function') toast(t('itemObtained') + ' ' + itemName(dlg.item));
      setTimeout(() => { STATE.flags.justPicked = false; }, 1600);
      if (typeof markDirty === 'function') markDirty();
    }
    if (dlg.battle && !STATE.flags['boss_' + npc.id]){
      startBattle(npc.id === 'custode' ? 'custode' : 'ombra', () => {
        STATE.flags['boss_' + npc.id] = true;
        const next = info.entries[Math.min(info.idx + 1, info.entries.length - 1)];
        showText(npc.id, next.lines.map(k => t(k)), () => {
          if (next.item && !STATE.flags['item_' + npc.id]){
            STATE.inventory.push(next.item);
            STATE.flags['item_' + npc.id] = true;
            STATE.flags.justPicked = true;
            if (typeof sfx === 'function') sfx('item');
            if (typeof toast === 'function') toast(t('itemObtained') + ' ' + itemName(next.item));
            setTimeout(() => { STATE.flags.justPicked = false; }, 1600);
          }
          STATE.flags['dlg_' + npc.id] = Math.min(info.idx + 2, info.entries.length - 1);
          if (typeof markDirty === 'function') markDirty();
          if (typeof syncHud === 'function') syncHud();
        });
      });
      return;
    }
    STATE.flags['dlg_' + npc.id] = Math.min(info.idx + 1, info.entries.length - 1);
    if (typeof markDirty === 'function') markDirty();
    if (picked === null) STATE.flags.justPicked = false;
    if (typeof syncHud === 'function') syncHud();
  });
}
