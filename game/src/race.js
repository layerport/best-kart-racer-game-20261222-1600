// race.js — the race itself: countdown, laps, positions, items, finish order,
// screenshot presets and the autoplay mode the playtest uses.

function readRaceParams() {
  const q = new URLSearchParams(window.location.search);
  return {
    shot: q.get('shot') ? parseInt(q.get('shot'), 10) : 0,
    autoplay: q.get('autoplay') === '1',
    laps: q.get('laps') ? Math.max(1, parseInt(q.get('laps'), 10)) : 3,
    fast: q.get('fast') ? Math.max(1, parseInt(q.get('fast'), 10)) : 1,
  };
}

function makeRace(params) {
  const race = {
    params,
    totalLaps: params.laps,
    state: 'countdown', // countdown | racing | paused | finished
    countdownT: 3.2,
    countdownBeeped: 4,
    raceTime: 0,
    karts: KART_ROSTER.map((_, i) => makeKart(i, i)),
    boxes: makeItemBoxes(),
    shells: [],
    oils: [],
    particles: makeParticles(),
    finalLapShown: false,
    finalLapTimer: 0,
    finishTimer: 0,
    resultsShown: false,
    time: 0,
  };
  race.karts[0].lapStartTime = 0;
  return race;
}

/** Rank karts by finish time, then by lap, then by progress. Sets kart.place. */
function updatePlaces(race) {
  const order = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (a.lap !== b.lap) return b.lap - a.lap;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.place = i + 1; });
}

/** A kart crossed a lap line: record its lap time and best lap. */
function noteLapCrossing(race, kart, prevLap) {
  if (prevLap < 1) return;
  const lapTime = race.raceTime - kart.lapStartTime;
  if (lapTime > 2) {
    kart.bestLap = kart.bestLap === 0 ? lapTime : Math.min(kart.bestLap, lapTime);
  }
  kart.lapStartTime = race.raceTime;
  if (kart.isPlayer && kart.lap === race.totalLaps && !race.finalLapShown) {
    race.finalLapShown = true;
    race.finalLapTimer = 2.5;
  }
}

function finishKart(race, kart) {
  kart.finished = true;
  kart.finishTime = race.raceTime;
  kart.speed = 0;
  if (kart.isPlayer) {
    AudioEngine.fanfare();
    spawnConfetti(race.particles, kart.x, kart.y);
  }
}

/** One fixed 1/60s step of the whole race. */
function stepRace(race, dt) {
  race.time += dt;
  if (race.state === 'countdown') {
    const prev = Math.ceil(race.countdownT);
    race.countdownT -= dt;
    const now = Math.ceil(race.countdownT);
    if (now !== prev && race.countdownT > 0) {
      AudioEngine.countdownBeep(false);
      race.countdownBeeped = now;
    }
    if (race.countdownT <= 0) {
      race.state = 'racing';
      race.raceTime = 0;
      for (const kart of race.karts) kart.lapStartTime = 0;
      AudioEngine.countdownBeep(true);
    }
    return;
  }
  if (race.state === 'paused' || race.state === 'finished') {
    updateParticles(race.particles, dt);
    if (race.state === 'finished') race.finishTimer += dt;
    return;
  }

  // Racing.
  race.raceTime += dt;
  if (race.finalLapTimer > 0) race.finalLapTimer -= dt;
  const player = race.karts[0];

  for (const kart of race.karts) {
    const prevLap = kart.lap;
    let drive;
    if (kart.isPlayer && !race.params.autoplay) {
      drive = Input.drive();
    } else {
      drive = aiDrive(kart, race.raceTime, player.progress);
    }
    stepKart(kart, drive, dt);
    if (kart.lap !== prevLap) noteLapCrossing(race, kart, prevLap);
    if (!kart.finished && kart.progress >= race.totalLaps * TRACK.length) {
      finishKart(race, kart);
    }
    // AI uses its item when it has one and the moment looks right: a shell
    // wants a rival ahead, oil wants a chaser behind, boost goes any time.
    // Waiting for the right moment keeps the track from drowning in items.
    if (!kart.isPlayer && kart.item) {
      kart.aiUseTimer -= dt;
      if (kart.aiUseTimer <= 0) {
        kart.aiUseTimer = 5 + Math.random() * 4;
        let useIt = kart.item === 'boost';
        if (kart.item === 'shell') {
          useIt = race.karts.some((other) => other !== kart && !other.finished &&
            other.progress > kart.progress && other.progress - kart.progress < 600);
        } else if (kart.item === 'oil') {
          useIt = race.karts.some((other) => other !== kart && !other.finished &&
            other.progress < kart.progress && kart.progress - other.progress < 450);
        }
        if (useIt) {
          const fx = useHeldItem(kart);
          if (fx) applyItemEffect(race, fx, kart);
        }
      }
    }
    // Drift smoke and boost flames.
    if (kart.drifting && kart.speed > 200) {
      kart.smokeTimer -= dt;
      if (kart.smokeTimer <= 0) {
        kart.smokeTimer = 0.05;
        spawnDriftSmoke(race.particles, kart.x, kart.y, kart.angle);
      }
    }
    if (kart.boostTimer > 0) {
      spawnBoostFlame(race.particles, kart.x, kart.y, kart.angle);
    }
    if (kart.offTrack && kart.speed > 120) {
      kart.smokeTimer -= dt;
      if (kart.smokeTimer <= 0) {
        kart.smokeTimer = 0.09;
        spawnDust(race.particles, kart.x, kart.y);
      }
    }
  }

  // Kart-vs-kart bumps.
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      resolveKartCollision(race.karts[i], race.karts[j]);
    }
  }

  updateItemBoxes(race.boxes, race.karts, dt, (kart) => {
    if (kart.isPlayer) AudioEngine.pickup();
  });
  updateProjectiles(race.shells, race.oils, race.karts, dt,
    (kart) => { spawnHitStars(race.particles, kart.x, kart.y); AudioEngine.hit(); },
    (kart) => { spawnHitStars(race.particles, kart.x, kart.y); AudioEngine.spin(); });
  updateParticles(race.particles, dt);
  updatePlaces(race);

  // The player used an item this frame.
  if (!player.finished && Input.consumeUse() && player.item) {
    const fx = useHeldItem(player);
    if (fx) applyItemEffect(race, fx, player);
  }

  // Engine sound and music follow the player.
  AudioEngine.setEngine(Math.min(1, Math.abs(player.speed) / KART_MAX_SPEED), player.drifting, true);
  AudioEngine.musicStepTick(dt, true);

  // Everybody home: the race is over once the player finishes and the rest
  // have either finished or had a few seconds to catch up.
  if (player.finished) {
    race.finishTimer += dt;
    const allDone = race.karts.every((k) => k.finished);
    if (allDone || race.finishTimer > 6) {
      race.state = 'finished';
      race.resultsShown = true;
    }
  }
}

/** Apply a fired item to the race: boost is instant, shell/oil become objects. */
function applyItemEffect(race, fx, kart) {
  if (fx.type === 'boost') {
    AudioEngine.boost();
  } else if (fx.type === 'shell') {
    if (race.shells.length < 5) race.shells.push(fx);
    AudioEngine.shellFire();
  } else if (fx.type === 'oil') {
    if (race.oils.length >= 6) race.oils.shift();
    race.oils.push(fx);
    AudioEngine.pickup();
  }
}

/** Restart the race from the grid with a fresh countdown. */
function restartRace(race) {
  const params = race.params;
  const fresh = makeRace(params);
  race.state = fresh.state;
  race.countdownT = fresh.countdownT;
  race.countdownBeeped = fresh.countdownBeeped;
  race.raceTime = 0;
  race.karts = fresh.karts;
  race.boxes = fresh.boxes;
  race.shells = [];
  race.oils = [];
  race.particles = makeParticles();
  race.finalLapShown = false;
  race.finalLapTimer = 0;
  race.finishTimer = 0;
  race.resultsShown = false;
  race.time = 0;
}

/**
 * Screenshot presets (?shot=1..4). Each one stages a readable moment of a
 * complete kart racer game: the grid, mid-race with items, a drift with a
 * shell in hand, and the finish with the results table.
 */
function applyShotPreset(race, shot) {
  const L = TRACK.length;
  if (shot === 1) {
    // The grid at the green light: four karts, lap counter, timer, minimap.
    race.state = 'racing';
    race.countdownT = 0;
    race.raceTime = 0.4;
    race.karts.forEach((kart, i) => {
      // The player starts on pole: front-most grid slot, and the progress
      // stagger matches the grid order so the live places read 1st–4th.
      const slot = 3 - i;
      const p = trackPointAt(TRACK.length - 110 + slot * 26, TRACK);
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      const side = i % 2 === 0 ? -42 : 42;
      kart.x = p.x + nx * side;
      kart.y = p.y + ny * side;
      kart.angle = p.angle;
      kart.speed = 60;
      kart.progress = slot * 10;
      kart.prevS = TRACK.length - 110 + slot * 26;
      kart.nearestIndex = 0;
      kart.lap = 1;
    });
    updatePlaces(race);
  } else if (shot === 2) {
    // Mid-race, lap 2: the player sits 2nd, an item box dead ahead, the
    // leader just in sight, minimap and speed bar alive.
    race.state = 'racing';
    race.raceTime = 34.6;
    placeKartAtProgress(race.karts[1], 1.32 * L, 20);   // Milo leads
    placeKartAtProgress(race.karts[0], 1.28 * L, -30);  // player 2nd
    placeKartAtProgress(race.karts[2], 1.21 * L, 35);
    placeKartAtProgress(race.karts[3], 1.12 * L, -15);
    race.karts[0].speed = 470;
    race.karts[1].speed = 480;
    race.karts[2].speed = 440;
    race.karts[3].speed = 420;
    race.karts[0].lap = 2;
    race.karts[1].lap = 2;
    race.karts[2].lap = 2;
    race.karts[3].lap = 2;
    race.karts[0].lapStartTime = 12.4;
    updatePlaces(race);
  } else if (shot === 3) {
    // A drift through the north hairpin: charge ring nearly full, flames out,
    // a shell in hand and smoke behind.
    race.state = 'racing';
    race.raceTime = 52.3;
    placeKartAtProgress(race.karts[0], 1.62 * L, -25);
    race.karts[0].speed = 460;
    race.karts[0].drifting = true;
    race.karts[0].driftCharge = 0.92;
    race.karts[0].driftDir = 1;
    race.karts[0].item = 'shell';
    race.karts[0].lap = 2;
    race.karts[0].lapStartTime = 22.1;
    placeKartAtProgress(race.karts[1], 1.66 * L, 30);
    race.karts[1].speed = 470;
    race.karts[1].lap = 2;
    placeKartAtProgress(race.karts[2], 1.55 * L, -40);
    race.karts[2].speed = 430;
    race.karts[2].lap = 2;
    placeKartAtProgress(race.karts[3], 1.48 * L, 10);
    race.karts[3].speed = 410;
    race.karts[3].lap = 2;
    for (let i = 0; i < 14; i++) {
      spawnDriftSmoke(race.particles, race.karts[0].x - i * 9, race.karts[0].y + (i % 3) * 8 - 8, race.karts[0].angle);
    }
    race.karts[0].boostTimer = 0.4;
    updatePlaces(race);
  } else if (shot === 4) {
    // The finish: the player won, the results table is up, confetti falling.
    race.state = 'finished';
    race.resultsShown = true;
    race.raceTime = 118.42;
    race.karts[0].place = 1;
    race.karts[0].finishTime = 118.42;
    race.karts[0].finished = true;
    race.karts[0].bestLap = 36.18;
    race.karts[1].place = 2;
    race.karts[1].finishTime = 121.05;
    race.karts[1].finished = true;
    race.karts[2].place = 3;
    race.karts[2].finishTime = 124.77;
    race.karts[2].finished = true;
    race.karts[3].place = 4;
    race.karts[3].finishTime = 129.31;
    race.karts[3].finished = true;
    race.karts.forEach((kart, i) => {
      placeKartAtProgress(kart, 3 * L - 40 - i * 60, (i % 2 === 0 ? -35 : 35));
      kart.speed = 0;
      kart.lap = 3;
    });
    spawnConfetti(race.particles, 640, 200);
    spawnConfetti(race.particles, 640, 200);
  }
}

/** What the playtest reads: a small JSON snapshot of the race. */
function raceSnapshot(race) {
  const player = race.karts[0];
  return {
    state: race.state,
    lap: player.lap,
    totalLaps: race.totalLaps,
    place: player.place,
    raceTime: Math.round(race.raceTime * 100) / 100,
    finishedCount: race.karts.filter((k) => k.finished).length,
    playerProgress: Math.round(player.progress),
    playerFinished: player.finished,
  };
}
