/* Unified Keyboard, Mouse Orbit/Tap-to-Walk, and Mobile Virtual Thumbstick Controller */

export function createInput(canvas, { onOrbit, onZoom, onTap, onInteract, onToggleMap, onEscape }) {
  const keys = new Set();
  let blocked = false;

  const stickEl = document.getElementById('stick');
  const knobEl = document.getElementById('knob');
  const joy = { active: false, id: null, ox: 0, oy: 0, x: 0, z: 0 };
  const drag = { active: false, id: null, sx: 0, sy: 0, lx: 0, ly: 0, moved: false };

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      onEscape?.();
      return;
    }
    if (e.key === 'm' || e.key === 'M') {
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        onToggleMap?.();
        return;
      }
    }
    if (blocked) return;
    if (e.key === 'e' || e.key === 'E' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onInteract?.();
      return;
    }
    keys.add(e.code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onPointerDown(e) {
    if (blocked || e.target !== canvas) return;
    const isTouch = e.pointerType === 'touch';
    // Left bottom quadrant on touch activates virtual thumbstick
    if (isTouch && e.clientX < window.innerWidth * 0.44 && e.clientY > window.innerHeight * 0.45 && !joy.active) {
      joy.active = true;
      joy.id = e.pointerId;
      joy.ox = e.clientX;
      joy.oy = e.clientY;
      joy.x = 0;
      joy.z = 0;
      if (stickEl) {
        stickEl.hidden = false;
        stickEl.style.left = `${joy.ox}px`;
        stickEl.style.top = `${joy.oy}px`;
      }
      if (knobEl) knobEl.style.transform = 'translate(-50%, -50%)';
      canvas.setPointerCapture?.(e.pointerId);
      return;
    }
    if (!drag.active) {
      drag.active = true;
      drag.id = e.pointerId;
      drag.sx = drag.lx = e.clientX;
      drag.sy = drag.ly = e.clientY;
      drag.moved = false;
      canvas.setPointerCapture?.(e.pointerId);
    }
  }

  function onPointerMove(e) {
    if (joy.active && e.pointerId === joy.id) {
      const dx = e.clientX - joy.ox;
      const dy = e.clientY - joy.oy;
      const maxR = 46;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      joy.x = kx / maxR;
      joy.z = ky / maxR;
      if (knobEl) knobEl.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
      return;
    }
    if (drag.active && e.pointerId === drag.id) {
      const dx = e.clientX - drag.lx;
      const dy = e.clientY - drag.ly;
      drag.lx = e.clientX;
      drag.ly = e.clientY;
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) {
        drag.moved = true;
      }
      if (drag.moved && !blocked) {
        onOrbit?.(dx, dy);
      }
    }
  }

  function onPointerUp(e) {
    if (joy.active && e.pointerId === joy.id) {
      joy.active = false;
      joy.id = null;
      joy.x = 0;
      joy.z = 0;
      if (stickEl) stickEl.hidden = true;
      return;
    }
    if (drag.active && e.pointerId === drag.id) {
      const wasTap = !drag.moved && !blocked;
      drag.active = false;
      drag.id = null;
      if (wasTap) onTap?.(e.clientX, e.clientY);
    }
  }

  function onWheel(e) {
    if (blocked) return;
    e.preventDefault();
    onZoom?.(e.deltaY);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => { keys.clear(); });
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  return {
    setBlocked(v) {
      blocked = Boolean(v);
      if (blocked) {
        keys.clear();
        joy.active = false;
        joy.x = 0;
        joy.z = 0;
        if (stickEl) stickEl.hidden = true;
      }
    },
    getMoveVector() {
      if (blocked) return { x: 0, z: 0 };
      let x = joy.active ? joy.x : 0;
      let z = joy.active ? joy.z : 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1;
      return { x, z };
    },
  };
}
