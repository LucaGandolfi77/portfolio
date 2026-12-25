import { closedAt, localTime, nuts, snowSite, stalls } from '../simulation/Seasons';
import { nameOf } from '../content/catalog';
import { pose } from '../entities/Actor';
import { activeEntity,catalog } from '../gameplay/QuestSystem';
import { indicator } from '../gameplay/DialogueSystem';
import { FIDENZA } from '../data/fidenza';
import { dayMinute, routine } from '../entities/NPC';
import { DISCOVERIES, NPCS, STREET_LABELS, TILES, WORLD } from '../data/town';
import { INTERIORS } from '../data/interiors';
import { FESTIVAL_NPC_POSITIONS, FESTIVAL_STAGE, FESTIVAL_STARTER } from '../data/festival';
import { FRANCIGENA_ROUTE, FRANCIGENA_STAGES } from '../data/francigena';
import { PHOTO_SPOTS } from '../data/photo';
import { BELVEDERE_SPOTS } from '../data/belvedere';
import type { Language } from '../data/types';
import { pick } from '../data/strings';
import type { GameState } from '../core/GameState';
import { carPose, CONSISTS, mainlineStates, onLine, projectOnTrack, stopsOf, trackPoint, TRACKS, type Track } from '../game/mainline';
import { pointAlongTrack, railwayTime, trainStatus } from '../simulation/TrafficSystem';

export interface MapPoint {
  x: number;
  z: number;
}

const INK = '#3a2f23';
const PAPER = '#f2e6ce';
const BUILDING = '#d8c7a5';
const BUILDING_EDGE = 'rgba(58,47,35,0.45)';
const GOLD = '#d9a441';
const LOCAL_RADIUS = 120;

interface View {
  scale: number;
  ox: number;
  oy: number;
  size: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function drawMinimap(
  canvas: HTMLCanvasElement,
  state: GameState,
  player: MapPoint,
  heading: number,
  waypoint: MapPoint | null
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const size = canvas.width;
  const view = localView(size, 10, player);
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, size, size);
  drawTown(ctx, view, state, false, waypoint);
  drawPlayer(ctx, player, heading, view, 5.5);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(58,47,35,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

const FULL_MAP_MINOR = new Set([
  'centro-commerciale',
  'parco-azalee',
  'skatepark',
  'aermacchi',
  'cigala',
  'centro-ballotta',
  'pala',
  'piscina',
  'giardino-charlie',
  'scalo',
  'parco-nord',
  'parco-degasperi',
  'parcobaleno',
  'santa-maria',
  'san-michele',
  'vf-ponte',
  'vf-porta',
  'vf-duomo',
  'vf-matteotti'
]);

export function drawFullMap(
  canvas: HTMLCanvasElement,
  state: GameState,
  player: MapPoint,
  heading: number,
  lang: Language,
  waypoint: MapPoint | null,
  detail = false
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const size = canvas.width;
  const view = detail ? detailView(size, 34, player) : fullView(size, 34);
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, size, size);

  drawTown(ctx, view, state, true, waypoint);

  drawFrancigena(ctx, view, state);
  drawInteriorDoors(ctx, view, true, state);
  drawPhotoSpots(ctx, view);
  drawBelvedereSpots(ctx, view);
  drawPlaceLabels(ctx, view, lang, detail, player);
  drawRailLabels(ctx, view, lang);
  drawPlayer(ctx, player, heading, view, 9);

  ctx.fillStyle = INK;
  ctx.font = '600 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', size - 28, 24);
  ctx.beginPath();
  ctx.moveTo(size - 28, 34);
  ctx.lineTo(size - 34, 48);
  ctx.lineTo(size - 22, 48);
  ctx.closePath();
  ctx.fill();
}

function drawTown(
  ctx: CanvasRenderingContext2D,
  view: View,
  state: GameState,
  full: boolean,
  waypoint: MapPoint | null
): void {
  const visible = (minX: number, maxX: number, minZ: number, maxZ: number): boolean =>
    maxX >= view.minX && minX <= view.maxX && maxZ >= view.minZ && minZ <= view.maxZ;

  if (full) drawBase(ctx, view, true);
  else drawCachedBase(ctx, view);

  /* NPCs. */
  const festivalOpen =
    state.festival.phase === 'active' ||
    state.festival.phase === 'procession' ||
    state.festival.phase === 'done';
  const minute = dayMinute(state.elapsed, state.life.offset);
  for (const npc of NPCS) {
    const position = festivalOpen ? (FESTIVAL_NPC_POSITIONS[npc.id] ?? npc) : routine(npc, minute);
    if (!visible(position.x - 4, position.x + 4, position.z - 4, position.z + 4)) continue;
    const x = view.ox + position.x * view.scale;
    const y = view.oy + position.z * view.scale;
    const quest = indicator(state, npc.id) !== 'none';
    if (quest) {
      ctx.beginPath();
      ctx.arc(x, y, full ? 10 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(217,164,65,0.3)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, full ? 5 : 2.8, 0, Math.PI * 2);
    ctx.fillStyle = quest ? GOLD : '#f6eedb';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = full ? 1.4 : 1;
    ctx.stroke();
  }

  ctx.save();
  for(const e of catalog(state).entities){
    if(e.kind==='prop'||!activeEntity(state,e))continue;
    const pos=pose(e,state.elapsed);
    const x=view.ox+pos.x*view.scale,y=view.oy+pos.z*view.scale;
    ctx.fillStyle=e.kind==='item'?GOLD:'#32756e';
    ctx.fillRect(x-3,y-3,6,6);
    if(full && (e.kind==='poi'||e.kind==='shop')){
      ctx.fillStyle=INK;
      ctx.font='bold 11px Georgia';
      ctx.fillText(nameOf(e,state.settings.lang),x+6,y-5);
    }
  }
  ctx.restore();

  /* Parked vehicles. */
  for (const vehicle of state.vehicles) {
    if (!visible(vehicle.x - 4, vehicle.x + 4, vehicle.z - 4, vehicle.z + 4)) continue;
    const x = view.ox + vehicle.x * view.scale;
    const y = view.oy + vehicle.z * view.scale;
    const car = vehicle.id.startsWith('car');
    ctx.beginPath();
    ctx.arc(x, y, full ? 3.2 : 2.2, 0, Math.PI * 2);
    ctx.fillStyle = car ? '#557387' : '#8a6f55';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  /* Memories. */
  for (const tile of TILES) {
    const found = state.tiles.includes(tile.id);
    if (!found && !full) continue;
    if (!visible(tile.x - 4, tile.x + 4, tile.z - 4, tile.z + 4)) continue;
    ctx.save();
    ctx.translate(view.ox + tile.x * view.scale, view.oy + tile.z * view.scale);
    ctx.rotate(Math.PI / 4);
    const r = full ? 4.2 : 3;
    ctx.fillStyle = found ? GOLD : 'rgba(58,47,35,0.18)';
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  /* Enterable bars and historic buildings on minimap too. */
  if (!full) drawInteriorDoors(ctx, view, false, state);

  if (state.festival.phase === 'ready' || state.festival.phase === 'active') {
    const point =
      state.festival.phase === 'ready' ? FESTIVAL_STARTER : { x: FESTIVAL_STAGE.x, z: FESTIVAL_STAGE.z };
    if (visible(point.x - 6, point.x + 6, point.z - 6, point.z + 6)) {
      marker(ctx, view, point.x, point.z, full ? 6 : 4);
    }
  }

  drawTrains(ctx, view, state, full);

  if (waypoint) {
    marker(ctx, view, waypoint.x, waypoint.z, full ? 7 : 4.5);
  }
}

type Rect = { x: number; y: number; w: number; h: number };

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/* Street names, then place names. Icons (photo spots, belvedere, Francigena
   stages, the player) are reserved first so no name hides them; a name that
   cannot sit next to its point moves further away with a thin leader line. */
function drawPlaceLabels(
  ctx: CanvasRenderingContext2D,
  view: View,
  lang: Language,
  detail: boolean,
  player: MapPoint
): void {
  const size = ctx.canvas.width;
  /* On a phone the 720 px canvas is shown about 320 px wide: grow the labels
     so they stay readable (about 10 css px). The collision check then keeps
     fewer of them, which also keeps the small map uncluttered. */
  const k = labelScale(ctx.canvas);
  const at = (p: { x: number; z: number }): [number, number] => [
    view.ox + p.x * view.scale,
    view.oy + p.z * view.scale
  ];
  const reserved: Rect[] = [];
  const reserve = (p: { x: number; z: number }, r: number): void => {
    const [x, y] = at(p);
    reserved.push({ x: x - r, y: y - r, w: r * 2, h: r * 2 });
  };
  for (const spot of PHOTO_SPOTS) reserve(spot, 6);
  for (const spot of BELVEDERE_SPOTS) reserve(spot, 8);
  for (const stage of FRANCIGENA_STAGES) reserve(stage, 11);
  reserve(player, 12);
  /* The north arrow in the top-right corner. */
  reserved.push({ x: size - 46, y: 6, w: 40, h: 40 });
  reserved.push(...railLabelRects(ctx, view, lang));

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const placed: Rect[] = [];
  const free = (r: Rect): boolean =>
    r.x >= 2 &&
    r.y >= 2 &&
    r.x + r.w <= size - 2 &&
    r.y + r.h <= size - 2 &&
    !placed.some(o => overlaps(r, o)) &&
    !reserved.some(o => overlaps(r, o));

  ctx.font = `italic ${Math.round(11 * k)}px Georgia, "Times New Roman", serif`;
  for (const street of STREET_LABELS) {
    const [x, y] = at(street);
    const w = ctx.measureText(street.name).width + 4;
    const rect = { x: x - w / 2, y: y - 7 * k, w, h: 14 * k };
    if (!free(rect)) continue;
    placed.push(rect);
    ctx.fillStyle = 'rgba(58,47,35,0.5)';
    ctx.fillText(street.name, x, y);
  }

  ctx.font = `600 ${Math.round(14 * k)}px Georgia, "Times New Roman", serif`;
  for (const place of DISCOVERIES) {
    if (place.interior) continue;
    if (!detail && FULL_MAP_MINOR.has(place.id)) continue;
    const [px, py] = at(place);
    const label = pick(place.name, lang);
    const w = ctx.measureText(label).width + 10 * k;
    const h = 18 * k;
    /* Above, below, right, left, then further out. */
    const options: Array<[number, number]> = [
      [0, -h / 2 - 9],
      [0, h / 2 + 7],
      [w / 2 + 8, 0],
      [-w / 2 - 8, 0],
      [0, -h * 1.6 - 9],
      [0, h * 1.6 + 7],
      [w / 2 + 8, -h],
      [-w / 2 - 8, -h],
      [w / 2 + 8, h],
      [-w / 2 - 8, h],
      [0, -h * 2.7 - 9],
      [0, h * 2.7 + 7]
    ];
    let chosen: Rect | null = null;
    let index = 0;
    for (; index < options.length; index++) {
      const [dx, dy] = options[index];
      const rect = { x: px + dx - w / 2, y: py + dy - h / 2, w, h };
      if (free(rect)) {
        chosen = rect;
        break;
      }
    }
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(58,47,35,0.7)';
    ctx.fill();
    if (!chosen) continue;
    placed.push(chosen);
    if (index >= 4) {
      const cx = Math.max(chosen.x, Math.min(px, chosen.x + chosen.w));
      const cy = Math.max(chosen.y, Math.min(py, chosen.y + chosen.h));
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(cx, cy);
      ctx.strokeStyle = 'rgba(58,47,35,0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(242,230,206,0.9)';
    ctx.fillRect(chosen.x, chosen.y, chosen.w, chosen.h);
    ctx.fillStyle = 'rgba(58,47,35,0.9)';
    ctx.fillText(label, chosen.x + chosen.w / 2, chosen.y + h / 2);
  }
  ctx.restore();
}

function drawFrancigena(ctx: CanvasRenderingContext2D, view: View, state: GameState): void {
  ctx.save();
  ctx.beginPath();
  FRANCIGENA_ROUTE.forEach((point, index) => {
    const x = view.ox + point.x * view.scale;
    const y = view.oy + point.z * view.scale;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.setLineDash([9, 6]);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(154,74,32,0.9)';
  ctx.lineWidth = 4.8;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '700 8px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  FRANCIGENA_STAGES.forEach((stage, index) => {
    const x = view.ox + stage.x * view.scale;
    const y = view.oy + stage.z * view.scale;
    const found = state.discovered.includes(stage.placeId);
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = found ? GOLD : PAPER;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '700 9px Georgia, "Times New Roman", serif';
    ctx.fillText(String(index + 1), x, y + 0.5);
  });
  ctx.restore();
}

function drawInteriorDoors(ctx: CanvasRenderingContext2D, view: View, full: boolean, state: GameState): void {
  const {hour,season}=localTime(state);
  const k=state.life.keepsakes;
  const spots=season===2?nuts.filter((_,i)=>!k.nuts.includes(i)):season===3?[...stalls,snowSite]:[];
  for(const spot of spots){
    ctx.fillStyle=season===2?'#9c4815':'#b22331';
    const x=view.ox+spot.x*view.scale,y=view.oy+spot.z*view.scale;
    ctx.fillRect(x-2,y-2,4,4);
  }
  for (const interior of INTERIORS) {
    if (interior.indoorOnly) continue;
    const { x: ix, z: iz } = interior.exterior;
    if (ix < view.minX - 6 || ix > view.maxX + 6 || iz < view.minZ - 6 || iz > view.maxZ + 6) continue;
    const px = view.ox + ix * view.scale;
    const py = view.oy + iz * view.scale;
    const r = full ? (interior.isBar ? 4.8 : 4.2) : 3.1;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = closedAt(interior,hour) ? '#79776f' : interior.isBar ? '#c86428' : '#b88635';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = full ? 1.2 : 0.9;
    ctx.stroke();
  }
}

export interface FastTravelTarget {
  name: string;
  x: number;
  z: number;
}

/**
 * Resolves a click on the full map canvas to the closest enterable landmark/bar
 * or discovered place within 28 canvas pixels, enabling one-click fast travel.
 */
export function resolveFastTravelClick(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
  state: GameState,
  player: MapPoint,
  lang: Language,
  detail: boolean
): FastTravelTarget | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const cx = ((clientX - rect.left) / rect.width) * canvas.width;
  const cy = ((clientY - rect.top) / rect.height) * canvas.height;
  const view = detail ? detailView(canvas.width, 34, player) : fullView(canvas.width, 34);

  let best: FastTravelTarget | null = null;
  let bestDist = 28;

  for (const interior of INTERIORS) {
    if (interior.indoorOnly) continue;
    const px = view.ox + interior.exterior.x * view.scale;
    const py = view.oy + interior.exterior.z * view.scale;
    const dist = Math.hypot(px - cx, py - cy);
    if (dist < bestDist) {
      bestDist = dist;
      const hours = closedAt(interior,localTime(state).hour);
      best = { name: pick(interior.name, lang)+(hours?' · '+hours:''), x: interior.exterior.x, z: interior.exterior.z };
    }
  }

  for (const place of DISCOVERIES) {
    if (place.interior) continue;
    if (!state.discovered.includes(place.id)) continue;
    const px = view.ox + place.x * view.scale;
    const py = view.oy + place.z * view.scale;
    const dist = Math.hypot(px - cx, py - cy);
    if (dist < bestDist) {
      bestDist = dist;
      best = { name: pick(place.name, lang), x: place.x, z: place.z };
    }
  }

  return best;
}

function drawPhotoSpots(ctx: CanvasRenderingContext2D, view: View): void {
  for (const spot of PHOTO_SPOTS) {
    const x = view.ox + spot.x * view.scale;
    const y = view.oy + spot.z * view.scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = INK;
    ctx.fillRect(-6, -4, 12, 8);
    ctx.fillRect(-5, -7, 4, 3);
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }
}

function drawBelvedereSpots(ctx: CanvasRenderingContext2D, view: View): void {
  for (const spot of BELVEDERE_SPOTS) {
    const x = view.ox + spot.x * view.scale;
    const y = view.oy + spot.z * view.scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.moveTo(0, -7);
    ctx.lineTo(0, 7);
    ctx.stroke();
    ctx.restore();
  }
}

function marker(ctx: CanvasRenderingContext2D, view: View, x: number, z: number, size: number): void {
  ctx.save();
  ctx.translate(view.ox + x * view.scale, view.oy + z * view.scale);
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const px = Math.cos(angle) * size;
    const py = Math.sin(angle) * size;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
    const innerAngle = angle + Math.PI / 5;
    ctx.lineTo(Math.cos(innerAngle) * size * 0.45, Math.sin(innerAngle) * size * 0.45);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function tracePolygon(ctx: CanvasRenderingContext2D, pts: number[], view: View): void {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const x = view.ox + pts[i] * view.scale;
    const y = view.oy + pts[i + 1] * view.scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: MapPoint,
  heading: number,
  view: View,
  size: number
): void {
  const x = view.ox + player.x * view.scale;
  const y = view.oy + player.z * view.scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.72, size * 0.78);
  ctx.lineTo(0, size * 0.36);
  ctx.lineTo(-size * 0.72, size * 0.78);
  ctx.closePath();
  ctx.fillStyle = '#f8f0dc';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, size * 0.22);
  ctx.stroke();
  ctx.restore();
}

function fullView(size: number, padding: number): View {
  const scale = Math.min(
    (size - padding * 2) / (WORLD.maxX - WORLD.minX),
    (size - padding * 2) / (WORLD.maxZ - WORLD.minZ)
  );
  const ox = size / 2 - ((WORLD.minX + WORLD.maxX) / 2) * scale;
  const oy = size / 2 - ((WORLD.minZ + WORLD.maxZ) / 2) * scale;
  return {
    scale,
    ox,
    oy,
    size,
    minX: WORLD.minX,
    maxX: WORLD.maxX,
    minZ: WORLD.minZ,
    maxZ: WORLD.maxZ
  };
}

function localView(size: number, padding: number, player: MapPoint): View {
  const scale = (size - padding * 2) / (LOCAL_RADIUS * 2);
  const ox = size / 2 - player.x * scale;
  const oy = size / 2 - player.z * scale;
  return {
    scale,
    ox,
    oy,
    size,
    minX: player.x - LOCAL_RADIUS,
    maxX: player.x + LOCAL_RADIUS,
    minZ: player.z - LOCAL_RADIUS,
    maxZ: player.z + LOCAL_RADIUS
  };
}

function detailView(size: number, padding: number, player: MapPoint): View {
  const radius = 280;
  const scale = (size - padding * 2) / (radius * 2);
  const ox = size / 2 - player.x * scale;
  const oy = size / 2 - player.z * scale;
  return {
    scale,
    ox,
    oy,
    size,
    minX: player.x - radius,
    maxX: player.x + radius,
    minZ: player.z - radius,
    maxZ: player.z + radius
  };
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

// Cache a padded neighbourhood. Repaint only after the player crosses the margin.
let cache: { canvas: HTMLCanvasElement; view: View } | undefined;
function drawCachedBase(ctx: CanvasRenderingContext2D, v: View) {
  const margin = Math.ceil(v.size / 3);
  if (
    !cache ||
    cache.view.scale !== v.scale ||
    Math.abs(cache.view.ox - v.ox - margin) > margin - 1 ||
    Math.abs(cache.view.oy - v.oy - margin) > margin - 1
  ) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = v.size + margin * 2;
    const context = canvas.getContext('2d');
    if (!context) {
      drawBase(ctx, v, false);
      return;
    }
    const pad = margin / v.scale;
    const view = {
      ...v,
      ox: v.ox + margin,
      oy: v.oy + margin,
      size: canvas.width,
      minX: v.minX - pad,
      maxX: v.maxX + pad,
      minZ: v.minZ - pad,
      maxZ: v.maxZ + pad
    };
    drawBase(context, view, false);
    cache = { canvas, view };
  }
  ctx.drawImage(cache.canvas, v.ox - cache.view.ox, v.oy - cache.view.oy);
}

function drawBase(ctx: CanvasRenderingContext2D, view: View, full: boolean) {
  const visible = (minX: number, maxX: number, minZ: number, maxZ: number) =>
    maxX >= view.minX && minX <= view.maxX && maxZ >= view.minZ && minZ <= view.maxZ;
  /* Green areas and parking. */
  for (const area of FIDENZA.areas) {
    const points = area.poly;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < points.length; i += 2) {
      minX = Math.min(minX, points[i]);
      maxX = Math.max(maxX, points[i]);
      minZ = Math.min(minZ, points[i + 1]);
      maxZ = Math.max(maxZ, points[i + 1]);
    }
    if (!visible(minX, maxX, minZ, maxZ)) continue;
    tracePolygon(ctx, points, view);
    ctx.fillStyle = hex(area.color);
    ctx.fill();
  }

  /* Waterways. */
  for (const water of FIDENZA.waterways) {
    const pts = water.pts;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < pts.length; i += 2) {
      const x = view.ox + pts[i] * view.scale;
      const y = view.oy + pts[i + 1] * view.scale;
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.strokeStyle = '#6d9fa8';
    ctx.lineWidth = Math.max(1, water.w * view.scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  /* Streets. */
  const roadColors: Record<string, string> = {
    primary: '#837b6a',
    secondary: '#8a8170',
    tertiary: '#908674',
    residential: '#9a8f7b',
    pedestrian: '#c2b18e',
    footway: '#c5b695',
    cycleway: '#a89b81',
    service: '#998e7b',
    unclassified: '#958a77',
    living_street: '#9d927d'
  };
  for (const road of FIDENZA.roads) {
    const width = Math.max(full ? 1 : 1.2, road.w * view.scale);
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < road.pts.length; i += 2) {
      const x = view.ox + road.pts[i] * view.scale;
      const y = view.oy + road.pts[i + 1] * view.scale;
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.strokeStyle = roadColors[road.kind] ?? '#998e7b';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  /* Piazza discs. */
  for (const [x, z, r] of [
    [-296.7, -4.1, 27],
    [14.6, -21, 31],
    [-18.6, 105.2, 20],
    [44.2, 109.2, 18],
    [195, -103.5, 24]
  ] as const) {
    if (!visible(x - r, x + r, z - r, z + r)) continue;
    ctx.beginPath();
    ctx.arc(view.ox + x * view.scale, view.oy + z * view.scale, r * view.scale, 0, Math.PI * 2);
    ctx.fillStyle = '#d8c7a5';
    ctx.fill();
  }

  /* Buildings. */
  for (const building of FIDENZA.buildings) {
    const pts = building.poly;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pts.length; i += 2) {
      minX = Math.min(minX, pts[i]);
      maxX = Math.max(maxX, pts[i]);
      minZ = Math.min(minZ, pts[i + 1]);
      maxZ = Math.max(maxZ, pts[i + 1]);
    }
    if (!visible(minX, maxX, minZ, maxZ)) continue;
    tracePolygon(ctx, pts, view);
    ctx.fillStyle = BUILDING;
    ctx.fill();
    ctx.strokeStyle = BUILDING_EDGE;
    ctx.lineWidth = full ? 0.8 : 0.7;
    ctx.stroke();
  }

  /* Train tracks: the classic railway line, dark casing with light dashes when zoomed in. */
  const railWidth = Math.max(1.4, 2.6 * view.scale);
  for (const pass of [0, 1]) {
    if (pass === 1 && railWidth < 2.2) break;
    for (const railway of RAIL_LINES) {
      ctx.beginPath();
      for (let i = 0; i < railway.pts.length; i += 2) {
        const x = view.ox + railway.pts[i] * view.scale;
        const y = view.oy + railway.pts[i + 1] * view.scale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      if (pass === 0) {
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(62,56,48,0.8)';
        ctx.lineWidth = railWidth;
      } else {
        ctx.setLineDash([railWidth * 2.2, railWidth * 2.2]);
        ctx.strokeStyle = 'rgba(246,238,219,0.9)';
        ctx.lineWidth = railWidth * 0.45;
      }
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  /* Platforms beside the running tracks, the bay and the halt on the Salsomaggiore branch. */
  for (const track of Object.values(TRACKS)) for (const stop of stopsOf(track)) {
    const centre = stop.centre;
    if (!visible(centre.x - 90, centre.x + 90, centre.z - 90, centre.z + 90)) continue;
    const half = stop.half;
    const mid = projectS(track, centre);
    const p0 = trackPoint(track, mid - half), p1 = trackPoint(track, mid + half);
    const side = sideOf(track, centre);
    const off = 3.2;
    const nx0 = Math.cos(p0.heading) * side * off, nz0 = -Math.sin(p0.heading) * side * off;
    const nx1 = Math.cos(p1.heading) * side * off, nz1 = -Math.sin(p1.heading) * side * off;
    ctx.beginPath();
    ctx.moveTo(view.ox + (p0.x + nx0) * view.scale, view.oy + (p0.z + nz0) * view.scale);
    ctx.lineTo(view.ox + (p1.x + nx1) * view.scale, view.oy + (p1.z + nz1) * view.scale);
    ctx.strokeStyle = 'rgba(185,168,135,0.95)';
    ctx.lineWidth = Math.max(1.5, 3.4 * view.scale);
    ctx.stroke();
  }
}

function projectS(track: Track, p: MapPoint): number {
  return projectOnTrack(track, p).s;
}

function sideOf(track: Track, p: MapPoint): number {
  return projectOnTrack(track, p).side;
}

const TRAIN_COLORS = { regional: '#2f8a5a', highspeed: '#c4161c', railcar: '#2d5f9a' } as const;

/** OSM railway ways plus the stretches the timetable adds (track B's eastern run, beyond the map). */
const RAIL_LINES: Array<{ pts: number[] }> = [
  ...FIDENZA.railways,
  ...Object.values(TRACKS).flatMap(t => t.extra.map(line => ({ pts: line.flatMap(p => [p.x, p.z]) })))
];

/** Live trains: the main-line services and the shuttle on its siding, as coloured bars. */
function drawTrains(ctx: CanvasRenderingContext2D, view: View, state: GameState, full: boolean): void {
  if (state.life.epoch !== 'present') return;
  const bar = (ax: number, az: number, bx: number, bz: number, color: string) => {
    if (!(Math.max(ax, bx) >= view.minX && Math.min(ax, bx) <= view.maxX && Math.max(az, bz) >= view.minZ && Math.min(az, bz) <= view.maxZ)) return;
    const w = Math.max(full ? 4.2 : 3.4, 3.3 * view.scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(view.ox + ax * view.scale, view.oy + az * view.scale);
    ctx.lineTo(view.ox + bx * view.scale, view.oy + bz * view.scale);
    ctx.strokeStyle = '#f6eedb';
    ctx.lineWidth = w + 2.4;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
    ctx.lineCap = 'butt';
  };
  for (const st of mainlineStates(state.elapsed)) {
    if (!onLine(st)) continue;
    const c = CONSISTS[st.service.kind];
    const front = carPose(st, 0), back = carPose(st, c.cars - 1);
    // Stretch to the ends of the first and last car.
    const fx = Math.sin(front.heading) * c.carLength / 2, fz = Math.cos(front.heading) * c.carLength / 2;
    const bx = Math.sin(back.heading) * c.carLength / 2, bz = Math.cos(back.heading) * c.carLength / 2;
    bar(back.x - bx, back.z - bz, front.x + fx, front.z + fz, TRAIN_COLORS[st.service.kind]);
  }
  const shuttle = trainStatus(railwayTime(state.elapsed, state.life.offset));
  if (shuttle.phase !== 'away') {
    const a = pointAlongTrack(shuttle.distance - 20), b = pointAlongTrack(shuttle.distance + 20);
    bar(a.x, a.z, b.x, b.z, '#4f7f6a');
  }
}

/** How much to grow canvas text so a 14 px label shows at about 10 css px. */
export function labelScale(canvas: HTMLCanvasElement): number {
  const shown = typeof canvas.getBoundingClientRect === 'function' ? canvas.getBoundingClientRect().width : 0;
  return shown > 0 ? Math.min(1.9, Math.max(1, (10 * canvas.width) / (14 * shown))) : 1;
}

/** Where each line leads, written at the edges of the full map. */
function railLabels(lang: Language): Array<{ x: number; z: number; text: string }> {
  return [
    { x: -760, z: -470, text: lang === 'it' ? '← Piacenza · Milano' : '← Piacenza · Milan' },
    { x: 2200, z: 575, text: lang === 'it' ? 'Parma · Bologna →' : 'Parma · Bologna →' },
    { x: 2260, z: 790, text: lang === 'it' ? 'Fornovo ↘' : 'Fornovo ↘' },
    { x: -1180, z: 640, text: lang === 'it' ? '↓ Salsomaggiore' : '↓ Salsomaggiore' },
    { x: -420, z: -585, text: lang === 'it' ? '↑ Cremona' : '↑ Cremona' },
    { x: -905, z: -108, text: lang === 'it' ? 'Fermata Fidenza Ovest' : 'Fidenza West halt' }
  ];
}
const railFont = (canvas: HTMLCanvasElement): string => `italic 600 ${Math.round(12 * labelScale(canvas))}px Georgia, serif`;

/** Boxes the rail labels will take, so place names keep clear of them. */
function railLabelRects(ctx: CanvasRenderingContext2D, view: View, lang: Language): Rect[] {
  ctx.save();
  ctx.font = railFont(ctx.canvas);
  const h = 14 * labelScale(ctx.canvas);
  const rects = railLabels(lang)
    .filter(l => l.x >= view.minX && l.x <= view.maxX && l.z >= view.minZ && l.z <= view.maxZ)
    .map(l => {
      const w = ctx.measureText(l.text).width + 4;
      return { x: view.ox + l.x * view.scale - w / 2, y: view.oy + l.z * view.scale - h * 0.75, w, h };
    });
  ctx.restore();
  return rects;
}

function drawRailLabels(ctx: CanvasRenderingContext2D, view: View, lang: Language): void {
  const labels = railLabels(lang);
  ctx.save();
  ctx.font = railFont(ctx.canvas);
  ctx.textAlign = 'center';
  for (const label of labels) {
    if (label.x < view.minX || label.x > view.maxX || label.z < view.minZ || label.z > view.maxZ) continue;
    const x = view.ox + label.x * view.scale, y = view.oy + label.z * view.scale;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(242,230,206,0.95)';
    ctx.strokeText(label.text, x, y);
    ctx.fillStyle = '#4a3f33';
    ctx.fillText(label.text, x, y);
  }
  ctx.restore();
}
