// render.js — draws the island, the track, the karts and the HUD on one canvas.
// The camera follows the player kart; the world is north-up.

const VIEW_W = 1280;
const VIEW_H = 720;

function computeCamera(race) {
  const p = race.karts[0];
  const camX = Math.max(VIEW_W / 2, Math.min(TRACK_WORLD_W - VIEW_W / 2, p.x));
  const camY = Math.max(VIEW_H / 2, Math.min(TRACK_WORLD_H - VIEW_H / 2, p.y));
  return { x: camX - VIEW_W / 2, y: camY - VIEW_H / 2 };
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSandBase(ctx, camX, camY) {
  ctx.fillStyle = '#e9c989';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Soft darker sand patches for texture.
  ctx.fillStyle = 'rgba(190,150,90,0.20)';
  const patches = [[300, 300, 260, 150], [1500, 900, 320, 180], [2100, 300, 220, 130], [700, 1600, 300, 140], [1800, 1500, 260, 120]];
  for (const [x, y, w, h] of patches) {
    ctx.beginPath();
    ctx.ellipse(x - camX, y - camY, w, h, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // The sea along the east edge, with a pale shoreline.
  ctx.fillStyle = '#2e9ab0';
  ctx.fillRect(2590 - camX, 0, VIEW_W - (2590 - camX), VIEW_H);
  ctx.fillStyle = '#3fb6c9';
  ctx.fillRect(2562 - camX, 0, 28, VIEW_H);
  ctx.fillStyle = '#f7ead0';
  ctx.fillRect(2552 - camX, 0, 10, VIEW_H);
  // A little lagoon in the infield.
  ctx.fillStyle = '#3fb6c9';
  ctx.beginPath();
  ctx.ellipse(1480 - camX, 960 - camY, 150, 95, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7ed3de';
  ctx.beginPath();
  ctx.ellipse(1480 - camX, 960 - camY, 118, 70, 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawDecor(ctx, camX, camY) {
  const decor = TRACK.decor;
  for (const f of decor.flowers) {
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x - camX, f.y - camY, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of decor.rocks) {
    ctx.save();
    ctx.translate(r.x - camX, r.y - camY);
    ctx.rotate(r.rot);
    ctx.fillStyle = '#9a938a';
    ctx.beginPath();
    ctx.ellipse(0, 0, r.r, r.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b5aea4';
    ctx.beginPath();
    ctx.ellipse(-r.r * 0.25, -r.r * 0.25, r.r * 0.55, r.r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const p of decor.palms) {
    const px = p.x - camX;
    const py = p.y - camY;
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + p.lean * 30, py - 14, px + p.lean * 46, py - 26);
    ctx.stroke();
    ctx.fillStyle = '#2f9e5f';
    const topX = px + p.lean * 46;
    const topY = py - 26;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + p.lean;
      ctx.beginPath();
      ctx.ellipse(topX + Math.cos(a) * 15, topY + Math.sin(a) * 9, 16, 5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.arc(topX, topY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrackSurface(ctx, camX, camY) {
  const pts = TRACK.poly.pts;
  const strokePath = (width, style) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0] - camX, pts[0][1] - camY);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] - camX, pts[i][1] - camY);
    ctx.closePath();
    ctx.stroke();
  };
  // Sandy shoulder, then asphalt, then edge lines and a dashed centre line.
  strokePath(TRACK.halfWidth * 2 + 26, '#d9b878');
  strokePath(TRACK.halfWidth * 2, '#4a4a52');
  strokePath(TRACK.halfWidth * 2 - 16, '#54545e');
  strokePath(5, '#f5f0e1');
  ctx.save();
  ctx.setLineDash([26, 30]);
  ctx.strokeStyle = '#ffd75e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] - camX, pts[0][1] - camY);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] - camX, pts[i][1] - camY);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // The sandy shortcut chord, with a dashed border so it reads as a path.
  ctx.save();
  ctx.strokeStyle = '#e0c184';
  ctx.lineWidth = TRACK_SHORTCUT_HALF * 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(TRACK_SHORTCUT_A.x - camX, TRACK_SHORTCUT_A.y - camY);
  ctx.lineTo(TRACK_SHORTCUT_B.x - camX, TRACK_SHORTCUT_B.y - camY);
  ctx.stroke();
  ctx.setLineDash([10, 12]);
  ctx.strokeStyle = 'rgba(120,90,40,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(TRACK_SHORTCUT_A.x - camX, TRACK_SHORTCUT_A.y - camY);
  ctx.lineTo(TRACK_SHORTCUT_B.x - camX, TRACK_SHORTCUT_B.y - camY);
  ctx.stroke();
  ctx.restore();

  // Checkered start/finish line across the track at s = 0.
  const start = trackPointAt(0, TRACK);
  const nx = Math.cos(start.angle + Math.PI / 2);
  const ny = Math.sin(start.angle + Math.PI / 2);
  const cell = 13;
  for (let row = -6; row < 6; row++) {
    for (let col = -1; col < 2; col++) {
      const along = col * cell;
      const across = row * cell;
      const cx = start.x + Math.cos(start.angle) * along + nx * across;
      const cy = start.y + Math.sin(start.angle) * along + ny * across;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.save();
      ctx.translate(cx - camX, cy - camY);
      ctx.rotate(start.angle);
      ctx.fillRect(-cell / 2, -cell / 2, cell, cell);
      ctx.restore();
    }
  }
}

function drawItemBoxes(ctx, boxes, camX, camY, time) {
  for (const box of boxes) {
    if (!box.active) continue;
    const bob = Math.sin(box.bobPhase) * 4;
    const bx = box.x - camX;
    const by = box.y - camY + bob;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.sin(box.bobPhase * 0.7) * 0.18);
    ctx.fillStyle = 'rgba(20,60,90,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 16 - bob, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f8fff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, -15, -15, 30, 30, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }
}

function drawOilsAndShells(ctx, oils, shells, camX, camY) {
  for (const oil of oils) {
    const a = Math.max(0.25, oil.life / OIL_LIFE);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#241a33';
    ctx.beginPath();
    ctx.ellipse(oil.x - camX, oil.y - camY, OIL_RADIUS, OIL_RADIUS * 0.75, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4fa3';
    ctx.beginPath();
    ctx.ellipse(oil.x - camX - 6, oil.y - camY - 4, 10, 6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const sh of shells) {
    ctx.save();
    ctx.translate(sh.x - camX, sh.y - camY);
    ctx.rotate(sh.angle);
    ctx.fillStyle = '#7ee787';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c7a3f';
    ctx.beginPath();
    ctx.arc(-4, -4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, -3, 8, 6);
    ctx.restore();
  }
}

function drawKart(ctx, kart, camX, camY, time) {
  const x = kart.x - camX;
  const y = kart.y - camY;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(kart.spinTimer > 0 ? kart.spinAngle : kart.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 26, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#1c1c22';
  const wheelW = 12;
  const wheelH = 7;
  for (const [wx, wy] of [[-14, -17], [14, -17], [-14, 17], [14, 17]]) {
    ctx.fillRect(wx - wheelW / 2, wy - wheelH / 2, wheelW, wheelH);
  }
  // Body.
  ctx.fillStyle = kart.color;
  roundRectPath(ctx, -24, -15, 48, 30, 9);
  ctx.fill();
  ctx.strokeStyle = kart.dark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Nose stripe and number plate.
  ctx.fillStyle = kart.dark;
  ctx.fillRect(14, -8, 8, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(-4, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  // Driver helmet.
  ctx.fillStyle = kart.helmet;
  ctx.beginPath();
  ctx.arc(-6, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.dark;
  ctx.fillRect(-6, -7, 12, 3);
  // Boost flames.
  if (kart.boostTimer > 0) {
    ctx.fillStyle = Math.random() < 0.5 ? '#ffd75e' : '#ff9f43';
    ctx.beginPath();
    ctx.moveTo(-24, -8);
    ctx.lineTo(-36 - Math.random() * 8, 0);
    ctx.lineTo(-24, 8);
    ctx.closePath();
    ctx.fill();
  }
  // Drift charge ring: fills as the mini-boost charges.
  if (kart.drifting && kart.driftCharge > 0.15) {
    ctx.strokeStyle = kart.driftCharge >= 0.85 ? '#ffd75e' : '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 34, -Math.PI / 2, -Math.PI / 2 + kart.driftCharge * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Player marker so the eye finds its own kart at a glance.
  if (kart.isPlayer) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', x, y - 34);
  }
}

function drawHudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,30,38,0.72)';
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function formatRaceTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return n + 'th';
}

function drawMinimap(ctx, race, x, y, w, h) {
  drawHudPanel(ctx, x - 8, y - 8, w + 16, h + 30);
  const sx = w / TRACK_WORLD_W;
  const sy = h / TRACK_WORLD_H;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  const pts = TRACK.poly.pts;
  for (let i = 0; i < pts.length; i += 6) {
    const px = x + pts[i][0] * sx;
    const py = y + pts[i][1] * sy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  // Start line tick.
  const s0 = trackPointAt(0, TRACK);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + s0.x * sx - 3, y + s0.y * sy - 3, 6, 6);
  for (const kart of race.karts) {
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x + kart.x * sx, y + kart.y * sy, kart.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CORAL COAST', x, y + h + 18);
}

function drawHud(ctx, race, cam) {
  const player = race.karts[0];
  ctx.textBaseline = 'alphabetic';
  // Lap + position, top left.
  drawHudPanel(ctx, 16, 14, 218, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP ' + Math.min(player.lap, race.totalLaps) + '/' + race.totalLaps, 30, 48);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = player.place === 1 ? '#ffd75e' : '#ffffff';
  ctx.fillText(ordinal(player.place) + '  ·  ' + player.name, 30, 80);
  // Race timer, top centre.
  drawHudPanel(ctx, VIEW_W / 2 - 95, 14, 190, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(formatRaceTime(race.raceTime), VIEW_W / 2, 50);
  // Minimap, top right.
  drawMinimap(ctx, race, VIEW_W - 216, 22, 190, 130);
  // Speed bar, bottom left.
  drawHudPanel(ctx, 16, VIEW_H - 66, 250, 50);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRectPath(ctx, 28, VIEW_H - 46, 226, 14, 7);
  ctx.fill();
  const ratio = Math.max(0, Math.min(1, player.speed / (KART_MAX_SPEED * 1.55)));
  ctx.fillStyle = player.boostTimer > 0 ? '#ffd75e' : '#7ee787';
  if (ratio > 0.01) {
    roundRectPath(ctx, 28, VIEW_H - 46, 226 * ratio, 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(Math.round(Math.abs(player.speed) * 0.35) + ' km/h' + (player.drifting ? '  DRIFT!' : ''), 28, VIEW_H - 24);
  // Held item slot, bottom right (clickable).
  const ix = VIEW_W - 116;
  const iy = VIEW_H - 106;
  drawHudPanel(ctx, ix, iy, 100, 90);
  Input.clickZones = [{ id: 'item', x: ix, y: iy, w: 100, h: 90 }];
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ITEM  [E]', ix + 50, iy + 18);
  if (player.item) {
    ctx.fillStyle = ITEM_COLORS[player.item];
    roundRectPath(ctx, ix + 22, iy + 28, 56, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(ITEM_LABELS[player.item], ix + 50, iy + 55);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('empty', ix + 50, iy + 55);
  }
  // Best lap, bottom centre.
  if (player.bestLap > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BEST LAP  ' + formatRaceTime(player.bestLap), VIEW_W / 2, VIEW_H - 22);
  }
  // Centre messages.
  ctx.textAlign = 'center';
  if (race.state === 'countdown') {
    const n = Math.ceil(race.countdownT);
    ctx.fillStyle = 'rgba(10,30,38,0.55)';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, VIEW_H / 2 - 60, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText(race.countdownT <= 0.6 ? 'GO!' : String(n), VIEW_W / 2, VIEW_H / 2 - 32);
  }
  if (race.state === 'racing' && player.wrongWayTime > 1.2) {
    ctx.fillStyle = '#ff5a5a';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('WRONG WAY!', VIEW_W / 2, 150);
  }
  if (race.state === 'racing' && race.finalLapShown && race.finalLapTimer > 0) {
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('FINAL LAP!', VIEW_W / 2, 150);
  }
  if (race.state === 'paused') {
    ctx.fillStyle = 'rgba(10,30,38,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press P to keep racing', VIEW_W / 2, VIEW_H / 2 + 44);
  }
  if (race.state === 'finished') drawResults(ctx, race);
}

function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(10,30,38,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const player = race.karts[0];
  ctx.fillText(player.place === 1 ? 'YOU WIN!' : 'FINISH!', VIEW_W / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Coral Coast Kart Rally  ·  ' + race.totalLaps + ' laps', VIEW_W / 2, 192);
  const rows = [...race.karts].sort((a, b) => (a.finishTime || 9999) - (b.finishTime || 9999));
  const panelX = VIEW_W / 2 - 290;
  drawHudPanel(ctx, panelX, 220, 580, 44 + rows.length * 46);
  rows.forEach((kart, i) => {
    const y = 262 + i * 46;
    ctx.textAlign = 'left';
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(panelX + 44, y - 8, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(ordinal(i + 1), panelX + 66, y);
    ctx.fillText(kart.name + (kart.isPlayer ? '  (YOU)' : ''), panelX + 140, y);
    ctx.textAlign = 'right';
    ctx.fillText(kart.finishTime ? formatRaceTime(kart.finishTime) : 'DNF', panelX + 556, y);
  });
  // Restart button (clickable).
  const bx = VIEW_W / 2 - 110;
  const by = 220 + 44 + rows.length * 46 + 26;
  ctx.fillStyle = '#ffd75e';
  roundRectPath(ctx, bx, by, 220, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#14333d';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RACE AGAIN  [R]', VIEW_W / 2, by + 34);
  Input.clickZones = [{ id: 'restart', x: bx, y: by, w: 220, h: 52 }];
}

/** Draw one frame: world, karts, particles, then the HUD on top. */
function drawGame(ctx, race, time) {
  const cam = computeCamera(race);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawSandBase(ctx, cam.x, cam.y);
  drawTrackSurface(ctx, cam.x, cam.y);
  drawDecor(ctx, cam.x, cam.y);
  drawItemBoxes(ctx, race.boxes, cam.x, cam.y, time);
  drawOilsAndShells(ctx, race.oils, race.shells, cam.x, cam.y);
  drawParticles(ctx, race.particles, cam.x, cam.y);
  const order = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of order) drawKart(ctx, kart, cam.x, cam.y, time);
  drawHud(ctx, race, cam);
}
