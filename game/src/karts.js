// karts.js — kart physics, drift charging, boosts, spins and the AI drivers.
// One Kart object per racer; the player and the AI share the same physics step.

const KART_MAX_SPEED = 520;
const KART_ACCEL = 430;
const KART_BRAKE = 620;
const KART_REVERSE_MAX = 190;
const KART_TURN_RATE = 2.75;
const KART_DRIFT_TURN = 1.5;
const KART_DRIFT_CHARGE_TIME = 1.05;
const KART_MINIBOOST_TIME = 0.85;
const KART_BOOST_TIME = 1.0;
const KART_SPIN_TIME = 0.9;
const KART_RADIUS = 24;

const KART_ROSTER = [
  { name: 'Coral', color: '#ff5a5a', dark: '#c22f2f', helmet: '#ffe9e9', player: true },
  { name: 'Milo', color: '#19b5a6', dark: '#0e7d73', helmet: '#e6fffc', player: false },
  { name: 'Sana', color: '#f5a623', dark: '#b97a10', helmet: '#fff3d6', player: false },
  { name: 'Pip', color: '#8b5cf6', dark: '#5b34b8', helmet: '#efe6ff', player: false },
];

function makeKart(rosterIndex, gridSlot) {
  const def = KART_ROSTER[rosterIndex];
  const start = trackPointAt(TRACK.length - 110 + gridSlot * 26, TRACK);
  const side = gridSlot % 2 === 0 ? -42 : 42;
  const nx = Math.cos(start.angle + Math.PI / 2);
  const ny = Math.sin(start.angle + Math.PI / 2);
  return {
    name: def.name,
    color: def.color,
    dark: def.dark,
    helmet: def.helmet,
    isPlayer: def.player,
    x: start.x + nx * side,
    y: start.y + ny * side,
    angle: start.angle,
    speed: 0,
    // Race progress: unwrapped arc distance travelled since the green light.
    progress: 0,
    prevS: TRACK.length - 110 + gridSlot * 26,
    nearestIndex: 0,
    lap: 1,
    finished: false,
    finishTime: 0,
    bestLap: 0,
    lapStartTime: 0,
    offTrack: false,
    onSand: false,
    drifting: false,
    driftCharge: 0,
    driftDir: 0,
    boostTimer: 0,
    spinTimer: 0,
    spinAngle: 0,
    spinImmune: 0,
    item: null,
    wrongWayTime: 0,
    aiTarget: 0,
    aiDriftTimer: 0,
    aiUseTimer: 1 + Math.random() * 2,
    place: gridSlot + 1,
    smokeTimer: 0,
  };
}

/** Place a kart at an arc distance along the track (used by screenshot presets). */
function placeKartAtProgress(kart, progress, lateral) {
  const s = ((TRACK.length - 110 + progress) % TRACK.length + TRACK.length) % TRACK.length;
  const p = trackPointAt(s, TRACK);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  kart.x = p.x + nx * lateral;
  kart.y = p.y + ny * lateral;
  kart.angle = p.angle;
  kart.speed = 430;
  kart.progress = progress;
  kart.prevS = s;
  kart.lap = Math.floor(progress / TRACK.length) + 1;
  kart.nearestIndex = 0;
}

function kartSurfaceFactor(kart) {
  if (kart.spinTimer > 0) return 0.12;
  if (kart.onSand) return 0.62;
  if (kart.offTrack) return 0.5;
  return 1;
}

function kartTopSpeed(kart) {
  let top = KART_MAX_SPEED * kartSurfaceFactor(kart);
  if (kart.boostTimer > 0) top *= 1.55;
  return top;
}

/**
 * One physics step for one kart. `drive` is { steer (-1..1), gas (0..1),
 * brake (0..1), drift (bool) }. Returns nothing; mutates the kart.
 */
function stepKart(kart, drive, dt) {
  if (kart.finished) {
    // A finished kart coasts to a gentle cruise so the results read stays alive.
    kart.speed += (140 - kart.speed) * Math.min(1, dt * 1.5);
    kart.angle += 0.15 * dt;
  } else if (kart.spinTimer > 0) {
    kart.spinTimer -= dt;
    if (kart.spinTimer <= 0) kart.spinImmune = 1.2;
    kart.spinAngle += dt * 11;
    kart.speed = Math.max(50, kart.speed - 500 * dt);
  } else {
    const top = kartTopSpeed(kart);
    if (drive.gas > 0) kart.speed += KART_ACCEL * drive.gas * dt;
    if (drive.brake > 0) {
      if (kart.speed > 30) kart.speed -= KART_BRAKE * drive.brake * dt;
      else kart.speed -= KART_ACCEL * 0.55 * drive.brake * dt;
    }
    if (drive.gas <= 0 && drive.brake <= 0) kart.speed -= kart.speed * 0.55 * dt;
    if (kart.speed > top) kart.speed = Math.max(top, kart.speed - 900 * dt);
    if (kart.speed < -KART_REVERSE_MAX) kart.speed = -KART_REVERSE_MAX;

    const speedRatio = Math.min(1, Math.abs(kart.speed) / KART_MAX_SPEED);
    const dirSign = kart.speed >= 0 ? 1 : -1;
    let turn = KART_TURN_RATE * (0.35 + 0.65 * speedRatio);
    if (kart.drifting) turn *= KART_DRIFT_TURN;
    kart.angle += drive.steer * turn * dirSign * dt;

    if (drive.drift && Math.abs(drive.steer) > 0.25 && kart.speed > 210) {
      if (!kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(drive.steer); kart.driftCharge = 0; }
      kart.driftCharge = Math.min(1, kart.driftCharge + dt / KART_DRIFT_CHARGE_TIME);
    } else if (kart.drifting) {
      if (kart.driftCharge >= 0.85) kart.boostTimer = KART_MINIBOOST_TIME;
      kart.drifting = false;
      kart.driftCharge = 0;
    }
  }

  if (kart.boostTimer > 0) kart.boostTimer -= dt;
  if (kart.spinImmune > 0) kart.spinImmune -= dt;

  // Drift slides the kart sideways a touch; normal driving follows the nose.
  let moveAngle = kart.angle;
  if (kart.drifting) {
    moveAngle = kart.angle - kart.driftDir * 0.16 * Math.min(1, kart.driftCharge + 0.25);
  }
  if (kart.spinTimer > 0) moveAngle = kart.spinAngle;
  kart.x += Math.cos(moveAngle) * kart.speed * dt;
  kart.y += Math.sin(moveAngle) * kart.speed * dt;

  // Keep karts inside the island.
  kart.x = Math.max(30, Math.min(TRACK_WORLD_W - 30, kart.x));
  kart.y = Math.max(30, Math.min(TRACK_WORLD_H - 30, kart.y));

  // Track position, surface and progress.
  const near = trackNearest(kart.x, kart.y, TRACK, kart.nearestIndex);
  kart.nearestIndex = near.index;
  kart.offTrack = near.dist > TRACK.halfWidth + 8;
  kart.onSand = !kart.offTrack && trackIsSand(kart.x, kart.y, TRACK);
  let ds = near.s - kart.prevS;
  if (ds > TRACK.length / 2) ds -= TRACK.length;
  if (ds < -TRACK.length / 2) ds += TRACK.length;
  ds = Math.max(-40, Math.min(150, ds));
  kart.prevS = near.s;
  if (!kart.finished) {
    kart.progress += ds;
    if (ds < -4) kart.wrongWayTime += dt;
    else kart.wrongWayTime = Math.max(0, kart.wrongWayTime - dt * 2);
    const lap = Math.floor(kart.progress / TRACK.length) + 1;
    if (lap !== kart.lap) kart.lap = lap;
  }
}

/** Push two overlapping karts apart. Speeds are left alone: a bump must never
 *  bleed a kart to a standstill, or a pack of karts can deadlock each other. */
function resolveKartCollision(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = KART_RADIUS * 2 - 4;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
}

/** AI steering: chase a lookahead point, ease off for sharp bends, drift them. */
function aiDrive(kart, raceTime, playerProgress) {
  const ahead = 260;
  const target = trackPointAt(kart.prevS + ahead, TRACK);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  let diff = want - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Slow for the bend coming up: the sharper the turn ahead, the earlier we lift.
  const turnAhead = trackTurnAhead(kart.prevS, 320, TRACK);
  let gas = 1;
  if (Math.abs(turnAhead) > 0.55) gas = 0.45;
  else if (Math.abs(turnAhead) > 0.32) gas = 0.7;

  // Rubber band: a kart far behind the player gets a little help, one far
  // ahead eases off, so the race stays a race instead of a procession.
  const gap = playerProgress - kart.progress;
  if (gap > 700) gas = Math.min(1, gas + 0.12);
  if (gap < -900) gas = Math.max(0.55, gas - 0.1);

  // Occasional drift through a sharp corner, for the show of it.
  let drift = false;
  if (kart.aiDriftTimer > 0) {
    kart.aiDriftTimer -= 1 / 60;
    drift = true;
  } else if (Math.abs(turnAhead) > 0.6 && kart.speed > 300 && Math.random() < 0.02) {
    kart.aiDriftTimer = 0.7;
    drift = true;
  }
  return { steer, gas, brake: 0, drift };
}
