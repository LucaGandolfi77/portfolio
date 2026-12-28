// Puppets are posed twelve times a second, like stop-motion. No skeletons, no clips: only joints.
const H = Math.PI / 2, WALK = 7.2;
export function createPuppets(model) {
  const N = model.nodes, ids = ['gennaro', 'ines', 'palmieri', 'dalia', 'rider', 'cat'], cast = {};
  for (const id of ids) { const root = N[id]; root.removeFromParent(); const j = {}; for (const k in N) if (k.startsWith(id + '.')) j[k.slice(id.length + 1)] = N[k]; cast[id] = { id, root, j, t: 0, last: -1, pose: 'stand', talk: 0, blink: 2 + Math.random() * 3 }; }
  const rx = (o, x = 0, y = 0, z = 0) => o && o.rotation.set(x, y, z);
  function pose(c, look) {
    const { j, t } = c, b = Math.sin(t * 1.9), s = Math.sin(t * WALK), sway = Math.sin(t * .8) * .02;
    if (c.id === 'cat') { rx(j.head, .05 * Math.sin(t * .7), look.y * .8, 0); rx(j.tail, 0, .35 * Math.sin(t * 1.3), 0); j.body.scale.y = 1 + .02 * b; return; }
    const up = j.torso.userData.home.p; j.torso.position.copy(up); rx(j.torso, .02 * b, sway, 0); rx(j.head, look.x * .6 + .03 * b, look.y * .75, sway);
    j.lids.visible = c.blink < .14; j.mouth.scale.set(1, c.talk > 0 ? 1 + 2.4 * Math.abs(Math.sin(t * 13)) : 1, 1);
    rx(j.legL); rx(j.legR); rx(j.shinL); rx(j.shinR); rx(j.armL, -.08, 0, .1); rx(j.armR, -.08, 0, -.1); rx(j.foreL, -.25); rx(j.foreR, -.25);
    const P = c.pose;
    if (c.id === 'gennaro') { rx(j.armR, -.5 + .06 * b, 0, -.12); rx(j.foreR, -1.35); rx(j.armL, -.25, 0, .16); rx(j.foreL, -.7); }
    if (c.id === 'dalia') { rx(j.armL, -.15, 0, .2); rx(j.foreL, -.6); }
    if (c.id === 'palmieri') { rx(j.armL, -.5, 0, .12); rx(j.foreL, -1.2); }
    if (P === 'talk') { rx(j.armR, -.4 + .25 * Math.sin(t * 2.3), 0, -.15); rx(j.foreR, -1.1 + .3 * Math.sin(t * 3.1)); }
    if (P === 'peek') { rx(j.torso, .1, .15, .12); rx(j.head, look.x * .6, look.y * .75, -.1); rx(j.armR, -1.1, 0, -.1); rx(j.foreR, -1.2); }
    if (P === 'give') { for (const k of ['L', 'R']) { rx(j['arm' + k], -.75 + .02 * b, 0, k === 'L' ? -.18 : .18); rx(j['fore' + k], -.8); } }
    if (P === 'walk' || P === 'sleep' || P === 'tiptoe') {
      const a = P === 'tiptoe' ? .35 : .5; rx(j.legL, s * a); rx(j.legR, -s * a); rx(j.shinL, Math.max(0, -s) * a * 1.5 + .05); rx(j.shinR, Math.max(0, s) * a * 1.5 + .05); j.torso.position.y = up.y + Math.abs(s) * .025;
      if (P !== 'sleep') { rx(j.armR, s * .4, 0, -.1); rx(j.torso, .14, 0, 0); } else { rx(j.armL, 0, 0, .06); rx(j.armR, 0, 0, -.06); rx(j.foreL, 0); rx(j.foreR, 0); }
    }
    if (P === 'sit') { j.torso.position.y = up.y - .72; rx(j.torso, .12 + .02 * b); for (const k of ['L', 'R']) { rx(j['leg' + k], -2.15, 0, k === 'L' ? .14 : -.14); rx(j['shin' + k], 2.05); j['leg' + k].position.y = j['leg' + k].userData.home.p.y - .72; } rx(j.armL, -.75, 0, .2); rx(j.foreL, -.6); rx(j.armR, -.85, 0, -.2); rx(j.foreR, -1.1); }
    else for (const k of ['L', 'R']) j['leg' + k].position.copy(j['leg' + k].userData.home.p);
    if (c.id === 'rider' && P === 'give') { j.helmet0.position.copy(j.helmet0.userData.home.p); j.helmet0.rotation.z = 0; } else if (c.id === 'rider') { const h = j.helmet0, k = Math.max(0, Math.min(1, (c.t0 - 1.4) / 1.3)), e = k * k * (3 - 2 * k); h.position.copy(h.userData.home.p); h.position.y += e * .42; h.position.x += e * .34; h.position.z += e * .1; h.rotation.z = -e * .5; if (k > 0) { rx(j.armL, -.4 - 1.9 * e, 0, .25); rx(j.foreL, -.6); } j.helmet2.visible = false; }
  }
  return {
    cast,
    place(id, parent, p, ry, how = 'stand') { const c = cast[id]; c.root.position.fromArray(p); c.root.rotation.set(0, ry, 0); c.pose = how; c.t0 = 0; c.last = -1; parent.add(c.root); return c; },
    drop(id) { cast[id]?.root.removeFromParent(); }, clear() { for (const id of ids) cast[id].root.removeFromParent(); },
    talk(id, s) { if (cast[id]) cast[id].talk = s; },
    step(dt, eye) {
      for (const id of ids) {
        const c = cast[id]; if (!c.root.parent) continue; c.t += dt; c.t0 = (c.t0 || 0) + dt; c.talk -= dt; if ((c.blink -= dt) < 0) c.blink = 2 + Math.random() * 3.5;
        const f = Math.floor(c.t * 12); if (f === c.last) continue; c.last = f; const t = c.t; c.t = f / 12;
        const dx = eye.x - c.root.position.x, dz = eye.z - c.root.position.z; let y = Math.atan2(dx, dz) - c.root.rotation.y; y = Math.atan2(Math.sin(y), Math.cos(y));
        const back = c.pose === 'walk' || c.pose === 'sleep' || c.pose === 'tiptoe' || Math.abs(y) > 1.7; pose(c, { x: back ? 0 : -Math.max(-.3, Math.min(.3, (eye.y - 1.5) * .2)), y: back ? 0 : Math.max(-1, Math.min(1, y)) }); c.t = t;
      }
    },
  };
}
