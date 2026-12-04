import * as THREE from 'three';
import type { ProgressStore } from '../core/progress-store';
import { LENTICULAR_CARDS, type LoreCard } from '../data/lore-cards';
import { getLocale, t } from '../i18n';
import type { PlatformBridge } from '../platform/native-bridge';

export class LenticularVaultView {
  private readonly root = document.createElement('div');
  private activeCard: LoreCard | null = null;
  private tiltRoll = 0.2;
  private gyroCleanup: (() => void) | null = null;
  private cardRenderer: THREE.WebGLRenderer | null = null;
  private cardUniforms: { uTilt: { value: number }; uTime: { value: number } } | null = null;
  private rafId = 0;

  constructor(
    private readonly progress: ProgressStore,
    private readonly bridge: PlatformBridge
  ) {
    this.root.className = 'vault-overlay glass-bar';
    this.render();
  }

  getElement(): HTMLElement {
    return this.root;
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.gyroCleanup?.();
    this.gyroCleanup = null;
    this.cardRenderer?.dispose();
    this.cardRenderer = null;
  }

  private buildCardTextures(card: LoreCard, isSketch: boolean): THREE.CanvasTexture {
    const cvs = document.createElement('canvas');
    cvs.width = 512;
    cvs.height = 682;
    const ctx = cvs.getContext('2d')!;

    if (isSketch) {
      ctx.fillStyle = '#0c1d3d';
      ctx.fillRect(0, 0, 512, 682);
      ctx.strokeStyle = 'rgba(148, 210, 255, 0.16)';
      ctx.lineWidth = 1;
      for (let x = 0; x < 512; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 682);
        ctx.stroke();
      }
      for (let y = 0; y < 682; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 3;
      ctx.strokeRect(36, 36, 440, 610);
      ctx.beginPath();
      ctx.arc(256, 310, 125, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(256, 310, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(86, 310);
      ctx.lineTo(426, 310);
      ctx.moveTo(256, 130);
      ctx.lineTo(256, 490);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#bae6fd';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(`BLUEPRINT // ${card.number}`, 56, 84);
      ctx.fillText(card.motif.toUpperCase(), 56, 595);
    } else {
      const grad = ctx.createRadialGradient(256, 260, 20, 256, 340, 340);
      grad.addColorStop(0, card.palette[2]);
      grad.addColorStop(0.45, card.palette[0]);
      grad.addColorStop(1, '#050811');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 682);

      ctx.strokeStyle = card.palette[1];
      ctx.lineWidth = 6;
      ctx.strokeRect(32, 32, 448, 618);

      ctx.fillStyle = 'rgba(5, 8, 17, 0.55)';
      ctx.beginPath();
      ctx.arc(256, 310, 118, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = card.palette[2];
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(256, 310, 118, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(`SOLARIS-9 · ${card.number}`, 54, 82);
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(card.title[getLocale()].slice(0, 24), 54, 602);
    }

    const tex = new THREE.CanvasTexture(cvs);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private mountLenticularCanvas(container: HTMLElement, card: LoreCard): void {
    this.dispose();
    const w = 300;
    const h = 400;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    this.cardRenderer = renderer;

    const scene = new THREE.Scene();
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    cam.position.z = 1;

    const sketchTex = this.buildCardTextures(card, true);
    const renderTex = this.buildCardTextures(card, false);

    this.cardUniforms = {
      uTilt: { value: this.tiltRoll },
      uTime: { value: 0 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uSketch: { value: sketchTex },
        uRender: { value: renderTex },
        uTilt: this.cardUniforms.uTilt,
        uTime: this.cardUniforms.uTime,
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uSketch;
        uniform sampler2D uRender;
        uniform float uTilt;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float ribs = sin(vUv.x * 240.0) * 0.5 + 0.5;
          float phase = clamp(uTilt * 0.5 + 0.5 + (ribs - 0.5) * 0.14, 0.0, 1.0);
          vec4 sketchCol = texture2D(uSketch, vUv);
          vec4 renderCol = texture2D(uRender, vUv);
          vec4 col = mix(sketchCol, renderCol, smoothstep(0.18, 0.82, phase));
          float spec = pow(max(0.0, 1.0 - abs(vUv.x - phase) * 3.2), 3.0) * ribs * 0.35;
          col.rgb += vec3(0.65, 0.95, 1.0) * spec;
          gl_FragColor = col;
        }
      `,
    });

    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    scene.add(plane);

    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.tiltRoll = Math.max(-1, Math.min(1, nx));
    };
    renderer.domElement.addEventListener('pointermove', onMove);

    this.gyroCleanup = this.bridge.onOrientation((tilt) => {
      this.tiltRoll = tilt.roll;
    });

    const start = performance.now();
    const loop = (now: number) => {
      this.rafId = requestAnimationFrame(loop);
      if (this.cardUniforms) {
        this.cardUniforms.uTilt.value = this.tiltRoll;
        this.cardUniforms.uTime.value = (now - start) / 1000;
      }
      renderer.render(scene, cam);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  render(): void {
    const dict = t();
    const loc = getLocale();
    const unlockedCount = LENTICULAR_CARDS.filter((c) => this.progress.isCardUnlocked(c.id)).length;

    if (this.activeCard) {
      const card = this.activeCard;
      this.root.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <button class="pill-btn" data-role="back">← ${dict.common.back}</button>
          <span style="font-size:12px;font-weight:700;color:var(--accent-brass);">${card.number}</span>
          <button class="pill-btn" data-role="gyro">🧭 ${dict.common.gyroEnable}</button>
        </div>
        <div class="lenticular-stage">
          <div class="lenticular-canvas-wrap" data-role="canvas-wrap"></div>
          <div style="text-align:center;max-width:340px;">
            <strong style="font-size:16px;">${card.title[loc]}</strong>
            <div style="font-size:11px;color:var(--accent-flora);margin:2px 0 6px;">${card.category[loc]}</div>
            <p style="font-size:12px;color:var(--text-muted);margin:0;">${card.caption[loc]}</p>
            <div style="font-size:10px;color:var(--text-muted);margin-top:8px;">${dict.vault.subtitle}</div>
          </div>
        </div>
      `;

      (this.root.querySelector('[data-role="back"]') as HTMLButtonElement).onclick = () => {
        this.dispose();
        this.activeCard = null;
        this.render();
      };
      (this.root.querySelector('[data-role="gyro"]') as HTMLButtonElement).onclick = () => {
        void this.bridge.requestGyroPermission();
      };

      const wrap = this.root.querySelector('[data-role="canvas-wrap"]') as HTMLElement;
      this.mountLenticularCanvas(wrap, card);
      return;
    }

    this.dispose();
    this.root.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div>
          <strong style="font-size:15px;color:var(--accent-flora);">${dict.vault.title}</strong>
          <div style="font-size:11px;color:var(--text-muted);">${dict.vault.subtitle}</div>
        </div>
        <span class="chip brass active">${unlockedCount}/16</span>
      </div>
      <div class="vault-grid" data-role="grid"></div>
    `;

    const grid = this.root.querySelector('[data-role="grid"]')!;
    for (const card of LENTICULAR_CARDS) {
      const unlocked = this.progress.isCardUnlocked(card.id);
      const btn = document.createElement('button');
      btn.className = `vault-card ${unlocked ? '' : 'locked'}`;
      btn.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:10px;font-family:monospace;color:var(--accent-brass);">${card.number}</span>
          <span style="font-size:12px;">${unlocked ? '✦' : '🔒'}</span>
        </div>
        <div style="width:100%;height:42px;border-radius:8px;background:linear-gradient(135deg, ${card.palette[0]}, ${card.palette[1]});opacity:${unlocked ? 0.9 : 0.3};"></div>
        <div>
          <div style="font-size:12px;font-weight:700;">${card.title[loc]}</div>
          <div style="font-size:10px;color:var(--text-muted);">${unlocked ? card.category[loc] : dict.vault.unlockHint}</div>
        </div>
      `;
      btn.onclick = () => {
        if (!unlocked) {
          this.bridge.hapticImpact('warning');
          return;
        }
        this.bridge.hapticImpact('light');
        this.activeCard = card;
        this.render();
      };
      grid.appendChild(btn);
    }
  }
}
