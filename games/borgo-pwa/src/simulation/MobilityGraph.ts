import { FIDENZA, type FidenzaRoad } from '../data/fidenza';

export type MobilityMode = 'car' | 'bike' | 'foot';
export type MapPoint = { x: number; z: number };
/** A closed stretch of road. `hold`: only for a moment (a level crossing) — wait, don't detour. */
export type Closure = MapPoint & { radius: number; hold?: boolean };
export type RoutePoint = MapPoint & { node?: number; width: number };
type Node = MapPoint & { edges: number[] };
type Edge = { a: number; b: number; length: number; width: number; mask: number; road: string };
type Segment = { a: MapPoint; b: MapPoint; width: number; mask: number; road: string; cuts: number[] };
const bits: Record<MobilityMode, number> = { car: 1, bike: 2, foot: 4 };
const CELL = 40;
export const distance = (a: MapPoint, b: MapPoint) => Math.hypot(a.x-b.x, a.z-b.z);
const mix = (a: MapPoint, b: MapPoint, t: number): MapPoint =>
  ({ x: a.x+(b.x-a.x)*t, z: a.z+(b.z-a.z)*t });

function roadMask(kind: string) {
  if (kind === 'footway' || kind === 'pedestrian') return 4;
  if (kind === 'cycleway') return 2 | 4;
  return 1 | 2 | 4;
}
function cells(a: MapPoint, b: MapPoint, visit: (key: string) => void) {
  for (let x=Math.floor(Math.min(a.x,b.x)/CELL);x<=Math.floor(Math.max(a.x,b.x)/CELL);x++)
    for (let z=Math.floor(Math.min(a.z,b.z)/CELL);z<=Math.floor(Math.max(a.z,b.z)/CELL);z++) visit(x+','+z);
}
function intersect(a: Segment, b: Segment): [number, number] | null {
  const x=a.b.x-a.a.x, z=a.b.z-a.a.z, u=b.b.x-b.a.x, v=b.b.z-b.a.z;
  const den=x*v-z*u;
  if (Math.abs(den)<1e-7) return null;
  const dx=b.a.x-a.a.x, dz=b.a.z-a.a.z;
  const t=(dx*v-dz*u)/den, s=(dx*z-dz*x)/den;
  return t>=-1e-6 && t<=1.000001 && s>=-1e-6 && s<=1.000001
    ? [Math.max(0,Math.min(1,t)),Math.max(0,Math.min(1,s))] : null;
}
export function segmentDistance(p: MapPoint, a: MapPoint, b: MapPoint) {
  const dx=b.x-a.x, dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz || 1)));
  const point=mix(a,b,t);
  return { point, t, distance: distance(p,point) };
}
class Heap {
  private items: { id: number; score: number }[] = [];
  push(id: number, score: number) {
    const item={id,score}, a=this.items;
    let i=a.length; a.push(item);
    while(i>0) { const p=(i-1)>>1; if(a[p].score<=score) break; a[i]=a[p]; i=p; }
    a[i]=item;
  }
  pop() {
    const a=this.items, first=a[0], last=a.pop()!;
    if(a.length) {
      let i=0;
      while(i*2+1<a.length) {
        let c=i*2+1;
        if(c+1<a.length && a[c+1].score<a[c].score)c++;
        if(a[c].score>=last.score)break;
        a[i]=a[c];i=c;
      }
      a[i]=last;
    }
    return first;
  }
  get size() { return this.items.length; }
}

/** Shared OSM snapshot graph. The source has no elevation or one-way tags. */
export class MobilityGraph {
  readonly nodes: Node[] = [];
  readonly edges: Edge[] = [];
  private grid = new Map<string, number[]>();
  readonly signals = new Set<number>();
  private clearanceApplied=false;
  private free?: (x:number,z:number,radius:number)=>boolean;

  constructor(roads: Pick<FidenzaRoad,'id'|'kind'|'pts'|'w'>[] = FIDENZA.roads) {
    const segments: Segment[] = [];
    const buckets = new Map<string, number[]>();
    for (const road of roads) for (let i=2;i<road.pts.length;i+=2) {
      const a={x:road.pts[i-2],z:road.pts[i-1]}, b={x:road.pts[i],z:road.pts[i+1]};
      if(distance(a,b)<0.05)continue;
      const segment: Segment={a,b,width:road.w,mask:roadMask(road.kind),road:road.id,cuts:[0,1]};
      const candidates=new Set<number>();
      cells(a,b,key=>{ for(const index of buckets.get(key)??[]) candidates.add(index); });
      for(const index of candidates) {
        const other=segments[index];
        if(other.road===road.id)continue;
        const hit=intersect(segment,other);
        if(hit) { segment.cuts.push(hit[0]); other.cuts.push(hit[1]); }
      }
      const index=segments.length; segments.push(segment);
      cells(a,b,key=>{ const list=buckets.get(key)??[]; list.push(index); buckets.set(key,list); });
    }
    const ids=new Map<string,number>(), pairs=new Set<string>();
    const node=(p: MapPoint) => {
      // Centimetre snapping joins the same OSM junction across polylines.
      const key=Math.round(p.x*100)+','+Math.round(p.z*100);
      let id=ids.get(key);
      if(id===undefined) { id=this.nodes.length; ids.set(key,id); this.nodes.push({...p,edges:[]}); }
      return id;
    };
    for(const s of segments) {
      const cuts=[...new Set(s.cuts.map(t=>Math.round(t*1e8)/1e8))].sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i++) {
        const p=mix(s.a,s.b,cuts[i-1]), q=mix(s.a,s.b,cuts[i]);
        if(distance(p,q)<0.05)continue;
        const a=node(p), b=node(q);
        const key=Math.min(a,b)+','+Math.max(a,b)+','+s.mask;
        if(a===b || pairs.has(key))continue;
        pairs.add(key);
        const edge=this.edges.length;
        this.edges.push({a,b,length:distance(p,q),width:s.width,mask:s.mask,road:s.road});
        this.nodes[a].edges.push(edge); this.nodes[b].edges.push(edge);
        cells(p,q,k=>{const list=this.grid.get(k)??[];list.push(edge);this.grid.set(k,list);});
      }
    }
    this.nodes.forEach((n,id)=>{
      const roads=new Set(n.edges.map(e=>this.edges[e]).filter(e=>(e.mask&1)!==0 && e.width>=5).map(e=>e.road));
      // Signals at larger junctions only, with a stable spatial selection.
      if(roads.size>=2 && n.edges.filter(e=>(this.edges[e].mask&1)!==0).length>=3 &&
        Math.abs(Math.round(n.x*3+n.z*7))%4===0) this.signals.add(id);
    });
  }

  /** Remove edges whose lanes intersect the collision map. Run once after world construction. */
  applyClearance(free:(x:number,z:number,radius:number)=>boolean) {
    if(this.clearanceApplied)return;
    this.clearanceApplied=true;
    this.free=free;
    for(const edge of this.edges) {
      const a=this.nodes[edge.a], b=this.nodes[edge.b], dx=(b.x-a.x)/edge.length, dz=(b.z-a.z)/edge.length;
      const count=Math.max(1,Math.ceil(edge.length/3));
      for(const mode of ['car','bike','foot'] as const) {
        const bit=bits[mode];
        if(!(edge.mask&bit))continue;
        const offset=mode==='foot'?(edge.width<3?0:edge.width/2+0.65)
          :mode==='bike'?Math.min(edge.width*0.39,2.1):Math.min(edge.width*0.24,2.1);
        const radius=mode==='car'?0.85:mode==='bike'?0.4:0.3;
        let clear=true;
        for(let i=0;i<=count && clear;i++) {
          const t=i/count, x=a.x+(b.x-a.x)*t, z=a.z+(b.z-a.z)*t;
          for(const side of [-1,1]) if(!free(x+dz*offset*side,z-dx*offset*side,radius)) {clear=false;break;}
        }
        if(!clear)edge.mask &= ~bit;
      }
    }
  }

  routeClear(points:MapPoint[], mode:MobilityMode) {
    if(!this.free)return true;
    const radius=mode==='car'?0.85:mode==='bike'?0.4:0.3;
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(distance(a,b)));
      for(let j=0;j<=n;j++) {
        const p=mix(a,b,j/n);
        if(!this.free(p.x,p.z,radius))return false;
      }
    }
    return true;
  }
  pointClear(p:MapPoint,radius:number) { return !this.free || this.free(p.x,p.z,radius); }

  private snap(p: MapPoint, mode: MobilityMode, max: number, closures: Closure[]) {
    let best: { edge: number; point: MapPoint; t: number; distance: number } | null=null;
    const seen=new Set<number>();
    cells({x:p.x-max,z:p.z-max},{x:p.x+max,z:p.z+max},key=>{
      for(const id of this.grid.get(key)??[]) {
        if(seen.has(id))continue; seen.add(id);
        const e=this.edges[id];
        if(!(e.mask&bits[mode]) || this.blocked(this.nodes[e.a],this.nodes[e.b],closures))continue;
        const hit=segmentDistance(p,this.nodes[e.a],this.nodes[e.b]);
        if(hit.distance<=max && (!best || hit.distance<best.distance))best={edge:id,...hit};
      }
    });
    return best as { edge: number; point: MapPoint; t: number; distance: number } | null;
  }
  private blocked(a: MapPoint,b: MapPoint,closures: Closure[]) {
    return closures.some(c=>segmentDistance(c,a,b).distance<c.radius);
  }

  /** Route between projections on the nearest permitted edges. Empty means disconnected. */
  route(from: MapPoint, to: MapPoint, mode: MobilityMode, closures: Closure[] = [], maxSnap=35): RoutePoint[] {
    const start=this.snap(from,mode,maxSnap,closures), end=this.snap(to,mode,maxSnap,closures);
    if(!start || !end)return [];
    const se=this.edges[start.edge], ee=this.edges[end.edge];
    if(start.edge===end.edge) return [{...start.point,width:se.width},{...end.point,width:ee.width}];
    const heap=new Heap(), cost=new Map<number,number>(), previous=new Map<number,number>();
    for(const id of [se.a,se.b]) {
      const c=distance(start.point,this.nodes[id]);cost.set(id,c);previous.set(id,-1);
      heap.push(id,c+distance(this.nodes[id],end.point));
    }
    let goal=-1, best=Infinity;
    while(heap.size) {
      const entry=heap.pop(), u=entry.id, base=cost.get(u)!;
      if(entry.score>=best)break;
      if(entry.score>base+distance(this.nodes[u],end.point)+1e-6)continue;
      if(u===ee.a || u===ee.b) {
        const total=base+distance(this.nodes[u],end.point);
        if(total<best){best=total;goal=u;}
      }
      for(const index of this.nodes[u].edges) {
        const e=this.edges[index];
        if(!(e.mask&bits[mode]) || this.blocked(this.nodes[e.a],this.nodes[e.b],closures))continue;
        const v=e.a===u?e.b:e.a, next=base+e.length;
        if(next>=(cost.get(v)??Infinity))continue;
        cost.set(v,next);previous.set(v,u);heap.push(v,next+distance(this.nodes[v],end.point));
      }
    }
    if(goal<0)return [];
    const ids:number[]=[];
    for(let i=goal;i>=0;i=previous.get(i)??-1)ids.push(i);
    ids.reverse();
    const result:RoutePoint[]=[{...start.point,width:se.width}];
    for(const id of ids) {
      const p=this.nodes[id], prev=result[result.length-1];
      if(distance(p,prev)<0.01) {prev.node=id;continue;}
      result.push({x:p.x,z:p.z,node:id,width:Math.max(...p.edges.map(e=>this.edges[e]).filter(e=>(e.mask&bits[mode])!==0).map(e=>e.width))});
    }
    if(distance(result[result.length-1],end.point)>0.01)result.push({...end.point,width:ee.width});
    return result;
  }

  /** Nearest point on the requested network, useful for stops and parking. */
  project(p: MapPoint, mode: MobilityMode, max=50): MapPoint | null {
    return this.snap(p,mode,max,[])?.point??null;
  }
}

let shared: MobilityGraph | undefined;
export function mobilityGraph() { return shared??=new MobilityGraph(); }

/** Offset to the right in Italy. Bounded mitres keep corners on the carriageway. */
export function laneRoute(route: RoutePoint[], mode: MobilityMode): RoutePoint[] {
  return route.map((p,i)=>{
    const a=route[Math.max(0,i-1)], b=route[Math.min(route.length-1,i+1)];
    const normal=(u:MapPoint,v:MapPoint)=>{
      const d=distance(u,v)||1;return {x:(v.z-u.z)/d,z:-(v.x-u.x)/d};
    };
    const n1=normal(a,p), n2=normal(p,b);
    const n=i===0?n2:i===route.length-1?n1:{x:n1.x+n2.x,z:n1.z+n2.z};
    const len=Math.hypot(n.x,n.z)||1;
    const offset=mode==='foot'?(p.width<3?0:p.width/2+0.65):mode==='bike'?Math.min(p.width*0.39,2.1):Math.min(p.width*0.24,2.1);
    return {...p,x:p.x+n.x/len*offset,z:p.z+n.z/len*offset};
  });
}
