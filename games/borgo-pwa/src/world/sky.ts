import * as THREE from 'three';

const VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uCloudLight;
  uniform vec3 uCloudShadow;
  uniform float uTime;
  uniform float uNight;
  uniform float uMeteors;
  uniform float uCloud;
  uniform float uPeriod;
  varying vec3 vDirection;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDirection);
    float height = clamp(dir.y, 0.0, 1.0);
    vec3 color = mix(uHorizon, uTop, pow(height, 0.58));

    vec3 sunDir = normalize(uSunDir);
    float sun = max(dot(dir, sunDir), 0.0);
    color += uSunColor * smoothstep(.99965,.99991,sun) * 2.8;
    color += uSunColor * pow(sun, 260.0) * 1.35;
    color += uSunColor * pow(sun, 12.0) * 0.24;
    color += uSunColor * pow(sun, 3.0) * 0.08 * (1.0 - height);

    /* Soft Emilian golden-hour clouds drifting gently above the Po plain. */
    if (dir.y > 0.02) {
      vec2 uv = dir.xz / (dir.y + 0.16) * 0.62;
      vec2 drift = vec2(uTime * 0.0045, uTime * 0.0018);
      float c = fbm(uv + drift);
      float detail = fbm(uv * 2.1 - drift * 0.7);
      float density = smoothstep(0.50, 0.78, c * 0.78 + detail * 0.22);
      float horizonFade = smoothstep(0.02, 0.22, dir.y) * smoothstep(0.95, 0.45, dir.y);
      float silverLining = pow(sun, 5.0) * 0.45 + 0.25;
      vec3 cloudCol = mix(uCloudShadow, uCloudLight, clamp(detail * 0.6 + silverLining, 0.0, 1.0));
      color = mix(color, cloudCol, density * horizonFade * 0.68);
    }

    float below = 1.0 - smoothstep(-0.12, 0.0, dir.y);
    vec2 stars=dir.xz/max(0.18,dir.y)*145.0;
    float sparkle=step(0.996,hash21(floor(stars)))*(1.0-smoothstep(0.025,0.22,length(fract(stars)-0.5)));
    vec3 night=mix(vec3(0.115,0.104,0.18),vec3(0.012,0.021,0.065),sqrt(height));
    night+=vec3(.69,.78,1.)*(smoothstep(.99945,.99975,sun)+.18*pow(sun,95.));
    color=mix(color,night+sparkle*smoothstep(0.18,0.45,height),uNight);
    vec3 skyGrey=mix(vec3(.48,.53,.58),vec3(.17,.24,.31),height);
    color=mix(color,mix(skyGrey,vec3(.052,.073,.12),uNight),uCloud*.89);
    if(uNight*uMeteors>.1 && dir.y>.08){
      float age=mod(uTime+32.,39.);
      if(age<1.6){
        float arc=floor((uTime+32.)/39.);
        float heading=hash21(vec2(arc,2.))*6.28;
        vec2 trail=vec2(dot(dir.xz,vec2(cos(heading),sin(heading))),dir.y);
        vec2 v=trail-vec2(-.45+.53*age,.68-.27*age);
        float along=dot(v,vec2(.891,-.454));
        float across=abs(dot(v,vec2(.454,.891)));
        color+=vec3(.8,.91,1.)*uNight*(1.-smoothstep(.001,.006,across))*smoothstep(-.25,0.,along)*(1.-smoothstep(0.,.006,along))*sin(age*1.963);
      }
    }
    color = mix(color, uHorizon * 0.72, below);
    // Warm, slightly hazy photographic palette for the period panorama.
    vec3 periodSky = mix(vec3(.82,.58,.34),vec3(.20,.43,.58),sqrt(height));
    color = mix(color, periodSky, uPeriod * (1.0-uNight) * .24);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const GOLDEN = {
  top: new THREE.Color(0x5c8fc2),
  horizon: new THREE.Color(0xffd49e),
  sun: new THREE.Color(0xfff1c6),
  cloudLight: new THREE.Color(0xfff1d8),
  cloudShadow: new THREE.Color(0xdcb498)
};

const DUSK = {
  top: new THREE.Color(0x233357),
  horizon: new THREE.Color(0xd46e5a),
  sun: new THREE.Color(0xffa65e),
  cloudLight: new THREE.Color(0xf09c72),
  cloudShadow: new THREE.Color(0x57425c)
};

export interface SkyRig {
  mesh: THREE.Mesh;
  setDirection(direction: THREE.Vector3): void;
  setDusk(t: number): void;
  setPeriod(value: boolean): void;
  setNight(value:number,meteors?:boolean,cloud?:number):void;
  update(time: number): void;
}

export function createSky(scene: THREE.Scene): SkyRig {
  const uniforms = {
    uNight:{value:0},
    uPeriod:{value:0},
    uMeteors:{value:0},
    uCloud:{value:0},
    uTop: { value: GOLDEN.top.clone() },
    uHorizon: { value: GOLDEN.horizon.clone() },
    uSunColor: { value: GOLDEN.sun.clone() },
    uSunDir: { value: new THREE.Vector3(-0.55, 0.52, 0.35).normalize() },
    uCloudLight: { value: GOLDEN.cloudLight.clone() },
    uCloudShadow: { value: GOLDEN.cloudShadow.clone() },
    uTime: { value: 0 }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });

  const geometry = new THREE.SphereGeometry(900, 32, 18);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  scene.add(mesh);

  const setDusk = (t: number): void => {
    const amount = THREE.MathUtils.clamp(t, 0, 1);
    uniforms.uTop.value.copy(GOLDEN.top).lerp(DUSK.top, amount);
    uniforms.uHorizon.value.copy(GOLDEN.horizon).lerp(DUSK.horizon, amount);
    uniforms.uSunColor.value.copy(GOLDEN.sun).lerp(DUSK.sun, amount);
    uniforms.uCloudLight.value.copy(GOLDEN.cloudLight).lerp(DUSK.cloudLight, amount);
    uniforms.uCloudShadow.value.copy(GOLDEN.cloudShadow).lerp(DUSK.cloudShadow, amount);
  };

  return {
    mesh,
    setDusk,
    setDirection(direction){ uniforms.uSunDir.value.copy(direction); },
    setPeriod(value:boolean){ uniforms.uPeriod.value=Number(value); },
    setNight(value:number,meteors=false,cloud=0){uniforms.uCloud.value=cloud;uniforms.uNight.value=value;uniforms.uMeteors.value=Number(meteors);},
    update(time: number): void {
      uniforms.uTime.value = time;
    }
  };
}

export const SKY_SUN_DIRECTION = new THREE.Vector3(-0.55, 0.52, 0.35).normalize();
