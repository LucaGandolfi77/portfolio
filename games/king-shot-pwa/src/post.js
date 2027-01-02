// HDR target with MSAA, a small bloom pyramid and the final grade. The low tier skips all of it.
import * as THREE from '../vendor/three.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

function pass(fragmentShader, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
}

export function createPost(renderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);

  const opts = { type: THREE.HalfFloatType, depthBuffer: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const mips = Array.from({ length: 4 }, () => new THREE.WebGLRenderTarget(4, 4, opts));
  let strength = 0.5;

  const down = pass(/* glsl */ `
    varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float first;
    vec3 s(vec2 o){ vec3 c = min(texture2D(tex, vUv + o * px).rgb, vec3(12.)); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.95, 2.1, l); } return c; }
    void main(){ gl_FragColor = vec4(s(vec2(0.)) * .25 + (s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * .125
      + (s(vec2(-1.8,0.)) + s(vec2(1.8,0.)) + s(vec2(0.,1.8)) + s(vec2(0.,-1.8))) * .0625, 1.); }`,
  { tex: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });

  const up = pass(/* glsl */ `
    varying vec2 vUv; uniform sampler2D tex; uniform vec2 px;
    void main(){ vec3 c = texture2D(tex, vUv).rgb * .25;
      c += (texture2D(tex, vUv + px * vec2(-1.,-1.)).rgb + texture2D(tex, vUv + px * vec2(1.,-1.)).rgb + texture2D(tex, vUv + px * vec2(-1.,1.)).rgb + texture2D(tex, vUv + px).rgb) * .1875;
      gl_FragColor = vec4(c * .85, 1.); }`,
  { tex: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });

  const final = pass(/* glsl */ `
    varying vec2 vUv; uniform sampler2D tex, glow; uniform float strength, fade;
    void main(){
      vec3 c = texture2D(tex, vUv).rgb + texture2D(glow, vUv).rgb * strength;
      vec2 q = vUv - .5; c *= 1. - dot(q, q) * .55;
      gl_FragColor = vec4(c * fade, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  { tex: { value: null }, glow: { value: null }, strength: { value: 0.5 }, fade: { value: 1 } }, { toneMapped: true });

  function blit(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }

  return {
    setSize(w, h, samples) {
      if (main.samples !== samples) {
        main.samples = samples;
        main.dispose();
      }
      main.setSize(w, h);
      mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    },
    /** Builds the shaders ahead of the first frame, in parallel where the driver can. */
    async warm(world, view, hdr) {
      renderer.setRenderTarget(hdr ? main : null);
      const job = renderer.compileAsync(world, view);
      renderer.setRenderTarget(null);
      await job;
    },
    setStrength(v) {
      strength = v;
    },
    render(world, view, fade) {
      renderer.setRenderTarget(main);
      renderer.clear();
      renderer.render(world, view);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      let src = main;
      mips.forEach((m, i) => {
        down.uniforms.tex.value = src.texture;
        down.uniforms.px.value.set(1 / src.width, 1 / src.height);
        down.uniforms.first.value = i === 0 ? 1 : 0;
        blit(down, m);
        src = m;
      });
      for (let i = mips.length - 1; i > 0; i--) {
        up.uniforms.tex.value = mips[i].texture;
        up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height);
        blit(up, mips[i - 1]);
      }
      final.uniforms.tex.value = main.texture;
      final.uniforms.glow.value = mips[0].texture;
      final.uniforms.strength.value = strength;
      final.uniforms.fade.value = fade;
      blit(final, null);
      renderer.autoClear = auto;
    }
  };
}
