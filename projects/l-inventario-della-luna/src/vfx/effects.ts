import * as THREE from 'three';
import { mulberry32 } from '../utils/math';
import { makeGlowTexture, makeStarTexture } from '../utils/textures';

export interface SkyDomeOptions {
  nebula?: [string, string];
  nebulaStrength?: number;
  sunDir?: [number, number, number];
  sunColor?: string;
  sunStrength?: number;
  dither?: boolean;
}

export function createSkyDome(
  topColor: string,
  horizonColor: string,
  bottomColor: string,
  radius = 220,
  options: SkyDomeOptions = {},
): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(radius, 32, 20);
  const sun = options.sunDir ?? [0, 1, 0];
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(topColor) },
      uHorizon: { value: new THREE.Color(horizonColor) },
      uBottom: { value: new THREE.Color(bottomColor) },
      uNebulaA: { value: new THREE.Color(options.nebula?.[0] ?? '#5a4bff') },
      uNebulaB: { value: new THREE.Color(options.nebula?.[1] ?? '#ff6aa8') },
      uNebulaStrength: { value: options.nebula ? (options.nebulaStrength ?? 0.35) : 0 },
      uSunDir: { value: new THREE.Vector3(sun[0], sun[1], sun[2]).normalize() },
      uSunColor: { value: new THREE.Color(options.sunColor ?? '#ffd9a0') },
      uSunStrength: { value: options.sunStrength ?? 0 },
      uDither: { value: options.dither === false ? 0 : 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      uniform vec3 uNebulaA;
      uniform vec3 uNebulaB;
      uniform float uNebulaStrength;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunStrength;
      uniform float uDither;
      varying vec3 vDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash31(i);
        float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
        return mix(
          mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
          mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float amp = 0.5;
        float sum = 0.0;
        for (int i = 0; i < 4; i++) {
          sum += amp * noise3(p);
          p *= 2.03;
          amp *= 0.5;
        }
        return sum;
      }

      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;
        vec3 color = mix(uHorizon, uTop, smoothstep(0.0, 0.62, h));
        color = mix(uBottom, color, smoothstep(-0.45, 0.02, h));

        if (uNebulaStrength > 0.001) {
          float n1 = fbm(dir * 2.4 + vec3(1.7, 0.4, 2.3));
          float n2 = fbm(dir * 4.2 + vec3(-2.1, 1.3, 0.7));
          float band = smoothstep(-0.3, 0.22, h) * (1.0 - smoothstep(0.35, 0.95, h));
          float wisps = smoothstep(0.36, 0.8, n1 * 0.68 + n2 * 0.42);
          vec3 neb = mix(uNebulaA, uNebulaB, smoothstep(0.3, 0.74, n2));
          color += neb * wisps * band * uNebulaStrength;
        }

        if (uSunStrength > 0.001) {
          float sd = max(dot(dir, uSunDir), 0.0);
          float halo = pow(sd, 6.0) * 0.35 + pow(sd, 28.0) * 0.65 + pow(sd, 180.0) * 1.4;
          color += uSunColor * halo * uSunStrength;
        }

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if (uDither > 0.5) {
          float d = hash31(vec3(gl_FragCoord.xy, 1.0)) - 0.5;
          gl_FragColor.rgb += d / 255.0;
        }
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sky-dome';
  mesh.renderOrder = -10;
  return mesh;
}

export interface StarfieldOptions {
  count?: number;
  radius?: number;
  seed?: number;
  size?: number;
  color?: number;
  minY?: number;
  maxY?: number;
}

export function createStarfield(options: StarfieldOptions = {}): THREE.Points {
  const count = options.count ?? 700;
  const radius = options.radius ?? 150;
  const random = mulberry32(options.seed ?? 7);
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const scales = new Float32Array(count);
  const minY = options.minY ?? -0.1;
  const maxY = options.maxY ?? 1;
  for (let i = 0; i < count; i += 1) {
    const theta = random() * Math.PI * 2;
    const y = minY + random() * (maxY - minY);
    const horizontal = Math.sqrt(Math.max(0, 1 - y * y));
    const r = radius * (0.85 + random() * 0.15);
    positions[i * 3] = Math.cos(theta) * horizontal * r;
    positions[i * 3 + 1] = y * r;
    positions[i * 3 + 2] = Math.sin(theta) * horizontal * r;
    phases[i] = random();
    // a few bright hero stars, most are fine dust
    scales[i] = random() < 0.08 ? 1.7 + random() * 0.9 : 0.55 + random() * 0.75;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  const dpr =
    typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.75) : 1;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uMap: { value: makeStarTexture() },
      uColor: { value: new THREE.Color(options.color ?? 0xf3ecff) },
      uSize: { value: options.size ?? 2.6 },
      uTime: { value: 0 },
      uDpr: { value: dpr },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aScale;
      uniform float uTime;
      uniform float uSize;
      uniform float uDpr;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float speed = 0.75 + fract(aPhase * 7.31) * 1.5;
        float tw = 0.62 + 0.38 * sin(uTime * speed + aPhase * 6.2831);
        tw = pow(max(tw, 0.0), 1.7);
        vAlpha = 0.5 + 0.5 * tw;
        gl_PointSize = uSize * aScale * uDpr * (0.8 + 0.5 * tw) * (340.0 / max(60.0, -mv.z));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float alpha = tex.a * vAlpha;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uColor * tex.rgb * vAlpha, alpha);
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'starfield';
  points.frustumCulled = false;
  points.userData.update = (time: number): void => {
    material.uniforms.uTime.value = time;
  };
  return points;
}

export function updateStarfield(points: THREE.Points, time: number): void {
  const update = points.userData.update as ((t: number) => void) | undefined;
  update?.(time);
}

export interface LightStringOptions {
  bulbs?: number;
  sag?: number;
  colors?: string[];
  bulbSize?: number;
  glowScale?: number;
  glowEvery?: number;
  wireColor?: number;
}

/**
 * A sagging catenary of glowing festoon bulbs strung between two points.
 */
export function createLightString(
  from: THREE.Vector3,
  to: THREE.Vector3,
  options: LightStringOptions = {},
): THREE.Group {
  const group = new THREE.Group();
  const bulbs = Math.max(2, options.bulbs ?? 10);
  const sag = options.sag ?? 1.4;
  const colors = options.colors ?? ['#ffd27a', '#ffe8b0', '#ffb060', '#8fe8ff'];
  const bulbSize = options.bulbSize ?? 0.085;
  const glowEvery = options.glowEvery ?? 2;

  const wirePoints: THREE.Vector3[] = [];
  const samples = bulbs * 4;
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const p = new THREE.Vector3().lerpVectors(from, to, t);
    p.y -= sag * 4 * t * (1 - t);
    wirePoints.push(p);
  }
  const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePoints);
  const wireMat = new THREE.LineBasicMaterial({
    color: options.wireColor ?? 0x1c1726,
    transparent: true,
    opacity: 0.85,
  });
  group.add(new THREE.Line(wireGeo, wireMat));

  const palette = colors.map((c) => new THREE.Color(c).multiplyScalar(1.5));
  for (let i = 0; i < bulbs; i += 1) {
    const t = (i + 0.5) / bulbs;
    const p = new THREE.Vector3().lerpVectors(from, to, t);
    p.y -= sag * 4 * t * (1 - t) + 0.08;
    const color = palette[i % palette.length];
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(bulbSize, 8, 6),
      new THREE.MeshBasicMaterial({ color, toneMapped: false }),
    );
    bulb.position.copy(p);
    group.add(bulb);
    if (i % glowEvery === 0) {
      const glow = createGlowSprite(`#${new THREE.Color(colors[i % colors.length]).getHexString()}`, bulbSize * 12, 0.32);
      glow.position.copy(p);
      group.add(glow);
    }
  }
  return group;
}

export function createGlowSprite(
  color: string,
  scale: number,
  opacity = 0.85,
): THREE.Sprite {
  const material = new THREE.SpriteMaterial({
    map: makeGlowTexture(color),
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(scale);
  return sprite;
}

export function createGlowTexture(colour: string): THREE.CanvasTexture {
  return makeGlowTexture(colour);
}

/**
 * Screen-facing crescent moon with a soft halo, painted on a canvas.
 */
export function createCrescentMoon(color = '#f4e9c8', scale = 14): THREE.Sprite {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const halo = ctx.createRadialGradient(128, 128, 40, 128, 128, 126);
    halo.addColorStop(0, 'rgba(210, 228, 255, 0.28)');
    halo.addColorStop(0.55, 'rgba(170, 200, 255, 0.08)');
    halo.addColorStop(1, 'rgba(150, 180, 255, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);

    const body = ctx.createLinearGradient(70, 60, 190, 200);
    body.addColorStop(0, '#fff9e8');
    body.addColorStop(1, color);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(128, 128, 78, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(160, 112, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(scale);
  return sprite;
}

export interface DustOptions {
  count?: number;
  area?: [number, number, number];
  center?: [number, number, number];
  color?: string;
  size?: number;
  seed?: number;
  opacity?: number;
}

export interface DustSystem {
  points: THREE.Points;
  update: (time: number) => void;
}

export function createDust(options: DustOptions = {}): DustSystem {
  const count = options.count ?? 220;
  const area = options.area ?? [30, 14, 30];
  const center = options.center ?? [0, 5, 0];
  const random = mulberry32(options.seed ?? 13);
  const base = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    base[i * 3] = center[0] + (random() - 0.5) * area[0];
    base[i * 3 + 1] = center[1] + (random() - 0.5) * area[1];
    base[i * 3 + 2] = center[2] + (random() - 0.5) * area[2];
    phases[i] = random() * Math.PI * 2;
    speeds[i] = 0.2 + random() * 0.6;
  }
  const positions = base.slice();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    map: makeStarTexture(),
    size: options.size ?? 0.5,
    sizeAttenuation: true,
    transparent: true,
    opacity: options.opacity ?? 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: new THREE.Color(options.color ?? '#ffe6b8'),
    fog: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const positionAttr = geometry.getAttribute('position') as THREE.BufferAttribute;

  const update = (time: number): void => {
    for (let i = 0; i < count; i += 1) {
      const p = phases[i];
      const s = speeds[i];
      positionAttr.setXYZ(
        i,
        base[i * 3] + Math.sin(time * 0.22 * s + p) * 1.1,
        base[i * 3 + 1] + Math.sin(time * 0.35 * s + p * 1.7) * 0.6,
        base[i * 3 + 2] + Math.cos(time * 0.18 * s + p) * 1.1,
      );
    }
    positionAttr.needsUpdate = true;
  };

  return { points, update };
}

export function makeTextSprite(
  text: string,
  options: {
    color?: string;
    background?: string;
    fontSize?: number;
    padding?: number;
    width?: number;
    height?: number;
    letterSpacing?: number;
    serif?: boolean;
  } = {},
): THREE.Sprite {
  const width = options.width ?? 512;
  const height = options.height ?? 160;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (options.background) {
      ctx.fillStyle = options.background;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.fillStyle = options.color ?? '#f4e6c8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = options.fontSize ?? 64;
    const family = options.serif === false ? 'Arial, Helvetica, sans-serif' : '"Palatino Linotype", Palatino, Georgia, serif';
    ctx.font = `700 ${fontSize}px ${family}`;
    const maxWidth = width - (options.padding ?? 28) * 2;
    let size = fontSize;
    while (ctx.measureText(text).width > maxWidth && size > 18) {
      size -= 2;
      ctx.font = `700 ${size}px ${family}`;
    }
    ctx.fillText(text, width / 2, height / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(material);
  const aspect = width / height;
  sprite.scale.set(1.6 * aspect, 1.6, 1);
  return sprite;
}

export function makeGlyphTexture(letter: string, color = '#f3e6c4'): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 104px "Palatino Linotype", Palatino, Georgia, serif';
    ctx.fillText(letter, size / 2, size / 2 + 6);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
