import * as T from '../_vendor/three.module.js';
import { GLTFLoader } from '../_vendor/three-addons/GLTFLoader.js';
import { sea, foamTexture } from './sea.js';
import { islands, bearing, lock, classes, fleet, zone } from './battle.js';

export async function makeView(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(54,1,.12,540);
  const loader=new GLTFLoader(), assets={};
  await Promise.all([...Object.keys(fleet),...Object.keys(classes),'beacon','reef'].map(async name=>{
    const {scene:model}=await loader.loadAsync('./models/'+name+'.glb');
    model.traverse(o=>{
      if(!o.isMesh)return;
      o.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.08});
    });
    assets[name]=model;
  }));
  function resize(){
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.65,Math.sqrt(2350000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
  }
  window.addEventListener('resize',resize);
  resize();
  scene.fog=new T.FogExp2(0xe4c3a6,.008);
  scene.add(new T.HemisphereLight(0xfff4e3,0x699ec5,1.56));
  function light(color,power,x,y,z){
    const l=new T.DirectionalLight(color,power);
    l.position.set(x,y,z);
    scene.add(l);
  }
  light(0xffc583,3.8,8,5,5);
  light(0xc5ddff,1.12,-6,8,-4);
  const ocean=sea(scene), foam=foamTexture();
  const wakeGeo=new T.PlaneGeometry(10,23);

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let strength=1;
  const blast=new T.PointLight(0xff9f40,0,15);
  scene.add(blast);
  const rocks=[];
  for(const [x,z,r,kind] of islands){
    const rock=assets[kind].clone();
    rock.position.set(x,0,z);
    rock.scale.setScalar(r/9.3);
    scene.add(rock);rocks.push(rock);
    const surf=new T.Mesh(new T.RingGeometry(r*.89,r*1.14,40),new T.MeshBasicMaterial({color:0x98eee8,transparent:true,opacity:.36,depthWrite:false}));
    surf.rotation.x=-Math.PI/2;
    surf.position.set(x,.04,z);
    scene.add(surf); rock.userData.surf=surf;
  }
  const strike=new T.Mesh(new T.RingGeometry(.93,1,64),new T.MeshBasicMaterial({
    color:0xff3724,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide
  }));
  strike.rotation.x=-Math.PI/2;
  scene.add(strike);
  const sector=strike.clone();
  sector.material=strike.material.clone();
  sector.material.color.setHex(0x43ffde);
  sector.scale.setScalar(20);
  scene.add(sector);
  const ships=new Map(), shots=new Map(), particles=[];
  const hullGeo=new T.IcosahedronGeometry(1,0);
  const colors=[0xffe399,0xff6826,0x352f35,0xc0f4ff,0xffffdd,0xff4c19].map(color=>new T.MeshBasicMaterial({color}));
  function burst(event){
    const {kind,x,y,z}=event;
    const splash=kind==='water', large=kind==='sink', flash=kind==='flash';
    if(flash && event.ally && !reduced.matches){
      blast.position.set(x,y+1,z);
      blast.intensity=145*strength;
    }
    const count=large?53:flash?(event.ally?18:6):15;
    for(let i=0;i<count;i++){
      const mat=splash?3:flash?(i%4===0?2:i%2):i%3;
      const mesh=new T.Mesh(hullGeo,colors[mat]);
      mesh.position.set(x,y,z);
      const size=(.13+Math.random()*.37)*(large?2.45:flash ? (event.ally?.65+strength:.7):1);
      const velocity=new T.Vector3((Math.random()-.5)*8,Math.random()*9+2,(Math.random()-.5)*8);
      particles.push({mesh,size,velocity,t:0,life:flash ? (mat===2?.62:.14):large?1.5:.74,smoke:mat===2});
      scene.add(mesh);
    }
  }
  function syncShip(b,target,time,menu){
    if(!ships.has(b)){
      const root=assets[b.kind].clone();
      root.scale.set(b.size,b.size*(b.kind==='fast' ? .73 : 1),b.size);
      const wake=new T.Mesh(wakeGeo,new T.MeshBasicMaterial({map:foam,transparent:true,depthWrite:false}));
      wake.rotation.x=-Math.PI/2;
      const guns=root.children.filter(c=>c.name.startsWith('Battery'));
      root.getObjectByName('Hull').material=root.getObjectByName('Hull').material.clone();
      ships.set(b,{root,wake,guns});
      scene.add(root,wake);
    }
    const {root,wake,guns}=ships.get(b);
    root.position.set(b.x,Math.sin(time*1.67+b.x)*.085,b.z);
    root.rotation.set(Math.sin(time*1.4)*.014,b.yaw,.025*Math.sin(time*1.27+b.z),'YXZ');
    const kick=(b.recoil||0)**2*strength;
    if(kick && !reduced.matches){
      const theta=b.kickAngle;
      root.rotation.x-=.064*kick*Math.cos(theta);
      root.rotation.z+=.105*kick*Math.sin(theta);
      root.position.x+=.42*kick*Math.sin(b.yaw+theta);
      root.position.z+=.42*kick*Math.cos(b.yaw+theta);
    }
    root.getObjectByName('Radar').rotation.y=time*1.56;
    root.getObjectByName('Hull').material.emissive.setRGB(b.hit*1.4,b.hit*.26,0);
    for(const gun of guns){
      if(gun.name==='Battery0')gun.getObjectByName('Barrels0').position.z=.83*kick;
      const theta=target?bearing(b,target)-b.yaw:menu?-.18:b.aim||0;
      // Keep the aft battery clear of the bridge.
      gun.rotation.y=gun.name==='Battery1' && Math.cos(theta)>.5
        ? (menu?Math.PI:Math.sign(Math.sin(theta)||1)*Math.PI/3) : theta;
    }
    const speed=menu?1:Math.min(1,Math.abs(b.speed)/8);
    wake.scale.set(b.size, b.size*(.6+.4*speed),1);
    const d=11.5*wake.scale.y-5.8*b.size;
    wake.position.set(b.x+Math.sin(b.yaw)*d,.094,b.z+Math.cos(b.yaw)*d);
    wake.rotation.order='YXZ';wake.rotation.y=b.yaw;
    wake.material.opacity=(.28+.68*speed)*(.95+.05*Math.sin(time*7));
  }

  function clear(){
    for(const {root,wake} of ships.values()){
      scene.remove(root,wake);
      root.getObjectByName('Hull').material.dispose();wake.material.dispose();
    }
    for(const mesh of shots.values())scene.remove(mesh);
    for(const p of particles)scene.remove(p.mesh);
    particles.length=0;ships.clear();shots.clear();
  }
  function draw(g,time,dt,menu,tracking,orbit,impact=1){
    strength=reduced.matches?0:impact;
    const p=g.player, a=p.yaw+g.offset, narrow=camera.aspect<.94;
    const objective=zone(g);
    sector.visible=!!objective&&!menu;
    if(objective)sector.position.set(objective.x,.3,objective.z);
    strike.visible=!!g.strike;
    if(g.strike){
      strike.position.set(g.strike.x,.25,g.strike.z);
      strike.scale.setScalar(g.strike.r);
      strike.material.opacity=.65+.35*Math.sin(time*12);
    }
    const enemies=menu?[]:g.enemies;
    const target=menu?null:lock(g);
    p.aim=g.offset;
    syncShip(p,target,time,menu);
    for(const b of enemies)syncShip(b,p,time,false);
    for(const [b,{root,wake}] of ships){
      if(b!==p && !enemies.includes(b)){
        root.position.y-=dt*2.7;
        root.rotation.z+=dt*.41;
        wake.visible=false;
        if(root.position.y < -7){
          scene.remove(root,wake);wake.material.dispose();
          root.getObjectByName('Hull').material.dispose();ships.delete(b);
        }
      }
    }
    for(const s of g.shells){
      if(!shots.has(s)){
        const shell=new T.Mesh(hullGeo,colors[s.ally?4:5]);
        shell.scale.set(.18,.18,.89);
        scene.add(shell);shots.set(s,shell);
      }
      const m=shots.get(s);
      m.position.set(s.x,s.y,s.z);m.lookAt(s.x+s.vx,s.y+s.vy,s.z+s.vz);
    }
    for(const [s,m] of shots)if(!g.shells.includes(s)){scene.remove(m);shots.delete(s)}
    blast.intensity=menu?0:blast.intensity*Math.exp(-dt*21);
    for(const ev of g.events)burst(ev);
    for(let i=particles.length-1;i>=0;i--){
      const part=particles[i];
      part.t+=dt;
      part.velocity.y-=dt*(part.smoke?3:14);
      part.mesh.position.addScaledVector(part.velocity,dt);
      part.mesh.scale.setScalar(part.size*(1-part.t/part.life)*(part.smoke?2:1));
      if(part.t>=part.life){scene.remove(part.mesh);particles.splice(i,1)}
    }
    camera.clearViewOffset();
    const follow=tracking && g.shells.find(s=>s.ally && s.age>.14);
    if(menu){
      const yaw=.95+.083*Math.sin(time*.21)+orbit;
      const r=(narrow?14.7/camera.aspect:Math.max(16.6,28/camera.aspect))*p.size;
      camera.fov=narrow?50:43;
      camera.position.set(-r*Math.sin(yaw),narrow?8.6:5.7+.24*Math.cos(time*.47),-r*Math.cos(yaw));
      camera.lookAt(0,2.06,0);
      camera.setViewOffset(innerWidth,innerHeight,narrow?0:-innerWidth*.18,narrow?innerHeight*.055:innerHeight*.04,innerWidth,innerHeight);
    }else if(follow){
      camera.fov=61;
      camera.position.set(follow.x-follow.vx*.085,follow.y+2.4,follow.z-follow.vz*.085);
      camera.lookAt(follow.x,follow.y,follow.z);
    }else{
      camera.fov=g.zoom?33:narrow?66:54;
      const r=g.zoom?-4:narrow?19:18.9;
      camera.position.set(p.x+Math.sin(a)*r,g.zoom?5.7:narrow?12:9,p.z+Math.cos(a)*r);
      const look=g.zoom?46:narrow?12:14;
      camera.lookAt(p.x-Math.sin(a)*look,1.35,p.z-Math.cos(a)*look);
    }
    if(!menu && !follow && p.recoil && !reduced.matches){
      // A sharp backward impulse settles before the next salvo.
      const k=strength*p.recoil**3*(g.zoom?.4:1)*(.78+p.damage/100);
      camera.translateZ(2.6*k);
      camera.rotateX(.062*k);
      camera.rotateZ(.017*k*Math.cos(23*p.recoil));
      camera.fov+=3*k;
    }
    // Hide foreground land when the chase camera would be inside a cliff.
    for(let i=0;i<rocks.length;i++){
      const [x,z,r]=islands[i];
      const dx=camera.position.x-p.x,dz=camera.position.z-p.z;
      const t=Math.max(0,Math.min(1,((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz||1)));
      const nearby=Math.hypot(camera.position.x-x,camera.position.z-z)<265+r;
      rocks[i].visible=nearby&&(menu||!!follow||Math.hypot(p.x+dx*t-x,p.z+dz*t-z)>r+.8);
      rocks[i].userData.surf.visible=rocks[i].visible;
    }
    camera.updateProjectionMatrix();
    ocean(time,camera,p);
    renderer.render(scene,camera);
  }
  const projected=new T.Vector3();
  function screen(x,y,z){
    projected.set(x,y,z).project(camera);
    if(projected.z>1 || projected.z< -1 || Math.abs(projected.x)>1 || Math.abs(projected.y)>1)return null;
    return [(1+projected.x)*innerWidth/2,(1-projected.y)*innerHeight/2];
  }
  return {draw,clear,screen};
}
