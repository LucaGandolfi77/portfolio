/* Small vector and quaternion helpers; results go into `out` so the sim loop does not allocate. */
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* rotate v by quaternion q (or by its inverse) */
export function rotate(q, v, out, inverse = false) {
  const s = inverse ? -1 : 1;
  const qx = q.x * s, qy = q.y * s, qz = q.z * s, qw = q.w;
  const { x, y, z } = v;
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  out.x = x + qw * tx + qy * tz - qz * ty;
  out.y = y + qw * ty + qz * tx - qx * tz;
  out.z = z + qw * tz + qx * ty - qy * tx;
  return out;
}

/* integrate a body-frame angular velocity (rad/s) */
export function spin(q, w, dt) {
  const { x, y, z, w: s } = q;
  const h = dt / 2;
  q.x += h * (s * w.x + y * w.z - z * w.y);
  q.y += h * (s * w.y + z * w.x - x * w.z);
  q.z += h * (s * w.z + x * w.y - y * w.x);
  q.w -= h * (x * w.x + y * w.y + z * w.z);
  const n = Math.hypot(q.x, q.y, q.z, q.w);
  q.x /= n; q.y /= n; q.z /= n; q.w /= n;
}

export const vec = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const fromYaw = yaw => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
