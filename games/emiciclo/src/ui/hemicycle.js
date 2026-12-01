/*
 * EMICICLO · Renderer Interattivo dell'Emiciclo di Montecitorio (400 Seggi)
 * -------------------------------------------------------------------------
 * Genera coordinate polari a semicerchio su 9 file concentriche per 400 seggi,
 * ordina i gruppi da sinistra (opposizione/progressisti) a destra (maggioranza/conservatori),
 * supporta tap sul singolo seggio/gruppo e animazione LED dello scrutinio.
 */

const ROW_RADII = [0.34, 0.41, 0.48, 0.55, 0.62, 0.69, 0.76, 0.83, 0.90];
const ROW_WEIGHTS = ROW_RADII.map((r) => r);

export function computeHemicycleCoords(totalSeats = 400) {
  const sumW = ROW_WEIGHTS.reduce((a, b) => a + b, 0);
  const counts = ROW_WEIGHTS.map((w) => Math.floor((w / sumW) * totalSeats));
  let assigned = counts.reduce((a, b) => a + b, 0);
  let idx = counts.length - 1;
  while (assigned < totalSeats) {
    counts[idx]++;
    assigned++;
    idx = (idx - 1 + counts.length) % counts.length;
  }

  const seats = [];
  for (let r = 0; r < counts.length; r++) {
    const n = counts[r];
    const radius = ROW_RADII[r];
    for (let i = 0; i < n; i++) {
      // Angle from PI (left) down to 0 (right) across top semicircle
      const theta = Math.PI - ((i + 0.5) / n) * Math.PI;
      seats.push({
        row: r,
        theta,
        nx: Math.cos(theta) * radius, // -1 .. +1
        ny: Math.sin(theta) * radius  //  0 .. +1 (upward)
      });
    }
  }

  // Sort seats left-to-right by angle so parliamentary blocks form clean wedges!
  seats.sort((a, b) => b.theta - a.theta || a.row - b.row);
  return seats;
}

const SEAT_COORDS = computeHemicycleCoords(400);

const VOTE_COLORS = {
  fav: "#22c55e",
  con: "#ef4444",
  ast: "#facc15",
  abs: "#475569"
};

export function createHemicycleRenderer(canvas, onSelectGroup) {
  const ctx = canvas.getContext("2d");
  let lastLayout = [];
  let animProgress = 1; // 0..1 during vote reveal
  let activeVoteMap = null; // array of 400 vote objects or null
  let selectedGroupId = null;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(280, rect.width || canvas.parentElement?.clientWidth || 360);
    const h = Math.max(170, Math.round(w * 0.54));
    canvas.style.height = `${h}px`;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function orderGroupsLeftToRight(groups) {
    // Sort by economic/rights axis so left-to-right seating feels authentic
    return groups.slice().sort((a, b) => {
      const scoreA = (a.topicVector?.economia || 0) - (a.topicVector?.diritti || 0);
      const scoreB = (b.topicVector?.economia || 0) - (b.topicVector?.diritti || 0);
      return scoreA - scoreB;
    });
  }

  function draw(state, voteResult = null, revealFrac = 1) {
    const { w, h } = resize();
    animProgress = revealFrac;

    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.90;
    const scaleR = Math.min(w * 0.47, h * 0.84);

    // Subtle walnut chamber arch backdrop
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, scaleR * 0.98, Math.PI, 0, false);
    ctx.arc(cx, cy, scaleR * 0.25, 0, Math.PI, true);
    ctx.closePath();
    const grad = ctx.createRadialGradient(cx, cy, scaleR * 0.2, cx, cy, scaleR);
    grad.addColorStop(0, "rgba(212, 175, 55, 0.08)");
    grad.addColorStop(1, "rgba(127, 29, 29, 0.14)");
    ctx.fillStyle = grad;
    ctx.fill();

    // Presidenza podium arc at bottom center
    ctx.fillStyle = "rgba(212, 175, 55, 0.22)";
    ctx.beginPath();
    ctx.arc(cx, cy, scaleR * 0.18, Math.PI, 0, false);
    ctx.fill();
    ctx.strokeStyle = "rgba(212, 175, 55, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#e2b545";
    ctx.font = `800 ${Math.max(9, Math.round(w * 0.024))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("PRESIDENZA", cx, cy - 6);
    ctx.restore();

    // Map each of the 400 seats to a group (and vote if active)
    const ordered = orderGroupsLeftToRight(state.groups);
    const voteLookup = new Map();
    if (voteResult && voteResult.seatVotes) {
      // Group seatVotes by groupId so wedges match
      for (const sv of voteResult.seatVotes) {
        if (!voteLookup.has(sv.groupId)) voteLookup.set(sv.groupId, []);
        voteLookup.get(sv.groupId).push(sv);
      }
    }

    const seatAssignments = [];
    for (const g of ordered) {
      const gVotes = voteLookup.get(g.id) || [];
      for (let i = 0; i < g.seats; i++) {
        seatAssignments.push({
          group: g,
          voteObj: gVotes[i] || null
        });
      }
    }

    const dotR = Math.max(2.3, Math.min(4.8, scaleR * 0.022));
    const revealLimit = Math.floor(SEAT_COORDS.length * animProgress);
    lastLayout = [];

    for (let i = 0; i < SEAT_COORDS.length && i < seatAssignments.length; i++) {
      const pt = SEAT_COORDS[i];
      const item = seatAssignments[i];
      const px = cx + pt.nx * scaleR;
      const py = cy - pt.ny * scaleR;
      const role = state.coalition[item.group.id] || "opp";

      let fill = item.group.color;
      let stroke = role === "gov" ? "rgba(255,255,255,0.42)" : "rgba(0,0,0,0.4)";

      if (voteResult && i < revealLimit && item.voteObj) {
        fill = VOTE_COLORS[item.voteObj.vote] || "#64748b";
        if (item.voteObj.rebel) {
          stroke = "#fde047"; // highlight franco tiratore!
        }
      }

      const isSelected = selectedGroupId && selectedGroupId === item.group.id;
      const r = isSelected ? dotR * 1.25 : dotR;

      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      if (isSelected || (voteResult && item.voteObj?.rebel)) {
        ctx.strokeStyle = isSelected ? "#ffffff" : stroke;
        ctx.lineWidth = isSelected ? 1.5 : 1.1;
        ctx.stroke();
      }

      lastLayout.push({ x: px, y: py, r: r + 5, group: item.group });
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    let best = null;
    let bestD = Infinity;
    for (const s of lastLayout) {
      const d = Math.hypot(s.x - px, s.y - py);
      if (d < s.r + 6 && d < bestD) {
        bestD = d;
        best = s.group;
      }
    }
    if (best && onSelectGroup) {
      selectedGroupId = best.id;
      onSelectGroup(best);
    }
  });

  return {
    draw,
    setSelectedGroup(id) { selectedGroupId = id; },
    getSelectedGroup() { return selectedGroupId; },
    setVoteMap(v) { activeVoteMap = v; void activeVoteMap; }
  };
}
