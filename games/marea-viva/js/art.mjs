import { drawing } from './drawings.mjs';
const heroes = {
  'manga-rush':[4,1,2], 'valle-vento':[0,2,1],
  'marea-viva': ['jelly','puffer','crab'], 'oro-di-ra':[1,0,2], 'neon-rush':[2,0,3],
  'dragon-peak':[0,1,2], 'candy-blast':[0,2,4], 'wild-west':[0,3,5],
  'cosmic-collapse':[3,2,0], 'krakens-treasure':[2,1,5], 'blood-moon':[2,1,0],
  'jurassic-gold':[0,2,3], 'frozen-kingdom':[0,3,1], 'turbo-jackpot':[3,2,4],
  'arcane-academy':[1,0,3], 'pizza-mania':[3,0,1]
};

export function sprite(slot, index) {
  if (slot.drawn) return drawing(slot.id === 'manga-rush', index);
  const sea = slot.game === 'original';
  const position = sea ? 'center' : (index % 4 * 100 / 3) + '% ' + (index < 4 ? 0 : 100) + '%';
  return `<span aria-hidden="true" class="model" style="background-image:url(assets/${sea ? index : slot.id}.webp);background-position:${position};background-size:${sea ? 'contain' : '400% 200%'}"></span>`;
}

export function preview(slot) {
  return heroes[slot.id].map(i => sprite(slot,i)).join('');
}

export function burst(node, color, count = 12) {
  if (!node || matchMedia('(prefers-reduced-motion: reduce)').matches || !node.animate) return;
  const rect = node.getBoundingClientRect();
  for (let i=0; i<count; i++) {
    const spark = document.createElement('i');
    const angle = 2*Math.PI*i/count;
    const distance = Math.min(175,rect.width*.65+24) * (.6+Math.random()*.6);
    spark.style.cssText = `position:fixed;pointer-events:none;z-index:20;left:${rect.left+rect.width/2}px;top:${rect.top+rect.height/2}px;width:5px;height:9px;border-radius:60% 0;background:${i%3 ? color : '#fff5c3'};box-shadow:0 0 8px ${color}`;
    document.body.append(spark);
    const x = Math.cos(angle)*distance, y = Math.sin(angle)*distance;
    spark.animate([{transform:'scale(.3)'},{transform:`translate(${x*.8}px,${y*.8}px) rotate(140deg)`,opacity:1,offset:.55},
      {transform:`translate(${x}px,${y+45}px) rotate(300deg) scale(.3)`,opacity:0}],
      {duration:500+Math.random()*240,easing:'ease-out'}).onfinish=()=>spark.remove();
  }
}

export function panorama(slot) {
  if (slot.drawn) return '<div class="illustration">' + preview(slot) + '</div>';
  const file = slot.game === 'original' ? 'backdrop' : slot.id + '-stage';
  return '<img class="panorama" alt="" src="assets/' + file + '.webp">';
}
