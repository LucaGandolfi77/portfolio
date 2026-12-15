// A small, offline coin pusher. All prizes and tokens exist only in the game.
export const PUSHER_WIDTH=320, PUSHER_DEPTH=250, COIN_RADIUS=10;
export interface PusherCoin {x:number;y:number;vx:number;vy:number;age:number}
export interface PusherState {tokens:number;won:number;drops:number;phase:number;coins:PusherCoin[]}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
function initialCoins():PusherCoin[] {
  const coins:PusherCoin[]=[];
  for(let row=0;row<10;row++) for(let col=0;col<14;col++) {
    const x=12+col*22+(row%2?7:0),y=58+row*20;
    coins.push({x,y,vx:0,vy:0,age:1});
  }
  return coins;
}
export function readCoinPusher(raw?:Partial<PusherState>):PusherState {
  const number=(v:unknown,f:number,a:number,b:number)=>typeof v==='number' && Number.isFinite(v)?clamp(v,a,b):f;
  const coins=Array.isArray(raw?.coins)?raw.coins.slice(0,200).filter(c=>c && Number.isFinite(c.x) && Number.isFinite(c.y))
    .map(c=>({x:number(c.x,160,10,310),y:number(c.y,60,10,260),vx:0,vy:0,age:1})):initialCoins();
  return {tokens:Math.floor(number(raw?.tokens,16,0,9999)),won:Math.floor(number(raw?.won,0,0,1e9)),
    drops:Math.floor(number(raw?.drops,0,0,1e9)),phase:number(raw?.phase,0,0,Math.PI*2),coins};
}
export function pusherEdge(phase:number) {return 18+32*(.5+.5*Math.sin(phase));}
export class CoinPusher {
  private carry=0;
  constructor(readonly state:PusherState) {}
  drop(x:number):boolean {
    const s=this.state;
    if(s.tokens<1 || s.coins.length>=200 || s.coins.some(c=>Math.hypot(c.x-clamp(x,10,310),c.y-(pusherEdge(s.phase)+12))<19))return false;
    s.tokens--;s.drops++;s.coins.push({x:clamp(x,10,310),y:pusherEdge(s.phase)+12,vx:0,vy:12,age:0});
    return true;
  }
  refill() {if(this.state.tokens===0){this.state.tokens=5;return true}return false;}
  // Fixed small steps keep the collision response stable at varying frame rates.
  step(dt:number):number {
    this.carry+=clamp(dt,0,.05);
    let payout=0;
    while(this.carry>=1/90){this.carry-=1/90;payout+=this.tick(1/90);}
    return payout;
  }
  private tick(dt:number):number {
    const s=this.state,r=COIN_RADIUS;
    s.phase=(s.phase+dt*1.8)%(Math.PI*2);
    const edge=pusherEdge(s.phase),push=Math.max(0,16*Math.cos(s.phase)*1.8);
    for(const c of s.coins){
      c.age=Math.min(1,c.age+dt*3);c.x+=c.vx*dt;c.y+=c.vy*dt;
      const friction=Math.exp(-4.2*dt);c.vx*=friction;c.vy*=friction;
    }
    for(let iteration=0;iteration<3;iteration++) {
      for(let i=0;i<s.coins.length;i++)for(let j=i+1;j<s.coins.length;j++) {
        const a=s.coins[i],b=s.coins[j],dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
        if(d2>=4*r*r)continue;
        const d=Math.sqrt(d2)||.001,nx=d2?dx/d:0,ny=d2?dy/d:1,over=(2*r-d)*.5;
        a.x-=nx*over;a.y-=ny*over;b.x+=nx*over;b.y+=ny*over;
        const relative=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
        if(relative<0){const impulse=-relative*.55;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;}
      }
      for(const c of s.coins){
        c.x=clamp(c.x,r,PUSHER_WIDTH-r);
        if(c.y<edge+r){c.y=edge+r;c.vy=Math.max(c.vy,push*.75);}
      }
    }
    const before=s.coins.length;
    s.coins=s.coins.filter(c=>c.y<PUSHER_DEPTH+7);
    const won=before-s.coins.length;
    if(won){s.won+=won;s.tokens=Math.min(9999,s.tokens+won);}
    return won;
  }
}
