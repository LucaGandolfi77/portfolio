import { Quaternion, Vector3 } from 'three';
import { BELL_TOWER, STIRONE_CENTER } from '../data/town';
import { INTERIORS, type InteriorSpec } from '../data/interiors';
import { closedAt } from '../simulation/Seasons';

export type Point = {x:number; z:number; y?:number};
const cafes = INTERIORS.filter(room => room.isBar && !room.indoorOnly);
export function cafeAt(p:Point,hour:number) {
  let closest:InteriorSpec|undefined, radius=24;
  for(const cafe of cafes){
    const d=Math.hypot(p.x-cafe.exterior.x,p.z-cafe.exterior.z);
    if(d<radius && !closedAt(cafe,hour)){closest=cafe;radius=d;}
  }
  return closest;
}

export function relativePosition(out:Vector3, origin:Point, inverse:Quaternion, source:Point) {
  return out.set(source.x-origin.x,(source.y??1.5)-(origin.y??0)-1.5,source.z-origin.z)
    .applyQuaternion(inverse);
}

// Camera-relative coordinates keep the Web Audio listener at its default orientation.
function emitter(ctx:AudioContext, master:GainNode, range:number, reference:number) {
  const input=ctx.createGain(), filter=ctx.createBiquadFilter(), pan=ctx.createPanner();
  filter.type='lowpass';
  pan.distanceModel='inverse';pan.refDistance=reference;pan.rolloffFactor=.85;
  input.gain.value=0;
  input.connect(filter).connect(pan).connect(master);
  return {input,move(v:Vector3,muffled:boolean,enabled:boolean){
    const now=ctx.currentTime, d=v.length();
    const level=enabled?Math.min(1,Math.max(0,(range-d)/(range*.3))):0;
    input.gain.setTargetAtTime(level*(muffled?.34:1),now,.08);
    if(!level)return;
    // Equal-power panning is consistent across the mobile and desktop mixers.
    // Behind the camera, attenuate upper harmonics without flipping stereo.
    const rear = Math.max(0,v.z/Math.max(.01,d));
    filter.frequency.setTargetAtTime(muffled?710:14500/(1+3*d/range+2.6*rear),now,.09);
    pan.positionX.setTargetAtTime(v.x,now,.035);
    pan.positionY.setTargetAtTime(v.y,now,.035);
    pan.positionZ.setTargetAtTime(v.z,now,.035);
  }};
}

export class Acoustics {
  readonly tower;
  readonly water;
  readonly train;
  readonly cafe;
  readonly home;
  private nextHome=0;
  private sounding?:Point;
  readonly room:GainNode;
  private sends:GainNode[]=[];
  private inverse=new Quaternion();
  private v=new Vector3();
  private next=0;
  private lastRoom='';
  private nextVoice=0;
  private readonly bells={...BELL_TOWER,y:17};

  constructor(private ctx:AudioContext,master:GainNode){
    this.tower=emitter(ctx,master,680,75);
    this.water=emitter(ctx,master,150,55);
    this.train=emitter(ctx,master,260,48);
    this.home=emitter(ctx,master,12,4);
    this.cafe=emitter(ctx,master,24,5);
    this.room=ctx.createGain();this.room.connect(master);
    // Two damped reflection times. UI, radio and music bypass this send.
    for(const seconds of [.047,.083]){
      const delay=ctx.createDelay(.1), feedback=ctx.createGain(), damping=ctx.createBiquadFilter();
      const send=ctx.createGain();send.gain.value=0;
      delay.delayTime.value=seconds;feedback.gain.value=.56;damping.frequency.value=2450;
      this.room.connect(send).connect(delay).connect(damping).connect(master);
      damping.connect(feedback).connect(delay);
      this.sends.push(send);
    }
  }

  update(p:Point,orientation:Quaternion,room:InteriorSpec|null,train:Point,hour:number,eco:boolean,active:boolean,window?:Point){
    const now=this.ctx.currentTime;
    const key=active?(room?.id??'street'):'off';
    if(now<this.next && key===this.lastRoom)return;
    this.next=now+(eco?.1:.05);
    if(key!==this.lastRoom){
      this.lastRoom=key;
      const levels=key==='cripta'?[.31,.13]:key==='duomo'?[.19,.29]:room && active?[.05,0]:[0,0];
      this.sends.forEach((s,i)=>s.gain.setTargetAtTime(levels[i],now,.06));
    }
    this.inverse.copy(orientation).invert();
    const origin=room?.exterior??p;
    const local=(s:Point)=>relativePosition(this.v,origin,this.inverse,s);
    this.tower.move(local(this.bells),!!room,active);
    this.water.move(local(STIRONE_CENTER),!!room,active);
    this.train.move(local(train),!!room,active);
    // Finish each sound at its original window, even while walking past another flat.
    if(active && !room && window && now>=this.nextHome){
      this.nextHome=now+6+Math.random()*8;
      this.sounding=window;
      if(hour>=19)this.murmur(now,eco,this.home.input);
      else this.kitchen(now,hour<10);
    }
    const audible=active && !room && !!window && !!this.sounding;
    this.home.move(local(this.sounding??p),true,audible);
    if(!audible)this.sounding=undefined;
    const cafe=active?(room?(room.isBar?room:null):cafeAt(p,hour)):null;
    const source=cafe && room?{x:room.room.x+1.6,z:room.room.z-1}:cafe?.exterior;
    this.cafe.move(relativePosition(this.v,p,this.inverse,source??p),false,!!source);
    if(!source || now<this.nextVoice)return;
    this.nextVoice=now+1.2+Math.random()*2.6;
    this.murmur(now,eco);
  }

  // Two porcelain taps at breakfast, a lighter cutlery rattle during the day.
  private kitchen(now:number,breakfast:boolean) {
    const notes=breakfast?[893,1317]:[647,980,694];
    notes.forEach((hz,i)=>{
      const t=now+i*.21;
      const osc=this.ctx.createOscillator(), gain=this.ctx.createGain();
      osc.frequency.value=hz;
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.exponentialRampToValueAtTime(.043,t+.004);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.22);
      osc.connect(gain).connect(this.home.input);
      osc.start(t);osc.stop(t+.23);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
    });
  }

  // A pair of formants with irregular syllable envelopes, no recorded speech.
  private murmur(now:number,eco:boolean,output=this.cafe.input){
    const base=110+Math.random()*95;
    const voice=this.ctx.createOscillator(), envelope=this.ctx.createGain();
    voice.type='sawtooth';
    const count=3+Math.floor(Math.random()*4);
    for(let i=0;i<count;i++){
      const t=now+i*.145;
      voice.frequency.setTargetAtTime(base*(.9+Math.random()*.22),t,.03);
      envelope.gain.setValueAtTime(.0001,t);
      envelope.gain.linearRampToValueAtTime(.018+Math.random()*.009,t+.04);
      envelope.gain.linearRampToValueAtTime(.0001,t+.14);
    }
    for(const hz of eco?[590]:[520,1260]){
      const filter=this.ctx.createBiquadFilter();
      filter.type='bandpass';filter.frequency.value=hz+Math.random()*155;filter.Q.value=3;
      voice.connect(filter).connect(envelope);
    }
    envelope.connect(output);
    voice.start(now);voice.stop(now+count*.145);
    voice.onended=()=>{voice.disconnect();envelope.disconnect();};
  }
}
