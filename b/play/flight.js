// Rules of the flying game, with no drawing in it. Lengths are in screen heights.
export const R = .047, GATE = .16, GROUND = .95;
export class Flight {
  constructor(random = Math.random) { this.random = random; this.best = 0; this.reset(); }
  reset() { this.y = .22; this.v = 0; this.x = 0; this.score = 0; this.over = false; this.flying = false; this.gates = []; this.nextX = 1.5; this.lastGap = .45; this.squash = 0; this.count = 0; }
  get speed() { return Math.min(.56, .37 + this.score * .005); }
  flap() { if (this.over) return; this.flying = true; this.v = -.66; this.squash = 1; }
  step(dt, ahead = 2.5) {
    this.squash *= Math.exp(-dt * 7);
    if (this.over) { this.v += 2.3 * dt; this.y = Math.min(GROUND - R * .6, this.y + this.v * dt); return; }
    if (!this.flying) { this.x += .16 * dt; this.nextX = this.x + 1.5; return; }
    this.x += this.speed * dt; this.v += 2.3 * dt; this.y += this.v * dt;
    if (this.y < R) { this.y = R; this.v = Math.max(0, this.v); }
    while (this.nextX < this.x + ahead) {
      const gap = Math.max(.27, .38 - this.count * .004), c = Math.max(.24, Math.min(.69, this.lastGap + (this.random() - .5) * .52));
      this.gates.push({ x: this.nextX, c, gap, id: this.count++, passed: false }); this.lastGap = c; this.nextX += .78;
    }
    this.gates = this.gates.filter(g => g.x > this.x - 1.6);
    for (const g of this.gates) {
      if (!g.passed && g.x + GATE / 2 < this.x) { g.passed = true; this.score++; }
      const dx = Math.max(0, Math.abs(g.x - this.x) - GATE * .43), edge = Math.min(this.y - (g.c - g.gap / 2), g.c + g.gap / 2 - this.y), r = R * .82;
      if (dx < r && edge < Math.sqrt(r * r - dx * dx)) this.crash();
    }
    if (this.y > GROUND - R) this.crash();
  }
  crash() { this.over = true; this.v = -.35; this.best = Math.max(this.best, this.score); }
}
