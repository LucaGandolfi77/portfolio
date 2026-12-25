import { drawing } from './drawings.mjs';

// Build one vector texture for all strips, with panel borders and pen hatching.
function texture() {
  const panel = (id,x,y,w,h) => {
    const art = drawing(true,id).match(/<svg.*<\/svg>/s)[0];
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="white" stroke="#18181a" stroke-width="4"/>`
      + art.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
  };
  const hatching = Array.from({length:16},(_,i) =>
    `<path d="M12 ${16+i*9}l${38-i%4*6} 4M238 ${16+i*9}l-${38-i%4*6} 4" stroke="#232326"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="250" height="300"><style>.shine{stroke:white}</style>
    <rect width="250" height="300" fill="#faf8ef"/>${panel(1,9,10,232,152)}${hatching}
    ${panel(3,9,172,108,118)}${panel(2,125,172,116,118)}</svg>`;
  return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
}

let paper;
export async function flipPage(board,clock,reveal) {
  if (clock.instant()) return reveal();
  paper ??= texture();
  const leaf=document.createElement('div');
  leaf.className='paper-fold';
  leaf.setAttribute('aria-hidden','true');
  const count=16;
  const strips=Array.from({length:count},(_,i)=>{
    const strip=document.createElement('i');
    strip.style.backgroundImage=paper;
    strip.style.backgroundSize=count*100+'% 100%';
    strip.style.backgroundPosition=i*100/(count-1)+'% 0';
    leaf.append(strip);
    return strip;
  });
  board.append(leaf);
  const width=leaf.clientWidth/count;
  let turned=false;
  function draw(t) {
    if(t>=.5 && !turned){ turned=true; reveal(); }
    const progress=t*t*(3-2*t);
    const bend=Math.sin(progress*Math.PI);
    let x=0,z=0;
    strips.forEach((strip,i)=>{
      const angle=Math.PI*progress + bend*(.5-i/(count-1))*1.28;
      strip.style.transform='translate3d('+x+'px,0,'+z+'px) rotateY('+(-angle)+'rad)';
      strip.style.setProperty('--shade',.28*Math.sin(angle)**2);
      x+=width*Math.cos(angle);
      z+=width*Math.sin(angle);
    });
    leaf.style.opacity=Math.min(1,t*9,(1-t)*8);
  }
  try { draw(0); await clock.tween(790,draw); }
  finally { leaf.remove(); }
}
