import { WIDTH, HEIGHT, SPAWN, LIMIT, GRACE, RADII, createGame, advance, drop, guide } from './physics.js';

const $ = id => document.getElementById(id);
const canvas = $('gameCanvas');
const ctx = canvas.getContext('2d');
const modal = document.querySelector('dialog');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const colors = ['#ff577d','#c497ff','#ffac54','#ff725a','#ffe264','#57e4ff','#75ff99'];
const key = 'watermelon-fall.best';
let best = 0;
try { best = Number(localStorage.getItem(key)) || 0; } catch {}
let game = createGame(), pointer = WIDTH / 2, drag = null, last = 0;
let dirty = true;

// Composite the original portrait and glass rim once, off the animation path.
function sprite(type, photo) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 256;
  const c = tile.getContext('2d');
  c.translate(128, 128);
  function circle(radius, fill) {
    c.beginPath();
    c.arc(0, 0, radius, 0, 2 * Math.PI);
    c.fillStyle = fill;
    c.fill();
  }
  const rim = c.createLinearGradient(-68,-110,74,108);
  for (const [pos,color] of [[0,'white'],[.18,colors[type]],[.52,'#222950'],[.78,colors[type]],[1,'#edffff']])
    rim.addColorStop(pos, color);
  circle(127, rim);
  circle(118, colors[type]);
  c.save();
  circle(108, '#253769');
  c.clip();
  if (photo) {
    const size = Math.min(photo.naturalWidth, photo.naturalHeight);
    c.drawImage(photo, (photo.naturalWidth-size)/2, (photo.naturalHeight-size)/2, size, size, -108,-108,216,216);
  } else {
    c.fillStyle = 'white';
    c.font = 'bold 86px system-ui';
    c.textAlign = 'center';
    c.fillText(type+1, 0, 30);
  }
  c.restore();
  const edge = c.createRadialGradient(0,0,66,0,0,126);
  edge.addColorStop(0,'#00000000');
  edge.addColorStop(.64,'#1111314a');
  edge.addColorStop(.88,'#ffffff11');
  edge.addColorStop(1,'#ffffff73');
  circle(126, edge);
  c.lineCap = 'round';
  for (const [r,a,b,width,color] of [[115,3.8,4.59,8,'#ffffffcf'],[115,4.73,4.83,6,'white'],[116,.5,1.51,5,'#ffffffbc']]) {
    c.beginPath();
    c.arc(0,0,r,a,b);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  return tile;
}

const tiles = RADII.map((_,i) => sprite(i));
RADII.forEach((_,i) => {
  const photo = new Image();
  photo.onload = () => {
    tiles[i] = sprite(i,photo);
    hud();
    dirty = true;
  };
  photo.src = '../../assets/images/games/bubble'+(i+1)+'.jpeg';
});

function hud() {
  $('score').textContent = game.score;
  $('best').textContent = best;
  const next = $('next').getContext('2d');
  next.clearRect(0,0,144,144);
  next.drawImage(tiles[game.next],2,2,140,140);
  const seq = $('sequence').getContext('2d');
  seq.clearRect(0,0,960,132);
  seq.strokeStyle = '#e2f5ffbc';
  seq.lineWidth = 6;
  seq.lineCap = seq.lineJoin = 'round';
  tiles.forEach((tile,i) => {
    const x = 56 + i * 141;
    seq.drawImage(tile,x-54,12,108,108);
    if (i===6) return;
    seq.beginPath();
    seq.moveTo(x+65,54);
    seq.lineTo(x+76,66);
    seq.lineTo(x+65,78);
    seq.stroke();
  });
}

function resize() {
  const scale = Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  ctx.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
  draw();
}
new ResizeObserver(resize).observe(canvas);
resize();
hud();

function draw() {
  ctx.clearRect(0,0,WIDTH,HEIGHT);
  ctx.lineCap = 'round';
  ctx.setLineDash([6,8]);
  ctx.strokeStyle = game.danger ? '#ff5274' : '#ffb1cb99';
  ctx.lineWidth = game.danger ? 3 : 1.5;
  ctx.beginPath();
  ctx.moveTo(8,LIMIT);
  ctx.lineTo(WIDTH-8,LIMIT);
  ctx.stroke();
  ctx.setLineDash([]);
  const warning = $('warning');
  warning.hidden = !game.danger;
  if (game.danger) warning.textContent = 'Limite · '+ Math.ceil(GRACE-game.danger)+' s';
  const hint = !game.drops && drag === null;
  $('hint').hidden = !hint;
  if (!game.over && !game.cooldown) {
    const {x,y,r} = guide(game,pointer);
    if (y >= SPAWN) {
      ctx.setLineDash([1,9]);
      ctx.strokeStyle = '#e5ffffad';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x,SPAWN+r);
      ctx.lineTo(x,hint ? 207 : y);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!hint) {
        ctx.beginPath();
        ctx.arc(x,y,r-1,0,Math.PI*2);
        ctx.fillStyle = colors[game.current]+'30';
        ctx.fill();
        ctx.strokeStyle = colors[game.current];
        ctx.stroke();
      }
    }
    ctx.globalAlpha = y < SPAWN ? .35 : 1;
    ctx.drawImage(tiles[game.current],x-r,SPAWN-r,2*r,2*r);
    ctx.globalAlpha = 1;
  }
  for (const b of game.balls) {
    const pulse = reduced.matches ? 0 : .055 * b.impact * Math.sin(9*b.impact);
    const w = b.r * (1+pulse), h = b.r * (1-pulse);
    ctx.drawImage(tiles[b.type],b.x-w,b.y-h,2*w,2*h);
  }
  for (const ev of game.events) {
    const t = ev.age / .68;
    ctx.globalAlpha = Math.min(1,2*(1-t));
    if (!reduced.matches) {
      ctx.strokeStyle = colors[ev.type];
      ctx.lineWidth = 3*(1-t);
      ctx.beginPath();
      ctx.arc(ev.x,ev.y,30+45*t,0,2*Math.PI);
      ctx.stroke();
      for (let i=0;i<10;i++) {
        const d = 35 + (35+i%3*12)*t;
        ctx.fillStyle = i%2 ? 'white' : colors[ev.type];
        ctx.beginPath();
        ctx.arc(ev.x+d*Math.cos(i*.628),ev.y+d*Math.sin(i*.628),3*(1-t),0,2*Math.PI);
        ctx.fill();
      }
    }
    ctx.font = 'bold 22px system-ui';
    ctx.fillStyle = 'white';
    ctx.strokeStyle = '#1b245e';
    ctx.lineWidth = 4;
    ctx.textAlign = 'center';
    const y = Math.max(26,ev.y-30-(reduced.matches?0:45*t));
    ctx.strokeText('+20',ev.x,y);
    ctx.fillText('+20',ev.x,y);
    ctx.globalAlpha = 1;
  }
}

function aim(e) {
  const rect = canvas.getBoundingClientRect();
  pointer = guide(game,(e.clientX-rect.left)*WIDTH/rect.width).x;
  dirty = true;
}
function release() {
  if (modal.open || !drop(game,pointer)) return;
  hud();
}
canvas.onpointerdown = e => {
  if (drag !== null || !e.isPrimary || e.button !== 0 || modal.open) return;
  drag = e.pointerId;
  canvas.setPointerCapture(drag);
  aim(e);
};
canvas.onpointermove = e => {
  if (e.pointerId === drag || (e.pointerType === 'mouse' && drag === null)) aim(e);
};
canvas.onpointerup = e => {
  if (drag !== e.pointerId) return;
  drag = null;
  aim(e);
  release();
};
canvas.onpointercancel = canvas.onlostpointercapture = e => {
  if (drag === e.pointerId) { drag = null; dirty = true; }
};

function panel(help = false) {
  drag = null;
  $('heading').textContent = game.over ? 'Partita finita' : help ? 'Come giocare' : 'Pausa';
  $('info').innerHTML = help ?
    '<p>Trascina per mirare e rilascia. Due foto uguali si uniscono e valgono 20 punti. L’ultima coppia libera spazio.</p><p>Se una bolla resta sopra la linea per due secondi, la partita finisce.</p><p>Da tastiera usa ← → e Spazio.</p>' :
    'Punti '+game.score+' · Record '+best;
  $('resume').textContent = game.over ? 'Gioca ancora' : 'Continua';
  $('restart').hidden = game.over || help || !game.drops;
  modal.showModal();
}
function reset() {
  game = createGame();
  pointer = WIDTH/2;
  hud();
  modal.close();
}
$('pause').onclick = () => panel();
$('help').onclick = () => panel(true);
$('restart').onclick = reset;
$('resume').onclick = () => game.over ? reset() : modal.close();
modal.oncancel = e => { if (game.over) e.preventDefault(); };
modal.onclose = () => {
  last = 0;
  dirty = true;
  canvas.focus({preventScroll:true});
};
document.onvisibilitychange = () => {
  last = 0;
  drag = null;
  dirty = true;
  if (document.hidden && game.drops && !modal.open) panel();
};
document.onkeydown = e => {
  if (modal.open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === 'Escape' && !e.repeat) return panel();
  if (e.target.closest('button,a')) return;
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    pointer = guide(game,pointer + (e.code === 'ArrowLeft' ? -12 : 12)).x;
    dirty = true;
  } else if (e.code === 'Space' || e.code === 'Enter') {
    if (!e.repeat) release();
  } else return;
  e.preventDefault();
};

function frame(now) {
  requestAnimationFrame(frame);
  if (modal.open || document.hidden) return;
  const dt = last ? Math.min(.1,(now-last)/1000) : 0;
  last = now;
  if (game.drops && (game.idle < .6 || game.events.length)) {
    const score = game.score;
    game.events = game.events.filter(ev => (ev.age += dt) < .68);
    advance(game,dt);
    if (game.score !== score) {
      if (game.score > best) {
        best = game.score;
        try { localStorage.setItem(key,best); } catch {}
      }
      hud();
    }
    dirty = true;
  }
  if (dirty) { draw(); dirty = false; }
  if (game.over) panel();
}
requestAnimationFrame(frame);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.warn);
