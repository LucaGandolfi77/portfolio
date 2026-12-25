export const colors=['#ff3959','#7886ff','#ff5556','#ffa51b','#fb3834','#b0df38','#ff9991','#ffd735','#66d95c'];
const shade=['#be1448','#4943bc','#e32650','#f06a09','#ce142c','#64b837','#fa6579','#f3920e','#23aa65'];
const ink=['#84233d','#373280','#ac223b','#bb550e','#97242b','#387a31','#c54951','#b46d16','#10654c'];
const sprites=new Map();

// Paint once at high resolution, including a transparent margin for stems.
function sprite(n,blink) {
  const img=document.createElement('canvas');
  img.width=img.height=384;
  const c=img.getContext('2d');
  c.translate(192,192); c.scale(1.28,1.28);
  c.lineCap=c.lineJoin='round';
  function paint(p,fill,border,w=6) {
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(border){c.strokeStyle=border;c.lineWidth=w;c.stroke(p)}
  }
  function oval(x,y,w,h,fill,rot=0,border) {
    const p=new Path2D();
    p.ellipse(x,y,w,h,rot,0,Math.PI*2);
    paint(p,fill,border);
  }
  const path=(d,...args)=>paint(new Path2D(d),...args);
  const grad=c.createRadialGradient(-32,-46,3,-14,-22,119);
  grad.addColorStop(0,['#ff9390','#b8ccff','#ff9983','#ffdf61','#ff8a59','#ecff76','#ffe3b1','#fff583','#c1f878'][n]);
  grad.addColorStop(.64,colors[n]);grad.addColorStop(1,shade[n]);
  const body=new Path2D([
    'M0 -88 C115 -123 140 95 0 98 C-140 95 -115 -123 0 -88Z',
    '', 'M0 -90 C158 -90 82 96 0 98 C-82 96 -158 -90 0 -90Z','',
    'M0 -82 C104 -131 127 14 67 81 Q41 107 0 93 Q-41 107 -67 81 C-127 14 -104 -131 0 -82Z',
    'M0 -101 C58 -101 52 -53 80 -19 C127 52 75 98 0 98 C-75 98 -127 52 -80 -19 C-52 -53 -58 -101 0 -101Z',
    'M0 -74 C117 -136 149 53 0 99 C-149 53 -117 -136 0 -74Z',
    'M0 -94 C128 -94 129 98 0 98 C-129 98 -128 -94 0 -94Z',''
  ][n]);
  if(n===1||n===3||n===8)body.arc(0,0,97,0,Math.PI*2);
  paint(body,grad,ink[n],7);
  c.save();c.clip(body);
  if(n===8) {
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      path('M7 -98 Q56 -67 49 -20 Q35 -65 7 -70Z M26 -100 C98 -62 60 -27 104 -2 L97 58 Q56 24 61 -21 Q51 -77 26 -100 M10 99 Q54 67 47 45 Q75 68 39 100 M69 82 L86 18 L90 70Z','#138351');
      c.restore();
    }
    path('M-14 -99 L-6 -54 L2 -39 L15 -100 M-9 99 L1 63 L13 99','#138351');
  }
  if(n===7)for(let i=-180;i<=180;i+=38)for(const s of [-1,1])
    path('M'+(i-100*s)+' -100 l'+200*s+' 200',null,'#ef8a1859',4);
  if(n===6)path('M0 -75 Q40 -56 32 -25',null,'#ef786c',5);
  if([2,3,5].includes(n))for(let i=0;i<32;i++){
    const a=i*2.4,r=52+i%4*11,x=Math.cos(a)*r,y=Math.sin(a)*r;
    if(Math.abs(x)>62||y<-28||y>48)oval(x,y,n===2?4:3,n===2?8:3,n===2?'#ffe987':'#a44b0038',x/170);
  }
  c.restore();
  if(n===1)path('M-33 -67 L-11 -64 L2 -79 L11 -62 L34 -62 L18 -48 L24 -33 L0 -40 L-19 -34 L-15 -51Z','#49429f');
  if([0,3,4,5,6].includes(n)){
    path('M0 -79 Q-5 -107 14 -121',null,'#6e4122',10);
    path('M3 -98 Q28 -136 67 -116 Q46 -77 3 -98','#74cf43','#287243',5);
    path('M10 -99 L43 -110',null,'#389545',4);
  }
  if(n===2||n===7) {
    c.save();c.scale(1,n===7?1.12:.9);
    path('M0 -64 Q-33 -49 -74 -66 L-38 -87 L-65 -118 Q-25 -117 -17 -103 L0 -129 L21 -101 Q37 -119 65 -117 L37 -87 L73 -66 Q33 -48 13 -67 L0 -45Z','#54bf4c','#257042');
    c.restore();
  }
  oval(-56,-46,19,10,'#ffffffaa',-.82);
  oval(-35,-60,6,5,'#ffffffba');
  const dark='#402533';
  c.translate(0,n===2?0:8);
  for(const s of [-1,1]){
    oval(s*49,20,15,8,n===4||n===0?'#ff998e':'#ff777dcb');
    c.save();c.scale(s,1);
    if(blink||n===3) path('M21 5 Q31 -12 41 5',null,dark,7);
    else {
      oval(31,1,9,13,dark);
      oval(31-s*3,-4,3.3,4,'white');
    }
    c.restore();
  }
  if([0,3,5,8].includes(n)){
    path('M-15 13 Q0 16 15 13 C13 39 -13 39 -15 13Z',dark,dark,4);
    path('M-9 25 Q0 19 9 25 Q0 36 -9 25','#ff8494');
  } else path(n===1?'M-14 14 Q-9 25 0 16 Q8 25 14 14':'M-12 14 Q0 31 12 14',null,dark,6);
  return img;
}
export function drawFruit(c,n,x,y,r,angle=0,blink=false) {
  const key=n+(blink?10:0);
  if(!sprites.has(key))sprites.set(key,sprite(n,blink));
  c.save(); c.translate(x,y); c.rotate(angle);
  c.drawImage(sprites.get(key),-1.5*r,-1.5*r,3*r,3*r);
  c.restore();
}
