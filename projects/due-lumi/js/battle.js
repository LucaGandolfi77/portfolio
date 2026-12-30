/* I DUE LUMI — Sistema di battaglia a turni */
let BATTLE = null;

function enemyDisplayName(id){
  const key = 'enemy_' + id;
  const label = typeof t === 'function' ? t(key) : key;
  return label === key ? String(id) : label;
}

function startBattle(enemyId, winCb){
  const eLife = 18 + STATE.memories.length * 2;
  BATTLE = {
    enemy: enemyId,
    eLife: eLife,
    eMaxLife: eLife,
    eAtk: 2 + Math.floor(STATE.memories.length / 5),
    pAtk: 6 + Math.floor(PLAYER.noxia / 5),
    turn: 'player',
    timer: 0,
    msg: t('battleStart'),
    msgTimer: 0,
    winCb: winCb || null,
    phase: 'intro',
    flash: 0
  };
  if (typeof sfx === 'function') sfx('boss');
  if (typeof hideText === 'function') hideText();
  if (typeof setStageState === 'function') setStageState('battle');
  if (typeof syncHud === 'function') syncHud();
}

function updateBattle(){
  if (!BATTLE) return;
  BATTLE.timer++;
  if (BATTLE.flash > 0) BATTLE.flash--;

  if (BATTLE.phase === 'intro'){
    if (BATTLE.timer > 60){
      BATTLE.phase = 'player';
      BATTLE.timer = 0;
      BATTLE.msg = '';
    }
    return;
  }

  if (BATTLE.msgTimer > 0){
    BATTLE.msgTimer--;
    if (BATTLE.msgTimer <= 0) BATTLE.msg = '';
  }

  if (BATTLE.phase === 'player'){
    if (justPressedA()){
      const dmg = BATTLE.pAtk + Math.floor(Math.random() * 3);
      BATTLE.eLife = Math.max(0, BATTLE.eLife - dmg);
      BATTLE.flash = 8;
      if (typeof sfx === 'function') sfx('hit');
      BATTLE.msg = t('battleAttack', { n: dmg });
      BATTLE.msgTimer = 30;
      BATTLE.phase = 'enemy_wait';
      BATTLE.timer = 0;
      if (BATTLE.eLife <= 0){
        BATTLE.phase = 'win';
        BATTLE.msg = t('battleWin');
        BATTLE.timer = 0;
        if (typeof sfx === 'function') sfx('win');
      }
    }
  } else if (BATTLE.phase === 'enemy_wait'){
    if (BATTLE.timer > 40){
      BATTLE.phase = 'enemy';
      BATTLE.timer = 0;
    }
  } else if (BATTLE.phase === 'enemy'){
    const dmg = BATTLE.eAtk + Math.floor(Math.random() * 2);
    PLAYER.life = Math.max(0, PLAYER.life - dmg);
    BATTLE.flash = 8;
    if (typeof sfx === 'function') sfx('hit');
    BATTLE.msg = t('battleEnemyHit', { enemy: enemyDisplayName(BATTLE.enemy), n: dmg });
    BATTLE.msgTimer = 30;
    BATTLE.phase = 'player';
    BATTLE.timer = 0;
    if (PLAYER.life <= 0){
      BATTLE.phase = 'lose';
      BATTLE.msg = t('battleLose');
      BATTLE.timer = 0;
    }
    if (typeof syncHud === 'function') syncHud();
  } else if (BATTLE.phase === 'win'){
    if (BATTLE.timer > 60){
      const enemy = BATTLE.enemy;
      const cb = BATTLE.winCb;
      STATE.flags['boss_' + enemy] = true;
      PLAYER.life = Math.min(PLAYER.maxLife, PLAYER.life + 5);
      if (typeof toast === 'function') toast(t('battleWin') + ' · ' + t('light') + ' +5');
      BATTLE = null;
      if (typeof setStageState === 'function') setStageState('explore');
      if (cb) cb();
      if (typeof syncHud === 'function') syncHud();
      if (typeof markDirty === 'function') markDirty();
    }
  } else if (BATTLE.phase === 'lose'){
    if (BATTLE.timer > 90){
      PLAYER.life = PLAYER.maxLife;
      BATTLE = null;
      if (typeof setStageState === 'function') setStageState('explore');
      enterRoom(curRoom.id, curRoom.spawn.x, curRoom.spawn.y);
      if (typeof toast === 'function') toast(t('battleLose'));
      if (typeof syncHud === 'function') syncHud();
      if (typeof markDirty === 'function') markDirty();
    }
  }
}

function drawBattle(){
  if (!BATTLE) return;
  drawRoomBg();
  drawRoom();
  drawPlayer();

  /* enemy */
  const frame = Math.floor(Date.now() / 200) % 4;
  const sp = S.pre[BATTLE.enemy + frame];
  if (sp){
    if (BATTLE.flash > 0 && BATTLE.flash % 2 === 0){
      CTX.save();
      CTX.globalAlpha = 0.45;
      CTX.drawImage(sp, W / 2 - 8, 30);
      CTX.restore();
    } else {
      CTX.drawImage(sp, W / 2 - 8, 30);
    }
  }
  text(enemyDisplayName(BATTLE.enemy), W / 2, 22, 9, hex(PAL.milk), 'center');

  /* enemy bar */
  const ep = Math.max(0, BATTLE.eLife / BATTLE.eMaxLife);
  CTX.fillStyle = hex(PAL.ink);
  CTX.fillRect(W / 2 - 30, 52, 60, 6);
  CTX.fillStyle = hex(PAL.berry);
  CTX.fillRect(W / 2 - 30, 52, 60 * ep, 6);

  /* player bar */
  const pp = Math.max(0, PLAYER.life / PLAYER.maxLife);
  CTX.fillStyle = hex(PAL.ink);
  CTX.fillRect(20, H - 22, 60, 6);
  CTX.fillStyle = hex(PAL.sage);
  CTX.fillRect(20, H - 22, 60 * pp, 6);

  /* dialogue bar */
  CTX.fillStyle = hex(PAL.fog);
  CTX.fillRect(0, H - 42, W, 42);
  CTX.fillStyle = hex(PAL.ink);
  CTX.fillRect(0, H - 42, W, 1);

  if (BATTLE.phase === 'player'){
    text(t('attackPrompt'), 16, H - 14, 10, hex(PAL.ink));
  } else if (BATTLE.msg){
    text(BATTLE.msg, 16, H - 14, 9, hex(PAL.ink));
  }
  text(t('light') + ' ' + PLAYER.life + '/' + PLAYER.maxLife, 16, H - 29, 8, hex(PAL.ink));
}
