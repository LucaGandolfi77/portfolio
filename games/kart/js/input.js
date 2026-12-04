/* Neon Kart — multi-touch, keyboard and gamepad input */
export class Input {
  constructor(handlers) {
    this.h = handlers;
    this.keys = new Set();
    this.touch = { left:false, right:false, drift:false, nitro:false, brake:false };
    this.itemQueued = false;
    this.bind();
  }
  triggerItem() { this.itemQueued = true; }
  bind() {
    addEventListener('keydown', e => {
      if ([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) e.preventDefault();
      const k = e.key.toLowerCase();
      if (!['shift','control','alt','meta'].includes(k)) {
        document.body.classList.add('is-keyboard');
        document.body.classList.remove('is-touch');
      }
      if (e.repeat) { this.keys.add(k); return; }
      this.keys.add(k);
      if (k === 'escape') this.h.pause?.();
      if (k === 'enter') {
        this.itemQueued = true;
        this.h.confirm?.();
      }
      if (k === 'shift' || k === 'e') this.itemQueued = true;
    });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => { this.keys.clear(); this.itemQueued = false; Object.keys(this.touch).forEach(k => this.touch[k] = false); });
    addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') {
        document.body.classList.add('is-touch');
        document.body.classList.remove('is-keyboard');
      }
    }, { passive:true });

    document.querySelectorAll('[data-act]').forEach(btn => {
      const act = btn.dataset.act;
      if (!(act in this.touch)) return;
      const on = e => {
        e.preventDefault();
        this.touch[act] = true;
        if (act === 'nitro') this.itemQueued = true;
        btn.classList.add('on');
      };
      const off = () => { this.touch[act] = false; btn.classList.remove('on'); };
      btn.addEventListener('pointerdown', on);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
      btn.addEventListener('pointerleave', off);
    });
  }
  read() {
    const k = this.keys, t = this.touch;
    let steer = (t.left || k.has('a') || k.has('arrowleft') ? -1 : 0) +
      (t.right || k.has('d') || k.has('arrowright') ? 1 : 0);
    let drift = t.drift || k.has(' ');
    let nitro = t.nitro || k.has('shift');
    let brake = t.brake || k.has('s') || k.has('arrowdown');
    const throttle = brake ? 0 : 1;
    let useItem = this.itemQueued;
    this.itemQueued = false;
    try {
      const gp = navigator.getGamepads?.()?.find(g => g);
      if (gp) {
        if (Math.abs(gp.axes[0]) > 0.18) steer += gp.axes[0];
        drift = drift || gp.buttons[0]?.pressed;
        brake = brake || gp.buttons[1]?.pressed;
        nitro = nitro || gp.buttons[2]?.pressed || gp.buttons[7]?.pressed;
        if (gp.buttons[3]?.pressed) useItem = true;
      }
    } catch (e) {}
    return { steer:Math.max(-1, Math.min(1, steer)), throttle, drift, nitro, brake, useItem };
  }
}
