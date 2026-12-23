// track.js — Lantern Bay circuit: a closed Catmull-Rom loop with arc-length
// progress, checkpoints, item-box spots and the start/finish line.
// One job only: where the road is. Everything else asks this file.

'use strict';

// Control points of the loop, clockwise, world units (world is 2600 x 1800).
const TRACK_CONTROL = [
  [300, 400], [700, 260], [1200, 240], [1700, 300], [2100, 420],
  [2280, 750], [2200, 1100], [1900, 1350], [1500, 1420], [1100, 1380],
  [750, 1450], [420, 1300], [260, 950], [220, 650],
];

const TRACK_SAMPLES_PER_SEGMENT = 48;
const TRACK_ROAD_HALF_WIDTH = 95;
const TRACK_WORLD_W = 2600;
const TRACK_WORLD_H = 1800;

// S fractions where the lap checkpoints sit (must be crossed in order).
const TRACK_CHECKPOINTS = [0.25, 0.5, 0.75];
// S fractions where item boxes sit, alternating sides of the road.
const TRACK_ITEM_SPOTS = [0.12, 0.3, 0.45, 0.62, 0.8, 0.93];

function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centerline once. Samples are evenly spaced in t, which is
// close enough to arc length for progress and lookups at this scale.
const TRACK_SAMPLES = (function buildSamples() {
  const pts = TRACK_CONTROL;
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < TRACK_SAMPLES_PER_SEGMENT; k++) {
      out.push(catmullRomPoint(p0, p1, p2, p3, k / TRACK_SAMPLES_PER_SEGMENT));
    }
  }
  return out;
})();

const TRACK_SAMPLE_COUNT = TRACK_SAMPLES.length;

// Cumulative length table for arc-length lookups.
const TRACK_CUM_LENGTH = (function buildLengths() {
  const cum = [0];
  for (let i = 1; i <= TRACK_SAMPLE_COUNT; i++) {
    const a = TRACK_SAMPLES[i - 1];
    const b = TRACK_SAMPLES[i % TRACK_SAMPLE_COUNT];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return cum;
})();
const TRACK_TOTAL_LENGTH = TRACK_CUM_LENGTH[TRACK_SAMPLE_COUNT];

// Position + heading at arc fraction s in [0, 1).
function trackPointAt(s) {
  let f = s - Math.floor(s);
  const target = f * TRACK_TOTAL_LENGTH;
  // Binary search the cumulative table.
  let lo = 0;
  let hi = TRACK_SAMPLE_COUNT;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (TRACK_CUM_LENGTH[mid] < target) lo = mid + 1; else hi = mid;
  }
  const i = Math.max(0, lo - 1);
  const segLen = TRACK_CUM_LENGTH[i + 1] - TRACK_CUM_LENGTH[i] || 1;
  const u = (target - TRACK_CUM_LENGTH[i]) / segLen;
  const a = TRACK_SAMPLES[i % TRACK_SAMPLE_COUNT];
  const b = TRACK_SAMPLES[(i + 1) % TRACK_SAMPLE_COUNT];
  return {
    x: a[0] + (b[0] - a[0]) * u,
    y: a[1] + (b[1] - a[1]) * u,
    angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
    index: i,
  };
}

// Nearest centerline sample to (x, y), searching a window around a hint index.
// Returns { index, dist, s } where s is the arc fraction.
function trackNearest(x, y, hintIndex) {
  const n = TRACK_SAMPLE_COUNT;
  const window = 40;
  let best = -1;
  let bestD2 = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = (((hintIndex + k) % n) + n) % n;
    const p = TRACK_SAMPLES[i];
    const d2 = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  // If the hint was stale (teleport / first frame), fall back to a full scan.
  if (bestD2 > TRACK_ROAD_HALF_WIDTH * TRACK_ROAD_HALF_WIDTH * 9) {
    for (let i = 0; i < n; i++) {
      const p = TRACK_SAMPLES[i];
      const d2 = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
  }
  // s is the TRUE arc fraction from the cumulative length table, so it stays
  // consistent with trackPointAt (which reads arc fractions). The sample
  // index alone is not an arc fraction: segments hold the same 48 samples
  // whatever their length, so index/n lags arc progress on long straights
  // by up to ~0.03 — exactly the AI lookahead — which put the AI's target
  // point behind the kart and made every kart turn around at the first bend.
  return { index: best, dist: Math.sqrt(bestD2), s: TRACK_CUM_LENGTH[best] / TRACK_TOTAL_LENGTH };
}

// True if (x, y) is on the asphalt (within the road half width + margin).
function trackIsOnRoad(x, y, hintIndex) {
  return trackNearest(x, y, hintIndex).dist <= TRACK_ROAD_HALF_WIDTH;
}

// Grid slot positions for the start: two columns, staggered rows behind the line.
function trackGridSlot(row, col) {
  const start = trackPointAt(0.985);
  const nx = Math.cos(start.angle + Math.PI / 2);
  const ny = Math.sin(start.angle + Math.PI / 2);
  const back = 55 + row * 62;
  const side = (col === 0 ? -42 : 42);
  return {
    x: start.x - Math.cos(start.angle) * back + nx * side,
    y: start.y - Math.sin(start.angle) * back + ny * side,
    angle: start.angle,
  };
}
