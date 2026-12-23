// render.js — everything the player sees: track, karts, items, HUD, minimap.
// One job only: drawing. No physics, no race logic lives here.

'use strict';

const VIEW_W = 1280;
const VIEW_H = 720;

// Decorations, fixed at load with a seeded shuffle so every run looks the same.
const RenderDecor = (function buildDecor() {
  let seed = 20261223;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const lanterns = [];
  for (let s = 0.03; s < 1; s += 0.045) {
    const p = trackPointAt(s);
    const side = (Math.round(s * 100) % 2 === 0 ? 1 : -1);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    lanterns.push({ x: p.x + nx * (TRACK_ROAD_HALF_WIDTH + 26) * side, y: p.y + ny * (TRACK_ROAD_HALF_WIDTH + 26) * side });
  }
  const trees = [];
  for (let i = 0; i < 90; i++) {
    const x = 60 + rnd() * (TRACK_WORLD_W - 120);
    const y = 60 + rnd() * (TRACK_WORLD_H - 120);
    if (trackNearest(x, y, 0).dist > TRACK_ROAD_HALF_WIDTH + 90) trees.push({ x, y, r: 12 + rnd() * 16 });
  }
  return { lanterns, trees };
})();

function renderCamera(player) {
  const x = Math.max(VIEW_W / 2, Math.min(TRACK_WORLD_W - VIEW_W / 2, player.x));
  const y = Math.max(VIEW_H / 2, Math.min(TRACK_WORLD_H - VIEW_H / 2, player.y));
  return { x, y };
}

function renderTrack(ctx, cam, time) {
  // Grass.
  ctx.fillStyle = '#173d24';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Trees (only those near the view, cheap cull).
  for (const t of RenderDecor.trees) {
    const sx = t.x - cam.x + VIEW_W / 2;
    const sy = t.y - cam.y + VIEW_H / 2;
    if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
    ctx.fillStyle = '#1f5c33';
    ctx.beginPath();
    ctx.arc(sx, sy, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a7a45';
    ctx.beginPath();
    ctx.arc(sx - t.r * 0.25, sy - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  const toScreen = (x, y) => [x - cam.x + VIEW_W / 2, y - cam.y + VIEW_H / 2];
  // Road: white edge, then asphalt, then dashed centre line.
  const trace = (width, style, dash) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (dash) ctx.setLineDash(dash); else ctx.setLineDash([]);
    ctx.beginPath();
    for (let i = 0; i <= TRACK_SAMPLE_COUNT; i++) {
      const p = TRACK_SAMPLES[i % TRACK_SAMPLE_COUNT];
      const s = toScreen(p[0], p[1]);
      if (i === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1]);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
  };
  trace(TRACK_ROAD_HALF_WIDTH * 2 + 10, '#e8e4d8', null);
  trace(TRACK_ROAD_HALF_WIDTH * 2, '#3a3f4a', null);
  trace(4, 'rgba(255,255,255,0.45)', [34, 44]);
  // Start/finish checker line at s = 0.
  const start = trackPointAt(0);
  const nx = Math.cos(start.angle + Math.PI / 2);
  const ny = Math.sin(start.angle + Math.PI / 2);
  for (let i = -6; i < 6; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#f5f5f5' : '#222222';
      const cx = start.x + nx * i * 16 - Math.cos(start.angle) * j * 16;
      const cy = start.y + ny * i * 16 - Math.sin(start.angle) * j * 16;
      const s = toScreen(cx, cy);
      ctx.save();
      ctx.translate(s[0], s[1]);
      ctx.rotate(start.angle);
      ctx.fillRect(-8, -8, 16, 16);
      ctx.restore();
    }
  }
  // Lanterns glowing along the road edge.
  for (const l of RenderDecor.lanterns) {
    const s = toScreen(l.x, l.y);
    if (s[0] < -30 || s[0] > VIEW_W + 30 || s[1] < -30 || s[1] > VIEW_H + 30) continue;
    const glow = 0.55 + 0.35 * Math.sin(time * 2.4 + l.x * 0.01);
    ctx.fillStyle = 'rgba(255, 190, 80, ' + glow.toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(s[0], s[1], 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(s[0], s[1], 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderKart(ctx, cam, kart, time) {
  const sx = kart.x - cam.x + VIEW_W / 2;
  const sy = kart.y - cam.y + VIEW_H / 2;
  if (sx < -80 || sx > VIEW_W + 80 || sy < -80 || sy > VIEW_H + 80) return;
  ctx.save();
  ctx.translate(sx, sy);
  const angle = kart.spinTime > 0 ? kart.angle + kart.spinAngle : kart.angle;
  ctx.rotate(angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 26, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#16181d';
  ctx.fillRect(-20, -19, 12, 8);
  ctx.fillRect(8, -19, 12, 8);
  ctx.fillRect(-20, 11, 12, 8);
  ctx.fillRect(8, 11, 12, 8);
  // Body.
  ctx.fillStyle = kart.color;
  roundRect(ctx, -24, -14, 48, 28, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRect(ctx, -24, -14, 48, 10, 8);
  ctx.fill();
  // Nose stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(14, -4, 8, 8);
  // Driver helmet.
  ctx.fillStyle = '#f2f2f2';
  ctx.beginPath();
  ctx.arc(-2, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.arc(-2, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Number on the rear wing.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.index + 1), -19, 0);
  ctx.restore();
  // Drift charge ring.
  if (kart.drifting && kart.driftCharge > 0.15) {
    ctx.strokeStyle = kart.driftCharge > 0.65 ? '#ffcf3d' : 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * kart.driftCharge);
    ctx.stroke();
  }
  // Player marker.
  if (kart.isPlayer) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', sx, sy - 34);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function renderItems(ctx, cam, items, time) {
  const toScreen = (x, y) => [x - cam.x + VIEW_W / 2, y - cam.y + VIEW_H / 2];
  for (const box of items.boxes) {
    if (!box.active) continue;
    const s = toScreen(box.x, box.y + Math.sin(box.bob) * 4);
    ctx.save();
    ctx.translate(s[0], s[1]);
    ctx.rotate(Math.sin(box.bob * 0.7) * 0.12);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-15, -15, 30, 30);
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(-15, -15, 30, 6);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }
  for (const oil of items.oils) {
    const s = toScreen(oil.x, oil.y);
    ctx.fillStyle = 'rgba(12, 10, 20, 0.85)';
    ctx.beginPath();
    ctx.ellipse(s[0], s[1], 26, 17, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 90, 220, 0.5)';
    ctx.beginPath();
    ctx.ellipse(s[0] - 5, s[1] - 3, 10, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const sh of items.shells) {
    const s = toScreen(sh.x, sh.y);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(s[0], s[1], 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s[0], s[1], 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderParticles(ctx, cam, particles) {
  for (const p of particles.list) {
    const sx = p.x - cam.x + VIEW_W / 2;
    const sy = p.y - cam.y + VIEW_H / 2;
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'smoke') {
      ctx.fillStyle = 'rgba(220,220,220,' + (a * 0.5).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = a;
      ctx.fillRect(sx - p.size / 2, sy - p.size / 2, p.size, p.size);
      ctx.globalAlpha = 1;
    } else {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(p.spin * (p.maxLife - p.life));
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }
}

function renderMinimap(ctx, race) {
  const mw = 210;
  const mh = 146;
  const mx = VIEW_W - mw - 16;
  const my = 16;
  ctx.fillStyle = 'rgba(8, 20, 14, 0.72)';
  roundRect(ctx, mx, my, mw, mh, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const kx = mw / TRACK_WORLD_W;
  const ky = mh / TRACK_WORLD_H;
  ctx.strokeStyle = '#9aa3b2';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= TRACK_SAMPLE_COUNT; i += 4) {
    const p = TRACK_SAMPLES[i % TRACK_SAMPLE_COUNT];
    const px = mx + p[0] * kx;
    const py = my + p[1] * ky;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(mx + kart.x * kx, my + kart.y * ky, kart.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (kart.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function renderHud(ctx, race, player, time) {
  ctx.textBaseline = 'alphabetic';
  // Lap + position, top-left.
  ctx.fillStyle = 'rgba(8, 20, 14, 0.72)';
  roundRect(ctx, 16, 16, 210, 86, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP ' + Math.min(player.lap, RACE_LAPS) + '/' + RACE_LAPS, 30, 52);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(ordinal(racePositionOf(race, player)) + ' / ' + race.karts.length, 30, 88);
  // Timer.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(formatTime(race.time), VIEW_W / 2, 44);
  // Item slot, bottom-left.
  ctx.fillStyle = 'rgba(8, 20, 14, 0.72)';
  roundRect(ctx, 16, VIEW_H - 84, 76, 68, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (player.item) {
    ctx.fillStyle = itemColor(player.item);
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(itemLabel(player.item), 54, VIEW_H - 44);
    if (player.itemRoulette > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = '12px sans-serif';
      ctx.fillText('...', 54, VIEW_H - 26);
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('no item', 54, VIEW_H - 44);
  }
  // Speed bar, bottom-centre.
  const ratio = Math.min(1, Math.abs(player.speed) / KART_BOOST_SPEED);
  ctx.fillStyle = 'rgba(8, 20, 14, 0.72)';
  roundRect(ctx, VIEW_W / 2 - 130, VIEW_H - 52, 260, 26, 8);
  ctx.fill();
  ctx.fillStyle = player.boostTime > 0 ? '#ffcf3d' : '#4ade80';
  roundRect(ctx, VIEW_W / 2 - 126, VIEW_H - 48, 252 * ratio, 18, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(player.boostTime > 0 ? 'BOOST!' : Math.round(Math.abs(player.speed) * 0.36) + ' km/h', VIEW_W / 2, VIEW_H - 60);
  renderMinimap(ctx, race);
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return n + 'th';
}

function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
}

function itemColor(kind) {
  if (kind === 'boost') return '#ffd94a';
  if (kind === 'shell') return '#ff6b6b';
  return '#b78cff';
}

function itemLabel(kind) {
  if (kind === 'boost') return 'BOOST';
  if (kind === 'shell') return 'SHELL';
  return 'OIL';
}

function renderCountdown(ctx, race) {
  if (race.phase !== 'countdown') return;
  ctx.fillStyle = 'rgba(8, 20, 14, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 120px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = race.countdownShown > 0 ? String(race.countdownShown) : 'GO!';
  ctx.fillText(label, VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Lantern Bay Kart Rally', VIEW_W / 2, VIEW_H / 2 + 70);
  ctx.textBaseline = 'alphabetic';
}

function renderMenu(ctx) {
  ctx.fillStyle = 'rgba(6, 18, 12, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('LANTERN BAY', VIEW_W / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('KART RALLY', VIEW_W / 2, 280);
  ctx.fillStyle = '#9be8b6';
  ctx.font = '22px sans-serif';
  ctx.fillText('3 laps  •  4 karts  •  items, drift boosts and one very tight hairpin', VIEW_W / 2, 340);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Arrows / WASD to drive  •  Shift to drift  •  Space to use an item  •  M to mute', VIEW_W / 2, 400);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('Press Enter or click to race', VIEW_W / 2, 480);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '16px sans-serif';
  ctx.fillText('First across the line after 3 laps wins. Mind the oil.', VIEW_W / 2, 520);
}

function renderResults(ctx, race) {
  ctx.fillStyle = 'rgba(6, 18, 12, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(race.message || 'Race over', VIEW_W / 2, 150);
  const standings = raceFinalStandings(race);
  ctx.font = 'bold 26px sans-serif';
  standings.forEach((kart, i) => {
    const y = 230 + i * 52;
    ctx.fillStyle = kart.isPlayer ? '#ffffff' : 'rgba(255,255,255,0.75)';
    const timeText = kart.finished ? formatTime(kart.finishTime) : 'lap ' + Math.min(kart.lap, RACE_LAPS);
    ctx.fillText((i + 1) + '.  ' + kart.name + '   —   ' + timeText, VIEW_W / 2, y);
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 250, y - 9, 9, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Press R to race again', VIEW_W / 2, 480);
}

function renderScene(ctx, race, items, particles, cam, time) {
  renderTrack(ctx, cam, time);
  renderItems(ctx, cam, items, time);
  // Karts furthest first so nearer ones overlap correctly (simple y-sort).
  const sorted = race.karts.slice().sort((a, b) => a.y - b.y);
  for (const kart of sorted) renderKart(ctx, cam, kart, time);
  renderParticles(ctx, cam, particles);
  if (race.phase === 'menu') renderMenu(ctx);
  else if (race.phase === 'countdown') renderCountdown(ctx, race);
  else renderHud(ctx, race, race.karts[0], time);
  if (race.phase === 'finished') renderResults(ctx, race);
}
