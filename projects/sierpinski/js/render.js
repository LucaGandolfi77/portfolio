/* Fractal Observatory — batched, budgeted and cached canvas renderer */

const PALETTE_STOPS = 48;
const TRI_BUCKETS = 24;
const SEG_BUCKETS = 20;
const CHAOS_SIZE = 1200;
const CHAOS_RANGE = 3.2; /* world [-1.6, 1.6] */
const CHAOS_POINT = 2.2;
const GLOW_SCALE = 0.22;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = 1; this.w = 0; this.h = 0;
    this.quality = 'auto';
    this.drawCount = 0;
    this.lastDrawMs = 0;
    this.onResize = null;
    this.geometryCache = new WeakMap();
    this.paletteCache = new WeakMap();
    this.cache = null;
    this.bgCache = null;
    this.chaos = null;
    this.resize(true);
    window.addEventListener('resize', () => {
      if (this.resize()) { if (this.onResize) this.onResize(); }
    });
  }

  setQuality(quality) {
    const next = quality || 'auto';
    if (this.quality === next) return false;
    this.quality = next;
    this.resize(true);
    return true;
  }

  resize(force = false) {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const cap = this.quality === 'low' ? 1 : this.quality === 'medium' ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, cap);
    if (!force && w === this.w && h === this.h && dpr === this.dpr) return false;
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.cache = null;
    this.bgCache = null;
    return true;
  }

  invalidate() {
    this.cache = null;
    this.bgCache = null;
  }

  resetChaos() {
    this.chaos = null;
  }

  paletteColors(fn) {
    let colors = this.paletteCache.get(fn);
    if (!colors) {
      colors = [];
      for (let i = 0; i < PALETTE_STOPS; i++) {
        colors.push(fn(i / (PALETTE_STOPS - 1) * 8, 8));
      }
      this.paletteCache.set(fn, colors);
    }
    return colors;
  }

  colorAt(colors, level) {
    const index = Math.max(0, Math.min(colors.length - 1, Math.round(level * (colors.length - 1))));
    return colors[index];
  }

  bake(g) {
    let baked = this.geometryCache.get(g);
    if (baked) return baked;
    baked = { type: g.type, count: g.count || 0, buckets: [], path: null, closed: !!g.closed };
    if (g.type === 'tris') {
      const buckets = Array.from({ length: TRI_BUCKETS }, (_, b) => ({
        level: b / (TRI_BUCKETS - 1), path: new Path2D(), n: 0
      }));
      const total = g.items.length;
      for (let i = 0; i < total; i++) {
        const tri = g.items[i];
        const level = total > 1 ? i / (total - 1) : 0;
        const b = Math.max(0, Math.min(TRI_BUCKETS - 1, Math.round(level * (TRI_BUCKETS - 1))));
        const path = buckets[b].path;
        path.moveTo(tri[0].x, tri[0].y);
        path.lineTo(tri[1].x, tri[1].y);
        path.lineTo(tri[2].x, tri[2].y);
        path.closePath();
        buckets[b].n++;
      }
      baked.buckets = buckets.filter(bucket => bucket.n > 0);
    } else if (g.type === 'squares') {
      const buckets = Array.from({ length: TRI_BUCKETS }, (_, b) => ({
        level: b / (TRI_BUCKETS - 1), path: new Path2D(), n: 0
      }));
      const total = Math.max(1, g.items.length);
      for (let i = 0; i < g.items.length; i++) {
        const sq = g.items[i];
        const level = i / total;
        const b = Math.max(0, Math.min(TRI_BUCKETS - 1, Math.round(level * (TRI_BUCKETS - 1))));
        buckets[b].path.rect(sq.x, sq.y, sq.s, sq.s);
        buckets[b].n++;
      }
      baked.buckets = buckets.filter(bucket => bucket.n > 0);
    } else if (g.type === 'segments') {
      const buckets = Array.from({ length: SEG_BUCKETS }, (_, b) => ({
        level: b / (SEG_BUCKETS - 1), path: new Path2D(), n: 0
      }));
      const total = Math.max(1, g.items.length);
      const maxDepth = Math.max(1, g.maxDepth || 10);
      for (let i = 0; i < g.items.length; i++) {
        const seg = g.items[i];
        const raw = seg[2] == null ? i / total : seg[2] / maxDepth;
        const level = Math.max(0, Math.min(1, raw));
        const b = Math.max(0, Math.min(SEG_BUCKETS - 1, Math.round(level * (SEG_BUCKETS - 1))));
        const path = buckets[b].path;
        path.moveTo(seg[0].x, seg[0].y);
        path.lineTo(seg[1].x, seg[1].y);
        buckets[b].n++;
      }
      baked.buckets = buckets.filter(bucket => bucket.n > 0);
    } else if (g.type === 'path') {
      const path = new Path2D();
      g.points.forEach((p, i) => { if (i) path.lineTo(p.x, p.y); else path.moveTo(p.x, p.y); });
      if (g.closed) path.closePath();
      baked.path = path;
    }
    this.geometryCache.set(g, baked);
    return baked;
  }

  glowBudget(scene, count, requested) {
    if (requested <= 0) return 0;
    const quality = scene.quality || 'auto';
    if (quality === 'low') return 0;
    if (scene.transient && count > 1500) return 0;
    const sym = Math.max(1, scene.symmetry || 1);
    if (quality === 'medium') return count > 10000 || sym > 4 ? 0 : requested * 0.5;
    if (quality === 'high') return requested;
    if (count > 30000 || sym > 6) return 0;
    if (count > 12000 || sym > 2) return requested * 0.3;
    return requested * 0.8;
  }

  paintGeometry(ctx, baked, scene, colors, camera, glowOverride = null) {
    const requested = Math.max(0, Number(scene.glow) || 0);
    const glow = glowOverride != null ? Math.max(0, glowOverride) : this.glowBudget(scene, baked.count, requested);
    const pixel = Math.max(1.4 / (camera.zoom * camera.fit), 0.003);
    ctx.globalCompositeOperation = scene.blend || 'lighter';
    ctx.shadowBlur = glow;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (baked.type === 'tris' || baked.type === 'squares') {
      for (const bucket of baked.buckets) {
        const color = this.colorAt(colors, bucket.level);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.fill(bucket.path);
      }
    } else if (baked.type === 'segments') {
      for (const bucket of baked.buckets) {
        const color = this.colorAt(colors, bucket.level);
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.lineWidth = Math.max(pixel * 1.5, (1 - bucket.level) * pixel * 4);
        ctx.stroke(bucket.path);
      }
    } else if (baked.type === 'path') {
      const color = this.colorAt(colors, 0.5);
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.lineWidth = Math.max(pixel * 1.6, 0.004);
      ctx.stroke(baked.path);
    }
  }

  cacheMatches(scene, geometry) {
    const c = this.cache;
    return !!(c && c.geometry === geometry && c.paletteFn === scene.palette &&
      c.glow === scene.glow && c.blend === scene.blend && c.symmetry === scene.symmetry &&
      c.w === this.w && c.h === this.h && c.dpr === this.dpr && c.quality === scene.quality);
  }

  ensureCache(scene, baked, colors) {
    if (this.cacheMatches(scene, scene.geometry)) return this.cache;
    const w = this.w, h = this.h, dpr = this.dpr;
    const fit = Math.min(w, h) / 2.45;
    const sym = Math.max(1, scene.symmetry || 1);
    const camera = { panX: 0, panY: 0, zoom: 1, rot: 0, fit };
    const drawLayers = (ctx, scale, crisp) => {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.translate(w / 2, h / 2);
      ctx.scale(fit, fit);
      for (let s = 0; s < sym; s++) {
        ctx.save();
        if (sym > 1) ctx.rotate(s * Math.PI * 2 / sym);
        if (crisp) {
          this.paintGeometry(ctx, baked, scene, colors, camera, 0);
        } else {
          const requested = Math.max(0, Number(scene.glow) || 0);
          const effective = this.glowBudget(scene, baked.count, requested);
          const glowScene = { ...scene, blend: 'lighter' };
          this.paintGeometry(ctx, baked, glowScene, colors, camera, effective * GLOW_SCALE / dpr);
        }
        ctx.restore();
      }
    };
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    drawLayers(canvas.getContext('2d'), dpr, true);

    const requested = Math.max(0, Number(scene.glow) || 0);
    const effective = this.glowBudget(scene, baked.count, requested);
    let glowCanvas = null;
    if (effective > 0) {
      glowCanvas = document.createElement('canvas');
      glowCanvas.width = Math.max(1, Math.round(w * GLOW_SCALE));
      glowCanvas.height = Math.max(1, Math.round(h * GLOW_SCALE));
      drawLayers(glowCanvas.getContext('2d'), GLOW_SCALE, false);
    }
    this.cache = {
      geometry: scene.geometry, paletteFn: scene.palette, glow: scene.glow,
      blend: scene.blend, symmetry: scene.symmetry, w, h, dpr,
      quality: scene.quality, canvas, glowCanvas
    };
    return this.cache;
  }

  ensureBackground(scene) {
    const c = this.bgCache;
    if (c && c.bg === scene.bg && c.w === this.w && c.h === this.h && c.dpr === this.dpr) return c;
    const w = this.w, h = this.h, dpr = this.dpr;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (scene.bg === 'grid') {
      ctx.fillStyle = '#04060e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(120,180,255,.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 40) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
      for (let y = 0; y <= h; y += 40) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
      ctx.stroke();
    } else if (scene.bg === 'plain') {
      ctx.fillStyle = '#05060d';
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = '#02030a';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const x = (i * 137.5) % w, y = (i * 71.3) % h;
        const a = 0.2 + ((i * 17) % 8) / 12;
        ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(255,255,255,.4)';
        const size = i % 9 === 0 ? 2 : 1;
        ctx.fillRect(x, y, size, size);
      }
      ctx.globalAlpha = 1;
    }
    this.bgCache = { bg: scene.bg, w, h, dpr, canvas };
    return this.bgCache;
  }

  ensureChaos(scene, colors) {
    const points = scene.chaosPoints;
    if (!this.chaos) {
      const canvas = document.createElement('canvas');
      canvas.width = CHAOS_SIZE;
      canvas.height = CHAOS_SIZE;
      this.chaos = {
        canvas, ctx: canvas.getContext('2d'), drawn: 0, paletteFn: scene.palette,
        pointsRef: points, verts: scene.chaosVerts || 3
      };
    }
    const chaos = this.chaos;
    const needReset = chaos.paletteFn !== scene.palette || chaos.pointsRef !== points || points.length < chaos.drawn;
    if (needReset) {
      chaos.ctx.clearRect(0, 0, CHAOS_SIZE, CHAOS_SIZE);
      chaos.drawn = 0;
      chaos.paletteFn = scene.palette;
      chaos.pointsRef = points;
    }
    const verts = Math.max(3, scene.chaosVerts || 3);
    if (chaos.drawn < points.length) {
      const paths = new Map();
      const scale = CHAOS_SIZE / CHAOS_RANGE;
      const offset = CHAOS_SIZE / 2;
      for (let i = chaos.drawn; i < points.length; i++) {
        const pt = points[i];
        const idx = Math.max(0, Math.min(verts - 1, pt.index | 0));
        let path = paths.get(idx);
        if (!path) { path = new Path2D(); paths.set(idx, path); }
        path.rect(pt.x * scale + offset - CHAOS_POINT / 2, pt.y * scale + offset - CHAOS_POINT / 2, CHAOS_POINT, CHAOS_POINT);
      }
      const cctx = chaos.ctx;
      cctx.globalCompositeOperation = 'source-over';
      cctx.globalAlpha = 1;
      for (const [idx, path] of paths) {
        cctx.fillStyle = this.colorAt(colors, idx / Math.max(1, verts));
        cctx.fill(path);
      }
      chaos.drawn = points.length;
    }
    chaos.verts = verts;
    return chaos;
  }

  applyReveal(ctx, w, h, reveal, ease) {
    if (reveal >= 1) return;
    const scale = 0.92 + 0.08 * ease;
    ctx.translate(w / 2, h / 2);
    ctx.scale(scale, scale);
    ctx.translate(-w / 2, -h / 2);
    ctx.globalAlpha *= 0.1 + 0.9 * ease;
  }

  drawChaos(ctx, scene, colors, reveal, ease) {
    const { w, h, camera, dpr } = scene;
    const chaos = this.ensureChaos(scene, colors);
    const sym = Math.max(1, scene.symmetry || 1);
    const blend = scene.blend || 'lighter';

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.applyReveal(ctx, w, h, reveal, ease);
    ctx.translate(w / 2 + camera.panX, h / 2 + camera.panY);
    ctx.rotate(camera.rot);
    ctx.scale(camera.zoom * camera.fit, camera.zoom * camera.fit);
    ctx.globalCompositeOperation = blend;
    for (let s = 0; s < sym; s++) {
      ctx.save();
      if (sym > 1) ctx.rotate(s * Math.PI * 2 / sym);
      ctx.drawImage(chaos.canvas, -CHAOS_RANGE / 2, -CHAOS_RANGE / 2, CHAOS_RANGE, CHAOS_RANGE);
      ctx.restore();
    }
    ctx.restore();

    const vertices = scene.chaosVertices;
    if (vertices && vertices.length) {
      const pixel = Math.max(1.4 / (camera.zoom * camera.fit), 0.003);
      const glow = this.glowBudget(scene, 12, Math.max(0, Number(scene.glow) || 0));
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.applyReveal(ctx, w, h, reveal, ease);
      ctx.translate(w / 2 + camera.panX, h / 2 + camera.panY);
      ctx.rotate(camera.rot);
      ctx.scale(camera.zoom * camera.fit, camera.zoom * camera.fit);
      ctx.globalCompositeOperation = blend;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = glow;
      for (let s = 0; s < sym; s++) {
        ctx.save();
        if (sym > 1) ctx.rotate(s * Math.PI * 2 / sym);
        ctx.beginPath();
        for (const v of vertices) {
          ctx.moveTo(v.x + pixel * 2.4, v.y);
          ctx.arc(v.x, v.y, pixel * 2.4, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  draw(scene) {
    const start = performance.now();
    this.drawCount++;
    const ctx = this.ctx;
    const { w, h, dpr, camera } = scene;
    const colors = this.paletteColors(scene.palette);
    const reveal = scene.reveal == null ? 1 : Math.max(0, Math.min(1, scene.reveal));
    const ease = 1 - Math.pow(1 - reveal, 3);

    const bg = this.ensureBackground(scene);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.drawImage(bg.canvas, 0, 0);

    if (scene.chaosPoints && scene.chaosPoints.length) {
      this.drawChaos(ctx, scene, colors, reveal, ease);
    }

    const geometry = scene.geometry;
    if (geometry) {
      const baked = this.bake(geometry);
      const cacheReady = this.cacheMatches(scene, geometry);
      const cache = ((!scene.transient && camera.zoom <= 1.05) || cacheReady)
        ? this.ensureCache(scene, baked, colors)
        : null;
      const useCache = !!cache && (scene.transient || camera.zoom <= 1.05);
      const fit = Math.min(w, h) / 2.45;
      const blend = scene.blend || 'lighter';
      const worldX = -w / (2 * fit), worldY = -h / (2 * fit), worldW = w / fit, worldH = h / fit;
      if (useCache) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.applyReveal(ctx, w, h, reveal, ease);
        ctx.translate(w / 2 + camera.panX, h / 2 + camera.panY);
        ctx.rotate(camera.rot);
        ctx.scale(camera.zoom * camera.fit, camera.zoom * camera.fit);
        ctx.globalCompositeOperation = blend;
        const alpha = ctx.globalAlpha;
        if (cache.glowCanvas) {
          ctx.globalAlpha = alpha * 0.85;
          ctx.drawImage(cache.glowCanvas, worldX, worldY, worldW, worldH);
          ctx.globalAlpha = alpha;
        }
        ctx.drawImage(cache.canvas, worldX, worldY, worldW, worldH);
        ctx.restore();
      } else {
        const sym = Math.max(1, scene.symmetry || 1);
        const directScene = camera.zoom > 1.05 && baked.count > 8000
          ? { ...scene, glow: 0 }
          : scene;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.applyReveal(ctx, w, h, reveal, ease);
        ctx.translate(w / 2 + camera.panX, h / 2 + camera.panY);
        ctx.rotate(camera.rot);
        ctx.scale(camera.zoom * camera.fit, camera.zoom * camera.fit);
        for (let s = 0; s < sym; s++) {
          ctx.save();
          if (sym > 1) ctx.rotate(s * Math.PI * 2 / sym);
          this.paintGeometry(ctx, baked, directScene, colors, camera);
          ctx.restore();
        }
        ctx.restore();
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    this.lastDrawMs = performance.now() - start;
  }
}
