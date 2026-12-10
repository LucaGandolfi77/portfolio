/* UI — viste DOM, dollhouse 3D interattiva, render Blender, combo, sponsor, dilemmi. */
'use strict';

const UI = {
  view: 'home',
  pick: null,
  _pendingDilemma: null,

  init(){
    document.querySelectorAll('#tabbar .tab').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.click();
        this.switchTab(btn.dataset.view);
      });
    });
    const dateBtn = $id('res-date');
    if (dateBtn) dateBtn.addEventListener('click', () => skipToFreeSlot());
    const muteBtn = $id('btn-mute');
    if (muteBtn) muteBtn.addEventListener('click', () => {
      const m = audio.toggleMute();
      muteBtn.textContent = m ? '🔇' : '🔊';
      this.toast(m ? '🔇 Audio disattivato' : '🔊 Audio attivo');
    });
    const menuBtn = $id('btn-menu');
    if (menuBtn) menuBtn.addEventListener('click', () => this.openMenuModal());
  },

  switchTab(v){
    this.view = v;
    document.querySelectorAll('#tabbar .tab').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    this.renderView();
    $id('view').scrollTop = 0;
  },

  refreshUI(){
    this.renderTopbar();
    this.renderView();
  },

  renderTopbar(){
    $id('res-money').textContent = '💰 €' + fmt(G.money);
    $id('res-happy').textContent = '❤️ ' + fmt(G.happy);
    $id('res-rep').textContent = '⭐ ' + fmt(G.rep);
    $id('res-energy').textContent = '⚡ ' + Math.round(G.friends.reduce((s, f) => s + f.energy, 0) / Math.max(1, G.friends.length)) + '%';
    const d = dayDef(G.dayIndex), sl = slotDef(G.slotIndex);
    $id('res-date').textContent = `${d.emoji} ${d.id.toUpperCase()} · ${sl.emoji}`;
  },

  renderView(){
    const v = $id('view');
    if (this.view === 'home') v.innerHTML = this.homeHTML();
    else if (this.view === 'friends') v.innerHTML = this.friendsHTML();
    else if (this.view === 'cars') v.innerHTML = this.carsHTML();
    else if (this.view === 'events') v.innerHTML = this.eventsHTML();
    else if (this.view === 'shop') v.innerHTML = this.shopHTML();
    else if (this.view === 'cal') v.innerHTML = this.calHTML();
    this.bindView();
    if (this.view === 'home') this.attach3D();
  },

  attach3D(){
    const cv = $id('house3d');
    if (typeof R3D !== 'undefined' && R3D.attach) R3D.attach(cv);
    if (typeof CHARSCENE !== 'undefined'){
      CHARSCENE.sync();
      if (!CHARSCENE.scene && typeof R3D !== 'undefined' && R3D.scene && R3D.scene()) CHARSCENE.init(R3D.scene());
    }
  },

  houseImg(id, cls){
    return `<img class="render-thumb ${cls || ''}" src="assets/renders/house_${esc(id)}.png" alt="${esc(id)}" onerror="this.style.display='none'">`;
  },

  carImg(id, cls){
    return `<img class="render-thumb ${cls || ''}" src="assets/renders/car_${esc(id)}.png" alt="${esc(id)}" onerror="this.style.display='none'">`;
  },

  charAvatar(c){
    return `<div class="char-avatar-3d" style="border-color:${c.color}88;box-shadow:0 0 18px ${c.color}33,inset 0 1px 0 rgba(255,255,255,.3)">
      <img src="assets/renders/char_${esc(c.id)}.png" alt="${esc(c.name)}" onerror="this.outerHTML='<span style=font-size:26px>${c.emoji}</span>'">
    </div>`;
  },

  /* ============ HOME ============ */
  homeHTML(){
    const hDef = currentHouse();
    const hEntry = G.houses[G.mainHouse];
    const cap = hDef ? houseCapacity(hEntry, hDef) : 0;
    const cf = hDef ? houseComfort(hEntry, hDef) : 0;
    const val = hDef ? houseValue(hEntry, hDef) : 0;
    const nextHouse = HOUSES.find(h => !G.houses.some(x => x.id === h.id));
    const av = G.friends.filter(friendAvailable);
    const hypePct = G.fever > 0 ? 100 : (G.hype || 0);
    const isFever = G.fever > 0;

    const houseSwitcher = G.houses.length > 1 ? `<div class="row mt">${G.houses.map((h, idx) => {
      const def = getHouse(h.id);
      return `<button class="chip toggle ${idx === G.mainHouse ? 'good' : ''}" data-switch-house="${idx}">${def ? def.emoji + ' ' + esc(def.name) : h.id}</button>`;
    }).join('')}</div>` : '';

    const cats = ['casa','fuori','viaggio'];
    let acts = '';
    for (const c of cats){
      acts += `<div class="section-title">${c === 'casa' ? '🏠 A casa' : c === 'fuori' ? '🏙️ Fuori' : '🧭 Viaggi'}</div>`;
      for (const a of ACTIVITIES.filter(x => x.category === c)){
        acts += this.activityRow(a);
      }
    }

    const doneMissions = G.missions.length;
    return `
      <div class="card hero3d fade-in">
        <div class="hero3d-stage">
          <canvas id="house3d"></canvas>
          <div id="house3d-overlay"></div>
          <div class="hero-slot-pill">${slotLabel()}</div>
          <div class="hero-tools">
            <button class="hero-tool primary" data-goto-events title="Organizza un'attività">🎉</button>
            <button class="hero-tool" data-cam-in title="Zoom avanti">＋</button>
            <button class="hero-tool" data-cam-out title="Zoom indietro">－</button>
            <button class="hero-tool" data-cam-reset title="Reset camera">🎯</button>
          </div>
          <div class="hero-hint">Trascina per ruotare · Tocca amici e bonus 3D!</div>
        </div>
        <div class="hype-bar-wrap ${isFever ? 'fever' : ''}">
          <span class="hype-label">${isFever ? `🔥 FEVER ×1.8 (${G.fever} rimaste!)` : `🔥 Hype ${hypePct}%`}</span>
          <div class="hype-track"><div class="hype-fill" style="width:${hypePct}%"></div></div>
        </div>
      </div>

      <div class="card fade-in">
        <div class="row">
          ${this.houseImg(hDef.id)}
          <div style="flex:1;min-width:0">
            <h3>${esc(hDef.name)} ${G.houses.length > 1 ? `<span class="chip purple">${G.houses.length} case</span>` : ''}</h3>
            <p>👥 capienza <b>${cap}</b> · 🛋️ comfort <b>${cf}</b> · 💎 €${fmt(val)}</p>
            ${G.sponsors && G.sponsors.length ? `<p><span class="chip gold">🤝 ${G.sponsors.length} sponsor attivi</span></p>` : ''}
            ${nextHouse ? `<p class="chip mt">🎯 Prossima casa: ${esc(nextHouse.name)} (€${fmt(nextHouse.price)})</p>` : '<p class="chip good mt">👑 Impero immobiliare completo!</p>'}
          </div>
        </div>
        ${houseSwitcher}
      </div>

      <div class="card fade-in">
        <div class="row" style="justify-content:space-between">
          <h3 style="margin:0">${slotLabel()}</h3>
          <button class="btn small ${av.length ? 'ghost' : 'gold'}" data-skip-free>${av.length ? '⏭️ Avanza slot' : '🌆 Salta a Sera!'}</button>
        </div>
        <p class="mt">${av.length ? av.map(f => this.friendChip(f)).join(' ') : '💼 Gli amici sono al lavoro! Premi "Salta a Sera" per iniziare subito la serata.'}</p>
      </div>

      <div class="section-title">🎉 Cosa organizziamo?</div>
      ${acts}

      <div class="card fade-in">
        <h3>🏆 Missioni (${doneMissions}/${MISSIONS.length})</h3>
        ${MISSIONS.map(m => {
          const done = G.missions.indexOf(m.id) !== -1;
          return `<div class="row" style="margin-bottom:4px"><span style="flex:1;font-size:13px">${done ? '✅' : '🔲'} <b>${esc(m.title)}</b> <span style="color:var(--muted)">— ${esc(m.text)}</span></span><span class="chip ${done ? 'good' : ''}">${done ? 'FATTA' : '+€' + m.reward.money}</span></div>`;
        }).join('')}
      </div>`;
  },

  /* ============ AMICI ============ */
  friendsHTML(){
    const inGroup = id => getFriend(id);
    const html = G.friends.map(f => this.friendCard(f)).join('');
    const pool = recruitPool();
    const invite = pool.map(id => {
      const c = getCharacter(id);
      const cost = economy.inviteCost();
      return `<div class="friend fade-in">
        ${this.charAvatar(c)}
        <div class="info">
          <div class="name">${esc(c.name)} <span class="chip">${esc(c.job)}</span></div>
          <div class="sub">${esc(c.blurb)}</div>
          <div class="sub">${c.skills.map(s => '✨' + getSkill(s).name).join(' · ')}</div>
          ${c.power ? `<div class="sub">⚡ <b>${esc(c.power.name)}</b> — ${esc(c.power.desc)}</div>` : ''}
        </div>
        <button class="btn small green" data-invite="${c.id}">Invita<br>€${fmt(cost)}</button>
      </div>`;
    }).join('');
    const locked = (BALANCE.recruitTiers || []).filter(t => !unlockMet(t.cond)).map(t => {
      return t.ids.filter(id => !inGroup(id)).map(id => {
        const c = getCharacter(id);
        return `<div class="friend dim fade-in">
          ${this.charAvatar(c)}
          <div class="info">
            <div class="name">🔒 ${esc(c.name)} <span class="chip">${esc(c.job)}</span></div>
            <div class="sub">${esc(c.blurb)}</div>
            ${c.power ? `<div class="sub">⚡ <b>${esc(c.power.name)}</b> — ${esc(c.power.desc)}</div>` : ''}
            <div class="sub">✨ ${esc(t.label)}</div>
          </div>
        </div>`;
      }).join('');
    }).join('');

    const synList = typeof SYNERGIES !== 'undefined' ? `<div class="section-title">💫 Combo di Coppia</div>
      <div class="card fade-in">${SYNERGIES.map(s => {
        const c1 = getCharacter(s.pair[0]), c2 = getCharacter(s.pair[1]);
        const owned = getFriend(s.pair[0]) && getFriend(s.pair[1]);
        return `<div class="row" style="margin-bottom:6px;opacity:${owned ? 1 : .55}">
          <span style="font-size:20px">${s.emoji}</span>
          <div style="flex:1"><b style="font-size:13px">${esc(s.name)}</b> <span class="chip">${c1 ? c1.emoji + ' ' + c1.name : ''} + ${c2 ? c2.emoji + ' ' + c2.name : ''}</span>
          <div style="font-size:11.5px;color:var(--muted)">${esc(s.desc)}</div></div>
        </div>`;
      }).join('')}</div>` : '';

    return `<div class="section-title">👥 La compagnia (${G.friends.length}/${CHARACTERS.length})</div>${html}
      ${pool.length ? `<div class="section-title">🎟️ Nuovi arrivi</div>${invite}` : ''}
      ${locked ? `<div class="section-title">🔒 Da sbloccare</div>${locked}` : ''}
      ${synList}`;
  },

  friendCard(f){
    const c = getCharacter(f.id);
    if (!c) return '';
    const mood = MOOD_EMOJI[f.mood] || '😐';
    const moodLabel = MOOD_LABEL[f.mood] || '';
    const best = bestFriends(f)[0];
    const skills = c.skills.map(s => `<span class="chip">${getSkill(s).name}</span>`).join(' ');
    const avail = friendAvailable(f) ? '✅ disponibile' : (isWeekday() ? '💼 al lavoro' : '❌');
    const favs = (c.preferences || []).map(id => { const a = getActivity(id); return a ? a.icon : ''; }).join(' ');
    const syn = typeof SYNERGIES !== 'undefined' ? SYNERGIES.find(s => s.pair.indexOf(f.id) !== -1) : null;
    const partner = syn ? getCharacter(syn.pair.find(x => x !== f.id)) : null;

    return `<div class="friend fade-in">
      ${this.charAvatar(c)}
      <div class="info">
        <div class="name">${esc(c.name)}, ${c.age} <span class="mood-badge">${mood}</span> <span class="chip">Lv ${f.level}</span></div>
        <div class="sub">${esc(c.job)} · ${moodLabel} · ${avail}</div>
        <div class="bar"><i class="hp" style="width:${f.energy}%"></i></div>
        <div class="sub">⚡ ${Math.round(f.energy)}% energia ${best ? `· 💛 ${esc((getCharacter(best.id) || { name: '?' }).name)}: ${Math.round(best.v)}` : ''} ${favs ? `· 😍 ${favs}` : ''}</div>
        <div class="sub mt">${skills} ${partner ? `<span class="chip gold">${syn.emoji} Combo con ${esc(partner.name)}</span>` : ''}</div>
        ${c.power ? `<div class="sub mt">⚡ <b>${esc(c.power.name)}</b> — ${esc(c.power.desc)}</div>` : ''}
      </div>
    </div>`;
  },

  /* ============ AUTO ============ */
  carsHTML(){
    const owned = ownedVehicles();
    const own = owned.map(v => `<div class="card fade-in">
      <div class="row">
        ${this.carImg(v.id)}
        <div style="flex:1;min-width:0"><h3 style="margin:0">${esc(v.name)}</h3>
        <p style="margin:2px 0 6px">${esc(v.desc)}</p>
        <div class="row" style="gap:5px">
          <span class="chip good">🪑 ${v.seats} posti</span>
          <span class="chip">⚡ ${v.speed}/6</span>
          <span class="chip">🛋️ ${v.comfort}/6</span>
          <span class="chip">🔧 ${v.reliability}%</span>
          <span class="chip gold">✨ stile ${v.style}/10</span>
        </div></div>
      </div>
    </div>`).join('') || '<div class="card center">Nessuna auto. A piedi si va più lontano. Fidatevi.</div>';

    const buyList = VEHICLES.filter(v => G.vehicles.indexOf(v.id) === -1).map(v => {
      const can = G.money >= v.price;
      return `<div class="card fade-in"><div class="row">
        ${this.carImg(v.id)}
        <div style="flex:1;min-width:0"><h3 style="margin:0">${esc(v.name)}</h3>
        <p style="margin:2px 0 6px">${esc(v.desc)}</p>
        <span class="chip">🪑 ${v.seats} posti</span> <span class="chip gold">✨ stile ${v.style}/10</span> <span class="chip">🔧 ${v.reliability}%</span></div>
        <button class="btn small ${can ? '' : 'ghost'}" data-buy-vehicle="${v.id}" ${can ? '' : 'disabled'}>€${fmt(v.price)}</button>
      </div></div>`;
    }).join('');

    return `<div class="section-title">🚗 La flotta — posti totali: ${totalSeats()}</div>${own}
      ${TAXI ? `<div class="card fade-in"><div class="row"><span style="font-size:28px">${TAXI.emoji}</span>
        <div style="flex:1"><h3 style="margin:0">${TAXI.name}</h3><p style="margin:2px 0">${esc(TAXI.desc)}</p>
        <span class="chip">€${TAXI.pricePerSeat}/posto quando manca posto</span></div></div></div>` : ''}
      ${buyList ? `<div class="section-title">🛍️ Concessionario 3D</div>${buyList}` : '<div class="card center">Parco auto completo! Il vicino chiede un prestito.</div>'}`;
  },

  /* ============ EVENTI ============ */
  eventsHTML(){
    const cats = [['casa','🏠 A casa'], ['fuori','🏙️ Fuori'], ['viaggio','🧭 Viaggi']];
    const av = G.friends.filter(friendAvailable);
    let h = `<div class="card fade-in">
      <div class="row" style="justify-content:space-between">
        <h3 style="margin:0">${slotLabel()}</h3>
        <button class="btn small ${av.length ? 'ghost' : 'gold'}" data-skip-free>${av.length ? '⏭️ Avanza' : '🌆 Salta a Sera!'}</button>
      </div>
      <p>Durata max in questo slot: <b>${maxActivityDuration()} slot</b> · ${G.fever > 0 ? '<b style="color:var(--accent)">🔥 FEVER ×1.8 ATTIVA!</b>' : `🔥 Hype: ${G.hype || 0}%`}</p>
    </div>`;
    for (const [cat, label] of cats){
      h += `<div class="section-title">${label}</div>`;
      h += ACTIVITIES.filter(a => a.category === cat).map(a => this.activityRow(a)).join('');
    }
    return h;
  },

  activityRow(a){
    const fits = a.duration <= maxActivityDuration();
    const req = a.requiresRoom ? ` · serve: ${getUpgrade(a.requiresRoom).icon} lv${a.requireRoomLevel}+` : '';
    const skill = a.requiresSkill ? ` · skill: ${a.requiresSkill.map(s => getSkill(s).name).join('/')}` : '';
    const mg = MINIGAMES[a.id];
    return `<div class="act fade-in">
      <div class="icon">${a.icon}</div>
      <div style="flex:1;min-width:0">
        <div class="ttl">${esc(a.name)} ${mg ? `<span class="chip purple">🎮 ${esc(mg.name)}</span>` : ''}</div>
        <div class="meta">💰 €${a.cost} · ⏱️ ${a.duration} slot · 👥 ${a.min}+ amici${req}${skill}</div>
        <div class="meta">❤️ +${a.output.happy} ${a.output.rep ? '· ⭐ +' + a.output.rep : ''} ${a.output.money ? '· 💰 +€' + a.output.money : ''}${a.energyCost < 0 ? ' · ⚡ recupera energia' : ''}</div>
        <div class="meta">${esc(a.desc)}</div>
      </div>
      <button class="btn small ${fits ? '' : 'ghost'}" data-organize="${a.id}" ${fits ? '' : 'disabled'}>${fits ? 'Organizza' : 'Troppo tardi'}</button>
    </div>`;
  },

  /* ============ SHOP / IMPERO ============ */
  shopHTML(){
    const hEntry = G.houses[G.mainHouse];
    const hDef = currentHouse();
    let rooms = '';
    for (const roomId in hDef.rooms){
      if (!hDef.rooms[roomId]) continue;
      const up = getUpgrade(roomId);
      const cur = ownedRoom(hEntry, roomId);
      const curLv = up.levels[cur];
      const next = up.levels[cur + 1];
      const visual3d = (roomId === 'divano' && cur + 1 === 3) || (roomId === 'tv' && cur + 1 === 2) || (roomId === 'giardino' && cur + 1 === 1);
      rooms += `<div class="card fade-in">
        <div class="row"><span style="font-size:28px">${up.icon}</span>
          <div style="flex:1;min-width:0"><h3 style="margin:0">${esc(up.name)} <span class="chip">Lv ${cur}/${up.levels.length - 1}</span> ${visual3d ? '<span class="chip gold">✨ Nuovo modello 3D!</span>' : ''}</h3>
          <p style="margin:2px 0">Ora: <b>${esc(curLv.label)}</b></p>
          ${next ? `<p style="margin:2px 0">Prossimo: ${esc(next.label)} · 🛋️ +${next.comfort} 👥 +${next.capacity||0} ❤️ +${next.happy}</p>` : '<p style="margin:2px 0">Livello massimo raggiunto! 🏆</p>'}
          </div>
          ${next ? `<button class="btn small ${G.money >= next.cost ? '' : 'ghost'}" data-upgrade="${roomId}" ${G.money >= next.cost ? '' : 'disabled'}>€${fmt(next.cost)}</button>` : '<span class="chip good">MAX</span>'}
        </div>
      </div>`;
    }

    /* Stili Arredo 3D */
    const themesHTML = typeof THEME_ITEMS !== 'undefined' ? `<div class="section-title">🎨 Stili Arredo 3D (personalizza la casa!)</div>
      <div class="theme-grid">${THEME_ITEMS.map(t => {
        const unlocked = Array.isArray(G.unlockedThemes) && G.unlockedThemes.indexOf(t.id) !== -1;
        const active = G.roomTheme === t.id;
        const can = unlocked || G.money >= t.price;
        return `<div class="theme-card ${active ? 'active' : ''}">
          <div class="row" style="justify-content:space-between"><b>${t.emoji} ${esc(t.name)}</b> ${t.comfort ? `<span class="chip">+${t.comfort}🛋️</span>` : ''}</div>
          <div style="font-size:11.5px;color:var(--muted);flex:1">${esc(t.desc)}</div>
          <button class="btn small ${active ? 'green' : (unlocked ? 'purple' : (can ? 'gold' : 'ghost'))}" data-theme="${t.id}" ${active || !can ? 'disabled' : ''}>
            ${active ? '✅ Attivo' : (unlocked ? 'Applica' : '€' + fmt(t.price))}
          </button>
        </div>`;
      }).join('')}</div>` : '';

    /* Sponsor dell'Impero */
    const sponsorsHTML = typeof SPONSORS !== 'undefined' ? `<div class="section-title">🤝 Sponsor dell'Impero (usa la ⭐ Reputazione!)</div>
      ${SPONSORS.map(sp => {
        const signed = hasSponsor(sp.id);
        const can = !signed && G.rep >= sp.repReq;
        return `<div class="card fade-in"><div class="row">
          <span style="font-size:28px">${sp.emoji}</span>
          <div style="flex:1;min-width:0"><h3 style="margin:0">${esc(sp.name)} <span class="chip gold">+€${sp.dailyIncome}/giorno</span></h3>
          <p style="margin:2px 0">${esc(sp.perk)}</p>
          <span class="chip ${G.rep >= sp.repReq ? 'good' : ''}">⭐ Richiede ${sp.repReq} rep</span></div>
          ${signed ? '<span class="chip good">ATTIVO ✅</span>' : `<button class="btn small ${can ? 'green' : 'ghost'}" data-sponsor="${sp.id}" ${can ? '' : 'disabled'}>Firma!</button>`}
        </div></div>`;
      }).join('')}` : '';

    /* Altre proprietà con render Blender 3D */
    const houses = HOUSES.filter(h => !G.houses.some(x => x.id === h.id)).map(h => {
      const can = G.money >= h.price;
      return `<div class="card fade-in"><div class="row">
        ${this.houseImg(h.id)}
        <div style="flex:1;min-width:0"><h3 style="margin:0">${esc(h.name)}</h3>
        <p style="margin:2px 0 6px">${esc(h.desc)}</p>
        <span class="chip">👥 ${h.capacity}</span> <span class="chip">🛋️ ${h.comfort}</span> <span class="chip">🅿️ ${h.parking}</span></div>
        <button class="btn small ${can ? 'gold' : 'ghost'}" data-buy-house="${h.id}" ${can ? '' : 'disabled'}>€${fmt(h.price)}</button>
      </div></div>`;
    }).join('');

    return `<div class="card fade-in"><div class="row">
        ${this.houseImg(hDef.id)}
        <div><h3 style="margin:0">${esc(hDef.name)}</h3>
        <p>🛋️ Comfort <b>${houseComfort(hEntry, hDef)}</b> · 💎 Valore <b>€${fmt(houseValue(hEntry, hDef))}</b></p></div>
      </div></div>
      <div class="section-title">🛠️ Migliora gli arredi</div>
      ${rooms}
      ${themesHTML}
      ${sponsorsHTML}
      ${houses ? `<div class="section-title">🏡 Nuove Proprietà 3D</div>${houses}` : '<div class="card center">Possedete tutte le proprietà! L\'Impero del Divertimento è completo! 👑</div>'}`;
  },

  /* ============ CALENDARIO ============ */
  calHTML(){
    let h = `<div class="card fade-in center">
      <h3>${slotLabel()} · Settimana ${G.week}</h3>
      <div class="row mt" style="justify-content:center">
        <button class="btn" data-advance>⏭️ Avanza 1 slot</button>
        <button class="btn gold" data-skip-free>🌆 Prossimo slot libero</button>
      </div>
      <p class="mt">Lun–Ven gli amici lavorano (stipendio giornaliero + affitti + sponsor) e sono liberi sera e notte. Weekend: liberi tutto il giorno!</p>
    </div>`;
    for (let i = 0; i < 7; i++){
      const d = dayDef(i);
      const isToday = i === G.dayIndex;
      const freeTxt = i < 5 ? 'Stipendio · Liberi sera e notte' : 'Weekend! Liberi tutto il giorno';
      h += `<div class="daycard ${isToday ? 'today' : ''}">
        <div class="d">${d.emoji} ${d.name}</div>
        <div class="free">${freeTxt}</div>
        ${isToday ? `<span class="chip good">OGGI</span>` : ''}
      </div>`;
    }
    return h;
  },

  bindView(){
    const v = $id('view');
    v.querySelectorAll('[data-organize]').forEach(b => b.addEventListener('click', () => this.openOrganize(b.dataset.organize)));
    v.querySelectorAll('[data-invite]').forEach(b => b.addEventListener('click', () => this.doInvite(b.dataset.invite)));
    v.querySelectorAll('[data-buy-vehicle]').forEach(b => b.addEventListener('click', () => this.doBuyVehicle(b.dataset.buyVehicle)));
    v.querySelectorAll('[data-buy-house]').forEach(b => b.addEventListener('click', () => this.doBuyHouse(b.dataset.buyHouse)));
    v.querySelectorAll('[data-upgrade]').forEach(b => b.addEventListener('click', () => this.doUpgrade(b.dataset.upgrade)));
    v.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => this.doTheme(b.dataset.theme)));
    v.querySelectorAll('[data-sponsor]').forEach(b => b.addEventListener('click', () => this.doSponsor(b.dataset.sponsor)));
    v.querySelectorAll('[data-switch-house]').forEach(b => b.addEventListener('click', () => this.doSwitchHouse(parseInt(b.dataset.switchHouse, 10))));
    v.querySelectorAll('[data-advance]').forEach(b => b.addEventListener('click', () => advanceTime()));
    v.querySelectorAll('[data-skip-free]').forEach(b => b.addEventListener('click', () => skipToFreeSlot()));
    v.querySelectorAll('[data-goto-events]').forEach(b => b.addEventListener('click', () => this.switchTab('events')));
    v.querySelectorAll('[data-cam-in]').forEach(b => b.addEventListener('click', () => { if (typeof R3D !== 'undefined' && R3D.zoom) R3D.zoom(-0.15); }));
    v.querySelectorAll('[data-cam-out]').forEach(b => b.addEventListener('click', () => { if (typeof R3D !== 'undefined' && R3D.zoom) R3D.zoom(0.15); }));
    v.querySelectorAll('[data-cam-reset]').forEach(b => b.addEventListener('click', () => { if (typeof R3D !== 'undefined' && R3D.resetCam) R3D.resetCam(); }));
  },

  friendChip(f){
    const c = getCharacter(f.id);
    if (!c) return `<span class="chip">❓ Amico</span>`;
    return `<span class="chip" title="${esc(c.name)} · ${MOOD_LABEL[f.mood]}"><img class="char-chip-ico" src="assets/renders/char_${esc(c.id)}.png" alt=""> ${esc(c.name)} ${MOOD_EMOJI[f.mood]}</span>`;
  },

  /* ---- azioni ---- */
  doInvite(id){
    const r = economy.inviteFriend(id);
    if (!r.ok){ this.toast(r.msg); audio.sad(); }
    this.refreshUI();
  },
  doBuyVehicle(id){
    const r = economy.buyVehicle(id);
    if (!r.ok){ this.toast(r.msg); audio.sad(); }
    else this.rebuild3D();
    this.refreshUI();
  },
  doBuyHouse(id){
    const r = economy.buyHouse(id);
    if (!r.ok){ this.toast(r.msg); audio.sad(); }
    else this.rebuild3D();
    this.refreshUI();
  },
  doSwitchHouse(idx){
    const r = economy.switchHouse(idx);
    if (r.ok){ this.rebuild3D(); this.refreshUI(); }
  },
  doUpgrade(roomId){
    const r = economy.buyUpgrade(roomId);
    if (!r.ok){ this.toast(r.msg); audio.sad(); }
    else this.rebuild3D();
    this.refreshUI();
  },
  doTheme(themeId){
    const r = economy.buyOrApplyTheme(themeId);
    if (!r.ok){ this.toast(r.msg); audio.sad(); }
    this.refreshUI();
  },
  doSponsor(sponsorId){
    const r = economy.signSponsor(sponsorId);
    if (!r.ok){ this.toast(r.msg); audio.sad(); }
    this.refreshUI();
  },

  rebuild3D(){
    if (typeof R3D !== 'undefined' && R3D.rebuild) R3D.rebuild();
    if (typeof CHARSCENE !== 'undefined' && typeof R3D !== 'undefined' && R3D.scene()){
      CHARSCENE.init(R3D.scene());
    }
  },

  /* ---- organizza attività ---- */
  openOrganize(activityId){
    const a = getActivity(activityId);
    if (!a) return;
    const available = G.friends.filter(friendAvailable).filter(f => a.energyCost <= 0 || f.energy > 0);
    // Smart pre-select: pick fans first!
    const sorted = [...available].sort((x, y) => {
      const cx = getCharacter(x.id), cy = getCharacter(y.id);
      const sx = (cx.preferences && cx.preferences.includes(activityId) ? 2 : 0) - (cx.dislikes && cx.dislikes.includes(activityId) ? 1 : 0);
      const sy = (cy.preferences && cy.preferences.includes(activityId) ? 2 : 0) - (cy.dislikes && cy.dislikes.includes(activityId) ? 1 : 0);
      return sy - sx;
    });
    this.pick = { activityId, selected: new Set(sorted.slice(0, Math.max(a.min, Math.min(4, sorted.length))).map(f => f.id)) };
    this.renderOrganizeModal();
  },

  renderOrganizeModal(){
    const a = getActivity(this.pick.activityId);
    const available = G.friends.filter(friendAvailable).filter(f => a.energyCost <= 0 || f.energy > 0);
    const selFriends = [...this.pick.selected].map(getFriend).filter(Boolean);
    const costInfo = economy.activityCost(a, selFriends);
    const combos = typeof activeSynergies === 'function' ? activeSynergies(a, selFriends) : [];

    let travelInfo = '';
    if (a.travel){
      const need = selFriends.length;
      const seats = totalSeats();
      travelInfo = need > seats ? `<p class="chip bad">🚕 Servirà il taxi per ${need - seats} posti (+€${(need - seats) * BALANCE.taxiCostPerSeat})</p>` : `<p class="chip good">🚗 Posti auto ok (${seats})</p>`;
    }

    const chips = available.map(f => {
      const c = getCharacter(f.id);
      const on = this.pick.selected.has(f.id);
      const love = c.preferences && c.preferences.includes(a.id);
      const hate = c.dislikes && c.dislikes.includes(a.id);
      const badge = love ? '😍' : (hate ? '😒' : '');
      return `<div class="chip toggle ${on ? 'good' : ''}" data-pick="${f.id}">${c.emoji} ${esc(c.name)} ${badge} ${Math.round(f.energy)}%</div>`;
    }).join('') || '<p class="chip bad">😴 Nessuno disponibile ora! Avanza allo slot serale.</p>';

    const comboHtml = combos.length ? `<div class="combo-banner">${combos.map(s => `${s.emoji} <b>COMBO: ${esc(s.name)}</b> — ${esc(s.desc)}`).join('<br>')}</div>` : '';
    const feverHtml = G.fever > 0 ? `<div class="combo-banner fever">🔥 SERATA LEGGENDARIA ATTIVA: ×1.8 ❤️ e ⭐!</div>` : '';

    const sheet = `
      <button class="close" data-close>✕</button>
      <h2>${a.icon} ${esc(a.name)}</h2>
      <p class="sub">${esc(a.desc)}</p>
      ${MINIGAMES[a.id] ? `<p class="sub">🎮 Minigioco: <b>${esc(MINIGAMES[a.id].name)}</b> ${MINIGAMES[a.id].gamble ? '· 🎲 azzardo' : ''}</p>` : ''}
      ${feverHtml}
      <div class="row" style="justify-content:space-between;margin-top:10px">
        <h3 style="margin:0">Chi viene? (${selFriends.length})</h3>
        ${available.length ? `<button class="btn ghost small" data-pick-all>${this.pick.selected.size === available.length ? 'Solo ' + a.min : 'Invita tutti'}</button>` : ''}
      </div>
      <div class="row mt" style="gap:6px">${chips}</div>
      ${comboHtml}
      <div class="mt">${travelInfo}</div>
      <div class="row mt" style="justify-content:space-between">
        <div><span class="chip">💰 €${fmt(costInfo.cost)}${costInfo.reason ? ' · ' + esc(costInfo.reason) : ''}</span></div>
        <span class="chip">❤️ +${a.output.happy} ⭐ +${a.output.rep}</span>
      </div>
      <button class="btn green mt" style="width:100%" data-go ${available.length < a.min ? 'disabled' : ''}>🎉 Organizza!</button>`;
    this.openModal(sheet);
    const mod = $id('modal');
    mod.querySelectorAll('[data-pick]').forEach(ch => ch.addEventListener('click', () => {
      const id = ch.dataset.pick;
      if (this.pick.selected.has(id)) this.pick.selected.delete(id);
      else this.pick.selected.add(id);
      audio.tick();
      this.renderOrganizeModal();
    }));
    const pickAll = mod.querySelector('[data-pick-all]');
    if (pickAll) pickAll.addEventListener('click', () => {
      if (this.pick.selected.size === available.length) this.pick.selected = new Set(available.slice(0, a.min).map(f => f.id));
      else this.pick.selected = new Set(available.map(f => f.id));
      audio.tick();
      this.renderOrganizeModal();
    });
    mod.querySelector('[data-go]').addEventListener('click', () => this.runActivity());
    mod.querySelector('[data-close]').addEventListener('click', () => this.closeModal());
  },

  runActivity(){
    const a = this.pick.activityId;
    const ids = [...this.pick.selected];
    const finish = (mods) => {
      const res = sim.run(a, ids, mods);
      if (!res.ok){ this.toast(res.reason); audio.sad(); this.closeModal(); this.refreshUI(); return; }
      if (typeof CHARSCENE !== 'undefined' && CHARSCENE.choreograph) CHARSCENE.choreograph(res.activity.id, ids);
      this.renderResult(res);
    };
    if (MINIGAME.has(a)) MINIGAME.play(a, finish, this);
    else finish();
  },

  renderResult(res){
    const { activity, participants, cost, happy, money, rep, event, eventEffects, messages, taxiUsed, minigame, combos, feverUsed, triggeredFever, dilemma, daySummary } = res;
    let evHtml = '';
    if (event){
      const evCls = event.type === 'bad' ? 'bad' : (event.type === 'good' ? 'good' : 'gold');
      evHtml = `<div class="glass-box ${evCls}">
        <div class="big">${event.emoji} ${esc(event.title)}</div>
        <p>${esc(event.text)}</p>
        ${eventEffects.money ? `<span class="chip">💰 ${eventEffects.money > 0 ? '+' : ''}€${fmt(eventEffects.money)}</span>` : ''}
        ${eventEffects.happy ? `<span class="chip">❤️ ${eventEffects.happy > 0 ? '+' : ''}${fmt(eventEffects.happy)}</span>` : ''}
        ${eventEffects.rep ? `<span class="chip">⭐ ${eventEffects.rep > 0 ? '+' : ''}${fmt(eventEffects.rep)}</span>` : ''}
      </div>`;
    }
    const mgHtml = minigame ? `<div class="glass-box gold">
      <div class="big">🎮 ${esc(minigame.emoji)} ${esc(minigame.label)}</div>
      ${minigame.moneyDelta ? `<span class="chip gold">💰 ${minigame.moneyDelta > 0 ? '+' : '-'}€${fmt(Math.abs(minigame.moneyDelta))}</span>` : ''}
    </div>` : '';
    const comboHtml = (combos && combos.length) ? `<div class="combo-banner">${combos.map(s => `${s.emoji} Combo <b>${esc(s.name)}</b> attivata!`).join('<br>')}</div>` : '';
    const dayHtml = daySummary && (daySummary.salary || daySummary.rent || daySummary.sponsorPaid)
      ? `<div class="glass-box good">
          <b>🌅 Nuovo Giorno!</b>
          <div class="row mt" style="gap:5px">
            ${daySummary.salary ? `<span class="chip good">💼 Stipendi +€${fmt(daySummary.salary)}</span>` : ''}
            ${daySummary.rent ? `<span class="chip good">🏡 Affitti +€${fmt(daySummary.rent)}</span>` : ''}
            ${daySummary.sponsorPaid ? `<span class="chip gold">🤝 Sponsor +€${fmt(daySummary.sponsorPaid)}</span>` : ''}
          </div>
        </div>` : '';

    const sheet = `
      <button class="close" data-close>✕</button>
      <div class="result-hero">
        <div class="emoji">${activity.icon}</div>
        <h2>${esc(activity.name)} ${feverUsed ? '🔥' : ''}</h2>
        <p>${participants.map(f => getCharacter(f.id).emoji).join(' ')} · ${participants.length} amici</p>
      </div>
      <div class="result-nums">
        <div class="rn"><div class="v" style="color:var(--good)">+${fmt(happy)}</div><div class="l">❤️ FELICITÀ</div></div>
        <div class="rn"><div class="v" style="color:var(--accent)">+${fmt(rep)}</div><div class="l">⭐ REPUTAZIONE</div></div>
        <div class="rn"><div class="v" style="color:var(--accent2)">${money > cost ? '+€' + fmt(money - cost) : '-€' + fmt(cost)}</div><div class="l">💰 BILANCIO${taxiUsed ? ` (+taxi ×${taxiUsed})` : ''}</div></div>
      </div>
      ${triggeredFever ? '<div class="combo-banner fever">🔥 SERATA LEGGENDARIA SBLOCCATA! Prossime 2 attività ×1.8!</div>' : ''}
      ${comboHtml}
      ${mgHtml}
      ${evHtml}
      ${dayHtml}
      ${messages.map(m => `<p style="font-size:12.5px;color:var(--muted);margin:4px 0">${esc(m)}</p>`).join('')}
      <button class="btn mt" style="width:100%" data-close2>${dilemma ? '⚡ Aspetta… succede qualcosa! →' : 'Perfetto! Avanti 🎉'}</button>`;
    this.openModal(sheet);
    if (combos && combos.length) audio.combo();
    else audio.success();
    this.tickerPop('+❤️ ' + happy, 'var(--good)');
    if (rep) this.tickerPop('+⭐ ' + rep, 'var(--accent)');

    const mod = $id('modal');
    mod.querySelectorAll('[data-close], [data-close2]').forEach(btn => btn.addEventListener('click', () => {
      if (dilemma){
        this.openDilemma(dilemma);
      } else {
        this.closeModal();
        this.refreshUI();
      }
    }));
  },

  /* ---- Dilemma Interattivo ---- */
  openDilemma(dil){
    const sheet = `
      <div class="result-hero">
        <div class="emoji">${dil.emoji}</div>
        <h2>⚡ ${esc(dil.title)}</h2>
        <p>${esc(dil.text)}</p>
      </div>
      <div class="mt">
        ${dil.choices.map((ch, idx) => `<button class="dilemma-choice" data-dil="${idx}">${esc(ch.label)}</button>`).join('')}
      </div>`;
    this.openModal(sheet);
    audio.pop();
    const mod = $id('modal');
    mod.querySelectorAll('[data-dil]').forEach(btn => btn.addEventListener('click', () => {
      const ch = dil.choices[parseInt(btn.dataset.dil, 10)];
      const failed = ch.risk ? chance(ch.risk) : false;
      const dMoney = failed ? (ch.failMoney || 0) : ((ch.money || 0) + (ch.extraMoney || 0));
      const dHappy = failed ? (ch.failHappy || 0) : (ch.happy || 0);
      const dRep = failed ? 0 : (ch.rep || 0);
      const dHype = failed ? 4 : (ch.hype || 0);
      G.money = Math.max(0, G.money + dMoney);
      G.happy = Math.max(0, G.happy + dHappy);
      G.rep = Math.max(0, G.rep + dRep);
      if (ch.energy){
        for (const f of G.friends){ f.energy = clamp(f.energy + ch.energy, 0, 100); recomputeMood(f); }
      }
      if (dHype && typeof addHype === 'function') addHype(dHype);
      G.stats.dilemmas = (G.stats.dilemmas || 0) + 1;
      autosave();

      if (failed) audio.comedy();
      else { audio.happy(); if (typeof R3D !== 'undefined' && R3D.celebrate) R3D.celebrate(0.9); }

      const outSheet = `
        <div class="result-hero">
          <div class="emoji">${failed ? '😅' : '✨'}</div>
          <h2>${failed ? 'Imprevisto!' : 'Colpo da Maestro!'}</h2>
          <p>${esc(failed ? (ch.failOutcome || ch.outcome) : ch.outcome)}</p>
        </div>
        <div class="row mt" style="justify-content:center">
          ${dMoney ? `<span class="chip ${dMoney > 0 ? 'good' : 'bad'}">💰 ${dMoney > 0 ? '+' : ''}€${fmt(dMoney)}</span>` : ''}
          ${dHappy ? `<span class="chip ${dHappy > 0 ? 'good' : 'bad'}">❤️ ${dHappy > 0 ? '+' : ''}${fmt(dHappy)}</span>` : ''}
          ${dRep ? `<span class="chip good">⭐ +${fmt(dRep)}</span>` : ''}
          ${dHype ? `<span class="chip gold">🔥 +${dHype}% Hype</span>` : ''}
        </div>
        <button class="btn mt" style="width:100%" data-dil-done>Torna alla casa 🏠</button>`;
      this.openModal(outSheet);
      $id('modal').querySelector('[data-dil-done]').addEventListener('click', () => {
        this.closeModal();
        this.refreshUI();
      });
    }));
  },

  /* ---- Menu Statistiche & Salvataggio ---- */
  openMenuModal(){
    const sheet = `
      <button class="close" data-close>✕</button>
      <h2>⚙️ Impero & Statistiche</h2>
      <div class="grid2 mt">
        <div class="card center" style="margin:0"><div class="big">${G.stats.activities || 0}</div><p>Serate fatte</p></div>
        <div class="card center" style="margin:0"><div class="big">${G.stats.combos || 0}</div><p>Combo attivate</p></div>
        <div class="card center" style="margin:0"><div class="big">${G.stats.fevers || 0}</div><p>Fever Leggendarie</p></div>
        <div class="card center" style="margin:0"><div class="big">${G.missions.length}/${MISSIONS.length}</div><p>Missioni</p></div>
      </div>
      <div class="row mt" style="justify-content:center">
        <button class="btn small gold" data-spawn-gift>🎁 Bonus 3D in casa!</button>
        <button class="btn small ghost" data-export>📋 Esporta save</button>
        <button class="btn small ghost" style="color:var(--bad);border-color:#ffb0ba" data-reset>🗑️ Nuova partita</button>
      </div>`;
    this.openModal(sheet);
    const mod = $id('modal');
    mod.querySelector('[data-close]').addEventListener('click', () => this.closeModal());
    mod.querySelector('[data-spawn-gift]').addEventListener('click', () => {
      if (typeof R3D !== 'undefined' && R3D.spawnPickup) R3D.spawnPickup('gift');
      this.closeModal();
      this.switchTab('home');
      this.toast('🎁 Un pacco a sorpresa è apparso nella casa 3D! Toccalo!');
    });
    mod.querySelector('[data-export]').addEventListener('click', () => {
      const b64 = save.exportB64();
      if (navigator.clipboard) navigator.clipboard.writeText(b64).catch(() => {});
      this.toast('📋 Codice salvataggio copiato negli appunti!');
    });
    mod.querySelector('[data-reset]').addEventListener('click', () => {
      if (confirm('Vuoi davvero ricominciare da capo?')){
        save.clear();
        newGame();
        this.rebuild3D();
        this.closeModal();
        this.refreshUI();
        this.toast('🎮 Nuova partita iniziata!');
      }
    });
  },

  /* ---- modal generica ---- */
  openModal(html){
    const mod = $id('modal');
    mod.innerHTML = `<div class="sheet fade-in">${html}</div>`;
    mod.classList.add('show');
  },
  closeModal(){
    $id('modal').classList.remove('show');
  },

  /* ---- toast ---- */
  toast(msg){
    const t = $id('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => t.classList.remove('show'), 2800);
  },

  /* ---- ticker ---- */
  tickerPop(text, color){
    const ticker = $id('ticker');
    const el = document.createElement('div');
    el.textContent = text;
    el.style.color = color || 'var(--good)';
    el.style.left = (14 + rnd() * 58) + '%';
    el.style.fontSize = (18 + rnd() * 7) + 'px';
    ticker.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }
};

function toast(msg){ UI.toast(msg); }
