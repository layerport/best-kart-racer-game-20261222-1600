// main.js — Lantern Bay Kart Rally: game loop, glue, demo shots and autoplay.
// One job only: running the race. Track, karts, items and drawing live elsewhere.

'use strict';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rnd() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const Game = {
  canvas: null,
  ctx: null,
  karts: [],
  items: null,
  particles: null,
  race: null,
  time: 0,
  frozen: false,
  frozenTime: 1.0,
  autoplay: false,
  confettiDone: false,
  smokeTimer: 0,
};

function gameInit() {
  Game.canvas = document.getElementById('game');
  Game.ctx = Game.canvas.getContext('2d');
  inputInstall();
  Game.karts = [0, 1, 2, 3].map((i) => makeKart(i, i === 0));
  Game.items = makeItems();
  Game.particles = makeParticles();
  Game.race = makeRace(Game.karts);
  Game.karts.forEach((kart, i) => kartPlaceOnGrid(kart, (i / 2) | 0, i % 2));
  raceUpdatePositions(Game.race);

  const params = new URLSearchParams(window.location.search);
  Game.autoplay = params.get('autoplay') === '1';
  const shot = params.get('shot');
  if (shot) {
    applyShot(parseInt(shot, 10) || 1);
  } else if (Game.autoplay) {
    raceStart(Game.race);
  }
  window.__game = Game;
  requestAnimationFrame(gameLoop);
}

function playerControl() {
  return {
    steer: (Input.left ? -1 : 0) + (Input.right ? 1 : 0),
    throttle: Input.up,
    brake: Input.down,
    drift: Input.drift,
  };
}

function aiControl(kart, dt) {
  const base = kartAiSteer(kart, dt, Game.time);
  // Rubber-band: an AI kart behind the player gets a nudge, one ahead eases off.
  const player = Game.karts[0];
  const playerRank = raceRankKey(Game.race, player);
  const myRank = raceRankKey(Game.race, kart);
  const baseSkill = 0.86 + kart.index * 0.045;
  kart.aiSkill = baseSkill + (myRank < playerRank ? -0.045 : 0.06);
  return base;
}

function gameUpdate(dt) {
  const race = Game.race;
  inputBeginFrame();

  if (Input.mute) {
    audioSetMuted(!AudioSys.muted);
  }

  if (race.phase === 'menu') {
    if (Input.enter || Input.pointerDown) {
      audioResume();
      audioEngineStart();
      raceStart(race);
    }
    return;
  }
  if (race.phase === 'finished') {
    if (Input.restart || Input.enter) raceRestart(race);
    if (!Game.confettiDone) {
      Game.confettiDone = true;
      const p = race.karts[0];
      Game.particles.spawnConfetti(p.x, p.y - 40);
      Game.particles.spawnConfetti(p.x, p.y + 40);
    }
    Game.particles.update(dt);
    return;
  }

  const wasRacing = race.phase === 'racing';
  raceUpdate(race, Game.items, Game.particles, dt);

  // Karts: player (or AI in autoplay), then the AI field.
  Game.karts.forEach((kart) => {
    if (kart.finished) return;
    let ctrl;
    if (kart.isPlayer && !Game.autoplay) {
      ctrl = playerControl();
      if (Input.useItem) itemsUse(kart, Game.items, onItemUsed);
    } else {
      ctrl = aiControl(kart, dt);
      if (kart.item && kart.itemRoulette <= 0 && Math.random() < dt * 0.5) {
        itemsUse(kart, Game.items, onItemUsed);
      }
    }
    if (kart.itemRoulette > 0) kart.itemRoulette -= dt;
    kartUpdate(kart, ctrl, dt, Game.time);
    // Drift smoke + boost sparks.
    if (kart.drifting && kart.speed > 150) {
      Game.particles.spawnSmoke(
        kart.x - Math.cos(kart.angle) * 22,
        kart.y - Math.sin(kart.angle) * 22
      );
    }
    if (kart.boostTime > 0 && Math.random() < 0.5) {
      Game.particles.spawnSparks(
        kart.x - Math.cos(kart.angle) * 26,
        kart.y - Math.sin(kart.angle) * 26,
        '#ffd94a'
      );
    }
  });

  itemsUpdate(Game.items, Game.karts, dt, Game.time,
    (kart) => { if (kart.isPlayer) audioPickup(); },
    (kart) => { if (kart.isPlayer) audioHit(); });

  Game.particles.update(dt);

  // Engine hum follows the player.
  const player = Game.karts[0];
  audioEngineUpdate(Math.min(1, Math.abs(player.speed) / KART_MAX_SPEED), player.drifting);

  if (wasRacing && race.phase === 'finished' && race.winner) {
    window.__raceResult = {
      playerPos: racePositionOf(race, player),
      playerTime: player.finishTime,
      winner: race.winner.name,
      standings: raceFinalStandings(race).map((k) => ({
        name: k.name,
        time: k.finished ? k.finishTime : null,
        lap: k.lap,
      })),
    };
  }
}

function onItemUsed(kart, kind) {
  if (kind === 'boost' && kart.isPlayer) audioBoost();
  if (kind === 'shell' && kart.isPlayer) audioTone(520, 0.12, 'square', 0.1, 780);
}

let lastT = 0;
let acc = 0;
function gameLoop(t) {
  requestAnimationFrame(gameLoop);
  const now = t / 1000;
  if (!lastT) lastT = now;
  let dt = Math.min(0.1, now - lastT);
  lastT = now;
  if (Game.frozen) {
    renderScene(Game.ctx, Game.race, Game.items, Game.particles, renderCamera(Game.karts[0]), Game.frozenTime);
    return;
  }
  Game.time += dt;
  acc += dt;
  const step = 1 / 60;
  let guard = 0;
  while (acc >= step && guard < 5) {
    gameUpdate(step);
    acc -= step;
    guard++;
  }
  renderScene(Game.ctx, Game.race, Game.items, Game.particles, renderCamera(Game.karts[0]), Game.time);
}

// Deterministic demo scenes for screenshots (?shot=1..4). The race is frozen
// so the frame is identical on every load.
function applyShot(n) {
  const race = Game.race;
  const karts = Game.karts;
  Game.frozen = true;
  Game.frozenTime = 1.0;
  const place = (kart, s, lap, checkpoints, speed, item) => {
    const p = trackPointAt(s);
    kart.x = p.x;
    kart.y = p.y;
    kart.angle = p.angle;
    kart.speed = speed || 0;
    kart.trackIndex = p.index;
    kart.s = s;
    kart.lap = lap || 1;
    kart.checkpoints = checkpoints || 0;
    kart.item = item || null;
    kart.itemRoulette = 0;
    kart.boostTime = 0;
    kart.spinTime = 0;
    kart.drifting = false;
    kart.finished = false;
    kart._prevS = s;
  };
  if (n === 1) {
    // Cover: the grid at the countdown.
    race.phase = 'countdown';
    race.countdownT = 3.6;
    race.countdownShown = 3;
    race.time = 0;
    karts.forEach((kart, i) => kartPlaceOnGrid(kart, (i / 2) | 0, i % 2));
  } else if (n === 2) {
    // Lap 2, mid-pack, item in hand, boxes ahead.
    race.phase = 'racing';
    race.time = 58.4;
    place(karts[0], 0.44, 2, 1, 410, 'shell');
    place(karts[1], 0.475, 2, 1, 430, null);
    place(karts[2], 0.41, 2, 1, 395, null);
    place(karts[3], 0.37, 2, 1, 380, null);
    itemsDemoPlace(Game.items, karts);
  } else if (n === 3) {
    // Hairpin drift with a full charge.
    race.phase = 'racing';
    race.time = 96.2;
    place(karts[0], 0.60, 2, 2, 360, 'boost');
    karts[0].drifting = true;
    karts[0].driftDir = 1;
    karts[0].driftCharge = 0.85;
    karts[0].angle = trackPointAt(0.60).angle + 0.35;
    place(karts[1], 0.615, 2, 2, 350, null);
    place(karts[2], 0.58, 2, 2, 340, null);
    place(karts[3], 0.55, 2, 2, 330, null);
    for (let i = 0; i < 14; i++) {
      Game.particles.spawnSmoke(
        karts[0].x - Math.cos(karts[0].angle) * (20 + i * 7) + (Math.random() - 0.5) * 20,
        karts[0].y - Math.sin(karts[0].angle) * (20 + i * 7) + (Math.random() - 0.5) * 20
      );
    }
    Game.particles.spawnSparks(karts[0].x, karts[0].y, '#ffd94a');
  } else {
    // Finish: player takes the win, confetti over the line.
    race.phase = 'finished';
    race.time = 172.8;
    const start = trackPointAt(0.005);
    karts[0].x = start.x;
    karts[0].y = start.y;
    karts[0].angle = start.angle;
    karts[0].speed = 420;
    karts[0].trackIndex = start.index;
    karts[0].s = 0.005;
    karts[0].lap = 4;
    karts[0].finished = true;
    karts[0].finishTime = 172.8;
    place(karts[1], 0.97, 3, 2, 300, null);
    place(karts[2], 0.94, 3, 2, 290, null);
    place(karts[3], 0.91, 3, 2, 280, null);
    // Only the player has crossed the line so far; the other three are
    // still on lap 3, so raceFinalStandings lists each kart exactly once.
    race.results = [
      { kart: karts[0], time: 172.8 },
    ];
    race.winner = karts[0];
    race.message = 'You win the Lantern Bay Rally!';
    raceUpdatePositions(race);
    Game.particles.spawnConfetti(karts[0].x, karts[0].y - 60);
    Game.particles.spawnConfetti(karts[0].x + 60, karts[0].y + 30);
  }
  raceUpdatePositions(race);
}

document.addEventListener('DOMContentLoaded', gameInit);
