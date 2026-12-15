import { identities, identityVariation, type IdentityWeight, type SoundKind } from '../data/districtIdentities';

type VoiceSpec = {filter:number; noise:number; notes:number[]; wave:OscillatorType; interval:number; level:number};
const voices:Record<SoundKind,VoiceSpec> = {
  bells:{filter:380,noise:.001,notes:[523.25,261.63,392],wave:'sine',interval:18,level:.016},
  market:{filter:950,noise:.008,notes:[330,392,440],wave:'triangle',interval:9,level:.006},
  shops:{filter:700,noise:.005,notes:[440,523,392],wave:'sine',interval:12,level:.006},
  rail:{filter:270,noise:.009,notes:[440,554,659,554],wave:'sine',interval:16,level:.013},
  music:{filter:500,noise:.003,notes:[293.66,349.23,440,392,349.23],wave:'triangle',interval:8,level:.012},
  river:{filter:1250,noise:.013,notes:[1760,2110,1900],wave:'sine',interval:13,level:.006},
  skate:{filter:1800,noise:.008,notes:[220,165,220],wave:'triangle',interval:10,level:.006},
  crowd:{filter:550,noise:.012,notes:[196,246.94,293.66,246.94],wave:'triangle',interval:12,level:.008},
  farm:{filter:300,noise:.008,notes:[146.83,164.81,146.83],wave:'triangle',interval:17,level:.005},
  forest:{filter:1500,noise:.007,notes:[1568,1865,1760],wave:'sine',interval:10,level:.006},
  home:{filter:430,noise:.004,notes:[349.23,440,392],wave:'sine',interval:19,level:.004},
  park:{filter:1100,noise:.007,notes:[1318,1568,1760],wave:'sine',interval:12,level:.005},
  civic:{filter:600,noise:.004,notes:[392,493.88],wave:'sine',interval:20,level:.005}
};
interface Channel {
  id:string|null; source:AudioBufferSourceNode; filter:BiquadFilterNode; gain:GainNode;
  timer:number; weight:number;
}

/** Three crossfading local sound layers, using only original synthesized sounds. */
export class DistrictSoundscape {
  private channels:Channel[]=[];
  private elapsed=0;
  constructor(private ctx:AudioContext, private master:AudioNode, private noise:AudioBuffer) {
    for(let i=0;i<3;i++) {
      const source=ctx.createBufferSource();source.buffer=this.noise;source.loop=true;
      source.playbackRate.value=.83+i*.23;
      const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.Q.value=.65;
      const gain=ctx.createGain();gain.gain.value=0;
      source.connect(filter).connect(gain).connect(master);
      source.start();
      this.channels.push({id:null,source,filter,gain,timer:3+i*2,weight:0});
    }
  }
  update(mix:IdentityWeight[],dt:number,night:boolean):void {
    this.elapsed+=dt;
    if(this.elapsed<.18)return;
    dt=this.elapsed;this.elapsed=0;
    const targets=new Map<string,number>();
    for(const entry of mix) if(identities[entry.id])targets.set(entry.id,entry.weight);
    const now=this.ctx.currentTime;
    for(const c of this.channels) {
      if(c.id && targets.has(c.id)) {c.weight=targets.get(c.id)!;targets.delete(c.id);}
      else c.weight=0;
    }
    for(const [id,weight] of targets) {
      const c=this.channels.find(v=>!v.id) ?? this.channels.filter(v=>v.weight===0)
        .sort((a,b)=>a.gain.gain.value-b.gain.gain.value)[0];
      if(!c)continue;
      c.id=id;c.weight=weight;c.timer=3+Math.random()*5;
      c.filter.frequency.setTargetAtTime(voices[identities[id].sound].filter*identityVariation(id).filter,now,.45);
    }
    for(const c of this.channels) {
      const kind=c.id?identities[c.id].sound:null;
      const spec=kind?voices[kind]:null;
      c.gain.gain.setTargetAtTime((spec?.noise??0)*c.weight*(night?.7:1),now,.55);
      if(!spec || !c.weight || !c.id) {
        if(c.gain.gain.value<.0002)c.id=null;
        continue;
      }
      c.timer-=dt;
      if(c.timer>0)continue;
      const variation=identityVariation(c.id);
      c.timer=spec.interval*variation.interval*(.8+Math.random()*.5)*(night?1.35:1);
      const volume=spec.level*c.weight*(night?.75:1);
      if(kind && ['skate','market','crowd','farm','home','river'].includes(kind)) {
        const source=this.ctx.createBufferSource();source.buffer=this.noise;
        source.playbackRate.value=kind==='skate'?1.8:kind==='farm'?.65:1.15;
        const filter=this.ctx.createBiquadFilter();filter.type='bandpass';
        filter.frequency.value=spec.filter*variation.filter;filter.Q.value=1.2;
        const env=this.ctx.createGain();const duration=kind==='skate'?1.1:.7;
        env.gain.setValueAtTime(.00001,now);
        env.gain.exponentialRampToValueAtTime(Math.max(.00002,volume*.8),now+.09);
        env.gain.exponentialRampToValueAtTime(.00001,now+duration);
        source.connect(filter).connect(env).connect(this.master);source.start(now);source.stop(now+duration+.02);
        source.onended=()=>{source.disconnect();filter.disconnect();env.disconnect();};
      }
      spec.notes.forEach((frequency,i)=>{
        const start=now+i*(kind==='bells'?.15:.19);
        const osc=this.ctx.createOscillator();osc.type=spec.wave;osc.frequency.value=frequency*variation.pitch;
        const env=this.ctx.createGain();env.gain.setValueAtTime(.00001,start);
        env.gain.exponentialRampToValueAtTime(Math.max(.00002,volume),start+.018);
        const duration=kind==='bells'?2.4:.38;
        env.gain.exponentialRampToValueAtTime(.00001,start+duration);
        osc.connect(env).connect(this.master);osc.start(start);osc.stop(start+duration+.03);
        osc.onended=()=>{osc.disconnect();env.disconnect();};
      });
    }
  }
}
