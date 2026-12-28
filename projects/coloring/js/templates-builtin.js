/**
 * Built-in hand-drawn templates (12) with explicit canvas context so they can
 * be rendered both on the main canvas and in library thumbnails.
 */

function pen(c, s) {
  c.strokeStyle = '#000';
  c.fillStyle = '#000';
  c.lineWidth = s * 0.0075;
  c.lineCap = 'round';
  c.lineJoin = 'round';
}

function ell(c, x, y, rx, ry, rot) {
  c.save();
  c.translate(x, y);
  c.rotate(rot || 0);
  c.beginPath();
  c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  c.restore();
}

export const CATEGORY_ORDER = [
  'All', 'Animals', 'Nature', 'Food', 'Vehicles', 'Ocean',
  'Fantasy', 'Space', 'Celebrations', 'Patterns', 'Buildings'
];

export const BUILTIN_TEMPLATES = {
  smiley: {
    icon: '\u{1F60A}',
    name: 'Smiley',
    category: 'Patterns',
    draw(c, s) {
      pen(c, s);
      const cx = s / 2;
      const cy = s / 2;
      c.beginPath(); c.arc(cx, cy, s * 0.34, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.arc(cx - s * 0.12, cy - s * 0.09, s * 0.045, 0, Math.PI * 2);
      c.arc(cx + s * 0.12, cy - s * 0.09, s * 0.045, 0, Math.PI * 2);
      c.stroke();
      c.beginPath(); c.arc(cx, cy + s * 0.02, s * 0.18, Math.PI * 0.2, Math.PI * 0.8); c.stroke();
    }
  },
  cat: {
    icon: '\u{1F431}',
    name: 'Cat',
    category: 'Animals',
    draw(c, s) {
      pen(c, s);
      const cx = s / 2;
      const cy = s * 0.52;
      c.beginPath();
      c.moveTo(cx - s * 0.26, cy - s * 0.12); c.lineTo(cx - s * 0.2, cy - s * 0.34); c.lineTo(cx - s * 0.06, cy - s * 0.24);
      c.moveTo(cx + s * 0.26, cy - s * 0.12); c.lineTo(cx + s * 0.2, cy - s * 0.34); c.lineTo(cx + s * 0.06, cy - s * 0.24);
      c.stroke();
      c.beginPath(); c.arc(cx, cy, s * 0.28, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.arc(cx - s * 0.1, cy - s * 0.04, s * 0.04, 0, Math.PI * 2);
      c.arc(cx + s * 0.1, cy - s * 0.04, s * 0.04, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(cx, cy + s * 0.04); c.lineTo(cx - s * 0.03, cy + s * 0.09); c.lineTo(cx + s * 0.03, cy + s * 0.09);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.arc(cx - s * 0.05, cy + s * 0.12, s * 0.045, 0, Math.PI);
      c.arc(cx + s * 0.05, cy + s * 0.12, s * 0.045, 0, Math.PI);
      c.stroke();
      for (const sd of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          c.beginPath();
          c.moveTo(cx + sd * s * 0.16, cy + s * (0.02 + k * 0.05));
          c.lineTo(cx + sd * s * 0.42, cy + s * (-0.04 + k * 0.07));
          c.stroke();
        }
      }
    }
  },
  butterfly: {
    icon: '\u{1F98B}',
    name: 'Butterfly',
    category: 'Animals',
    draw(c, s) {
      pen(c, s);
      const cx = s / 2;
      const cy = s / 2;
      ell(c, cx, cy, s * 0.035, s * 0.17); c.fill();
      c.beginPath(); c.arc(cx, cy - s * 0.21, s * 0.045, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.moveTo(cx - s * 0.01, cy - s * 0.24); c.quadraticCurveTo(cx - s * 0.1, cy - s * 0.38, cx - s * 0.16, cy - s * 0.36);
      c.moveTo(cx + s * 0.01, cy - s * 0.24); c.quadraticCurveTo(cx + s * 0.1, cy - s * 0.38, cx + s * 0.16, cy - s * 0.36);
      c.stroke();
      for (const sd of [-1, 1]) {
        ell(c, cx + sd * s * 0.2, cy - s * 0.1, s * 0.17, s * 0.125, sd * -0.45); c.stroke();
        ell(c, cx + sd * s * 0.165, cy + s * 0.11, s * 0.125, s * 0.095, sd * 0.45); c.stroke();
        c.beginPath(); c.arc(cx + sd * s * 0.2, cy - s * 0.11, s * 0.05, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.arc(cx + sd * s * 0.17, cy + s * 0.1, s * 0.035, 0, Math.PI * 2); c.stroke();
      }
    }
  },
  flower: {
    icon: '\u{1F338}',
    name: 'Flower',
    category: 'Nature',
    draw(c, s) {
      pen(c, s);
      const cx = s / 2;
      const cy = s * 0.38;
      for (let i = 0; i < 8; i++) {
        ell(c, cx, cy, s * 0.07, s * 0.185, (i * Math.PI) / 4);
        c.stroke();
      }
      c.beginPath(); c.arc(cx, cy, s * 0.1, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(cx, cy + s * 0.17);
      c.quadraticCurveTo(cx - s * 0.04, cy + s * 0.34, cx, cy + s * 0.5); c.stroke();
      ell(c, cx - s * 0.1, cy + s * 0.32, s * 0.085, s * 0.04, -0.6); c.stroke();
      ell(c, cx + s * 0.1, cy + s * 0.4, s * 0.085, s * 0.04, 0.6); c.stroke();
    }
  },
  heart: {
    icon: '\u2764\uFE0F',
    name: 'Heart',
    category: 'Patterns',
    draw(c, s) {
      pen(c, s);
      const cx = s / 2;
      const cy = s * 0.47;
      c.beginPath();
      c.moveTo(cx, cy + s * 0.27);
      c.bezierCurveTo(cx - s * 0.5, cy - s * 0.08, cx - s * 0.23, cy - s * 0.46, cx, cy - s * 0.13);
      c.bezierCurveTo(cx + s * 0.23, cy - s * 0.46, cx + s * 0.5, cy - s * 0.08, cx, cy + s * 0.27);
      c.closePath();
      c.stroke();
    }
  },
  star: {
    icon: '\u2B50',
    name: 'Star',
    category: 'Patterns',
    draw(c, s) {
      pen(c, s);
      const cx = s / 2;
      const cy = s / 2;
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? s * 0.155 : s * 0.37;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i) c.lineTo(x, y); else c.moveTo(x, y);
      }
      c.closePath();
      c.stroke();
      c.beginPath(); c.arc(cx, cy + s * 0.02, s * 0.06, 0, Math.PI * 2); c.stroke();
    }
  },
  fish: {
    icon: '\u{1F41F}',
    name: 'Fish',
    category: 'Ocean',
    draw(c, s) {
      pen(c, s);
      const cx = s * 0.52;
      const cy = s / 2;
      ell(c, cx, cy, s * 0.28, s * 0.17); c.stroke();
      c.beginPath();
      c.moveTo(cx - s * 0.26, cy);
      c.quadraticCurveTo(cx - s * 0.4, cy - s * 0.17, cx - s * 0.44, cy - s * 0.16);
      c.quadraticCurveTo(cx - s * 0.38, cy, cx - s * 0.44, cy + s * 0.16);
      c.quadraticCurveTo(cx - s * 0.4, cy + s * 0.17, cx - s * 0.26, cy);
      c.stroke();
      c.beginPath(); c.arc(cx + s * 0.15, cy - s * 0.04, s * 0.035, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx + s * 0.04, cy, s * 0.1, -Math.PI * 0.35, Math.PI * 0.35); c.stroke();
      c.beginPath();
      c.moveTo(cx - s * 0.02, cy - s * 0.16);
      c.quadraticCurveTo(cx + s * 0.04, cy - s * 0.28, cx + s * 0.1, cy - s * 0.15);
      c.stroke();
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.arc(cx + s * (0.42 + k * 0.015), cy - s * (0.1 + k * 0.09), s * (0.025 + k * 0.012), 0, Math.PI * 2);
        c.stroke();
      }
    }
  },
  house: {
    icon: '\u{1F3E0}',
    name: 'House',
    category: 'Buildings',
    draw(c, s) {
      pen(c, s);
      const cx = s / 2;
      c.beginPath(); c.moveTo(cx - s * 0.42, s * 0.78); c.lineTo(cx + s * 0.42, s * 0.78); c.stroke();
      c.strokeRect(cx - s * 0.24, s * 0.44, s * 0.48, s * 0.34);
      c.beginPath();
      c.moveTo(cx - s * 0.3, s * 0.44); c.lineTo(cx, s * 0.18); c.lineTo(cx + s * 0.3, s * 0.44);
      c.closePath();
      c.stroke();
      c.strokeRect(cx - s * 0.07, s * 0.56, s * 0.14, s * 0.22);
      c.strokeRect(cx - s * 0.18, s * 0.49, s * 0.1, s * 0.1);
      c.strokeRect(cx + s * 0.08, s * 0.49, s * 0.1, s * 0.1);
      c.strokeRect(cx + s * 0.1, s * 0.24, s * 0.08, s * 0.12);
      c.beginPath(); c.arc(cx + s * 0.34, s * 0.28, s * 0.07, 0, Math.PI * 2); c.stroke();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        c.beginPath();
        c.moveTo(cx + s * 0.34 + Math.cos(a) * s * 0.1, s * 0.28 + Math.sin(a) * s * 0.1);
        c.lineTo(cx + s * 0.34 + Math.cos(a) * s * 0.13, s * 0.28 + Math.sin(a) * s * 0.13);
        c.stroke();
      }
    }
  },
  rocket: {
    icon: '\u{1F680}',
    name: 'Rocket',
    category: 'Space',
    draw(c, s) {
      pen(c, s);
      const cx = s / 2;
      c.beginPath();
      c.moveTo(cx, s * 0.12);
      c.bezierCurveTo(cx + s * 0.16, s * 0.26, cx + s * 0.15, s * 0.5, cx + s * 0.13, s * 0.68);
      c.lineTo(cx - s * 0.13, s * 0.68);
      c.bezierCurveTo(cx - s * 0.15, s * 0.5, cx - s * 0.16, s * 0.26, cx, s * 0.12);
      c.stroke();
      c.beginPath();
      c.moveTo(cx - s * 0.13, s * 0.52); c.lineTo(cx - s * 0.28, s * 0.72); c.lineTo(cx - s * 0.13, s * 0.68);
      c.moveTo(cx + s * 0.13, s * 0.52); c.lineTo(cx + s * 0.28, s * 0.72); c.lineTo(cx + s * 0.13, s * 0.68);
      c.stroke();
      c.beginPath(); c.arc(cx, s * 0.36, s * 0.06, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.moveTo(cx - s * 0.07, s * 0.7);
      c.quadraticCurveTo(cx, s * 0.82, cx + s * 0.07, s * 0.7);
      c.stroke();
      c.beginPath();
      c.moveTo(cx - s * 0.035, s * 0.71);
      c.quadraticCurveTo(cx, s * 0.88, cx + s * 0.035, s * 0.71);
      c.stroke();
    }
  },
  icecream: {
    icon: '\u{1F366}',
    name: 'Ice Cream',
    category: 'Food',
    draw(c, s) {
      pen(c, s);
      const cx = s / 2;
      c.beginPath();
      c.moveTo(cx - s * 0.15, s * 0.42); c.lineTo(cx, s * 0.84); c.lineTo(cx + s * 0.15, s * 0.42);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(cx - s * 0.1, s * 0.52); c.lineTo(cx + s * 0.06, s * 0.62);
      c.moveTo(cx - s * 0.05, s * 0.62); c.lineTo(cx + s * 0.1, s * 0.51);
      c.stroke();
      c.beginPath(); c.arc(cx - s * 0.09, s * 0.33, s * 0.105, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx + s * 0.09, s * 0.33, s * 0.105, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx, s * 0.2, s * 0.105, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx, s * 0.05, s * 0.035, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(cx, s * 0.015); c.quadraticCurveTo(cx + s * 0.04, s * -0.04, cx + s * 0.07, s * -0.02); c.stroke();
    }
  },
  car: {
    icon: '\u{1F697}',
    name: 'Car',
    category: 'Vehicles',
    draw(c, s) {
      pen(c, s);
      const cx = s / 2;
      c.beginPath();
      c.moveTo(cx - s * 0.36, s * 0.6);
      c.lineTo(cx - s * 0.36, s * 0.48);
      c.quadraticCurveTo(cx - s * 0.34, s * 0.4, cx - s * 0.22, s * 0.38);
      c.lineTo(cx - s * 0.12, s * 0.26);
      c.quadraticCurveTo(cx - s * 0.1, s * 0.24, cx - s * 0.06, s * 0.24);
      c.lineTo(cx + s * 0.1, s * 0.24);
      c.quadraticCurveTo(cx + s * 0.14, s * 0.24, cx + s * 0.17, s * 0.27);
      c.lineTo(cx + s * 0.26, s * 0.38);
      c.quadraticCurveTo(cx + s * 0.36, s * 0.4, cx + s * 0.36, s * 0.48);
      c.lineTo(cx + s * 0.36, s * 0.6);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(cx - s * 0.1, s * 0.38); c.lineTo(cx - s * 0.1, s * 0.27);
      c.moveTo(cx + s * 0.04, s * 0.38); c.lineTo(cx + s * 0.04, s * 0.27);
      c.moveTo(cx - s * 0.1, s * 0.38); c.lineTo(cx + s * 0.17, s * 0.38);
      c.stroke();
      for (const xd of [-0.2, 0.2]) {
        c.beginPath(); c.arc(cx + s * xd, s * 0.6, s * 0.085, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.arc(cx + s * xd, s * 0.6, s * 0.035, 0, Math.PI * 2); c.stroke();
      }
      c.beginPath(); c.moveTo(cx - s * 0.44, s * 0.72); c.lineTo(cx + s * 0.44, s * 0.72); c.stroke();
    }
  },
  mandala: {
    icon: '\u{1F3B4}',
    name: 'Mandala',
    category: 'Patterns',
    draw(c, s) {
      pen(c, s);
      c.lineWidth = s * 0.0045;
      const cx = s / 2;
      const cy = s / 2;
      let seed = (Math.random() * 1e9) | 0;
      const rnd = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const rings = 3 + ((rnd() * 2) | 0);
      c.beginPath(); c.arc(cx, cy, s * 0.06, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx, cy, s * 0.12, 0, Math.PI * 2); c.stroke();
      for (let r = 0; r < rings; r++) {
        const rad = s * (0.2 + r * (0.26 / rings));
        const n = 6 + ((rnd() * 9) | 0);
        const prx = rad * (0.5 + rnd() * 0.3);
        const pry = rad * (0.85 + rnd() * 0.5);
        for (let i = 0; i < n; i++) {
          const a = (i * 2 * Math.PI) / n;
          ell(c, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, prx, pry, a + Math.PI / 2);
          c.stroke();
        }
      }
      const bumps = 12 + ((rnd() * 12) | 0);
      const br = s * (0.44 + rnd() * 0.04);
      c.beginPath();
      for (let i = 0; i <= bumps * 8; i++) {
        const a = (i / (bumps * 8)) * 2 * Math.PI;
        const rr = br * (1 + 0.045 * Math.sin(a * bumps));
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (i) c.lineTo(x, y); else c.moveTo(x, y);
      }
      c.stroke();
    }
  }
};
