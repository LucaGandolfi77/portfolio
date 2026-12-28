// Planar navigation. Altitude is only used for shells and scenery.
export const islands = [
  [-36,-40,9,'beacon'],[48,-55,13,'reef'],[-67,12,12,'reef'],
  [34,47,8,'beacon'],[-21,65,13,'reef'],[82,-6,9,'reef'],[6,-93,9,'reef'],
  ...[[-153,-165,20],[-205,-94,13],[-115,-67,16],[-68,-146,12],[12,-190,23],
    [89,-152,15],[174,-190,20],[204,-64,17],[114,-36,10],[185,27,19],
    [90,73,15],[210,140,12],[121,181,20],[43,132,17],[-31,197,12],
    [-94,107,21],[-171,57,13],[-126,-10,11],[-189,167,24],[-64,-210,11]]
    .map(([x,z,r],i)=>[x,z,r,i%4?'reef':'beacon'])
];
export const classes = {
  raider: {hp:60,speed:12,rate:2.8,damage:5,range:40,size:.68},
  rocket: {hp:100,speed:4,rate:9,damage:9,range:114,size:.95},
  fortress: {hp:540,speed:2,rate:6,damage:18,range:96,size:1.42},
  normal: {hp:75, speed:4, rate:6, damage:10, range:68, size:.86},
  fast: {hp:50, speed:8, rate:4, damage:6, range:46, size:.72},
  heavy: {hp:275, speed:2.8, rate:7, damage:16, range:77, size:1.13},
  sniper: {hp:75, speed:3, rate:8, damage:19, range:103, size:.87}
};
export const RELOAD = 2.45, REPAIR = 10, BOUND = 480;
export const fleet={
  flagship:{name:'Aurora',hp:100,knots:31,rate:RELOAD,damage:25,rounds:3,rudder:1.34,size:1},
  lampo:{name:'Lampo',hp:80,knots:44,rate:1.5,damage:21,rounds:2,rudder:1.88,size:.78},
  titan:{name:'Titano',hp:170,knots:22,rate:3.8,damage:36,rounds:4,rudder:.86,size:1.15},
  orion:{name:'Orione',hp:90,knots:34,rate:2.9,damage:48,rounds:2,rudder:1.2,size:.92}
};
export const modes=['campaign','capture','hunt','blitz','endless'];
const sectors=[{x:0,z:-55},{x:320,z:-248},{x:352,z:230}];
// Stagger outer islands and reserve clear water for each control point.
for(let row=-4;row<=4;row++)for(let col=-4;col<=4;col++){
  if(Math.max(Math.abs(row),Math.abs(col))<3)continue;
  const phase=row*17+col*13;
  const x=col*108+Math.round(28*Math.sin(phase));
  const z=row*108+Math.round(28*Math.cos(phase*1.6));
  const radius=11+Math.abs(phase)%13;
  if(sectors.some(s=>Math.hypot(s.x-x,s.z-z)<radius+52))continue;
  islands.push([x,z,radius,phase%5?'reef':'beacon']);
}
export const zone=g=>g.mode==='capture'?sectors[g.wave-1]:null;

export const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
export const angle = x => Math.atan2(Math.sin(x),Math.cos(x));
export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export const bearing = (a,b) => Math.atan2(a.x-b.x,a.z-b.z);
const vessel = (x,z,kind) => ({
  x,z,kind,yaw:0,vx:0,vz:0,speed:0,hp:100,size:1,reload:0,hit:0,...classes[kind]
});
export function createBattle(mode='campaign',kind='flagship') {
  const g = {
    mode, capture:0, player:{...vessel(0,8,kind),...fleet[kind],maxHp:fleet[kind].hp}, enemies:[], shells:[], events:[],
    time:0, wave:0, intermission:0, repair:0, salvo:0, nextShot:0,
    score:0, result:'', zoom:false, offset:0
  };
  wave(g);
  return g;
}

export function wave(g) {
  g.wave++;
  g.intermission=0;
  g.capture=0;
  const patrol=['normal','raider','rocket','fast','sniper','heavy','raider','rocket'];
  const lineup = g.mode==='hunt'?['fortress','raider','rocket','normal','fast']:
    g.mode==='capture'?[['normal','fast'],['rocket','raider','normal'],['heavy','rocket','raider','fast']][g.wave-1]:
    g.mode==='blitz'?['normal','raider','fast','rocket']:
    g.mode==='endless'?patrol.slice(0,Math.min(8,g.wave+2)):
    g.wave===1 ? ['normal','fast'] : g.wave===2 ?
    ['normal','fast','sniper'] : ['heavy','sniper','normal','fast'];
  const origin=zone(g)||g.player;
  const p = g.player;
  for (let i=0;i<lineup.length;i++) {
    // Spiral search keeps new arrivals clear of land, hulls and the player.
    for(let k=0;k<100;k++){
      const a = p.yaw + g.offset + ([0,-.87,1.14,2.38,-2.1,3.1,-1.5,.58][i]) + k*2.4;
      const r = (zone(g)?28:i===0?48:77) + k%4*4;
      const e = vessel(origin.x-Math.sin(a)*r,origin.z-Math.cos(a)*r,lineup[i]);
      if(distance(e,p)<21 || Math.max(Math.abs(e.x),Math.abs(e.z))>BOUND-4 ||
        islands.some(([x,z,r])=>Math.hypot(e.x-x,e.z-z)<r+7) ||
        g.enemies.some(b=>distance(e,b)<16)) continue;
      e.yaw = bearing(e,p);
      e.reload = 4+i*1.35;
      if(['heavy','fortress'].includes(e.kind)) e.barrage=1.6;
      e.side = i%2 ? -1 : 1;
      g.enemies.push(e);
      break;
    }
  }
}

function blocked(a,b){
  const dx=b.x-a.x,dz=b.z-a.z;
  return islands.some(([x,z,r])=>{
    const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
    return Math.hypot(a.x+dx*t-x,a.z+dz*t-z)<r;
  });
}
export function lock(g){
  let nearest=null, cost=Infinity;
  for(const e of g.enemies){
    const error=Math.abs(angle(bearing(g.player,e)-g.player.yaw-g.offset));
    const d=distance(g.player,e);
    if(error>(g.zoom ? .24 : .42) || d>150 || blocked(g.player,e)) continue;
    if(error+d*.001<cost){nearest=e;cost=error+d*.001}
  }
  return nearest;
}

// Pick the next contact in radar order. An island can still block the shot.
export function focusNext(g){
  if (!g.enemies.length) return;
  const previous = g.focus || lock(g);
  g.focus = g.enemies[(g.enemies.indexOf(previous)+1)%g.enemies.length];
}

export function fire(g){
  if(g.result || g.player.reload>0 || g.salvo) return false;
  g.player.reload=g.player.rate;
  g.salvo=g.player.rounds;g.nextShot=0;
  return true;
}
export function repair(g){
  if(g.result || g.repair>0 || g.player.hp>=g.player.maxHp) return false;
  g.player.hp=Math.min(g.player.maxHp,g.player.hp+30);
  g.repair=REPAIR;
  return true;
}

function launch(g,ship,target){
  const ally=ship===g.player, muzzle=5.32*ship.size;
  const yaw=ship.yaw+(ally?g.offset:0);
  const x=ship.x-Math.sin(ship.yaw)*3.56*ship.size;
  const z=ship.z-Math.cos(ship.yaw)*3.56*ship.size;
  let tx=x-95*Math.sin(yaw),tz=z-95*Math.cos(yaw);
  const speed=ally?(ship.kind==='orion'?126:g.zoom?103:77):39;
  if(target){
    const lead=ally?distance(ship,target)/speed:.3;
    tx=target.x+target.vx*lead;
    tz=target.z+target.vz*lead;
  }
  const theta=Math.atan2(x-tx,z-tz);
  const sx=x-Math.sin(theta)*(muzzle-3.56*ship.size);
  const sz=z-Math.cos(theta)*(muzzle-3.56*ship.size);
  const duration=Math.max(.08,Math.hypot(tx-sx,tz-sz)/speed);
  const shell={x:sx,z:sz,y:2*ship.size,vx:(tx-sx)/duration,vz:(tz-sz)/duration,
    vy:(.9-2*ship.size)/duration+5*duration,ally,damage:ship.damage,age:0};
  // The barrel and hull respond independently of the navigation hitbox.
  ship.recoil=1;
  ship.kickAngle=theta-ship.yaw;
  g.shells.push(shell);
  g.events.push({kind:'flash',ally,x:sx,z:sz,y:shell.y});
}

function navigate(b,dt){
  b.vx=-Math.sin(b.yaw)*b.speed;
  b.vz=-Math.cos(b.yaw)*b.speed;
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  for(const [x,z,r] of islands) push(b,{x,z},r+4.4*b.size,1);
  b.x=clamp(b.x,-BOUND,BOUND);
  b.z=clamp(b.z,-BOUND,BOUND);
  b.recoil=Math.max(0,(b.recoil||0)-dt/.42);
  b.hit=Math.max(0,b.hit-dt);
  b.reload=Math.max(0,b.reload-dt);
}
function push(a,b,min,ratio){
  const d=distance(a,b);
  if(d>=min) return;
  const dx=d?(a.x-b.x)/d:1, dz=d?(a.z-b.z)/d:0;
  a.x+=dx*(min-d)*ratio;a.z+=dz*(min-d)*ratio;
  b.x-=dx*(min-d)*(1-ratio);b.z-=dz*(min-d)*(1-ratio);
}
function intersects(s,b){
  const dx=s.x-b.x,dz=s.z-b.z;
  const cross=dx*Math.cos(b.yaw)-dz*Math.sin(b.yaw);
  const along=dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw);
  return s.y<=3.35*b.size && (cross/2.05)**2+(along/5.9)**2<=b.size*b.size;
}

export function tick(g,dt,throttle,turn){
  if(g.result)return;
  g.time+=dt;
  const p=g.player;
  g.repair=Math.max(0,g.repair-dt);
  p.yaw+=turn*dt*p.rudder;
  p.speed+=((throttle>0?p.knots/1.94:8)*throttle-p.speed)*(1-Math.exp(-dt*2.3));
  navigate(p,dt);
  if(g.focus){
    if(!g.enemies.includes(g.focus)) g.focus=null;
    else {
      const delta=angle(bearing(p,g.focus)-p.yaw-g.offset);
      g.offset=angle(g.offset+clamp(delta,-4*dt,4*dt));
    }
  }
  if(g.strike && (g.strike.left-=dt)<=0){
    const {x,z,r}=g.strike;
    if(distance(g.strike,p)<r){
      p.hp=Math.max(0,p.hp-45);
      p.hit=.36;
    }
    for(let i=0;i<7;i++){
      const radius=i?8:0;
      g.events.push({kind:i?'water':'hit',x:x+radius*Math.sin(i*1.047),y:.22,z:z+radius*Math.cos(i*1.047)});
    }
    g.strike=null;
  }
  for(const e of g.enemies){
    if(e.barrage!=null && distance(e,p)<110 && (e.barrage-=dt)<=0 && !g.strike){
      g.strike={x:p.x,z:p.z,r:13,left:3};
      e.barrage=e.kind==='fortress'?5:6.7;
    }
    const d=distance(e,p), a=bearing(e,p);
    let goal=a+e.side*(d<e.range*.48?1.95:d<e.range*.78?1.25:.12);
    for(const [x,z,r] of islands){
      if(Math.hypot(e.x-x,e.z-z)<r+12){
        const away=bearing({x,z},e);
        if(Math.cos(away-goal)<.4)goal=away+Math.sign(angle(goal-away)||1)*1.1;
      }
    }
    e.yaw+=clamp(angle(goal-e.yaw),-dt,dt);
    e.speed=classes[e.kind].speed;
    navigate(e,dt);
    push(p,e,5.7*(1+e.size),.5);
    if(e.reload<=0 && d<e.range && !blocked(e,p)){
      launch(g,e,p);
      if(e.kind==='rocket'){
        for(const side of [-1,1])launch(g,e,{...p,x:p.x+side*7*Math.cos(a),z:p.z-side*7*Math.sin(a)});
      }
      e.reload=e.rate;
    }
  }
  for(let i=0;i<g.enemies.length;i++)for(let j=i+1;j<g.enemies.length;j++)
    push(g.enemies[i],g.enemies[j],10,.5);
  if(g.salvo && (g.nextShot-=dt)<=0){
    launch(g,p,lock(g));
    g.salvo--;g.nextShot=.18;
  }
  for(let i=g.shells.length-1;i>=0;i--){
    const s=g.shells[i];
    s.age+=dt;s.x+=s.vx*dt;s.z+=s.vz*dt;
    s.y+=(s.vy-5*dt)*dt;s.vy-=10*dt;
    const hit=s.ally?g.enemies.find(e=>intersects(s,e)):intersects(s,p)?p:null;
    const land=islands.some(([x,z,r])=>Math.hypot(s.x-x,s.z-z)<r);
    if(!hit && !land && s.y>0 && s.age<5) continue;
    g.shells.splice(i,1);
    if(hit){
      hit.hp=Math.max(0,hit.hp-s.damage);
      hit.hit=.36;
      if(!hit.hp && s.ally){
        g.enemies.splice(g.enemies.indexOf(hit),1);
        g.score+=100;
      }
    }
    g.events.push({kind:hit&&!hit.hp?'sink':hit||land?'hit':'water',x:s.x,y:Math.max(.15,s.y),z:s.z,ally:s.ally});
  }
  if(!p.hp){g.result='lost';return}
  if(g.mode==='hunt' && !g.enemies.some(e=>e.kind==='fortress')){g.result='won';return}
  if(g.mode==='blitz'){
    if(g.score>=1200){g.result='won';return}
    if(g.time>=90){g.result='lost';return}
  }
  const objective=zone(g);
  if(objective){
    if(distance(p,objective)<=20)g.capture+=dt;
    if(g.capture<5)return;
    g.score+=250;
    if(g.wave===3){g.result='won';return}
    wave(g);
    return;
  }
  if(!g.enemies.length && !g.strike){
    if(!g.intermission)g.intermission=3;
    g.intermission-=dt;
    if(g.intermission<=0){
      if(g.mode==='campaign' && g.wave===3)g.result='won';
      else wave(g);
    }
  }
}
