// main.js — boots Coral Coast Kart Rally: the canvas, the fixed-timestep loop,
// pause/restart keys, screenshot presets and the hooks the playtest reads.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const RACE_PARAMS = readRaceParams();
const race = makeRace(RACE_PARAMS);
Input.attach(canvas);

let shotReady = false;
let shotFrames = 0;

if (RACE_PARAMS.shot >= 1 && RACE_PARAMS.shot <= 4) {
  applyShotPreset(race, RACE_PARAMS.shot);
}

window.__raceDone = false;
window.__raceState = raceSnapshot(race);

function frameStep(dt) {
  // Pause and restart are checked even while paused.
  if (Input.consumePause() && (race.state === 'racing' || race.state === 'paused')) {
    race.state = race.state === 'paused' ? 'racing' : 'paused';
  }
  if (Input.consumeRestart() && race.state !== 'countdown') {
    restartRace(race);
    if (RACE_PARAMS.shot >= 1 && RACE_PARAMS.shot <= 4) applyShotPreset(race, RACE_PARAMS.shot);
  }
  stepRace(race, dt);
  drawGame(ctx, race, race.time);
  window.__raceState = raceSnapshot(race);
  if (race.state === 'finished') window.__raceDone = true;
  Input.endFrame();
}

// Fixed 1/60s physics steps, so the race plays the same on any display.
// `fast` runs extra steps per frame for the playtest's accelerated race.
let lastNow = performance.now();
function loop(now) {
  const rawDt = Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  if (RACE_PARAMS.shot >= 1 && RACE_PARAMS.shot <= 4) {
    // A staged shot: a few frames to settle particles, then hold the frame.
    frameStep(1 / 60);
    shotFrames++;
    if (shotFrames >= 6) {
      shotReady = true;
      window.__shotReady = true;
      return;
    }
    requestAnimationFrame(loop);
    return;
  }
  const steps = Math.max(1, Math.round(rawDt * 60 * RACE_PARAMS.fast));
  for (let i = 0; i < steps && i < 24; i++) frameStep(1 / 60);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
