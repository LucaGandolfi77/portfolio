/* People Simulator 3D — color mapping, topology helpers and 2D SVG fallback map */
import { ACTIVITIES } from './config.js';
import { stateProfile } from './model.js';

const ACT_COLORS = Object.fromEntries(ACTIVITIES.map((a) => [a.id, a.color]));
const FALLBACK_BASE = '#26365b';

export function loadTopology(us, projection, pathGen) {
  const topojson = window.topojson;
  const features = topojson.feature(us, us.objects.states).features.filter((f) => pathGen(f));
  return features.map((f) => ({ ...f, id: f.properties.name, path: pathGen(f) }));
}

function blendHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const mix = (shift) => {
    const av = (pa >> shift) & 255;
    const bv = (pb >> shift) & 255;
    return Math.round(av + (bv - av) * t).toString(16).padStart(2, '0');
  };
  return '#' + mix(16) + mix(8) + mix(0);
}

export function mixColor(mix, fallback = FALLBACK_BASE) {
  let best = 'home';
  let value = -1;
  Object.entries(mix || {}).forEach(([k, v]) => { if (v > value) { value = v; best = k; } });
  const color = ACT_COLORS[best] || fallback;
  const t = Math.min(1, Math.sqrt(Math.max(0, value) / 70) * 0.85 + 0.15);
  return blendHex(fallback, color, t);
}

export function svgPath(features, selected, onSelect) {
  return features.map((f) => `
    <path class="state${selected === f.id ? ' selected' : ''}" data-name="${f.id.replace(/"/g, '&quot;')}"
      d="${f.path}" fill="${f.fill || '#141d33'}"></path>`).join('');
}

export function flows(origin, destinations, viewBox) {
  const [w, h] = viewBox;
  return destinations.map((d) => {
    const x1 = w / 2 + (Math.random() - 0.5) * w * 0.3;
    const y1 = h / 2 + (Math.random() - 0.5) * h * 0.3;
    const x2 = Math.random() * w; const y2 = Math.random() * h;
    const cx = (x1 + x2) / 2; const cy = (y1 + y2) / 2 - 40;
    return `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" fill="none" stroke="#4de8ff" stroke-opacity=".25" stroke-width="1.5"/>`;
  }).join('');
}

export async function createFallbackMap(container, handlers = {}) {
  if (!window.d3 || !window.topojson) throw new Error('Map libraries unavailable');
  const d3 = window.d3;
  const res = await fetch(new URL('./data/us-states-10m.json', document.baseURI).href);
  if (!res.ok) throw new Error(`map data ${res.status}`);
  const us = await res.json();
  const VB = [975, 610];
  const collection = window.topojson.feature(us, us.objects.states);
  const projection = d3.geoAlbersUsa().fitSize(VB, collection);
  const pathGen = d3.geoPath().projection(projection);
  const features = loadTopology(us, projection, pathGen);
  container.replaceChildren();
  const svg = d3.select(container).append('svg')
    .attr('viewBox', `0 0 ${VB[0]} ${VB[1]}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .attr('class', 'ps-map-svg');
  const g = svg.append('g');
  const paths = g.selectAll('path.state').data(features).join('path')
    .attr('class', 'state')
    .attr('data-name', (d) => d.id)
    .attr('d', (d) => d.path)
    .attr('fill', FALLBACK_BASE)
    .on('click', (ev, d) => {
      ev.stopPropagation();
      handlers.onSelect?.(d.id);
    });
  svg.on('click', () => handlers.onSelect?.(null));
  const zoom = d3.zoom().scaleExtent([1, 8]).on('zoom', (ev) => g.attr('transform', ev.transform));
  svg.call(zoom).on('dblclick.zoom', null);
  let lastTime = new Date();
  let lastEvent = 'none';
  let selectedName = null;

  function paint() {
    paths
      .attr('fill', function paintFill() {
        const name = this.dataset.name;
        const p = stateProfile(name, lastTime, lastEvent);
        return mixColor(p.mix);
      })
      .classed('selected', function isSel() { return this.dataset.name === selectedName; });
  }

  function update(payload = {}) {
    if (payload.time) lastTime = payload.time instanceof Date ? payload.time : new Date(payload.time);
    if (payload.event) lastEvent = payload.event;
    if (Object.prototype.hasOwnProperty.call(payload, 'selected')) selectedName = payload.selected || null;
    paint();
  }

  function resetView() {
    svg.call(zoom.transform, d3.zoomIdentity);
  }

  function zoomBy(factor) {
    const node = svg.node();
    const tr = d3.zoomTransform(node);
    const k = Math.max(1, Math.min(8, tr.k * factor));
    const ratio = k / tr.k;
    const tx = VB[0] / 2 - (VB[0] / 2 - tr.x) * ratio;
    const ty = VB[1] / 2 - (VB[1] / 2 - tr.y) * ratio;
    svg.call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(k));
  }

  function dispose() {
    container.replaceChildren();
  }

  return {
    update,
    resetView,
    zoomBy,
    dispose,
    debugInfo: () => ({ kind: 'map2d', loaded: true, states: features.length, selected: selectedName })
  };
}
