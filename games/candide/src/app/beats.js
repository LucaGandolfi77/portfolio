/* Plays one small scene in the garden. Everybody is put in place behind the curtain, and sent back to work the same way. */
import { STAGE } from '../data/beats.js'; import { flakes } from '../render/snow.js'; import { stool, sheet } from '../render/extra.js'; import { Q } from '../data/quotes.js'; import { BEAT } from '../data/words.js';
const MADE = { stool, panno: sheet };
export async function playBeat(g, id) {
  const B = STAGE[id], ui = g.app.ui, V = g.view, P = g.people, held = {}, hidden = []; let snow = null, bee = null;
  const place = (who, [x, z, ry, pose, mood]) => { const p = P[who].at(x, z, ry); pose_(p, pose, mood); };
  const pose_ = (p, pose, mood) => { pose[0] === '*' ? p.pose('stand').doing(pose.slice(1)) : p.pose(pose); if (mood) p.mood(mood); };
  const put = ([name, model, x, z, ry = 0, y = 0, k = 1]) => { const at = y === 'table' ? g.tableY : y, n = 'b_' + name; if (MADE[model]) { V.drop(n); const o = V.extra[n] = MADE[model](); o.position.set(x, at, z); o.rotation.y = ry; V.root.add(o); } else V.add(n, model, x, z, ry, at, k); };
  const take = (who) => { held[who]?.removeFromParent(); delete held[who]; };
  const faces = () => { const on = g.cast; for (const a of on) { const b = on.find((x) => x !== a && x === g.speaker) || on.find((x) => x !== a); P[a].look(P[b]); } };
  g.setLens('candide'); ui.untoast();
  await g.talk(async () => {
    try {
      await ui.veil(BEAT[id], () => {
        g.fixed = true; g.cast = Object.keys(B.at); g.speaker = null; g.close = B.cam; if (B.hour) V.hour(B.hour, true);
        for (const n of B.clear || []) { const o = V.extra[n] || V.p[n]; if (o?.visible) { o.visible = false; hidden.push(o); } }
        // whoever is not in the scene leaves the picture, if their work is done where the others now stand
        for (const w in P) if (!B.at[w] && (B.away?.includes(w) || Object.values(B.at).some(([x, z]) => Math.hypot(P[w].o.position.x - x, P[w].o.position.z - z) < 1.5))) { P[w].o.visible = false; hidden.push(P[w].o); }
        for (const w in B.at) place(w, B.at[w]); for (const p of B.props || []) put(p); if (B.snow) { snow = flakes([B.cam[0], 0, B.cam[2] + .6], g.app.calm); V.root.add(snow); g.tick = snow.fall; } faces(); g.frame(true);
      }, 500);
      for (const s of B.say) {
        const [k, a, b, c] = s; if (P[k]) { if (c) P[k].mood(c); g.speaker = k; faces(); await g.line(k, [a, b]); }
        else if (k === 'tell') { g.speaker = null; await ui.say(null, [a, b]); }
        else if (k === 'q') { const w = Q[a].who; if (P[w]) { g.speaker = w; faces(); } await g.page(a, w); }
        else if (k === 'do') pose_(P[a], b, c);
        else if (k === 'at') P[a].at(b, c, s[4], s[5]);
        else if (k === 'enter') { P[a].o.visible = true; place(a, s.slice(2)); g.cast.push(a); g.speaker = a; faces(); }
        else if (k === 'give') { take(a); const o = held[a] = g.cose.make(b); o.position.set(0, .74, .40); o.scale.setScalar(c || 1); P[a].o.add(o); }
        else if (k === 'take') take(a);
        else if (k === 'put') { put(s.slice(1)); g.app.audio?.play('plant'); }
        else if (k === 'off') V.drop('b_' + a);
        else if (k === 'lens') { g.app.lens(a); g.app.audio?.play('lens'); }
        else if (k === 'hop') P[a].hop();
        else if (k === 'bee') { bee = g.cose.make('bee'); bee.castShadow = false; bee.scale.setScalar(1.3); P[a].j.head.add(bee); bee.position.set(.02, .16, .40); }
      }
    } finally {
      await ui.veil('', () => {
        for (const w in held) take(w); bee?.removeFromParent(); snow?.removeFromParent(); g.tick = null; for (const n in V.extra) if (n.startsWith('b_')) V.drop(n); for (const o of hidden) o.visible = true;
        g.app.lens('candide'); g.fixed = false; g.close = null; g.cast = g.speaker = null; for (const w in P) { P[w].look(null).talk(false); g.stand(w); } V.hour(g.hour || 'mattina', true); g.frame(true);
      });
    }
  });
}
