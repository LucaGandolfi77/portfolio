import * as T from '../_vendor/three.module.js';

// Both surfaces share a sun direction and the same horizon colour.
const noise = `
float hash(vec2 p){
  vec3 q=fract(p.xyx*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float cloud(vec2 p){
  return .54*noise2(p)+.28*noise2(p*2.07)+.13*noise2(p*4.2)+.05*noise2(p*9.);
}
const vec3 sun=vec3(.813,.157,.56);
const vec3 gold=vec3(1.,.61,.26);
const vec3 haze=vec3(.94,.735,.57);
`;
export function sea(scene) {
  const clock={value:0};
  const sky=new T.Mesh(new T.SphereGeometry(490,40,28),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{time:clock},
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:noise+`
    varying vec3 v;uniform float time;
    void main(){
      vec3 d=normalize(v);
      float y=max(.001,d.y);
      float s=max(0.,dot(d,sun));
      vec3 sky=mix(haze,vec3(.23,.48,.66),smoothstep(.0,.47,y));
      sky=mix(sky,vec3(.054,.20,.365),smoothstep(.35,1.,y));
      sky+=gold*pow(s,14.)*.53;
      vec2 uv=d.xz/(y+.09)*1.24+vec2(time*.013,0.);
      float n=cloud(uv);
      vec3 c=mix(vec3(1.,.78,.59),vec3(.39,.425,.55),smoothstep(.46,.79,n));
      sky=mix(sky,c,smoothstep(.43,.64,n)*smoothstep(.02,.20,y)*.86);
      sky+=vec3(1.,.68,.22)*(.46*pow(s,70.)+.76*pow(s,560.));
      sky=mix(sky,vec3(1.,1.,.85),1.-smoothstep(.037,.042,length(d-sun)));
      float m=cloud(d.xz*7.1)*.142;
      sky=mix(sky,vec3(.43,.51,.56)+gold*.16,pow(1.-smoothstep(m-.005,m,d.y),2.));
      float m2=cloud(d.xz*11.+41.)*.09;
      sky=mix(sky,vec3(.31,.43,.50)+gold*.23,1.-smoothstep(m2-.004,m2,d.y));
      gl_FragColor=vec4(sky,1.);
    }`
  }));
  sky.renderOrder=-5;
  const water=new T.Mesh(new T.PlaneGeometry(720,720,240,240),new T.ShaderMaterial({
    uniforms:{time:clock,boat:{value:new T.Vector2()}},
    vertexShader:`
    varying vec3 world;uniform float time;
    void main(){
      vec3 p=(modelMatrix*vec4(position,1.)).xyz;
      p.y=.12*sin(p.x*1.1+p.z*.55+time*1.6)+.09*sin(.7*p.z-time*1.4);
      world=p;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:noise+`
    varying vec3 world;uniform float time;uniform vec2 boat;
    void main(){
      vec3 eye=cameraPosition-world;
      float dist=length(eye);
      vec3 e=normalize(eye);
      vec2 p=world.xz;
      vec2 uv=vec2(p.x*.62,p.y*1.44);
      float t=time*.52;
      float a=noise2(uv+vec2(t,-t));
      float b=noise2(uv*2.6+vec2(a,t*1.6));
      float c=noise2(uv*6.+b-t*1.4);
      float h=.58*a+.28*b+.14*c;
      vec3 n=normalize(vec3(.32*(a-.5)+.095*cos(p.x+t),1.,.46*(b-.5)+.14*(c-.5)));
      vec3 ref=reflect(-e,n);
      float f=pow(1.-clamp(dot(n,e),0.,1.),3.);
      vec3 col=mix(vec3(.012,.148,.212),vec3(.05,.46,.54),smoothstep(.12,.95,h));
      col=mix(col,vec3(.46,.65,.76),f*.77);
      float glint=max(0.,dot(ref,sun));
      col+=gold*(pow(glint,18.)*.56+pow(glint,570.)*1.9);
      col+=vec3(.35,.68,.76)*smoothstep(.73,.88,h)*.73;
      col*=.67+.33*smoothstep(1.,5.,length(p-boat));
      col=mix(col,haze,smoothstep(40.,267.,dist)*.75);
      gl_FragColor=vec4(col,1.);
    }`
  }));
  water.rotation.x=-Math.PI/2;
  scene.add(sky,water);
  return (time,camera,p)=>{
    clock.value=time;
    sky.position.copy(camera.position);
    // Snap to the wave mesh spacing to keep world-space wave samples stable.
    water.position.set(3*Math.round(camera.position.x/3),0,3*Math.round(camera.position.z/3));
    water.material.uniforms.boat.value.set(p.x,p.z);
  };
}

// A single textured plane for the bow wave and broken trails of each hull.
export function foamTexture(){
  const c=document.createElement('canvas');
  c.width=256;c.height=512;
  const ctx=c.getContext('2d');
  for(let i=0;i<7000;i++){
    const u=Math.random(), width=2+Math.min(38,Math.sqrt(u)*72)+u*u*78;
    const spread=u*28+6;
    const x=128+(Math.random()<.5?-1:1)*(width+(Math.random()-.5)*spread);
    ctx.fillStyle='rgba(233,255,255,'+(.065+Math.random()*.32)*(1-u)+')';
    ctx.beginPath();ctx.ellipse(x,u*512,Math.random()*4+1,Math.random()*6+2,0,0,7);ctx.fill();
  }
  for(let i=0;i<1300;i++){
    ctx.fillStyle='rgba(222,255,255,.085)';
    ctx.fillRect(85+Math.random()*86,268+Math.random()*227,3,7);
  }
  return new T.CanvasTexture(c);
}
