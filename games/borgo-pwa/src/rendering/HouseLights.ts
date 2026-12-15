import * as THREE from 'three';
import type { household } from '../simulation/Household';

// Linear instance colours carry the schedule to both materials. No per-frame uploads.
export function scheduleColor(home?:ReturnType<typeof household>) {
  return home ? new THREE.Color(home.wake,home.bed,home.seed) : new THREE.Color(0,0,0);
}

const schedule = `
uniform vec4 uHome;
uniform vec4 uWeather;
float opening(vec3 h) {
  if(h.y==0.) return 1.;
  return smoothstep(h.x-.08,h.x+.12,uHome.x)*(1.-smoothstep(h.y-.18,h.y+.05,uHome.x));
}
`;

export function houseLights(climate:THREE.Vector4,clock:THREE.Vector4,dusk:{value:number}) {
  const uniforms={uHome:{value:clock},uWeather:{value:climate},uDusk:dusk};
  const glass=new THREE.MeshStandardMaterial({color:0x283033,roughness:.29,side:THREE.DoubleSide});
  glass.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader='varying float roomId; varying vec2 pane; varying vec3 home;\n'+s.vertexShader
      .replace('#include <color_vertex>','home=instanceColor; pane=uv; roomId=fract(dot(instanceMatrix[3].xz,vec2(.123,.213)));');
    s.fragmentShader=schedule+`
      uniform float uDusk;
      varying float roomId;
      varying vec2 pane;
      varying vec3 home;
    `+s.fragmentShader.replace('#include <color_fragment>','').replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(home.y==0.) {
        totalEmissiveRadiance+=vec3(.65,.34,.13)*uDusk;
      } else {
        float seed=home.z;
        float on=opening(home);
        float lamp=mix(.22,1.,step(.19,roomId))*on*smoothstep(.04+seed*.42,.63+seed*.34,uDusk);
        float t=uWeather.x*uWeather.w;
        float phase=roomId*67.;
        float program=step(.57,roomId)*smoothstep(18.5,20.5,uHome.x);
        vec3 hue=mix(vec3(1.47,.72,.24),vec3(1.17,.77,.41),seed);
        if(uHome.w>.5 && vViewPosition.z<52.) {
          float fade=1.-smoothstep(28.,52.,vViewPosition.z);
          float flutter=sin(t*1.72+phase+pane.y*2.)*(.018+.016*uWeather.y)*(1.-pane.y);
          float edge=min(pane.x,1.-pane.x);
          float lace=1.-smoothstep(.15,.26,edge-flutter);
          float folds=.63+.21*cos(pane.x*62.+flutter*25.);
          diffuseColor.rgb+=lace*folds*vec3(.38,.28,.19)*fade;
          float cycle=fract(t/(22.+seed*20.)+roomId);
          float x=mix(-.42,1.42,smoothstep(.0,.25,cycle));
          vec2 head=(pane-vec2(x,.717+.012*sin(t*7.+phase)))*vec2(.65,1.);
          float shadow=1.-smoothstep(.067,.104,length(head));
          float shoulder=length((pane-vec2(x,.43))*vec2(.68,.75));
          shadow=max(shadow,1.-smoothstep(.13,.185,shoulder));
          shadow=max(shadow,(1.-smoothstep(.16,.23,abs(pane.x-x)))*(1.-smoothstep(.43,.51,pane.y)));
          hue*=1.-fade*(.76*shadow*(1.-.6*lace)+lace*(1.-folds));
          float screen=.81+.11*sin(t*4.2+phase)+.08*sin(t*7.9+phase);
          hue=mix(hue,vec3(.39,.75,1.35)*screen*(1.-shadow*.75),program*fade*.87);
        }
        totalEmissiveRadiance+=lamp*hue;
      }`);
  };
  const shutters=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x101715});
  shutters.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=schedule+s.vertexShader.replace('#include <color_vertex>','vColor=color;')
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        // Only the two leaves, excluding the fixed jambs, transom and sill.
        float leaf=step(.348,abs(position.x))*step(abs(position.y),.514)*step(.001,position.z)*step(position.z,.095);
        float turn=sign(position.x)*leaf*(1.-opening(instanceColor))*3.141593;
        mat2 hinge=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
        objectNormal.xz=hinge*objectNormal.xz;`)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 pivot=vec2(sign(position.x)*.335,.092);
        transformed.xz=pivot+hinge*(position.xz-pivot);`);
  };
  const laundry=new THREE.MeshLambertMaterial({vertexColors:true});
  laundry.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=schedule+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      if(position.x>-.92 && position.x<.37 && abs(position.z-.65)<.035 && position.y>.57) {
        float phase=dot(instanceMatrix[3].xz,vec2(.63,.18));
        float gust=sin(uWeather.x*2.35+phase+position.x*3.)+.33*sin(uWeather.x*5.+position.y*4.);
        transformed.z+=uWeather.w*(.14+.09*uWeather.y)*gust*max(0.,1.14-position.y);
      }`);
  };
  const smoke=new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 p;
      varying float phase;
      void main(){
        p=uv;
        phase=dot(instanceMatrix[3].xz,vec2(.43,.29));
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(0.,1.26,0.,1.);
        mv.xy+=vec2(position.x*3.,uv.y*3.7);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform vec4 uWeather;
      uniform float uDusk;
      varying vec2 p;
      varying float phase;
      void main(){
        float t=uWeather.x;
        float x=p.x-.5-.21*p.y-.055*p.y*sin(7.*p.y-t+phase);
        float w=.035+.17*p.y;
        float density=(1.-smoothstep(0.,w,abs(x)))*(.74+.26*sin(17.*p.y-t*2.+phase));
        gl_FragColor=vec4(mix(vec3(.58),vec3(.13,.14,.17),uDusk),.31*density*(1.-p.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return {glass,shutters,laundry,smoke};
}
