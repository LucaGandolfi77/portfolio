/* Lights that grow with the story: the vigil candles (instanced, so a fully lit hill still costs a
 * few draw calls) and the luminous threads that tie together graves of the same story.
 */
import * as T from '../../vendor/three.js';

const THREAD_COLORS = [0xffc36b, 0x9cd0ff, 0xe6a0c4, 0xa8dfa0, 0xf0a878, 0xc4b2ff, 0xffe39a, 0x8fe0d8];

export function createVigil(scene, glowTex, template, monumentById, terrainHeight, max) {
  template.updateMatrixWorld(true);
  const inverse = template.matrixWorld.clone().invert();
  const parts = [];
  template.traverse(o => {
    if (!o.isMesh) return;
    const inst = new T.InstancedMesh(o.geometry, o.material, max);
    inst.count = 0;
    inst.frustumCulled = false;
    inst.receiveShadow = o.receiveShadow;
    scene.add(inst);
    parts.push({ inst, local: new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld) });
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(max * 3), 3));
  geo.setAttribute('color', new T.BufferAttribute(new Float32Array(max * 3), 3));
  const mat = new T.PointsMaterial({ size: 1.0, map: glowTex, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending });
  const flames = new T.Points(geo, mat);
  flames.frustumCulled = false;
  scene.add(flames);

  const dummy = new T.Object3D();
  const matrix = new T.Matrix4();
  const own = new T.Color(0xffb54a);
  const others = new T.Color(0xff8f5a);
  let lit = [];
  let key = '';

  return {
    /** @returns {Array<{x:number,y:number,z:number}>} the flames, for the pooled point lights */
    sync(vigil) {
      const nextKey = `${vigil.own.join()}|${vigil.others.join()}`;
      if (nextKey === key) return lit;
      key = nextKey;
      lit = [];
      for (const [ids, color] of [[vigil.own, own], [vigil.others, others]]) {
        for (const id of ids) {
          const m = monumentById[id];
          if (!m || lit.length >= max) continue;
          const ox = id === 'the-hill' ? 0.65 : 0.42, oz = id === 'the-hill' ? 0.65 : 0.48;
          const c = Math.cos(m.rotY), s = Math.sin(m.rotY);
          const x = m.x + ox * c + oz * s, z = m.z - ox * s + oz * c;
          const y = terrainHeight(m.x, m.z) + 0.02;
          dummy.position.set(x, y, z);
          dummy.rotation.set(0, m.rotY, 0);
          dummy.updateMatrix();
          for (const p of parts) p.inst.setMatrixAt(lit.length, matrix.multiplyMatrices(dummy.matrix, p.local));
          geo.attributes.position.setXYZ(lit.length, x, y + 0.34, z);
          geo.attributes.color.setXYZ(lit.length, color.r, color.g, color.b);
          lit.push({ x, y: y + 0.6, z });
        }
      }
      for (const p of parts) { p.inst.count = lit.length; p.inst.instanceMatrix.needsUpdate = true; }
      geo.setDrawRange(0, lit.length);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      return lit;
    },
    update(elapsed, dark, reducedMotion) {
      mat.opacity = 0.35 + dark * 0.55 + (reducedMotion ? 0 : Math.sin(elapsed * 5.1) * 0.04);
    },
  };
}

export function createStoryThreads(scene, threads, monumentById, terrainHeight) {
  const mat = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 800 }, uAlpha: { value: 1 } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false,
    vertexShader: /* glsl */`
      attribute vec3 color; attribute float aAlong;
      uniform float uTime, uScale;
      varying vec3 vColor; varying float vGlow;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float pulse = pow(0.5 + 0.5 * sin(aAlong * 0.9 - uTime * 1.6), 6.0);
        vGlow = (0.22 + pulse * 0.78) * exp(-pow(-mv.z * 0.019, 2.0)) * smoothstep(1.0, 3.5, -mv.z);
        vColor = color;
        gl_PointSize = clamp((0.09 + pulse * 0.16) * uScale / -mv.z, 1.5, 26.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uAlpha; varying vec3 vColor; varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vColor, vGlow * uAlpha * (1.0 - smoothstep(0.05, 0.5, d)));
        #include <colorspace_fragment>
      }`,
  });
  const points = new T.Points(new T.BufferGeometry(), mat);
  points.frustumCulled = false;
  points.visible = false;
  scene.add(points);
  let key = '';
  let links = 0;

  return {
    get links() { return links; },
    sync(isRead, shown) {
      const active = [];
      threads.forEach((t, i) => {
        for (let k = 0; k < t.members.length - 1; k++) {
          const a = t.members[k], b = t.members[k + 1];
          if (isRead(a) && isRead(b)) active.push([a, b, i]);
        }
      });
      links = active.length;
      points.visible = shown && links > 0;
      const nextKey = active.join('|');
      if (nextKey === key) return;
      key = nextKey;
      const pos = [], col = [], along = [];
      const c = new T.Color();
      for (const [ia, ib, i] of active) {
        const a = monumentById[ia], b = monumentById[ib];
        const len = Math.hypot(a.x - b.x, a.z - b.z);
        const n = Math.max(6, Math.round(len / 0.4));
        c.setHex(THREAD_COLORS[i % THREAD_COLORS.length]);
        for (let k = 0; k <= n; k++) {
          const t = k / n;
          const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
          pos.push(x, terrainHeight(x, z) + 1.7 + Math.sin(t * Math.PI) * Math.min(4.5, 0.6 + len * 0.09), z);
          col.push(c.r, c.g, c.b);
          along.push(t * len);
        }
      }
      points.geometry.dispose();
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      g.setAttribute('aAlong', new T.Float32BufferAttribute(along, 1));
      points.geometry = g;
    },
    update(dt, dark, viewHeight, reducedMotion) {
      if (!points.visible) return;
      if (!reducedMotion) mat.uniforms.uTime.value += dt;
      mat.uniforms.uScale.value = viewHeight * 1.1;
      mat.uniforms.uAlpha.value = 0.35 + dark * 0.65;
    },
  };
}
