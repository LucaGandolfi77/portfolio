import type { WebGLRenderer } from 'three';
import { downloadJson } from '../ui/borgoTools';

export type BenchmarkSetup={route:string;device:string;quality:string;baseline:boolean};
export type BenchmarkFrame={time:number;calls:number;triangles:number;geometries:number;textures:number;dpr:number};
export function summarizeFrames(frames:BenchmarkFrame[]) {
  const dt=frames.slice(1).map((f,i)=>f.time-frames[i].time).filter(n=>n>0).sort((a,b)=>a-b);
  const duration=frames.length>1 ? frames[frames.length-1].time-frames[0].time : 0;
  return {frames:frames.length,durationMs:Math.round(duration),
    fps:duration?Math.round((frames.length-1)*100000/duration)/100:0,
    p95Ms:dt.length?Math.round(dt[Math.ceil(dt.length*.95)-1]*100)/100:null,
    peakCalls:Math.max(0,...frames.map(f=>f.calls)),
    peakTriangles:Math.max(0,...frames.map(f=>f.triangles)),
    peakGeometries:Math.max(0,...frames.map(f=>f.geometries)),
    peakTextures:Math.max(0,...frames.map(f=>f.textures))};
}

/** Local, explicitly started 60-second run. No device identifiers are collected. */
export class ProductionBenchmark {
  private frames:BenchmarkFrame[]=[];
  private banner:HTMLDivElement;
  private first:number|null=null;
  private ended=false;
  constructor(readonly setup:BenchmarkSetup,private done:()=>void) {
    this.banner=document.createElement('div');this.banner.className='fo-ride-banner';
    const label=document.createElement('span');label.textContent='Misura · 60 s';
    const stop=document.createElement('button');stop.textContent='Termina ed esporta';stop.onclick=()=>this.stop();
    this.banner.append(label,stop);document.body.append(this.banner);
  }
  sample(now:number,renderer:WebGLRenderer) {
    if(this.ended)return;
    if(this.first===null)this.first=now;
    const elapsed=now-this.first;
    const {render,memory}=renderer.info;
    this.frames.push({time:now-this.first,calls:render.calls,triangles:render.triangles,
      geometries:memory.geometries,textures:memory.textures,dpr:renderer.getPixelRatio()});
    const label=this.banner.querySelector('span')!;
    label.textContent=this.setup.route+' · '+Math.ceil(Math.max(0,60000-elapsed)/1000)+' s';
    if(elapsed>=60000 || this.frames.length>=14400)this.stop();
  }
  stop(exportReport=true) {
    if(this.ended)return;
    this.ended=true;this.banner.remove();
    if(exportReport && this.frames.length) {
      // Preserve 1 Hz counters and the full interval distribution for reproducible p95.
      const counters=this.frames.filter((f,i)=>i===0 || Math.floor(f.time/1000)>Math.floor(this.frames[i-1].time/1000));
      downloadJson({version:1,setup:this.setup,summary:summarizeFrames(this.frames),
        intervalsMs:this.frames.slice(1).map((f,i)=>Math.round((f.time-this.frames[i].time)*100)/100),
        counters},'borgo-misure-'+this.setup.route+'.json');
    }
    this.done();
  }
}

export function benchmarkSetup(quality:string, routes:ReturnType<typeof import('./productionAudit').pilotRoutes>) {
  const d=document.createElement('dialog');d.className='apartment town-service fo-phrase';
  const h=document.createElement('h2');h.textContent='Misure di produzione';
  const p=document.createElement('p');p.textContent='Ripeti lo stesso tragitto per 60 secondi con dettagli campagna attivi e disattivi. Mantieni ora, camera e qualità uguali.';
  const report=document.createElement('p');report.textContent=routes.map(r=>r.id+': '+(r.available && r.collisionChecked ? r.length+' m' : 'da verificare sul terreno')).join(' · ');
  const device=document.createElement('input');device.placeholder='Dispositivo / GPU (facoltativo)';device.setAttribute('aria-label','Dispositivo / GPU');
  const route=document.createElement('select');route.setAttribute('aria-label','Percorso');
  for(const id of ['scarlet','stazione','luna-park']) {const o=document.createElement('option');o.value=id;o.textContent=id;route.append(o);}
  const baseline=document.createElement('input');baseline.type='checkbox';
  const label=document.createElement('label');label.append(baseline,' Nascondi elementi visivi della campagna');
  const start=document.createElement('button');start.textContent='Avvia misura';
  const cancel=document.createElement('button');cancel.textContent='Annulla';
  let setup:BenchmarkSetup|null=null;
  start.onclick=()=>{setup={route:route.value,device:device.value.slice(0,120),quality,baseline:baseline.checked};d.close();};
  cancel.onclick=()=>d.close();
  d.append(h,p,report,device,route,label,start,cancel);document.body.append(d);d.showModal();
  d.addEventListener('keydown',e=>e.stopPropagation());
  return new Promise<BenchmarkSetup|null>(resolve=>d.addEventListener('close',()=>{d.remove();resolve(setup);},{once:true}));
}
