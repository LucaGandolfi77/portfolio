import {drawFruit,colors} from './art.js';
import {radii,landing,spawn,line,W,aim} from './game.js';

const c=document.querySelector('#board').getContext('2d');
const ink='#16534d';
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
export const narrow=matchMedia('(max-aspect-ratio:6/5)');
export function wheel() {
  const canvas=document.querySelector('#wheel'), row=narrow.matches;
  canvas.width=row?880:420;
  canvas.height=row?110:420;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<9;i++){
    const a=i*Math.PI/4;
    const x=row?48+98*i:i===8?210:210+154*Math.sin(a);
    const y=row?58:i===8?210:210-154*Math.cos(a);
    drawFruit(ctx,i,x,y,row?36:i===8?76:41);
    if(i===8) break;
    ctx.save();
    ctx.translate(x,y);
    if(!row)ctx.rotate(i===7?Math.PI/4:a+.39);
    ctx.translate(row?50:i===7?61:59,0);
    ctx.fillStyle='#78a584';
    ctx.fill(new Path2D('M-7 -10L8 0L-7 10Z'));
    ctx.restore();
  }
}
export function preview(n) {
  const ctx=document.querySelector('#next').getContext('2d');
  ctx.clearRect(0,0,200,200);
  drawFruit(ctx,n,100,106,77);
}
function box(x,y,w,h,r,fill,border,width=4) {
  c.beginPath();c.roundRect(x,y,w,h,r);
  c.fillStyle=fill;c.fill();
  if(border){c.lineWidth=width;c.strokeStyle=border;c.stroke()}
}
function label(text,x,y,size,color) {
  c.font=size+'px Lilita, sans-serif';c.textAlign='center';
  c.lineWidth=5;c.strokeStyle='#fffdeb';c.strokeText(text,x,y);
  c.fillStyle=color;c.fillText(text,x,y);
}
function basket(g) {
  box(-7,582,434,34,17,'#27624b44');
  box(-12,93,444,512,[6,6,34,34],'#fdfff4ad',ink,5);
  box(-7,97,434,501,[6,6,30,30],'#ffffff44','#fff',6);
  box(0,103,420,489,[0,0,24,24],'#fff9d435','#6ab5a5',2);
  box(-17,88,454,18,9,'#a4e7d6',ink,4);
  box(-12,91,444,6,3,'white');
  box(7,150,6,80,3,'#ffffffaa');
  box(7,239,6,16,3,'#ffffffaa');
  box(402,305,7,93,3,'#ffffff99');
  const alert=g.danger>0;
  if(alert)box(0,108,W,22,1,'#ff453d55');
  c.beginPath();c.setLineDash([9,9]);c.moveTo(6,line);c.lineTo(W-6,line);
  c.strokeStyle=alert?'#dd253d':'#ed856b';c.lineWidth=alert?5:3;c.stroke();c.setLineDash([]);
  box(-5,587,430,23,11,'#dd8b43','#774930',4);
  box(-1,589,422,10,5,'#ffc86a');
  for(const x of [18,392,83,242])box(x,601,15,3,2,'#ac653b');
}
export function render(g,pointer,time,fx) {
  c.setTransform(2,0,0,2,40,0);
  c.lineJoin=c.lineCap='round';
  c.clearRect(-20,0,460,620);
  basket(g);
  const x=aim(g,pointer),r=radii[g.current],y=landing(g,x);
  if(g.left && !g.result){
    c.strokeStyle='#227766a6';c.lineWidth=4;c.setLineDash([2,10]);
    c.beginPath();c.moveTo(x,spawn+r);c.lineTo(x,y);c.stroke();c.setLineDash([]);
    c.lineWidth=2;c.fillStyle=colors[g.current]+'47';
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.stroke();
    if(g.cool<=0)drawFruit(c,g.current,x,spawn+(reduce.matches?0:Math.sin(time*3)*2),r);
  }
  g.balls.forEach((b,i)=>{
    const t=Math.min(1,b.age*5);
    const scale=reduce.matches?1:1+Math.sin(t*Math.PI)*.1;
    drawFruit(c,b.level,b.x,b.y,b.r*scale,b.angle,!reduce.matches&&(time+i*1.7)%4.5<.12);
  });
  for(const f of fx){
    const t=f.age;
    if(!reduce.matches)for(let i=0;i<14;i++){
      const a=i*2.4,d=(45+i%5*15)*Math.sqrt(t*2);
      c.fillStyle=i%2?'#ffbf25':colors[f.level%9];
      c.beginPath();c.arc(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d+90*t*t,5*(1-t),0,7);c.fill();
    }
    c.globalAlpha=Math.min(1,(1-t)*3);
    label('+'+f.points,Math.max(53,Math.min(367,f.x)),f.y-35-75*t,33,ink);
    c.globalAlpha=1;
  }
  if(g.danger)label('! '+Math.ceil(2.5-g.danger),210,165,34,'#e32848');
  else if(g.chain>0 && g.combo>1){
    const cx=x<210?342:78;
    label('Combo ×'+g.combo,cx,51,26,'#d5314a');
    box(cx-49,62,98*g.chain/1.6,6,3,'#ff5362');
  }
}
