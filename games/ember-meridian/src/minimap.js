/** The small radar map: station, portals, units, the mission marker and the course. */
import { FACTIONS, MAPS } from './data.js';

export function drawMinimap(cv, engine) {
  const s = engine.state;
  const m = MAPS[s.mapId];
  const ctx = cv.getContext('2d');
  // Drawn on a 150 px wide grid, whatever the real size of the canvas
  const k = cv.width / 150;
  const W = 150;
  const H = cv.height / k;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const bounds = engine.getMapBounds();
  const sx = W / bounds.width;
  const sy = H / bounds.height;

  ctx.fillStyle = '#04080e';
  ctx.fillRect(0, 0, W, H);
  // A hint of the sector's planet, as on a chart
  if (m.planet) {
    const c = { planet_mars: '#7c3a22', planet_earth: '#24507a', planet_venus: '#7d6430', planet_nebula: '#5a3480' }[m.planet] || '#3b4a5c';
    const g = ctx.createRadialGradient(W * 0.68, H * 0.72, 4, W * 0.8, H * 0.95, 50);
    g.addColorStop(0, c); g.addColorStop(0.9, '#060a12'); g.addColorStop(1, 'rgba(4,8,14,0)');
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(W * 0.8, H * 0.95, 50, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Crosshair through the ship, so you find yourself at a glance
  ctx.fillStyle = 'rgba(150, 190, 210, 0.38)';
  ctx.fillRect(s.player.x * sx - 0.4, 0, 0.8, H);
  ctx.fillRect(0, s.player.y * sy - 0.4, W, 0.8);

  if (m.station) {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(m.station.x * sx - 3, m.station.y * sy - 3, 6, 6);
  }
  if (m.blackHole) {
    ctx.strokeStyle = '#a855f7';
    ctx.beginPath();
    ctx.arc(m.blackHole.x * sx, m.blackHole.y * sy, m.blackHole.horizon * sx, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const pt of m.portals) {
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(pt.x * sx, pt.y * sy, 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (s.dreadnought?.alive) {
    ctx.fillStyle = s.dreadnought.shieldsDown ? '#f43f5e' : '#facc15';
    ctx.fillRect(s.dreadnought.x * sx - 5, s.dreadnought.y * sy - 5, 10, 10);
  }
  if (s.leviathan?.alive) {
    ctx.fillStyle = '#a855f7';
    for (const sg of s.leviathan.segments) {
      if (sg.alive) ctx.fillRect(sg.x * sx - 2, sg.y * sy - 2, 4, 4);
    }
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(s.leviathan.x * sx - 4, s.leviathan.y * sy - 4, 8, 8);
  }
  if (s.skirmish) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.skirmish.x * sx, s.skirmish.y * sy, 7 + Math.sin(performance.now() / 180) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  for (const bc of s.beacons || []) {
    ctx.fillStyle = bc.owner ? (FACTIONS[bc.owner]?.color || '#38bdf8') : '#cbd5e1';
    ctx.fillRect(bc.x * sx - 3, bc.y * sy - 3, 6, 6);
  }
  for (const a of s.aliens) {
    if (a.typeId === 'cubikon' || a.typeId === 'battleray') {
      ctx.fillStyle = a.typeId === 'battleray' ? '#facc15' : '#f472b6';
      ctx.fillRect(a.x * sx - 2.5, a.y * sy - 2.5, 5, 5);
    } else {
      ctx.fillStyle = a.typeId === 'protegit' ? '#fbcfe8' : '#ef4444';
      ctx.fillRect(a.x * sx - 1, a.y * sy - 1, 2.2, 2.2);
    }
  }
  for (const pl of s.pilots) {
    if (pl.isAceBounty) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(pl.x * sx, pl.y * sy, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(pl.x * sx - 2, pl.y * sy - 2, 4, 4);
    } else {
      ctx.fillStyle = pl.faction === s.faction ? '#4ade80' : '#fb923c';
      ctx.fillRect(pl.x * sx - 1.5, pl.y * sy - 1.5, 3, 3);
    }
  }
  if (s.event?.zone) {
    ctx.strokeStyle = '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(s.event.zone.x * sx, s.event.zone.y * sy, s.event.zone.r * sx, s.event.zone.r * sy, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (s.mission?.mark) {
    const x = s.mission.mark.x * sx;
    const y = s.mission.mark.y * sy;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y);
    ctx.fill();
  }
  if (s.waypoint) {
    ctx.strokeStyle = 'rgba(56,189,248,0.65)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(s.player.x * sx, s.player.y * sy);
    ctx.lineTo(s.waypoint.x * sx, s.waypoint.y * sy);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(s.player.x * sx, s.player.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
}
