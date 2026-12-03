/* One full-screen pass: barrel distortion and a goggle vignette. */
export function createFisheye(T, renderer, samples) {
  const target = new T.WebGLRenderTarget(2, 2, { samples });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new T.ShaderMaterial({
    uniforms: { map: { value: target.texture }, k: { value: 0.22 }, aspect: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float k; uniform float aspect; varying vec2 vUv;
      void main(){
        vec2 d = vUv - 0.5;
        vec2 a = vec2(d.x * aspect, d.y);
        float r2 = dot(a, a) / (0.25 * (aspect * aspect + 1.0));
        vec2 uv = 0.5 + d * (1.0 + k * r2) / (1.0 + k);
        gl_FragColor = vec4(texture2D(map, uv).rgb * (1.0 - 0.45 * smoothstep(0.45, 1.05, r2)), 1.0);
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  const size = new T.Vector2();
  return {
    render(world, eye) {
      renderer.getDrawingBufferSize(size);
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
      material.uniforms.aspect.value = size.x / size.y;
      renderer.setRenderTarget(target);
      renderer.render(world, eye);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
  };
}
