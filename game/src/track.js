// track.js — the Coral Coast circuit: a closed Catmull-Rom loop around a lagoon,
// a sandy shortcut chord across the north-west hairpin, and seeded decorations.
// Everything here is computed from the control points below; no assets are loaded.

const TRACK_WORLD_W = 2800;
const TRACK_WORLD_H = 1900;
const TRACK_HALF_WIDTH = 78;

// Control points of the loop, clockwise, y grows downwards. The start/finish
// straight is the southern edge, between the last and first points.
const TRACK_CONTROL_POINTS = [
  [620, 1380], [1080, 1560], [1680, 1540], [2160, 1380], [2440, 1050],
  [2380, 680], [2000, 430], [1480, 370], [1020, 470], [700, 720], [540, 1060],
];

// The sandy shortcut: a chord cutting the hairpin at control point 9. Driving
// the chord is shorter but the sand is slow, so it is a gamble, not a free win.
const TRACK_SHORTCUT_A = { x: 965, y: 525 };
const TRACK_SHORTCUT_B = { x: 600, y: 1005 };
const TRACK_SHORTCUT_HALF = 58;

// Item boxes sit at these fractions of a lap, alternating across the track.
const TRACK_ITEM_FRACTIONS = [0.07, 0.17, 0.29, 0.41, 0.53, 0.65, 0.77, 0.89];
const TRACK_ITEM_LATERALS = [-42, 42, 0, -42, 42, 0, 42, -42];

/** Small deterministic PRNG so decorations never change between loads. */
function trackSeededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function trackCatmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
    (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
    (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
    (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
    (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

/** Sample the closed spline into a dense polyline with a cumulative arc table. */
function trackBuildPolyline(points, step) {
  const n = points.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const segs = Math.max(8, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < segs; k++) raw.push(trackCatmullRom(p0, p1, p2, p3, k / segs));
  }
  // Resample to near-even spacing so arc lookups stay uniform.
  const pts = [];
  const cum = [0];
  let total = 0;
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    total += d;
    cum.push(total);
  }
  const spacing = 6;
  const count = Math.max(64, Math.floor(total / spacing));
  let seg = 0;
  for (let i = 0; i < count; i++) {
    const target = (i / count) * total;
    while (seg < cum.length - 2 && cum[seg + 1] < target) seg++;
    const a = raw[seg % raw.length];
    const b = raw[(seg + 1) % raw.length];
    const span = cum[seg + 1] - cum[seg] || 1;
    const f = (target - cum[seg]) / span;
    pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  const arc = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    arc.push(arc[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { pts, arc, length: arc[pts.length] };
}

function trackDistToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  return { dist: Math.hypot(px - cx, py - cy), cx, cy, t };
}

/** Scatter palms, rocks and flowers that never sit on the asphalt or the shortcut. */
function trackBuildDecor(track) {
  const rand = trackSeededRandom(20261223);
  const palms = [];
  const rocks = [];
  const flowers = [];
  let guard = 0;
  while (palms.length < 64 && guard++ < 3000) {
    const x = 60 + rand() * (TRACK_WORLD_W - 120);
    const y = 60 + rand() * (TRACK_WORLD_H - 120);
    const near = trackNearest(x, y, track, 0);
    if (near.dist < TRACK_HALF_WIDTH + 55) continue;
    if (trackDistToSegment(x, y, TRACK_SHORTCUT_A.x, TRACK_SHORTCUT_A.y, TRACK_SHORTCUT_B.x, TRACK_SHORTCUT_B.y).dist < TRACK_SHORTCUT_HALF + 55) continue;
    palms.push({ x, y, s: 0.8 + rand() * 0.5, lean: (rand() - 0.5) * 0.5 });
  }
  guard = 0;
  while (rocks.length < 34 && guard++ < 2000) {
    const x = 40 + rand() * (TRACK_WORLD_W - 80);
    const y = 40 + rand() * (TRACK_WORLD_H - 80);
    const near = trackNearest(x, y, track, 0);
    if (near.dist < TRACK_HALF_WIDTH + 34) continue;
    rocks.push({ x, y, r: 8 + rand() * 16, rot: rand() * Math.PI });
  }
  guard = 0;
  while (flowers.length < 90 && guard++ < 3000) {
    const x = 40 + rand() * (TRACK_WORLD_W - 80);
    const y = 40 + rand() * (TRACK_WORLD_H - 80);
    const near = trackNearest(x, y, track, 0);
    if (near.dist < TRACK_HALF_WIDTH + 26) continue;
    flowers.push({ x, y, c: ['#ff7fa5', '#ffd75e', '#ffffff', '#c084fc'][Math.floor(rand() * 4)] });
  }
  return { palms, rocks, flowers };
}

/**
 * Nearest point on the centreline. `hint` is the caller's last sample index, so
 * the search stays local; it falls back to a full scan when the hint is stale.
 * Returns { s, dist, x, y, nx, ny, index } where s is arc distance along the loop.
 */
function trackNearest(px, py, track, hint) {
  const pts = track.poly.pts;
  const n = pts.length;
  let best = -1;
  let bestD = Infinity;
  const scan = (from, to) => {
    for (let k = from; k < to; k++) {
      const i = ((k % n) + n) % n;
      const dx = px - pts[i][0];
      const dy = py - pts[i][1];
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  };
  if (Number.isFinite(hint) && hint >= 0 && hint < n) {
    scan(hint - 60, hint + 61);
    if (bestD > 320 * 320) { best = -1; bestD = Infinity; scan(0, n); }
  } else {
    scan(0, n);
  }
  // Refine against the two neighbouring segments for a smooth arc position.
  const i0 = best;
  const i1 = (best + 1) % n;
  const a = pts[i0];
  const b = pts[i1];
  const seg = trackDistToSegment(px, py, a[0], a[1], b[0], b[1]);
  const stepLen = track.poly.length / n;
  let s = (i0 * stepLen + seg.t * stepLen) % track.poly.length;
  if (s < 0) s += track.poly.length;
  return { s, dist: seg.dist, x: seg.cx, y: seg.cy, nx: (px - seg.cx) / (seg.dist || 1), ny: (py - seg.cy) / (seg.dist || 1), index: best };
}

/** Point on the centreline at arc distance s, plus the tangent angle there. */
function trackPointAt(s, track) {
  const pts = track.poly.pts;
  const n = pts.length;
  const L = track.poly.length;
  let wrapped = ((s % L) + L) % L;
  const stepLen = L / n;
  const fi = wrapped / stepLen;
  const i0 = Math.floor(fi) % n;
  const i1 = (i0 + 1) % n;
  const f = fi - Math.floor(fi);
  const x = pts[i0][0] + (pts[i1][0] - pts[i0][0]) * f;
  const y = pts[i0][1] + (pts[i1][1] - pts[i0][1]) * f;
  const angle = Math.atan2(pts[i1][1] - pts[i0][1], pts[i1][0] - pts[i0][0]);
  return { x, y, angle };
}

/** Signed curvature ahead: how much the tangent turns over the next `ahead` px. */
function trackTurnAhead(s, ahead, track) {
  const a0 = trackPointAt(s, track).angle;
  const a1 = trackPointAt(s + ahead, track).angle;
  let d = a1 - a0;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** True when the point lies on the sandy shortcut (and not on the asphalt). */
function trackIsSand(x, y, track) {
  const near = trackNearest(x, y, track, 0);
  if (near.dist < TRACK_HALF_WIDTH + 6) return false;
  const seg = trackDistToSegment(x, y, TRACK_SHORTCUT_A.x, TRACK_SHORTCUT_A.y, TRACK_SHORTCUT_B.x, TRACK_SHORTCUT_B.y);
  return seg.dist < TRACK_SHORTCUT_HALF;
}

/** Build the whole track object once at boot. */
function trackBuild() {
  const poly = trackBuildPolyline(TRACK_CONTROL_POINTS, 26);
  const track = { poly, length: poly.length, halfWidth: TRACK_HALF_WIDTH };
  track.decor = trackBuildDecor(track);
  track.itemSpots = TRACK_ITEM_FRACTIONS.map((f, i) => {
    const s = f * track.length;
    const p = trackPointAt(s, track);
    const lat = TRACK_ITEM_LATERALS[i];
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    return { s, x: p.x + nx * lat, y: p.y + ny * lat };
  });
  return track;
}

const TRACK = trackBuild();
