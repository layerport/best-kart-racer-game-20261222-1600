// race.js — race state: menu, countdown, laps, positions, finish, results.
// One job only: the shape of a race. Movement lives in karts.js.

'use strict';

const RACE_LAPS = 3;
const RACE_COUNTDOWN = 3;

function makeRace(karts) {
  return {
    karts,
    phase: 'menu', // menu | countdown | racing | finished
    countdownT: 0,
    countdownShown: 3,
    time: 0,
    positions: [], // kart indices sorted best-first
    results: [], // { kart, time } in finish order
    winner: null,
    message: '',
  };
}

function raceStart(race) {
  race.phase = 'countdown';
  race.countdownT = RACE_COUNTDOWN + 0.9;
  race.countdownShown = 3;
  race.time = 0;
  race.results = [];
  race.winner = null;
  race.message = '';
  race.karts.forEach((kart, i) => {
    kartPlaceOnGrid(kart, (i / 2) | 0, i % 2);
  });
  raceUpdatePositions(race);
}

function raceRestart(race) {
  raceStart(race);
}

// Rank key: further along wins. Finished karts rank by finish time.
function raceRankKey(race, kart) {
  if (kart.finished) return 1e9 - kart.finishTime;
  return (kart.lap - 1) * 4 + kart.checkpoints + kart.s;
}

function raceUpdatePositions(race) {
  race.positions = race.karts
    .map((kart, i) => i)
    .sort((a, b) => raceRankKey(race, race.karts[b]) - raceRankKey(race, race.karts[a]));
}

function racePositionOf(race, kart) {
  return race.positions.indexOf(kart.index) + 1;
}

function raceUpdate(race, items, particles, dt) {
  if (race.phase === 'countdown') {
    const prev = race.countdownShown;
    race.countdownT -= dt;
    const shown = Math.ceil(race.countdownT - 0.9);
    race.countdownShown = Math.max(0, shown);
    if (prev !== race.countdownShown && race.countdownShown > 0) audioCount(false);
    if (race.countdownT <= 0.9 && prev !== 0) {
      race.countdownShown = 0;
      audioCount(true);
    }
    if (race.countdownT <= 0) {
      race.phase = 'racing';
      race.time = 0;
    }
    return;
  }
  if (race.phase !== 'racing') return;
  race.time += dt;

  // Laps: crossing s=0 after all checkpoints completes a lap.
  for (const kart of race.karts) {
    if (kart.finished) continue;
    const nextCp = TRACK_CHECKPOINTS[kart.checkpoints];
    if (nextCp !== undefined && kart.s >= nextCp && kart.s < nextCp + 0.2) {
      kart.checkpoints++;
    }
    // Wrap detection: s jumped from near 1 back to near 0.
    if (kart._prevS !== undefined && kart._prevS > 0.9 && kart.s < 0.1) {
      if (kart.checkpoints >= TRACK_CHECKPOINTS.length) {
        kart.lap++;
        kart.checkpoints = 0;
        if (kart.lap > RACE_LAPS) {
          kart.finished = true;
          kart.finishTime = race.time;
          race.results.push({ kart, time: race.time });
          if (kart.isPlayer) {
            race.phase = 'finished';
            race.winner = race.results[0].kart;
            if (race.results[0].kart.isPlayer) audioFanfare();
            race.message = racePositionOf(race, kart) === 1
              ? 'You win the Lantern Bay Rally!'
              : 'Race over — ' + race.results[0].kart.name + ' takes it.';
          }
        }
      } else {
        // Crossed the line without the checkpoints: no lap (anti-cut).
        kart.checkpoints = 0;
      }
    }
    kart._prevS = kart.s;
  }
  raceUpdatePositions(race);
}

// A finished race: every kart ranked, player highlighted.
function raceFinalStandings(race) {
  const done = race.results.slice();
  const rest = race.karts.filter((k) => !k.finished)
    .sort((a, b) => raceRankKey(race, b) - raceRankKey(race, a));
  return done.map((r) => r.kart).concat(rest);
}
