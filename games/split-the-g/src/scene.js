/*
 * SPLIT THE G · Three.js 3D First-Person Guinness Pint Renderer
 * -------------------------------------------------------------
 * True 3D tulip pint glass in first person over a warm Irish pub bar:
 *   - Custom GLSL shader for ruby-black stout, creamy nitrogen foam head,
 *     rising micro-bubbles, and foam lacing on the glass wall
 *   - Dynamic tilted top foam surface that approaches the camera as you drink
 *   - Crisp procedural Golden Harp + GUINNESS wordmark texture calibrated
 *     exactly so the horizontal bar of the "G" sits at PINT.targetGY
 *   - Dramatic close-up inspection camera & golden alignment beam on reveal
 */
import * as THREE from "../../_vendor/three.module.js";
import { PINT, pintRadiusAt, fillToStoutY } from "./physics.js";

let renderer, scene, camera;
let pintGroup;
let liquidMaterial, foamCapMesh, foamCapMaterial;
let targetLaserMesh, targetLaserMat;
let pubLights = [];
let bokehGroup;
let clockTime = 0;

/* Build high-res transparent Guinness Harp + Wordmark texture calibrated to PINT.targetGY */
function createGuinnessLabelTexture() {
  const w = 1024;
  const h = 1024;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, w, h);

  // In LatheGeometry UV: v = 0 at bottom (y=0), v = 1 at top (y=PINT.height).
  // Canvas y = 0 is top (v=1), y = h is bottom (v=0).
  const yWorldToCanvas = (wy) => h * (1 - wy / PINT.height);
  const gCenterY = yWorldToCanvas(PINT.targetGY); // Exact pixel Y of the horizontal bar of the "G"!

  // Front of glass faces +Z -> u = 0.25 or 0.5 depending on lathe angle.
  // We'll rotate the label mesh so u = 0.5 faces directly toward the camera (+Z).
  const cx = w * 0.5;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // 1. Golden Irish Harp Emblem above "GUINNESS"
  const harpY = gCenterY - 122;
  ctx.save();
  ctx.translate(cx, harpY);
  const harpGrad = ctx.createLinearGradient(-40, -60, 40, 60);
  harpGrad.addColorStop(0, "#fff3b0");
  harpGrad.addColorStop(0.45, "#e2b545");
  harpGrad.addColorStop(1, "#9c701b");

  // Outer harp frame (classic curved soundbox + pillar + neck)
  ctx.strokeStyle = harpGrad;
  ctx.fillStyle = harpGrad;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(-26, -54);
  ctx.quadraticCurveTo(-5, -42, 34, -64); // curved harmonic neck
  ctx.quadraticCurveTo(44, -22, 16, 48);  // tapered soundbox
  ctx.lineTo(-14, 52);                    // base foot
  ctx.quadraticCurveTo(-40, 2, -26, -54); // curved forepillar
  ctx.stroke();

  // Harp strings
  ctx.lineWidth = 2.4;
  for (let i = -18; i <= 20; i += 6.5) {
    ctx.beginPath();
    ctx.moveTo(i, -46 - (i + 18) * 0.22);
    ctx.lineTo(i * 0.55, 42);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Iconic "GUINNESS" Wordmark — positioned so the horizontal crossbar of "G" is EXACTLY at gCenterY!
  ctx.font = "900 76px Georgia, 'Times New Roman', serif";
  const word = "GUINNESS";
  const letterSpacing = 4;
  const totalW = ctx.measureText(word).width + letterSpacing * (word.length - 1);
  let curX = cx - totalW * 0.5;

  // Subtle dark drop shadow so the white/cream print pops cleanly over both foam & stout
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;

  const textGrad = ctx.createLinearGradient(0, gCenterY - 38, 0, gCenterY + 38);
  textGrad.addColorStop(0, "#ffffff");
  textGrad.addColorStop(0.55, "#f7eed6");
  textGrad.addColorStop(1, "#dfd0a8");
  ctx.fillStyle = textGrad;

  // Baseline offset so the horizontal bar of capital "G" aligns dead-on gCenterY
  const textDrawY = gCenterY - 2;
  ctx.textAlign = "left";
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    ctx.fillText(ch, curX, textDrawY);
    curX += ctx.measureText(ch).width + letterSpacing;
  }

  // 3. Subtle "ESTD 1759 · DUBLIN" line below wordmark
  ctx.textAlign = "center";
  ctx.shadowBlur = 3;
  ctx.font = "700 20px Georgia, serif";
  ctx.fillStyle = "rgba(226, 181, 69, 0.92)";
  ctx.fillText("E S T D   1 7 5 9  ·  D U B L I N", cx, gCenterY + 62);

  // Thin golden rule
  ctx.strokeStyle = "rgba(226, 181, 69, 0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 125, gCenterY + 42);
  ctx.lineTo(cx + 125, gCenterY + 42);
  ctx.stroke();

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/* Build LatheGeometry for outer glass or inner liquid volume */
function buildTulipLathe(radiusScale = 1.0, yMin = 0, yMax = PINT.height, segs = 48, steps = 44) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const y = yMin + (i / steps) * (yMax - yMin);
    const r = pintRadiusAt(y) * radiusScale;
    pts.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(pts, segs);
}

/* Custom GLSL Shader for the Stout + Creamy Nitrogen Foam + Lacing inside the tilted pint */
function createLiquidShaderMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    uniforms: {
      uPlaneNormal:   { value: new THREE.Vector3(0, 1, 0) },
      uStoutLevel:    { value: 1.55 },
      uFoamThickness: { value: PINT.defaultFoam },
      uPeakLevel:     { value: 1.76 },
      uTime:          { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPlaneNormal;
      uniform float uStoutLevel;
      uniform float uFoamThickness;
      uniform float uPeakLevel;
      uniform float uTime;

      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        // Signed height of this fragment along the tilted horizontal plane normal
        float h = dot(vLocalPos, uPlaneNormal);
        float foamTop = uStoutLevel + uFoamThickness;

        // Cylindrical angle for foam lacing & subtle nitrogen cascade
        float ang = atan(vLocalPos.x, vLocalPos.z);

        // Above the foam head: render delicate creamy Guinness lacing left behind on the glass
        if (h > foamTop) {
          float laceBand = noise(vec2(ang * 4.5, vLocalPos.y * 14.0));
          float ring = smoothstep(0.68, 0.92, laceBand) * smoothstep(uPeakLevel + 0.03, uPeakLevel - 0.08, vLocalPos.y);
          float aboveFoam = smoothstep(foamTop, foamTop + 0.03, h);
          float laceAlpha = ring * aboveFoam * 0.28;
          if (laceAlpha < 0.04) discard;
          gl_FragColor = vec4(0.95, 0.91, 0.82, laceAlpha);
          return;
        }

        // Lighting terms
        vec3 L = normalize(vec3(0.45, 0.85, 0.95));
        float ndl = max(0.0, dot(normalize(vNormal), L));
        float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewDir))), 2.6);

        // Crisp transition at stout/foam boundary (~1.5mm softness, razor clear for Split the G!)
        float foamMix = smoothstep(uStoutLevel - 0.007, uStoutLevel + 0.008, h);

        // 1. Deep Ruby-Black Guinness Stout with subtle dark-ruby edge translucency & cascading micro-bubbles
        float cascade = noise(vec2(ang * 14.0, vLocalPos.y * 28.0 + uTime * 1.15));
        vec3 stoutCore = vec3(0.035, 0.014, 0.012);
        vec3 stoutRuby = vec3(0.24, 0.038, 0.022);
        vec3 stoutCol = mix(stoutCore, stoutRuby, fresnel * 0.62 + ndl * 0.14);
        // Subtle nitrogen surge shimmer just below the foam line
        float surgeZone = smoothstep(uStoutLevel - 0.18, uStoutLevel, h);
        stoutCol += vec3(0.11, 0.07, 0.045) * cascade * surgeZone * 0.35;

        // 2. Creamy Ivory-White Nitrogen Foam Head
        float microBubbles = noise(vec2(ang * 24.0, vLocalPos.y * 42.0));
        vec3 foamBase = vec3(0.96, 0.92, 0.83);
        vec3 foamShade = vec3(0.82, 0.75, 0.63);
        vec3 foamCol = mix(foamShade, foamBase, 0.52 + ndl * 0.42) + (microBubbles - 0.5) * 0.04;

        vec3 col = mix(stoutCol, foamCol, foamMix);

        // Subtle warm pub specular reflection on the liquid surface behind glass
        vec3 H = normalize(L + normalize(vViewDir));
        float spec = pow(max(0.0, dot(normalize(vNormal), H)), 42.0);
        col += vec3(1.0, 0.90, 0.72) * spec * (foamMix > 0.5 ? 0.14 : 0.30);

        gl_FragColor = vec4(col, 0.99);
      }
    `
  });
}

/* Warm Irish Pub Bokeh Background (soft glowing amber/gold circles) */
function createPubEnvironment() {
  // Rich dark mahogany bar top beneath the pint
  const barGeo = new THREE.BoxGeometry(9.0, 0.35, 5.0);
  const barMat = new THREE.MeshStandardMaterial({
    color: 0x24130a,
    roughness: 0.34,
    metalness: 0.08
  });
  const barMesh = new THREE.Mesh(barGeo, barMat);
  barMesh.position.set(0, -0.175, -0.5);
  scene.add(barMesh);

  // Classic Guinness Pub Coaster under the pint!
  const coasterGeo = new THREE.CylinderGeometry(0.47, 0.48, 0.018, 40);
  const coasterMat = new THREE.MeshStandardMaterial({
    color: 0x16120e,
    roughness: 0.85
  });
  const coaster = new THREE.Mesh(coasterGeo, coasterMat);
  coaster.position.set(0, 0.009, 0);
  scene.add(coaster);

  const coasterRingGeo = new THREE.RingGeometry(0.39, 0.43, 40);
  const coasterRingMat = new THREE.MeshBasicMaterial({ color: 0xd4af37, side: THREE.DoubleSide });
  const coasterRing = new THREE.Mesh(coasterRingGeo, coasterRingMat);
  coasterRing.rotation.x = -Math.PI / 2;
  coasterRing.position.set(0, 0.019, 0);
  scene.add(coasterRing);

  // Soft warm pub bokeh lights in the dark background
  bokehGroup = new THREE.Group();
  const bokehColors = [0xf59e0b, 0xfbbf24, 0xd97706, 0xef4444, 0x16a34a, 0xfde68a];
  for (let i = 0; i < 24; i++) {
    const rad = 0.16 + (i % 4) * 0.12;
    const geo = new THREE.CircleGeometry(rad, 20);
    const mat = new THREE.MeshBasicMaterial({
      color: bokehColors[i % bokehColors.length],
      transparent: true,
      opacity: 0.09 + (i % 3) * 0.04,
      depthWrite: false
    });
    const m = new THREE.Mesh(geo, mat);
    const angle = (i / 24) * Math.PI * 1.4 - Math.PI * 0.7;
    m.position.set(
      Math.sin(angle) * (3.2 + (i % 3) * 1.1),
      0.5 + ((i * 37) % 100) / 34,
      -4.5 - (i % 4) * 0.8
    );
    m.userData = { baseY: m.position.y, phase: i * 0.7 };
    bokehGroup.add(m);
  }
  scene.add(bokehGroup);
}

export function initScene(canvasEl) {
  renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0705);
  scene.fog = new THREE.FogExp2(0x0c0705, 0.11);

  camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.05, 30);
  camera.position.set(0, 1.24, 3.05);
  camera.lookAt(0, 1.02, 0);

  // Warm Irish Pub Lighting
  const ambient = new THREE.AmbientLight(0xffe8cc, 0.65);
  scene.add(ambient);

  const keyLight = new THREE.SpotLight(0xfff1d6, 3.2, 14, Math.PI / 4, 0.55);
  keyLight.position.set(1.6, 4.2, 2.8);
  scene.add(keyLight);

  const rimLeft = new THREE.PointLight(0xf59e0b, 2.0, 9);
  rimLeft.position.set(-2.2, 1.8, 0.6);
  scene.add(rimLeft);

  const rimRight = new THREE.PointLight(0x38bdf8, 0.9, 9);
  rimRight.position.set(2.2, 1.4, -0.8);
  scene.add(rimRight);
  pubLights = [keyLight, rimLeft, rimRight];

  createPubEnvironment();

  // ---- Build the 3D Guinness Tulip Pint Group ----
  pintGroup = new THREE.Group();
  scene.add(pintGroup);

  // 1. Inner Stout & Creamy Foam Liquid Volume
  const liquidGeo = buildTulipLathe(0.955, PINT.innerBottom, PINT.rimY, 48, 42);
  liquidMaterial = createLiquidShaderMaterial();
  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMaterial);
  liquidMesh.renderOrder = 1;
  pintGroup.add(liquidMesh);

  // 2. Dynamic Top Foam Surface Disc (visible when looking down or tilting toward mouth!)
  const capGeo = new THREE.CircleGeometry(1.0, 42);
  foamCapMaterial = new THREE.MeshStandardMaterial({
    color: 0xf7efe0,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide
  });
  foamCapMesh = new THREE.Mesh(capGeo, foamCapMaterial);
  foamCapMesh.rotation.x = -Math.PI / 2;
  foamCapMesh.renderOrder = 2;
  pintGroup.add(foamCapMesh);

  // 3. Heavy Clear Glass Base Puck
  const baseGeo = new THREE.CylinderGeometry(pintRadiusAt(0.14), pintRadiusAt(0), 0.14, 42);
  const baseGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.05,
    reflectivity: 0.95
  });
  const baseGlass = new THREE.Mesh(baseGeo, baseGlassMat);
  baseGlass.position.y = 0.07;
  baseGlass.renderOrder = 3;
  pintGroup.add(baseGlass);

  // 4. Outer Curved Tulip Glass Shell (glossy specular reflections)
  const glassGeo = buildTulipLathe(1.0, 0, PINT.height, 48, 44);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    side: THREE.FrontSide,
    depthWrite: false
  });
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 4;
  pintGroup.add(glassMesh);

  // 5. Crisp Glass Rim Lip Torus
  const rimR = pintRadiusAt(PINT.height);
  const rimGeo = new THREE.TorusGeometry(rimR * 0.99, 0.011, 12, 48);
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    clearcoat: 1.0
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = PINT.height;
  rimMesh.renderOrder = 5;
  pintGroup.add(rimMesh);

  // 6. Calibrated Golden Harp + GUINNESS Wordmark Decal Cylinder on Outer Glass
  const labelGeo = buildTulipLathe(1.006, 0, PINT.height, 48, 44);
  const labelTex = createGuinnessLabelTexture();
  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTex,
    transparent: true,
    roughness: 0.35,
    metalness: 0.18,
    depthWrite: false
  });
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  // Rotate so canvas u = 0.5 faces directly +Z (towards the player!)
  labelMesh.rotation.y = -Math.PI * 0.5;
  labelMesh.renderOrder = 6;
  pintGroup.add(labelMesh);

  // 7. Inspection Target Hairline Ring right at PINT.targetGY (fades in during reveal!)
  const gRad = pintRadiusAt(PINT.targetGY) * 1.018;
  const laserGeo = new THREE.TorusGeometry(gRad, 0.0045, 8, 56, Math.PI * 0.82);
  targetLaserMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });
  targetLaserMesh = new THREE.Mesh(laserGeo, targetLaserMat);
  targetLaserMesh.rotation.x = Math.PI / 2;
  targetLaserMesh.rotation.z = Math.PI * 0.09;
  targetLaserMesh.position.y = PINT.targetGY;
  targetLaserMesh.renderOrder = 7;
  pintGroup.add(targetLaserMesh);

  window.addEventListener("resize", resizeScene);
  resizeScene();
}

export function resizeScene() {
  if (!renderer || !camera) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  // Slightly wider FOV on vertical iPhone so the full tulip glass fills the portrait frame beautifully
  const isPortrait = h > w * 1.1;
  camera.fov = isPortrait ? 47 : 40;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

/* Render one frame driven by pint physics & game phase */
export function renderScene(state, dt) {
  if (!renderer || !scene || !camera) return;
  clockTime += dt;

  const pint = state.pint;
  const isPortrait = window.innerHeight > window.innerWidth * 1.1;

  // 1. Animate First-Person Pint Position & Tilt toward player's mouth (+Z)
  const sway = pint.swayAmp > 0 ? Math.sin(clockTime * 2.2) * pint.swayAmp * (0.4 + pint.lift) : 0;
  const liftY = pint.lift * (isPortrait ? 0.52 : 0.44);
  const pullZ = pint.lift * (isPortrait ? 1.18 : 1.05);

  pintGroup.position.set(sway * 0.35, 0.02 + liftY, pullZ);
  // Positive rotation.x tilts the top of the glass (+Y) toward the camera (+Z)!
  pintGroup.rotation.x = pint.tiltAngle;
  pintGroup.rotation.z = sway;

  // 2. Compute Horizontal Liquid Plane Normal in Glass-Local Space!
  // World-up (0, 1, 0) rotated inversely by glass tilt + damped slosh
  const effTilt = pint.tiltAngle - pint.sloshAngle;
  const planeNormal = new THREE.Vector3(
    Math.sin(sway * 1.2),
    Math.cos(effTilt),
    -Math.sin(effTilt)
  ).normalize();

  const stoutY = fillToStoutY(pint.fill, pint.foamThickness);

  // When tilted, keep volume roughly conserved by shifting plane offset slightly toward rim
  const tiltCompensation = Math.sin(pint.tiltAngle) * 0.14 * (1 - pint.fill * 0.45);
  const effectiveStoutLevel = stoutY * Math.cos(effTilt) + tiltCompensation;

  liquidMaterial.uniforms.uPlaneNormal.value.copy(planeNormal);
  liquidMaterial.uniforms.uStoutLevel.value = effectiveStoutLevel;
  liquidMaterial.uniforms.uFoamThickness.value = pint.foamThickness * Math.max(0.65, Math.cos(effTilt * 0.55));
  liquidMaterial.uniforms.uTime.value = clockTime;

  // 3. Position & orient the creamy top foam meniscus disc to match the liquid plane!
  const foamTopLevel = effectiveStoutLevel + liquidMaterial.uniforms.uFoamThickness.value;
  const approxCenterY = Math.max(PINT.innerBottom + 0.05, Math.min(PINT.rimY - 0.01, stoutY + pint.foamThickness));
  const capRadius = pintRadiusAt(approxCenterY) * 0.945;

  // Center of the tilted ellipse inside the glass
  foamCapMesh.position.set(
    planeNormal.x * foamTopLevel,
    Math.min(PINT.rimY - 0.015, planeNormal.y * foamTopLevel + (1 - planeNormal.y) * approxCenterY),
    planeNormal.z * foamTopLevel * 0.35
  );
  // Orient disc normal to planeNormal
  const up = new THREE.Vector3(0, 0, 1);
  foamCapMesh.quaternion.setFromUnitVectors(up, planeNormal);
  // Stretch ellipse along tilt axis so it fills the tilted cross-section cleanly
  const stretch = Math.min(1.42, 1 / Math.max(0.68, Math.cos(effTilt)));
  foamCapMesh.scale.set(capRadius, capRadius * stretch, 1);

  // 4. First-Person Camera Framing (Inspects the G up close when you set the pint down!)
  let targetCamY, targetCamZ, targetLookY;
  if (state.phase === "result") {
    // Dramatic close-up right on the GUINNESS "G"!
    targetCamY = PINT.targetGY + 0.04;
    targetCamZ = isPortrait ? 2.28 : 1.98;
    targetLookY = PINT.targetGY - 0.02;
  } else if (state.phase === "drinking") {
    // Subtle first-person head tilt back as you drink!
    targetCamY = (isPortrait ? 1.32 : 1.26) + pint.lift * 0.20;
    targetCamZ = (isPortrait ? 3.25 : 2.85) - pint.lift * 0.15;
    targetLookY = 1.05 + pint.lift * 0.42;
  } else {
    // Upright pub bar view — full 3D tulip pint centered in portrait frame
    targetCamY = isPortrait ? 1.26 : 1.20;
    targetCamZ = isPortrait ? 3.25 : 2.80;
    targetLookY = isPortrait ? 0.96 : 0.98;
  }

  const camLerp = Math.min(1, dt * 4.8);
  camera.position.y += (targetCamY - camera.position.y) * camLerp;
  camera.position.z += (targetCamZ - camera.position.z) * camLerp;
  camera.lookAt(0, targetLookY, pintGroup.position.z * 0.35);

  // 5. Golden G-Alignment Laser Ring fades in on Result inspection
  const targetLaserAlpha = state.phase === "result" ? 0.88 : (state.showGuide ? 0.28 : 0.0);
  targetLaserMat.opacity += (targetLaserAlpha - targetLaserMat.opacity) * Math.min(1, dt * 6);

  // Subtle ambient pub bokeh float
  if (bokehGroup) {
    bokehGroup.children.forEach((b) => {
      b.position.y = b.userData.baseY + Math.sin(clockTime * 0.65 + b.userData.phase) * 0.08;
    });
  }

  // Subtle warm pub light flicker
  if (pubLights[1]) {
    pubLights[1].intensity = 1.9 + Math.sin(clockTime * 3.1) * 0.15;
  }

  renderer.render(scene, camera);
}
