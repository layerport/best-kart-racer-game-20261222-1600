// karts.js — kart physics, drift and the AI drivers.
// One job only: how a kart moves. Laps, items and drawing live elsewhere.

'use strict';

const KART_ACCEL = 430;
const KART_MAX_SPEED = 520;
const KART_BOOST_SPEED = 790;
const KART_REVERSE_MAX = 190;
const KART_BRAKE = 640;
const KART_DRAG = 0.55; // per-second drag when coasting
const KART_TURN_RATE = 2.7; // rad/s at full speed
const KART_DRIFT_TURN = 1.75; // steering multiplier while drifting
const KART_SPIN_TIME = 0.9;

const KART_COLORS = ['#e23b3b', '#f5a623', '#2e86ff', '#27ae60'];
const KART_NAMES = ['Ruby', 'Amber', 'Azure', 'Jade'];

function makeKart(index, isPlayer) {
  return {
    index,
    isPlayer: !!isPlayer,
    name: KART_NAMES[index % KART_NAMES.length],
    color: KART_COLORS[index % KART_COLORS.length],
    x: 0, y: 0, angle: 0,
    speed: 0,
    steer: 0, // -1..1, smoothed
    drifting: false,
    driftCharge: 0, // 0..1, full charge grants a mini-boost on release
    driftDir: 0,
    boostTime: 0, // remaining boost seconds
    spinTime: 0, // remaining spin seconds (hit)
    spinAngle: 0,
    trackIndex: 0, // nearest centerline sample
    s: 0, // arc fraction 0..1
    lap: 1,
    checkpoints: 0, // checkpoints passed this lap, in order
    finished: false,
    finishTime: 0,
    item: null, // 'boost' | 'shell' | 'oil' | null
    itemRoulette: 0, // seconds left of the roulette animation
    offRoad: false,
    // AI tuning
    aiSkill: 0.86 + index * 0.045, // slower karts are a touch slower
    aiWobble: Math.random() * Math.PI * 2,
  };
}

function kartPlaceOnGrid(kart, row, col) {
  const slot = trackGridSlot(row, col);
  kart.x = slot.x;
  kart.y = slot.y;
  kart.angle = slot.angle;
  kart.speed = 0;
  kart.trackIndex = 0;
  kart.s = 0;
  kart.lap = 1;
  kart.checkpoints = 0;
  kart.finished = false;
  kart.finishTime = 0;
  kart.item = null;
  kart.boostTime = 0;
  kart.spinTime = 0;
  kart.driftCharge = 0;
  kart.drifting = false;
}

// Steering target for an AI kart: aim at a point ahead on the centerline.
function kartAiSteer(kart, dt, time) {
  const ahead = trackPointAt(kart.s + 0.028 + 0.012 * Math.sin(time * 0.7 + kart.aiWobble));
  const want = Math.atan2(ahead.y - kart.y, ahead.x - kart.x);
  let diff = want - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  // AI eases off the throttle in tight corners.
  const corner = Math.abs(diff) > 0.9;
  return { steer, throttle: corner ? 0.45 : 1, brake: false, drift: false };
}

function kartUpdate(kart, ctrl, dt, time) {
  // Spinning: no control, kart rotates and bleeds speed.
  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.spinAngle += dt * 14;
    kart.speed *= (1 - 3.0 * dt);
    kart.x += Math.cos(kart.angle) * kart.speed * dt;
    kart.y += Math.sin(kart.angle) * kart.speed * dt;
    kartUpdateTrack(kart);
    return;
  }

  const topSpeed = (kart.boostTime > 0 ? KART_BOOST_SPEED : KART_MAX_SPEED) * (kart.offRoad ? 0.55 : 1);
  if (ctrl.throttle) {
    kart.speed += KART_ACCEL * dt * (kart.isPlayer ? 1 : kart.aiSkill);
  } else if (ctrl.brake) {
    if (kart.speed > 30) kart.speed -= KART_BRAKE * dt;
    else kart.speed = Math.max(-KART_REVERSE_MAX, kart.speed - KART_ACCEL * 0.5 * dt);
  } else {
    // Coast: gentle drag, plus stronger drag off-road.
    kart.speed -= kart.speed * KART_DRAG * dt * (kart.offRoad ? 2.2 : 1);
    if (Math.abs(kart.speed) < 4) kart.speed = 0;
  }
  if (kart.speed > topSpeed) kart.speed = Math.max(topSpeed, kart.speed - 900 * dt);
  if (kart.speed < -KART_REVERSE_MAX) kart.speed = -KART_REVERSE_MAX;

  // Steering: sharper at speed, useless at a standstill; drift sharpens it.
  const speedRatio = Math.min(1, Math.abs(kart.speed) / KART_MAX_SPEED);
  const grip = 0.25 + 0.75 * speedRatio;
  const targetSteer = ctrl.steer * (kart.drifting ? KART_DRIFT_TURN : 1);
  kart.steer += (targetSteer - kart.steer) * Math.min(1, dt * 10);
  const dir = kart.speed >= 0 ? 1 : -1;
  kart.angle += kart.steer * KART_TURN_RATE * grip * dir * dt;

  // Drift: hold drift + steer while moving; charge builds, release boosts.
  const wantDrift = !!ctrl.drift && Math.abs(kart.steer) > 0.35 && kart.speed > 200;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = kart.steer >= 0 ? 1 : -1;
    kart.driftCharge = 0;
  }
  if (kart.drifting) {
    if (wantDrift) {
      kart.driftCharge = Math.min(1, kart.driftCharge + dt * 0.55);
      // Drift slides the kart sideways a touch: lateral slip.
      const slip = kart.driftDir * 46 * dt;
      kart.x += Math.cos(kart.angle + Math.PI / 2) * slip;
      kart.y += Math.sin(kart.angle + Math.PI / 2) * slip;
    } else {
      kart.drifting = false;
      if (kart.driftCharge > 0.65) {
        kart.boostTime = Math.max(kart.boostTime, 0.8);
        kart.driftCharge = 0;
      }
    }
  }
  if (kart.boostTime > 0) kart.boostTime -= dt;

  kart.x += Math.cos(kart.angle) * kart.speed * dt;
  kart.y += Math.sin(kart.angle) * kart.speed * dt;
  kartUpdateTrack(kart);
}

function kartUpdateTrack(kart) {
  const near = trackNearest(kart.x, kart.y, kart.trackIndex);
  kart.trackIndex = near.index;
  kart.s = near.s;
  kart.offRoad = near.dist > TRACK_ROAD_HALF_WIDTH;
}

function kartSpin(kart) {
  if (kart.spinTime > 0 || kart.finished) return;
  kart.spinTime = KART_SPIN_TIME;
  kart.spinAngle = 0;
  kart.drifting = false;
  kart.boostTime = 0;
}

function kartBoost(kart, seconds) {
  kart.boostTime = Math.max(kart.boostTime, seconds);
}
