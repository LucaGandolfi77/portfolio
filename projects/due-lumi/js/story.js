/* I DUE LUMI — Story / cutscene engine (intro e finale localizzati) */
let STORY = null;

function storyBeats(id){
  if (id === 'intro'){
    return [
      { lines: ['story_intro_1', 'story_intro_2'], dur: 150 },
      { lines: ['story_intro_3'], dur: 130 },
      { lines: ['story_intro_4'], dur: 130 },
      { lines: ['story_intro_5', 'story_intro_6'], dur: 170 }
    ];
  }
  if (id === 'finale'){
    return [
      { lines: ['story_finale_1', 'story_finale_2'], dur: 170 },
      { lines: ['story_finale_3'], dur: 150 }
    ];
  }
  return [];
}

function startStory(id){
  if (!storyBeats(id).length) return;
  STORY = { id: id, step: 0, timer: 0 };
  if (typeof setStageState === 'function') setStageState('story');
  if (typeof sfx === 'function') sfx('open');
}

function storyEnd(){
  if (!STORY) return;
  const id = STORY.id;
  STORY = null;
  if (id === 'intro'){
    enterRoom('hubA', 48, 96);
    GAME.phase = 'overworld';
    if (typeof setStageState === 'function') setStageState('explore');
    if (typeof syncHud === 'function') syncHud();
    if (typeof markDirty === 'function') markDirty();
  } else {
    STATE.flags.finaleSeen = true;
    STATE.flags.finished = true;
    GAME.phase = 'overworld';
    if (typeof setStageState === 'function') setStageState('explore');
    showText('', [t('story_finale_4'), t('story_finale_5')], null);
    if (typeof sfx === 'function') sfx('win');
    if (typeof markDirty === 'function') markDirty();
    if (typeof syncHud === 'function') syncHud();
  }
}

function updateStory(){
  if (!STORY) return;
  const beats = storyBeats(STORY.id);
  if (!beats || !beats[STORY.step]){
    storyEnd();
    return;
  }
  STORY.timer++;
  if (justPressedA() || justPressedStart() || Math.abs(INPUT.ax) > 0.1 || Math.abs(INPUT.ay) > 0.1){
    STORY.timer = beats[STORY.step].dur;
  }
  if (STORY.timer >= beats[STORY.step].dur){
    STORY.step++;
    STORY.timer = 0;
    if (STORY.step >= beats.length) storyEnd();
  }
}

function drawStory(){
  if (!STORY) return;
  const beats = storyBeats(STORY.id);
  const beat = beats && beats[STORY.step];
  if (!beat) return;
  const isFinale = STORY.id === 'finale';
  const g = CTX.createLinearGradient(0, 0, 0, H);
  if (isFinale){
    g.addColorStop(0, hex(PAL.night));
    g.addColorStop(0.55, '#3a2a46');
    g.addColorStop(1, hex(PAL.dusk));
  } else {
    g.addColorStop(0, hex(PAL.night));
    g.addColorStop(0.7, '#1a2238');
    g.addColorStop(1, '#2d3a58');
  }
  CTX.fillStyle = g;
  CTX.fillRect(0, 0, W, H);

  /* Lantern halo + floating fireflies painted on the pixel canvas */
  const tSec = Date.now() / 1000;
  const cx = W / 2, cy = isFinale ? 54 : 58;
  const pulse = 0.75 + Math.sin(tSec * 1.6) * 0.2;
  const halo = CTX.createRadialGradient(cx, cy, 4, cx, cy, 46 * pulse);
  halo.addColorStop(0, isFinale ? 'rgba(255,236,170,.85)' : 'rgba(255,214,120,.7)');
  halo.addColorStop(0.4, isFinale ? 'rgba(255,150,120,.28)' : 'rgba(120,190,255,.18)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  CTX.fillStyle = halo;
  CTX.fillRect(0, 0, W, 120);

  for (let i = 0; i < 14; i++){
    const a = tSec * 0.35 + i * 1.7;
    const fx = cx + Math.cos(a + i) * (18 + (i % 5) * 7);
    const fy = cy - 12 + Math.sin(a * 1.3 + i) * 18;
    const alpha = 0.35 + 0.45 * (0.5 + Math.sin(tSec * 2 + i) * 0.5);
    CTX.fillStyle = i % 3 === 0 ? `rgba(255,140,110,${alpha})` : `rgba(255,226,160,${alpha})`;
    CTX.fillRect(Math.round(fx), Math.round(fy), 2, 2);
  }

  /* Two glass orbs */
  const drawOrb = (ox, color, radius) => {
    CTX.fillStyle = color;
    CTX.beginPath();
    CTX.arc(cx + ox, cy, radius, 0, Math.PI * 2);
    CTX.fill();
    CTX.fillStyle = 'rgba(255,255,255,.55)';
    CTX.fillRect(cx + ox - radius * 0.35, cy - radius * 0.55, 2, 3);
  };
  drawOrb(-9, 'rgba(255,201,92,.92)', 5.5);
  drawOrb(9, 'rgba(255,125,98,.92)', 5.5);
  if (isFinale){
    CTX.strokeStyle = 'rgba(255,236,180,.55)';
    CTX.lineWidth = 1;
    CTX.beginPath();
    CTX.arc(cx, cy, 17 + Math.sin(tSec * 2) * 1.5, 0, Math.PI * 2);
    CTX.stroke();
  }

  const lines = beat.lines.map(k => t(k));
  const y0 = lines.length > 1 ? H / 2 + 12 : H / 2 + 20;
  const alpha = Math.min(1, 0.4 + STORY.timer / 40);
  lines.forEach((line, i) => {
    if (STORY.timer < 6 + i * 20) return;
    text(line, W / 2, y0 + i * 20, lines.length > 1 ? 9 : 11, `rgba(255,244,218,${alpha})`, 'center');
  });
  text(t('storySkip'), W - 8, H - 8, 7, 'rgba(196,215,224,.85)', 'right');
}
