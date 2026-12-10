/* SAVE — localStorage: autosave, manuale, reset, import/export. */
'use strict';

const save = {
  KEY: 'friends_tycoon_save_v1',
  _sanitize(){
    const known = new Set((typeof CHARACTERS !== 'undefined' ? CHARACTERS : []).map(c => c.id));
    if (Array.isArray(G.friends)) G.friends = G.friends.filter(f => f && f.id && known.has(f.id));
    if (typeof G.hype !== 'number') G.hype = 0;
    if (typeof G.fever !== 'number') G.fever = 0;
    if (typeof G.streak !== 'number') G.streak = 0;
    if (!G.roomTheme) G.roomTheme = 'pastello';
    if (!Array.isArray(G.unlockedThemes)) G.unlockedThemes = ['pastello'];
    if (!Array.isArray(G.sponsors)) G.sponsors = [];
    if (!G.stats) G.stats = { activities:0, festa6:0, mare:0, events:0, moneyEarned:0, invites:0, combos:0, fevers:0, dilemmas:0 };
    if (G.stats.combos == null) G.stats.combos = 0;
    if (G.stats.fevers == null) G.stats.fevers = 0;
    if (G.stats.dilemmas == null) G.stats.dilemmas = 0;
  },
  _snapshot(){
    const s = JSON.parse(JSON.stringify(G));
    delete s.rng;
    delete s.toast;
    return { v: G.version, savedAt: Date.now(), state: s };
  },
  save(){
    try{
      localStorage.setItem(this.KEY, JSON.stringify(this._snapshot()));
      return true;
    }catch(e){ return false; }
  },
  load(){
    try{
      const raw = localStorage.getItem(this.KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !data.state) return null;
      Object.assign(G, data.state);
      G.rng = null;
      G.toast = null;
      G.lastSeen = data.state.lastSeen || Date.now();
      this._sanitize();
      return data;
    }catch(e){ return null; }
  },
  clear(){ try{ localStorage.removeItem(this.KEY); }catch(e){} },
  exportB64(){
    return btoa(unescape(encodeURIComponent(JSON.stringify(this._snapshot()))));
  },
  importB64(b64){
    try{
      const data = JSON.parse(decodeURIComponent(escape(atob(b64))));
      if (!data || !data.state) return false;
      Object.assign(G, data.state);
      G.rng = null; G.toast = null;
      G.lastSeen = data.state.lastSeen || Date.now();
      this._sanitize();
      this.save();
      return true;
    }catch(e){ return false; }
  }
};

function autosave(){ save.save(); }