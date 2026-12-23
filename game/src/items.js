// items.js — item boxes on the track, and the three items: boost, shell, oil.
// Boxes respawn a few seconds after being taken so the whole field keeps racing.

const ITEM_RESPAWN_TIME = 4;
const ITEM_PICKUP_RADIUS = 48;
const SHELL_SPEED = 920;
const SHELL_LIFE = 1.5;
const SHELL_HIT_RADIUS = 36;
const OIL_LIFE = 12;
const OIL_RADIUS = 30;

const ITEM_KINDS = ['boost', 'shell', 'oil'];
const ITEM_WEIGHTS = [0.4, 0.35, 0.25];
const ITEM_LABELS = { boost: 'BOOST', shell: 'SHELL', oil: 'OIL' };
const ITEM_COLORS = { boost: '#ffd75e', shell: '#7ee787', oil: '#4b3a5a' };

function makeItemBoxes() {
  return TRACK.itemSpots.map((spot) => ({
    x: spot.x,
    y: spot.y,
    s: spot.s,
    active: true,
    respawnTimer: 0,
    bobPhase: Math.random() * Math.PI * 2,
  }));
}

function rollItemKind() {
  const r = Math.random();
  let acc = 0;
  for (let i = 0; i < ITEM_KINDS.length; i++) {
    acc += ITEM_WEIGHTS[i];
    if (r < acc) return ITEM_KINDS[i];
  }
  return 'boost';
}

/**
 * Check every kart against every live box. A kart that already holds an item
 * drives through a box without taking it, so items stay spread around.
 */
function updateItemBoxes(boxes, karts, dt, onPickup) {
  for (const box of boxes) {
    if (!box.active) {
      box.respawnTimer -= dt;
      if (box.respawnTimer <= 0) box.active = true;
      continue;
    }
    box.bobPhase += dt * 3;
    for (const kart of karts) {
      if (kart.finished || kart.item) continue;
      const d = Math.hypot(kart.x - box.x, kart.y - box.y);
      if (d < ITEM_PICKUP_RADIUS) {
        kart.item = rollItemKind();
        box.active = false;
        box.respawnTimer = ITEM_RESPAWN_TIME;
        if (onPickup) onPickup(kart);
        break;
      }
    }
  }
}

/** Fire the kart's held item. Returns an effect object the race owns, or null. */
function useHeldItem(kart) {
  if (!kart.item) return null;
  const kind = kart.item;
  kart.item = null;
  if (kind === 'boost') {
    kart.boostTimer = KART_BOOST_TIME;
    return { type: 'boost', kart };
  }
  if (kind === 'shell') {
    const nose = KART_RADIUS + 18;
    return {
      type: 'shell',
      x: kart.x + Math.cos(kart.angle) * nose,
      y: kart.y + Math.sin(kart.angle) * nose,
      angle: kart.angle,
      speed: SHELL_SPEED,
      life: SHELL_LIFE,
      owner: kart,
    };
  }
  // Oil: dropped just behind the kart, where the chaser will find it.
  const tail = KART_RADIUS + 16;
  return {
    type: 'oil',
    x: kart.x - Math.cos(kart.angle) * tail,
    y: kart.y - Math.sin(kart.angle) * tail,
    life: OIL_LIFE,
    owner: kart,
    grace: 1.0,
  };
}

/** Move shells, age oil slicks, and resolve hits. Mutates the arrays in place. */
function updateProjectiles(shells, oils, karts, dt, onShellHit, onOilHit) {
  for (let i = shells.length - 1; i >= 0; i--) {
    const sh = shells[i];
    sh.life -= dt;
    sh.x += Math.cos(sh.angle) * sh.speed * dt;
    sh.y += Math.sin(sh.angle) * sh.speed * dt;
    let dead = sh.life <= 0 || sh.x < 20 || sh.x > TRACK_WORLD_W - 20 || sh.y < 20 || sh.y > TRACK_WORLD_H - 20;
    if (!dead) {
      for (const kart of karts) {
        if (kart === sh.owner || kart.finished || kart.spinTimer > 0 || kart.spinImmune > 0) continue;
        if (Math.hypot(kart.x - sh.x, kart.y - sh.y) < SHELL_HIT_RADIUS) {
          kart.spinTimer = KART_SPIN_TIME;
          kart.spinImmune = 1.2;
          kart.speed *= 0.3;
          dead = true;
          if (onShellHit) onShellHit(kart, sh);
          break;
        }
      }
    }
    if (dead) shells.splice(i, 1);
  }
  for (let i = oils.length - 1; i >= 0; i--) {
    const oil = oils[i];
    oil.life -= dt;
    if (oil.grace > 0) oil.grace -= dt;
    if (oil.life <= 0) { oils.splice(i, 1); continue; }
    for (const kart of karts) {
      if (kart === oil.owner && oil.grace > 0) continue;
      if (kart.finished || kart.spinTimer > 0 || kart.spinImmune > 0) continue;
      if (Math.hypot(kart.x - oil.x, kart.y - oil.y) < OIL_RADIUS) {
        kart.spinTimer = KART_SPIN_TIME;
        kart.spinImmune = 1.2;
        kart.speed *= 0.35;
        if (onOilHit) onOilHit(kart, oil);
        break;
      }
    }
  }
}
