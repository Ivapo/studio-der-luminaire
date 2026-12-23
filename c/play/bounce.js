// Soft-ball physics for the playground, with no drawing in it. A ball is { p:[x,y,z], v:[x,y,z], r }.
export const ROOM = { x: 7.5, z0: -15, z1: -4.2, top: 8.6 };
export function step(balls, dt, { float = false, time = 0, onHit = () => {} } = {}) {
  balls.forEach((b, i) => {
    if (b.held) return;
    if (float) {
      // Drift towards a height of its own, on slow air.
      const h = 2.2 + (i * 1.37 % 4.4);
      b.v[1] += ((h + Math.sin(time * .7 + i) * .4 - b.p[1]) * .9) * dt; b.v[0] += Math.sin(time * .4 + i * 2.1) * .35 * dt; b.v[2] += Math.cos(time * .33 + i * 1.3) * .35 * dt;
      const d = Math.exp(-dt * .7); b.v = b.v.map(v => v * d);
    } else { b.v[1] -= 11 * dt; }
    b.p = b.p.map((p, k) => p + b.v[k] * dt);
  });
  const wall = (b, k, limit, side, bounce) => {
    const over = side * (b.p[k] - limit) + b.r; if (over <= 0) return;
    b.p[k] -= side * over; const s = side * b.v[k];
    if (s > 0) { b.v[k] = s < .5 ? 0 : -side * s * bounce; if (s > 1) onHit(b, [0, 1, 2].map(n => n === k ? side : 0), s); }
    if (k === 1 && side < 0 && !float) { const f = Math.exp(-dt * 1.8); b.v[0] *= f; b.v[2] *= f; }
  };
  for (const b of balls) { wall(b, 0, -ROOM.x, -1, .6); wall(b, 0, ROOM.x, 1, .6); wall(b, 2, ROOM.z0, -1, .6); wall(b, 2, ROOM.z1, 1, .6); wall(b, 1, ROOM.top, 1, .5); wall(b, 1, 0, -1, .58); }
  for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
    const a = balls[i], b = balls[j], n = b.p.map((v, k) => v - a.p[k]), d = Math.hypot(...n) || 1e-4, o = a.r + b.r - d; if (o <= 0) continue;
    for (let k = 0; k < 3; k++) n[k] /= d;
    const ma = a.held ? 0 : 1 / a.r ** 3, mb = b.held ? 0 : 1 / b.r ** 3, m = ma + mb; if (!m) continue;
    const push = o * .6 / m; for (let k = 0; k < 3; k++) { a.p[k] -= n[k] * push * ma; b.p[k] += n[k] * push * mb; }
    const s = n.reduce((t, v, k) => t + (a.v[k] - b.v[k]) * v, 0); if (s <= 0) continue;
    const e = (s < .6 ? 1 : 1.5) * s / m; for (let k = 0; k < 3; k++) { a.v[k] -= n[k] * e * ma; b.v[k] += n[k] * e * mb; }
    if (s > 1) { onHit(a, n, s); onHit(b, n.map(v => -v), s); }
  }
}
