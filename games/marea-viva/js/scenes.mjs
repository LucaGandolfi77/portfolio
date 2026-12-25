// Background silhouette, particle outline and trajectory for each world.
const themes = {
  'marea-viva':['#35d6e8','M0 70Q25 37 50 70T100 70','M0 -7A7 7 0 1 1 -.1 -7M-4 -1Q-4 -4 0 -4','rise'],
  'oro-di-ra':['#ffbc4c','M0 86L27 31L46 66L73 12L100 86','M0 -9L6 0L0 9L-6 0ZM0 -5V5','sand'],
  'neon-rush':['#db75ff','M0 80V43H13V17H28V65H45V36H64V8H82V57H100','M3 -10L-7 1H-1L-4 10L7 -2H1Z','flash'],
  'dragon-peak':['#ff6935','M0 84L17 53L25 61L42 15L56 18L75 65L86 44L100 84','M0 9Q-10 5 0 -10Q0 -3 5 -4Q10 5 0 9Z','rise'],
  'candy-blast':['#ff84be','M0 64Q20 -25 44 61Q72 -52 100 64','M-5 0L-10 -5V5ZM5 0L10 5V-5ZM0 -5A5 5 0 1 0 .1 -5','bounce'],
  'wild-west':['#f4b675','M0 85L12 62L18 22H37L45 75L59 59L67 36H89L100 85','M0 -9L2 -3L9 -3L4 1L6 8L0 4L-6 8L-4 1L-9 -3H-2Z','sand'],
  'cosmic-collapse':['#999bff','M0 68Q50 -20 100 68','M-10 4Q-3 -5 9 -5Q8 2 -10 4ZM0 -6A6 6 0 1 0 .1 -6','orbit'],
  'krakens-treasure':['#49dabb','M0 61Q20 9 44 61Q30 28 68 23Q47 52 100 61','M-8 8Q-4 -9 5 -6Q11 -3 4 2Q5 -4 1 0L-2 8Z','rise'],
  'blood-moon':['#db385c','M0 82V42L11 12L22 42V65H39V32L49 0L59 32V65H77V42L88 12L100 42V82','M0 0L-10 -6L-7 3L-4 1L0 7L4 1L7 3L10 -6Z','flock'],
  'jurassic-gold':['#a7d755','M0 87Q3 41 31 39L14 17Q48 21 51 60Q59 14 95 9L73 43Q98 31 100 87','M-5 2Q-8 -6 0 -9L6 -3L1 0L5 5L-2 9Z','bounce'],
  'frozen-kingdom':['#91deff','M0 85L16 22L37 60L56 5L73 54L85 28L100 85','M0 -9V9M-8 -5L8 5M8 -5L-8 5M-3 -6L0 -3L3 -6M-3 6L0 3L3 6','snow'],
  'turbo-jackpot':['#ff9636','M0 82L35 25H55L20 82H45L80 25H100L65 82','M-11 -4H-3L3 0L-3 4H-11L-5 0ZM3 -4L10 0L3 4','race'],
  'arcane-academy':['#b88dff','M0 85V50L23 10L46 50V68H60V32L73 1L86 32V64L100 85','M0 -10L8 5H-8ZM0 10L-8 -5H8Z','orbit'],
  'pizza-mania':['#ff8146','M0 80V38L25 12L50 38V54L75 32L100 54V80','M-7 6Q-8 -8 8 -7Q7 7 -7 6ZM-8 8L4 -4','rise'],
  'valle-vento':['#9ed990','M0 74Q23 10 54 54T100 74','M-9 5Q-4 -10 9 -5Q6 8 -9 5ZM-9 5L5 -3','wind'],
  'manga-rush':['#efede5','M0 88L35 45L5 15L48 35L62 0L65 50L100 17L80 82','M-9 8L-1 -5L10 -9L6 2ZM-9 8L2 -1','flash']
};

export function scene(id,board) {
  const [color,profile,mark,mode] = themes[id];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sky = document.createElement('div');
  sky.className = 'world-sky';
  sky.setAttribute('aria-hidden','true');
  sky.style.setProperty('--hue',color);
  const icon = '<svg viewBox="-12 -12 24 24"><path d="'+mark+'"/></svg>';
  const layer = depth => {
    const hills = Array.from({length:6},(_,i)=>`<path transform="translate(${i*100} 0)" d="${profile}V102H0Z"/>`).join('');
    return `<svg class="horizon depth-${depth}" preserveAspectRatio="none" viewBox="0 0 600 100">${hills}</svg>`;
  };
  sky.innerHTML = layer(1)+layer(2)+Array.from({length:13},(_,i)=>
    `<i style="left:${(i*47)%100}%;top:${(i*31)%98}%;width:${9+i%4*4}px;animation-delay:-${i*1.7}s">${icon}</i>`).join('');
  sky.dataset.mode=mode;
  document.body.prepend(sky);
  const active = new Set();
  function track(node,frames,ms,delay=0) {
    const anim=node.animate(frames,{duration:ms,delay,fill:'both',easing:'ease-out'});
    active.add(anim);
    anim.onfinish=anim.oncancel=()=>{active.delete(anim);node.remove();};
  }
  function clear() {
    for(const a of active) a.cancel();
    active.clear();
  }
  reduced.addEventListener?.('change',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
  function spray(node=board, count=12) {
    if (!node || reduced.matches || document.hidden || !node.animate) return;
    const rect=node.getBoundingClientRect();
    const radius=Math.min(170,rect.width*.6+20);
    const center=node===board;
    for(let i=0;i<count && active.size<36;i++){
      const a=i*6.283/count;
      const x=Math.cos(a)*radius, y=Math.sin(a)*radius;
      const dx=mode==='race'?radius*1.5:mode==='wind'?radius:0;
      const dy=['rise','flock'].includes(mode)?-radius:mode==='snow'?radius:0;
      const spark=document.createElement('i');
      spark.className='world-spark';
      spark.setAttribute('aria-hidden','true');
      spark.style.cssText=`left:${rect.left+rect.width/2}px;top:${rect.top+rect.height/2}px;color:${i%3?color:'#fff'};width:${center?21:13}px`;
      spark.innerHTML=icon;
      document.body.append(spark);
      const frame=(u,v,r,opacity)=>({transform:`translate(${u}px,${v}px) rotate(${r}deg)`,opacity});
      const mid=mode==='orbit'?frame(-y,x,90,1):frame(x*.72,y*.72-(mode==='bounce'?radius*.55:0),mode==='flock'?0:45,1);
      track(spark,[frame(0,0,0,0),{...mid,offset:.46},frame(x+dx,y+dy,mode==='race'||mode==='flock'?0:195,0)],center?780:480,i*4);
    }
  }
  function cue(bonus=false) {
    if(reduced.matches || document.hidden || !sky.animate)return;
    const veil=document.createElement('div');
    veil.className='world-sweep';
    veil.style.background=`radial-gradient(ellipse,${color}55,transparent 68%)`;
    sky.append(veil);
    const axis=['wind','race','sand','flash'].includes(mode)?'X':'Y';
    const start=mode==='snow'?-75:75;
    track(veil,[{transform:`translate${axis}(${start}%)`,opacity:0},{opacity:1,offset:.42},{transform:`translate${axis}(${-start}%)`,opacity:0}],bonus?1450:850);
    if(bonus)spray(board,24);
  }
  return {spray,cue,clear};
}
