// particles.js — drift smoke, boost flames, hit stars, confetti and dust.
// Particles are pure decoration: they never change the race.

const PARTICLE_MAX = 420;

function makeParticles() {
  return [];
}

function spawnParticle(list, x, y, vx, vy, life, size, color, kind) {
  if (list.length >= PARTICLE_MAX) list.shift();
  list.push({ x, y, vx, vy, life, maxLife: life, size, color, kind: kind || 'dot' });
}

function spawnDriftSmoke(list, x, y, angle) {
  const back = angle + Math.PI;
  spawnParticle(list,
    x + Math.cos(back) * 20 + (Math.random() - 0.5) * 14,
    y + Math.sin(back) * 20 + (Math.random() - 0.5) * 14,
    Math.cos(back) * 40 + (Math.random() - 0.5) * 30,
    Math.sin(back) * 40 + (Math.random() - 0.5) * 30,
    0.55 + Math.random() * 0.3, 7 + Math.random() * 6, 'rgba(235,225,205,0.75)', 'smoke');
}

function spawnBoostFlame(list, x, y, angle) {
  const back = angle + Math.PI;
  const c = ['#ffd75e', '#ff9f43', '#ff5a5a'][Math.floor(Math.random() * 3)];
  spawnParticle(list,
    x + Math.cos(back) * 24, y + Math.sin(back) * 24,
    Math.cos(back) * 160 + (Math.random() - 0.5) * 40,
    Math.sin(back) * 160 + (Math.random() - 0.5) * 40,
    0.22 + Math.random() * 0.14, 6 + Math.random() * 5, c, 'flame');
}

function spawnHitStars(list, x, y) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    spawnParticle(list, x, y, Math.cos(a) * 170, Math.sin(a) * 170,
      0.5, 5, '#ffe14d', 'star');
  }
}

function spawnDust(list, x, y) {
  spawnParticle(list, x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 20,
    (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30 - 12,
    0.7, 6 + Math.random() * 5, 'rgba(214,178,110,0.8)', 'smoke');
}

function spawnConfetti(list, x, y) {
  const colors = ['#ff5a5a', '#ffd75e', '#19b5a6', '#8b5cf6', '#7ee787', '#ffffff'];
  for (let i = 0; i < 26; i++) {
    spawnParticle(list, x + (Math.random() - 0.5) * 260, y - 40 - Math.random() * 60,
      (Math.random() - 0.5) * 90, 60 + Math.random() * 120,
      1.4 + Math.random(), 5 + Math.random() * 4,
      colors[Math.floor(Math.random() * colors.length)], 'confetti');
  }
}

function updateParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) { list.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'smoke') { p.vx *= (1 - dt * 2); p.vy *= (1 - dt * 2); p.size += dt * 14; }
    if (p.kind === 'confetti') { p.vx += Math.sin(p.life * 9) * 30 * dt; }
  }
}

function drawParticles(ctx, list, camX, camY) {
  for (const p of list) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = p.kind === 'smoke' ? a * 0.7 : a;
    ctx.fillStyle = p.color;
    if (p.kind === 'star') {
      ctx.save();
      ctx.translate(p.x - camX, p.y - camY);
      ctx.rotate(p.life * 6);
      ctx.fillRect(-p.size / 2, -2, p.size, 4);
      ctx.fillRect(-2, -p.size / 2, 4, p.size);
      ctx.restore();
    } else if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x - camX, p.y - camY);
      ctx.rotate(p.life * 5);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(p.x - camX, p.y - camY, p.size * (p.kind === 'smoke' ? a : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
