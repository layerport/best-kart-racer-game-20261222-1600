// items.js — item boxes, the roulette, shells, oil slicks and boosts.
// One job only: pickups and what they do. Karts and laps live elsewhere.

'use strict';

const ITEM_TYPES = ['boost', 'shell', 'oil'];
const ITEM_RESPAWN_TIME = 4;
const SHELL_SPEED = 920;
const SHELL_LIFE = 3;
const OIL_LIFE = 4;

function makeItems() {
  const boxes = TRACK_ITEM_SPOTS.map((s, i) => {
    const p = trackPointAt(s);
    const side = (i % 2 === 0 ? -38 : 38);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    return {
      s,
      x: p.x + nx * side,
      y: p.y + ny * side,
      active: true,
      respawn: 0,
      bob: Math.random() * Math.PI * 2,
    };
  });
  return { boxes, shells: [], oils: [] };
}

function itemsUpdate(items, karts, dt, time, onPickup, onSpin) {
  // Boxes: respawn timer, pickup check.
  for (const box of items.boxes) {
    box.bob += dt * 3;
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of karts) {
      if (kart.finished || kart.item) continue;
      const d = Math.hypot(kart.x - box.x, kart.y - box.y);
      if (d < 52) {
        box.active = false;
        box.respawn = ITEM_RESPAWN_TIME;
        kart.item = ITEM_TYPES[(Math.random() * ITEM_TYPES.length) | 0];
        kart.itemRoulette = 0.55;
        if (onPickup) onPickup(kart);
        break;
      }
    }
  }
  // Shells fly straight and spin the first kart they touch (not their owner).
  for (let i = items.shells.length - 1; i >= 0; i--) {
    const sh = items.shells[i];
    sh.life -= dt;
    sh.x += Math.cos(sh.angle) * SHELL_SPEED * dt;
    sh.y += Math.sin(sh.angle) * SHELL_SPEED * dt;
    let dead = sh.life <= 0;
    if (!dead) {
      for (const kart of karts) {
        if (kart === sh.owner || kart.finished || kart.spinTime > 0) continue;
        if (Math.hypot(kart.x - sh.x, kart.y - sh.y) < 44) {
          kartSpin(kart);
          if (onSpin) onSpin(kart);
          dead = true;
          break;
        }
      }
    }
    if (dead) items.shells.splice(i, 1);
  }
  // Oils linger, then fade; a kart touching one spins (once per slick).
  for (let i = items.oils.length - 1; i >= 0; i--) {
    const oil = items.oils[i];
    oil.life -= dt;
    if (oil.life <= 0) { items.oils.splice(i, 1); continue; }
    for (const kart of karts) {
      if (kart.finished || kart.spinTime > 0 || oil.hit.has(kart)) continue;
      if (Math.hypot(kart.x - oil.x, kart.y - oil.y) < 46) {
        oil.hit.add(kart);
        kartSpin(kart);
        if (onSpin) onSpin(kart);
      }
    }
  }
}

function itemsUse(kart, items, onUse) {
  if (!kart.item || kart.itemRoulette > 0) return false;
  const kind = kart.item;
  kart.item = null;
  if (kind === 'boost') {
    kartBoost(kart, 1.5);
  } else if (kind === 'shell') {
    items.shells.push({
      x: kart.x + Math.cos(kart.angle) * 34,
      y: kart.y + Math.sin(kart.angle) * 34,
      angle: kart.angle,
      life: SHELL_LIFE,
      owner: kart,
    });
  } else if (kind === 'oil') {
    items.oils.push({
      x: kart.x - Math.cos(kart.angle) * 40,
      y: kart.y - Math.sin(kart.angle) * 40,
      life: OIL_LIFE,
      hit: new Set([kart]),
    });
  }
  if (onUse) onUse(kart, kind);
  return true;
}

// Deterministic demo placement for screenshots: put boxes where the camera
// can see them and hand the player an item to show in the HUD.
function itemsDemoPlace(items, karts) {
  for (const box of items.boxes) box.active = true;
  if (karts[0]) { karts[0].item = 'boost'; karts[0].itemRoulette = 0; }
}
