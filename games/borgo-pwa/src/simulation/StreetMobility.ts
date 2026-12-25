import { FIDENZA } from '../data/fidenza';
import { shops } from '../data/shops';
import { distance, laneRoute, mobilityGraph, segmentDistance, type Closure, type MapPoint,
  type MobilityGraph, type MobilityMode, type RoutePoint } from './MobilityGraph';

export type StreetKind = 'car' | 'bike' | 'walker' | 'bus' | 'van';
export type Axis = 'x' | 'z';
export type SignalPhase = 'green' | 'amber' | 'red';
const axisOf = (dx: number, dz: number): Axis => Math.abs(dx)>=Math.abs(dz)?'x':'z';
const mod = (x:number,n:number) => ((x%n)+n)%n;

/** Two exclusive phases with amber and all-red clearance. Clock is in game minutes. */
export function signalPhase(node: number, axis: Axis, minute: number): SignalPhase {
  const t=mod(minute+(node*7)%28,28);
  if(t<11)return axis==='x'?'green':'red';
  if(t<13)return axis==='x'?'amber':'red';
  if(t<14)return 'red';
  if(t<25)return axis==='z'?'green':'red';
  if(t<27)return axis==='z'?'amber':'red';
  return 'red';
}
export const schoolRush = (minute:number) => {
  const day=mod(Math.floor(minute/1440),7), t=mod(minute,1440);
  return day<5 && ((t>=750 && t<825)||(t>=955 && t<1005));
};
export const deliveryHours = (minute:number) => {
  const t=mod(minute,1440);return t>=360 && t<660;
};
export const busService = (minute:number) => {
  const t=mod(minute,1440);return t>=360 && t<1380;
};
export interface Crossing { node:number; axis:Axis; center:MapPoint; roadHeading:number; width:number; from:MapPoint; to:MapPoint }
export interface Stop { at:number; kind:'signal'|'park'|'bus'|'delivery'; node?:number; axis?:Axis; label?:string }
export interface StreetRoute { points: RoutePoint[]; lengths:number[]; length:number; stops:Stop[] }
export interface StreetActor {
  id:string; kind:StreetKind; route:StreetRoute; at:number; speed:number; desired:number;
  wait:number; lastStop:number; parked:number; x:number; z:number; heading:number; visible:boolean;
  crossing?: {node:number; axis:Axis}; period?:number; shift?:number; rushOnly?:boolean; retryAt?:number;
  /** Slowing down or held at a stop line: tail lights glow. */
  braking?:boolean;
  /** Seconds spent held up by the player in the lane, and when the driver may honk again. */
  blocked?:number; honkAt?:number;
  /** A walker stepping aside from a fast vehicle: unit offset direction and how far it is done (0..1). */
  dodgeX?:number; dodgeZ?:number; dodge?:number; dodgeUntil?:number; hop?:number;
}
/** The player's vehicle, when moving: walkers ahead step out of its way. */
export interface Threat { x:number; z:number; vx:number; vz:number }
const modeOf = (kind:StreetKind):MobilityMode => kind==='walker'?'foot':kind==='bike'?'bike':'car';
const rawStops=FIDENZA.furniture.filter(f=>f.type==='bus_stop');
const anchors:MapPoint[]=[
  {x:-300,z:2},{x:-90,z:70},{x:175,z:-116},{x:370,z:185},{x:20,z:-342},{x:157,z:401},{x:-234,z:600},{x:560,z:825}
];

export function makeStreetRoute(graph:MobilityGraph, waypoints:MapPoint[], mode:MobilityMode,
  closures:Closure[]=[], maxSnap=35):StreetRoute | null {
  const raw:RoutePoint[]=[];
  for(let i=1;i<waypoints.length;i++) {
    const part=graph.route(waypoints[i-1],waypoints[i],mode,closures,maxSnap);
    if(!part.length)return null;
    for(const p of part) {
      const prev=raw[raw.length-1];
      if(prev && distance(prev,p)<0.02) { if(p.node!==undefined)prev.node=p.node; continue; }
      raw.push({...p});
    }
  }
  if(raw.length<2)return null;
  const points=laneRoute(raw,mode), lengths=[0], stops:Stop[]=[];
  if(!graph.routeClear(points,mode))return null;
  for(let i=1;i<points.length;i++) {
    lengths.push(lengths[i-1]+distance(points[i-1],points[i]));
    const node=points[i].node;
    if(node!==undefined && graph.signals.has(node)) {
      const dx=raw[i].x-raw[i-1].x,dz=raw[i].z-raw[i-1].z;
      const at=Math.max(0,lengths[i]-(mode==='foot'?1.2:Math.min(5,raw[i].width/2+1.4)));
      stops.push({at,kind:'signal',node,axis:axisOf(dx,dz)});
    }
  }
  const length=lengths[lengths.length-1];
  if(length<30)return null;
  // Match actual bus-stop positions to the route, in both directions.
  if(mode==='car') for(const stop of rawStops) {
    let best=Infinity, at=0;
    for(let i=1;i<points.length;i++) {
      const hit=segmentDistance(stop,points[i-1],points[i]);
      if(hit.distance<best) { best=hit.distance;at=lengths[i-1]+hit.t*(lengths[i]-lengths[i-1]); }
    }
    if(best<12 && at>8 && at<length-8 && !stops.some(s=>s.kind==='bus'&&Math.abs(s.at-at)<18))
      stops.push({at,kind:'bus',label:'Fermata '+Math.round(stop.x)+', '+Math.round(stop.z)});
  }
  return {points,lengths,length,stops:stops.sort((a,b)=>a.at-b.at)};
}
export function sampleStreetRoute(route:StreetRoute, at:number) {
  const d=Math.max(0,Math.min(route.length,at));
  let lo=1, hi=route.lengths.length-1;
  while(lo<hi) { const mid=(lo+hi)>>1;if(route.lengths[mid]<d)lo=mid+1;else hi=mid; }
  const a=route.points[lo-1], b=route.points[lo], len=route.lengths[lo]-route.lengths[lo-1];
  const t=len>0?(d-route.lengths[lo-1])/len:0;
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,heading:Math.atan2(b.x-a.x,b.z-a.z)};
}

function blockedAhead(route:StreetRoute, at:number, closures:Closure[], horizon:number) {
  let prev=sampleStreetRoute(route,at);
  for(let d=5;d<=horizon;d+=5) {
    const next=sampleStreetRoute(route,mod(at+d,route.length));
    if(closures.some(c=>segmentDistance(c,prev,next).distance<c.radius+1))return true;
    prev=next;
  }
  return false;
}

function detour(graph:MobilityGraph, actor:StreetActor, closures:Closure[]):StreetRoute | null {
  const route=actor.route, here=sampleStreetRoute(route,actor.at);
  if(!blockedAhead(route,actor.at,closures,55)) return null;
  let skip=60;
  while(skip<Math.min(route.length*0.65,250) &&
    closures.some(c=>distance(sampleStreetRoute(route,mod(actor.at+skip,route.length)),c)<c.radius+12)) skip+=15;
  if(skip>=Math.min(route.length*0.65,250))return null;
  const rejoin=mod(actor.at+skip,route.length), target=sampleStreetRoute(route,rejoin);
  const alternate=makeStreetRoute(graph,[here,target],modeOf(actor.kind),closures);
  if(!alternate || distance(alternate.points[0],here)>4 ||
    distance(alternate.points[alternate.points.length-1],target)>4)return null;
  const points=[...alternate.points], lengths=[...alternate.lengths], stops=[...alternate.stops];
  const remaining=route.length-skip;
  const add=(p:RoutePoint)=> {
    const d=distance(points[points.length-1],p);
    if(d>0.01) {points.push(p);lengths.push(lengths[lengths.length-1]+d);}
  };
  // Follow the original circuit after the bypass, retaining its stop markers.
  const tail=route.points.map((p,i)=>({p,d:mod(route.lengths[i]-rejoin,route.length)}))
    .filter(x=>x.d>0.01 && x.d<remaining-0.01).sort((a,b)=>a.d-b.d);
  for(const x of tail)add(x.p);
  add({...here,width:route.points[0].width});
  const total=lengths[lengths.length-1], tailLength=total-alternate.length;
  for(const stop of route.stops) {
    const d=mod(stop.at-rejoin,route.length);
    if(d<remaining)stops.push({...stop,at:alternate.length+d/remaining*tailLength});
  }
  return {points,lengths,length:total,stops:stops.sort((a,b)=>a.at-b.at)};
}

function initialBus(actor:StreetActor, minute:number) {
  const period=actor.period!, phase=mod(minute-360+(actor.shift??0),period);
  let elapsed=0, previous=0;
  const stops=actor.route.stops.filter(s=>s.kind==='bus' && s.at>0).sort((a,b)=>a.at-b.at);
  for(const stop of stops) {
    const travel=(stop.at-previous)/7;
    if(phase<elapsed+travel) {actor.at=previous+(phase-elapsed)*7;return;}
    elapsed+=travel;
    if(phase<elapsed+3) {
      actor.at=stop.at;actor.wait=elapsed+3-phase;
      actor.lastStop=actor.route.stops.indexOf(stop);return;
    }
    elapsed+=3;previous=stop.at;
  }
  const end=elapsed+(actor.route.length-previous)/7;
  if(phase<end) actor.at=previous+(phase-elapsed)*7;
  else {
    actor.at=0;actor.wait=Math.max(0,period-phase);
    actor.lastStop=actor.route.stops.findIndex(s=>s.kind==='bus' && s.at===0);
  }
}

/** Nominal stop times. Real traffic can delay a service. */
export function busDepartures(route:StreetRoute, stopAt:number, minute:number, period:number, count=3) {
  if (!route.length || period<=0) return [];
  const previous=route.stops.filter(s=>s.kind==='bus' && s.at>0 && s.at<=stopAt).length;
  const offset=stopAt===0?0:stopAt/7+previous*3;
  let cycle=Math.ceil((minute-360-offset)/period);
  const result:number[]=[];
  for(let i=0;i<100 && result.length<count;i++,cycle++) {
    const departure=360+cycle*period+offset;
    if(busService(departure)) result.push(departure);
  }
  return result;
}
export class StreetMobility {
  readonly graph:MobilityGraph;
  readonly actors:StreetActor[]=[];
  private closures:Closure[]=[];
  private closureKey='';
  private lastMinute:number|null=null;
  /** Seconds of simulated time, for honk and dodge cooldowns. */
  private clock=0;
  private horns:{x:number;z:number}[]=[];
  private startles:{x:number;z:number}[]=[];
  /** Horn blasts and startled walkers since the last call. */
  drainEvents(){const e={horns:this.horns,startles:this.startles};this.horns=[];this.startles=[];return e;}
  readonly busStops: { position:MapPoint; route:StreetRoute; at:number; period:number; line:number }[]=[];
  readonly crossings: Crossing[]=[];
  /** Speed factor for vehicles: drivers go slowly in thick fog. */
  pace=1;
  constructor(graph=mobilityGraph()) {
    this.graph=graph;
    // Pick connected road loops around each district. Disconnected OSM fragments are skipped.
    for(const [area,anchor] of anchors.entries()) for(const kind of ['car','bike','walker','van'] as const) {
      const mode=modeOf(kind);
      const candidates=graph.nodes.map((p,id)=>({p,id,d:distance(p,anchor)}))
        .filter(({id,d})=>d>70 && d<420 && graph.nodes[id].edges.some(e=>{
          const mask=graph.edges[e].mask;return (mask & (mode==='car'?1:mode==='bike'?2:4))!==0;
        })).sort((a,b)=>a.d-b.d);
      const start=graph.project(anchor,mode,65);
      if(!start)continue;
      let route:StreetRoute|null=null;
      for(let attempt=0;attempt<6 && !route;attempt++) {
        const b=candidates[Math.floor(candidates.length*(0.16+attempt*0.12))]?.p;
        const c=candidates[Math.floor(candidates.length*(0.68-attempt*0.075))]?.p;
        if(!b||!c||distance(b,c)<50)continue;
        route=makeStreetRoute(graph,[start,b,c,start],mode);
      }
      if(!route)continue;
      const baseStops=route.stops.filter(s=>s.kind==='signal');
      route={...route,stops:[...baseStops]};
      if(kind==='car' || kind==='van') {
        let at=route.length*(kind==='van'?0.55:0.38);
        // Prefer a curb near a mapped shop or car park.
        const destinations=kind==='van'?shops:FIDENZA.areas.filter(a=>a.kind==='parking').map(a=>{
          let x=0,z=0;const n=a.poly.length/2;
          for(let i=0;i<a.poly.length;i+=2){x+=a.poly[i]/n;z+=a.poly[i+1]/n;}
          return {x,z};
        });
        let best=45;
        for(let d=12;d<route.length-12;d+=5) {
          const p=sampleStreetRoute(route,d);
          for(const place of destinations) {
            const gap=distance(p,place);
            if(gap<best) {best=gap;at=d;}
          }
        }
        route.stops.push({at,kind:kind==='van'?'delivery':'park'});
        route.stops.sort((a,b)=>a.at-b.at);
      }

      const count=kind==='car'?3:kind==='bike'?2:kind==='walker'?2:1;
      for(let j=0;j<count;j++) {
        this.add(kind,route,area*20+j+1);
        const actor=this.actors[this.actors.length-1];
        if(j===0) {
          actor.at=Math.min(route.length*0.1,kind==='car'?0:kind==='bike'?14:kind==='walker'?8:35);
          Object.assign(actor,sampleStreetRoute(route,actor.at));
        }
        if(kind==='car' && j===2)actor.rushOnly=true;
      }
    }
    // A scheduled shuttle uses real mapped stops, with a round trip on the road network.
    for(const [line,[a,b]] of [
      [{x:-292.4,z:-130.2},{x:-555,z:-204.8}],
      [{x:198.7,z:177.7},{x:389.3,z:205.9}]
    ].entries()) {
      const route=makeStreetRoute(graph,[a,b,a],'car');
      if(!route)continue;
      route.stops=route.stops.filter(s=>s.kind==='signal'||s.kind==='bus');
      route.stops.push({at:0,kind:'bus',label:'Capolinea'});
      route.stops.sort((a,b)=>a.at-b.at);

      const period=Math.ceil((route.length/7 + route.stops.filter(s=>s.kind==='bus').length*3 +
        route.stops.filter(s=>s.kind==='signal').length*7 + 15)/30)*30;
      for(const shift of [0,period/2]) {
        this.add('bus',route,this.actors.length+1);
        const bus=this.actors[this.actors.length-1];bus.period=period;bus.shift=shift;
      }
      for(const stop of route.stops.filter(s=>s.kind==='bus')) {
        const pose=sampleStreetRoute(route,stop.at);
        const position={x:pose.x+Math.cos(pose.heading)*2.4,z:pose.z-Math.sin(pose.heading)*2.4};
        this.busStops.push({position,route,at:stop.at,period:period/2,line:line+1});
      }
    }
    // Crossings are laid across the approach to a signalled junction.
    for(const node of graph.signals) {
      const n=graph.nodes[node];
      if(distance(n,anchors[0])>850 || node%3!==0)continue;
      const edge= n.edges.map(i=>graph.edges[i]).find(e=>(e.mask&1)!==0 && e.width>=5);
      if(!edge)continue;
      const other=graph.nodes[edge.a===node?edge.b:edge.a];
      const len=distance(n,other)||1, dx=(other.x-n.x)/len,dz=(other.z-n.z)/len;
      const setback=Math.min(5,len*0.45), cx=n.x+dx*setback,cz=n.z+dz*setback;
      const half=edge.width/2+0.65;
      const crossing:Crossing={node,axis:axisOf(dz,-dx),center:{x:cx,z:cz},roadHeading:Math.atan2(dx,dz),
        width:edge.width,from:{x:cx+dz*half,z:cz-dx*half},to:{x:cx-dz*half,z:cz+dx*half}};
      if(!graph.routeClear([crossing.from,crossing.to],'foot'))continue;
      this.crossings.push(crossing);
      if(this.crossings.length>28)continue;
      const length=distance(crossing.from,crossing.to);
      const points=[crossing.from,crossing.to,crossing.from].map(p=>({...p,width:1}));
      const route:StreetRoute={points,lengths:[0,length,length*2],length:length*2,stops:[]};
      this.add('walker',route,node+1000);
      this.actors[this.actors.length-1].crossing={node,axis:crossing.axis};
    }
  }
  private add(kind:StreetKind,route:StreetRoute,seed:number) {
    const at=mod(seed*137.508,route.length), pose=sampleStreetRoute(route,at);
    const desired=kind==='bus'?7:kind==='van'?6.5:kind==='car'?8.5:kind==='bike'?3.5:1.35;
    this.actors.push({id:kind+'-'+seed,kind,route,at,speed:0,desired,wait:0,lastStop:-1,
      parked:0,...pose,visible:true});
  }
  setClosures(closures:Closure[]) {
    const key=closures.map(c=>[c.x,c.z,c.radius].join(',')).join('/');
    if(key!==this.closureKey) {this.closureKey=key;this.closures=closures;
      for(const actor of this.actors)actor.retryAt=0;}
  }
  /** Reset stop state after sleeping or changing the clock, without replaying missed traffic. */
  update(dt:number,minute:number,observer:MapPoint,threat?:Threat|null) {
    this.clock+=dt;
    const first=this.lastMinute===null;
    const jumped=this.lastMinute!==null && (minute<this.lastMinute || minute-this.lastMinute>5);
    this.lastMinute=minute;
    const rush=schoolRush(minute);
    const poses=this.actors.map(a=>({x:a.x,z:a.z,heading:a.heading,visible:a.visible}));
    for(const [index,a] of this.actors.entries()) {
      if((first || jumped || !a.visible) && a.kind==='bus' && a.period && busService(minute)) {
        a.wait=0;a.lastStop=-1;initialBus(a,minute);
        const pose=sampleStreetRoute(a.route,a.at);Object.assign(a,pose);
      } else if(jumped) {a.wait=0;a.lastStop=-1;a.speed=0;a.at=mod(minute*2.7+index*137.508,a.route.length);}
      a.visible=a.kind==='bus'?busService(minute):a.kind==='van'?deliveryHours(minute):!a.rushOnly || rush;
      if(!a.visible) {a.speed=0;a.braking=false;continue;}
      if(a.kind==='walker')this.dodge(a,dt,threat);
      if(a.wait>0) {a.wait=Math.max(0,a.wait-dt);a.speed=0;a.braking=a.kind!=='walker'&&a.lastStop>=0&&a.route.stops[a.lastStop]?.kind==='signal';continue;}
      const mode=modeOf(a.kind);
      const lasting=this.closures.filter(c=>!c.hold);
      if(mode==='car' && a.kind!=='bus' && lasting.length && minute>=(a.retryAt??0) &&
        blockedAhead(a.route,a.at,lasting,55)) {
        const bypass=detour(this.graph,a,lasting);
        a.retryAt=minute+5;
        if(bypass) { a.route=bypass;a.at=0;a.lastStop=-1; }
      }
      if(a.crossing) {
        const half=a.route.length/2, at=mod(a.at,half);
        if(at<0.25 && signalPhase(a.crossing.node,a.crossing.axis,minute)!=='green') { a.speed=0; continue; }
      }
      const nearSchool=distance(a,{x:20,z:-342})<240 || distance(a,{x:157,z:401})<240;
      const target=a.desired*(rush && mode==='car'?(nearSchool?0.48:0.8):1)*(mode==='foot'?1:this.pace);
      let limit=target, nextIndex=-1, nextDistance=Infinity;
      for(const [i,s] of a.route.stops.entries()) {
        const d=mod(s.at-a.at,a.route.length);
        if(d<nextDistance && !(i===a.lastStop && (d>a.route.length-8 || (d<0.25 && s.kind!=='signal')))) {nextDistance=d;nextIndex=i;}
      }
      const stop=nextIndex>=0?a.route.stops[nextIndex]:undefined;
      const mustStop=stop && (stop.kind==='signal'
        ? signalPhase(stop.node!,stop.axis!,minute)!=='green'
        : stop.kind==='bus'?a.kind==='bus'
        : stop.kind==='park'?a.kind==='car':a.kind==='van');
      if(mustStop && nextDistance<target*target/5+5)
        limit=Math.min(limit,Math.sqrt(Math.max(0,5*(nextDistance-0.18))));
      // Closed streets are treated as temporary stop lines. Vehicles already inside may leave.
      if(mode==='car' && this.closures.length && blockedAhead(a.route,a.at,this.closures,target*target/5+5)) {
        const here=sampleStreetRoute(a.route,a.at);
        if(!this.closures.some(c=>distance(here,c)<c.radius))limit=0;
      }
      // Yield to the player when they are in the lane.
      if(mode!=='foot') {
        const dx=observer.x-a.x,dz=observer.z-a.z, fx=Math.sin(a.heading),fz=Math.cos(a.heading);
        const forward=dx*fx+dz*fz,lateral=Math.abs(dx*fz-dz*fx);
        const held=forward>0 && forward<14 && lateral<(mode==='bike'?0.9:1.55);
        if(held)
          limit=Math.min(limit,Math.sqrt(Math.max(0,5*(forward-(a.kind==='bus'?5:2.5)))));
        // A driver kept waiting by the player sounds the horn, then gives it a few seconds.
        a.blocked=held && limit<1 ? (a.blocked??0)+dt : 0;
        if(mode==='car' && a.blocked>1.4 && this.clock>=(a.honkAt??0)) {
          this.horns.push({x:a.x,z:a.z});a.honkAt=this.clock+6;
        }
      }
      // Follow the vehicle ahead, including queues at a red light.
      if(mode!=='foot') for(const [j,p] of poses.entries()) {
        if(j===index || !p.visible || modeOf(this.actors[j].kind)==='foot')continue;
        const dx=p.x-a.x,dz=p.z-a.z, fx=Math.sin(a.heading),fz=Math.cos(a.heading);
        const forward=dx*fx+dz*fz, lateral=Math.abs(dx*fz-dz*fx);
        if(forward>0 && Math.cos(p.heading-a.heading)>0.25 && lateral<(mode==='bike'?0.8:1.65))
          limit=Math.min(limit,Math.sqrt(Math.max(0,5*(forward-(a.kind==='bus'?6:4)))));
      }
      const before=a.speed;
      a.speed=Math.max(0,Math.min(limit,a.speed+dt*2.1));
      a.braking=mode!=='foot' && (a.speed<before-dt*.5 || (a.speed<.3 && limit<.5));
      let step=a.speed*dt;
      if(mustStop && stop && nextDistance<=step+0.2) {
        a.at=stop.at;a.speed=0;a.lastStop=nextIndex;
        if(stop.kind==='park')a.wait=14+(index%4)*4;
        else if(stop.kind==='bus')a.wait=stop.at===0 && a.period
          ? Math.max(3, a.period-mod(minute-360+(a.shift??0),a.period)) : 3;
        else if(stop.kind==='delivery')a.wait=12;
        else a.wait=0.1;
      } else {
        a.at=mod(a.at+step,a.route.length);
        if(a.lastStop>=0 && mod(a.at-a.route.stops[a.lastStop].at,a.route.length)>8) a.lastStop=-1;
      }
      const pose=sampleStreetRoute(a.route,a.at);
      a.x=pose.x;a.z=pose.z;a.heading=pose.heading;
      const parking=a.route.stops.find(s=>(s.kind==='park' || s.kind==='delivery') &&
        Math.min(mod(s.at-a.at,a.route.length),mod(a.at-s.at,a.route.length))<8);
      if(parking) {
        const gap=Math.min(mod(parking.at-a.at,a.route.length),mod(a.at-parking.at,a.route.length));
        const pull=(1-gap/8)*0.95;
        const x=a.x+Math.cos(a.heading)*pull,z=a.z-Math.sin(a.heading)*pull;
        if(this.graph.pointClear({x,z},0.85)) {a.x=x;a.z=z;}
      }
      // Do not simulate meshes based on observer distance. Visibility is handled by the renderer.
      void observer;
    }
  }
  private dodge(a:StreetActor,dt:number,threat?:Threat|null) {
    const active=(a.dodgeUntil??0)>this.clock;
    if(threat && !active) {
      const speed=Math.hypot(threat.vx,threat.vz);
      if(speed>3) {
        const ux=threat.vx/speed,uz=threat.vz/speed, rx=a.x-threat.x,rz=a.z-threat.z;
        const ahead=rx*ux+rz*uz, side=rx*uz-rz*ux;
        // Close enough to matter: within about two seconds of the bumper and near its path.
        if(ahead>0 && ahead<Math.max(6,speed*2) && Math.abs(side)<2.4) {
          const s=side>=0?1:-1;
          a.dodgeX=uz*s;a.dodgeZ=-ux*s;a.dodgeUntil=this.clock+2.6;
          a.wait=Math.max(a.wait,1.6);
          this.startles.push({x:a.x,z:a.z});
        }
      }
    }
    const target=(a.dodgeUntil??0)>this.clock?1:0;
    a.dodge=(a.dodge??0)+(target-(a.dodge??0))*Math.min(1,dt*(target?7:1.4));
    a.hop=target&&a.dodge<.97?Math.sin(a.dodge*Math.PI)*.2:0;
  }
  colliders(observer:MapPoint) {
    return this.actors.filter(a=>a.visible && a.kind!=='walker' && distance(a,observer)<70)
      .flatMap(a=>{
        const offsets=a.kind==='bus'?[-3.4,0,3.4]:a.kind==='van'?[-1.4,1.4]:a.kind==='car'?[-0.9,0.9]:[0];
        const radius=a.kind==='bus'?1.2:a.kind==='van'?1.0:a.kind==='car'?0.9:0.55;
        return offsets.map(d=>({kind:'circle' as const,x:a.x+Math.sin(a.heading)*d,z:a.z+Math.cos(a.heading)*d,r:radius}));
      });
  }
}
