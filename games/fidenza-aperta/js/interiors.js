/**
 * Walking into a building: the room is one of the interiors modelled in
 * Blender (bar, osteria, officina, casa, duomo), dressed for the place it
 * belongs to: the colour of the walls, who is behind the counter, how many
 * people sit at the tables at this hour.
 */
import { Scene, Color, HemisphereLight, AmbientLight, PointLight, Fog } from '../vendor/three.js';
import { hash, minuteOfDay } from './logic.js';
import { NPC_KINDS } from './assets.js';

const WALLS = ['#d9c39a', '#c9dccf', '#e3c4b4', '#d6d0e8', '#f0dfb0', '#bcd3e6', '#e8cfa0', '#cfe0c0'];

export function roomFor(place) {
  if (place.id === 'casa') return 'casa';
  if (place.id === 'officina') return 'officina';
  if (place.id === 'duomo') return 'duomo';
  if (place.kind === 'restaurant') return 'osteria';
  return 'bar';
}

export class Interiors {
  constructor(game) {
    this.game = game;
    this.current = null;
  }

  enter(place) {
    const g = this.game;
    const type = roomFor(place);
    const info = g.assets.interior(type);
    const scene = new Scene();
    scene.background = new Color('#14110e');
    scene.fog = new Fog('#14110e', 30, 90);
    scene.add(new HemisphereLight('#fff1dc', '#5a4632', type === 'duomo' ? 1.0 : 1.25));
    scene.add(new AmbientLight('#ffffff', 0.35));
    for (const l of info.lamps.slice(0, 3)) {
      const p = new PointLight(l.color, 14 * l.power, type === 'duomo' ? 40 : 14, 1.4);
      p.position.copy(l.pos);
      scene.add(p);
    }
    scene.add(info.root);
    // each bar its own walls
    const tint = WALLS[hash(place.id) % WALLS.length];
    info.root.traverse((o) => {
      if (!o.isMesh) return;
      if (Array.isArray(o.material)) o.material = o.material.map((m) => tintable(m, tint)); else o.material = tintable(o.material, tint);
      o.castShadow = false;
    });
    // people inside
    const people = [];
    const t = minuteOfDay(g.save.clock);
    const busy = (t > 7 * 60 && t < 9.5 * 60) || (t > 12 * 60 && t < 14.5 * 60) || (t > 18 * 60 && t < 21 * 60) ? 0.9 : 0.5;
    const aurora = place.id === 'aurora';
    const reopened = g.save.story >= 10;
    info.npcs.forEach((n, i) => {
      let who = n.who;
      if (n.role === 'barista') who = aurora ? (reopened ? 'lalla' : 'rina') : g.baristaFor(place);
      else if (n.who === 'npc') {
        if (aurora && !reopened) return;
        if (Math.random() > busy && type !== 'duomo') return;
        who = NPC_KINDS[(hash(place.id) + i) % NPC_KINDS.length];
      }
      if (who === 'ermes' && g.save.story < 1) return;
      const p = g.assets.person(who, hash(place.id) + i * 7);
      p.root.position.copy(n.pos);
      p.root.rotation.y = n.yaw;
      p.play(n.anim, 0);
      p.mixer.update(Math.random() * 2);
      p.role = n.role;
      p.who = who;
      scene.add(p.root);
      people.push(p);
    });
    if (aurora && reopened) {
      const r = g.assets.person('rina');
      r.root.position.set(-3.9, 0, -0.2);
      r.root.rotation.y = -Math.PI / 2;
      r.play('talk', 0);
      r.role = 'rina';
      r.who = 'rina';
      scene.add(r.root);
      people.push(r);
    }
    // the player walks in
    g.engine.scene.remove(g.player.root);
    scene.add(g.player.root);
    g.player.colliders = info.colliders;
    g.player.place(info.spawn.pos.x, info.spawn.pos.z, Math.PI);
    g.rig.yaw = 0;
    g.rig.pitch = 0.25;
    const room = { W: info.meta.width, D: info.meta.depth, H: info.meta.height };
    this.current = { place, type, info, scene, people, room, armed: false };
    g.interior = this.current;
    g.hud.setPlace(place, type);
    g.audio?.room(type);
    return this.current;
  }

  leave() {
    const g = this.game, c = this.current;
    if (!c) return;
    c.scene.remove(g.player.root);
    g.engine.scene.add(g.player.root);
    g.player.colliders = null;
    const [dx, dz, yaw] = c.place.door;
    g.player.place(dx + Math.sin(yaw) * 1.6, dz + Math.cos(yaw) * 1.6, yaw);
    g.rig.yaw = yaw + Math.PI;
    this.current = null;
    g.interior = null;
    g.hud.setPlace(null);
    g.audio?.room(null);
    g.onLeaveInterior?.(c.place);
  }

  update(dt) {
    const g = this.game, c = this.current;
    if (!c) return;
    for (const p of c.people) p.update(dt);
    const pp = g.player.pos, ex = c.info.exit.pos;
    const d = Math.hypot(pp.x - ex.x, pp.z - ex.z);
    if (d > 1.8) c.armed = true;
    if (c.armed && d < c.info.exit.r) this.leave();
  }

  /** The thing to use (or person to talk to) within reach. */
  nearAct(pos) {
    const c = this.current;
    if (!c) return null;
    let best = null, bd = 1.6;
    for (const a of c.info.acts) {
      const d = Math.hypot(a.pos.x - pos.x, a.pos.z - pos.z);
      if (d < bd) { bd = d; best = a; }
    }
    for (const p of c.people) {
      if (!['rina', 'meccanico', 'parroco'].includes(p.role) && !(p.who === 'ermes')) continue;
      const d = Math.hypot(p.root.position.x - pos.x, p.root.position.z - pos.z);
      if (d < 2.2 && d < bd + 0.6) { bd = d; best = { act: 'parla', who: p.who, label: 'Parla', pos: p.root.position }; }
    }
    return best;
  }
}

function tintable(m, tint) {
  if (m.name !== 'muro_bar' && m.name !== 'muro_osteria') return m;
  const c = m.clone();
  c.color.set(tint);
  return c;
}
