// particles.js — drift smoke, boost sparks, confetti and shell puffs.
// One job only: short-lived visual bits. No game logic lives here.

'use strict';

function makeParticles() {
  return {
    list: [],
    spawnSmoke(x, y) {
      if (this.list.length > 220) return;
      this.list.push({
        kind: 'smoke', x, y,
        vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
        life: 0.7, maxLife: 0.7, size: 9 + Math.random() * 7,
      });
    },
    spawnSparks(x, y, color) {
      if (this.list.length > 220) return;
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 120 + Math.random() * 180;
        this.list.push({
          kind: 'spark', x, y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0.35, maxLife: 0.35, size: 3 + Math.random() * 2,
          color: color || '#ffd94a',
        });
      }
    },
    spawnConfetti(x, y) {
      const colors = ['#ff5a5a', '#ffd94a', '#4ade80', '#38bdf8', '#f472b6'];
      for (let i = 0; i < 90; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 80 + Math.random() * 320;
        this.list.push({
          kind: 'confetti', x, y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
          life: 1.4 + Math.random(), maxLife: 2.4, size: 4 + Math.random() * 4,
          color: colors[(Math.random() * colors.length) | 0],
          spin: (Math.random() - 0.5) * 12,
        });
      }
    },
    spawnPuff(x, y) {
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 90;
        this.list.push({
          kind: 'smoke', x, y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0.5, maxLife: 0.5, size: 7 + Math.random() * 6,
        });
      }
    },
    update(dt) {
      for (let i = this.list.length - 1; i >= 0; i--) {
        const p = this.list[i];
        p.life -= dt;
        if (p.life <= 0) { this.list.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'confetti') { p.vy += 260 * dt; p.vx *= (1 - 0.6 * dt); }
        else { p.vx *= (1 - 2.2 * dt); p.vy *= (1 - 2.2 * dt); }
      }
    },
  };
}
