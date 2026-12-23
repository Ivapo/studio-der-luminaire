// Rules of the block game, with no drawing in it. z = 0 is the opening, z = depth - 1 the bottom.
export const SHAPES = [
  [[0,0,0],[1,0,0],[-1,0,0]], [[0,0,0],[1,0,0],[0,1,0]], [[0,0,0],[1,0,0],[0,1,0],[1,1,0]],
  [[0,0,0],[1,0,0],[-1,0,0],[1,1,0]], [[0,0,0],[1,0,0],[-1,0,0],[0,1,0]], [[0,0,0],[1,0,0],[0,1,0],[-1,1,0]],
  [[0,0,0],[1,0,0],[0,1,0],[0,0,1]], [[0,0,0],[1,0,0],[0,1,0],[1,0,1]],
];
const KICKS = [[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[1,1,0],[1,-1,0],[-1,1,0],[-1,-1,0],[2,0,0],[-2,0,0],[0,2,0],[0,-2,0],[0,0,2]];
export class Well {
  constructor({ size = 5, depth = 10, random = Math.random } = {}) { Object.assign(this, { size, depth, random }); this.reset(); }
  reset() { this.grid = Array.from({ length: this.depth }, () => new Array(this.size ** 2).fill(0)); this.score = 0; this.layers = 0; this.over = false; this.wait = 0; this.next = this.pick(); this.spawn(); }
  get level() { return 1 + Math.floor(this.layers / 3); }
  get interval() { return Math.max(.22, 1.7 * .84 ** (this.level - 1)); }
  // Solid shapes join in once the player has cleared a few layers.
  pick() { return SHAPES[Math.floor(this.random() * (this.level > 1 ? SHAPES.length : 6))].map(c => [...c]); }
  spawn() { this.cells = this.next; this.next = this.pick(); this.pos = [2, 2, 0]; this.wait = 0; if (!this.fits(this.cells, this.pos)) this.over = true; }
  at(cells = this.cells, pos = this.pos) { return cells.map(c => c.map((v, i) => v + pos[i])); }
  fits(cells, pos) { return this.at(cells, pos).every(([x, y, z]) => x >= 0 && y >= 0 && z >= 0 && x < this.size && y < this.size && z < this.depth && !this.grid[z][y * this.size + x]); }
  move(dx, dy) { return this.shift([dx, dy, 0]); }
  shift(d) { if (this.over) return false; const p = this.pos.map((v, i) => v + d[i]); if (!this.fits(this.cells, p)) return false; this.pos = p; return true; }
  rotate(axis, dir = 1) {
    if (this.over) return null; const a = (axis + 1) % 3, b = (axis + 2) % 3;
    const cells = this.cells.map(c => { const r = [...c]; r[a] = -dir * c[b] || 0; r[b] = dir * c[a] || 0; return r; });
    for (const k of KICKS) { const p = this.pos.map((v, i) => v + k[i]); if (this.fits(cells, p)) { this.cells = cells; this.pos = p; return k; } }
    return null;
  }
  landing() { let d = 0; while (this.fits(this.cells, [this.pos[0], this.pos[1], this.pos[2] + d + 1])) d++; return d; }
  drop() { if (this.over) return null; const d = this.landing(); this.pos = [this.pos[0], this.pos[1], this.pos[2] + d]; this.score += d; return this.lock(); }
  tick(dt) { if (this.over) return null; this.wait += dt; if (this.wait < this.interval) return null; this.wait = 0; return this.shift([0, 0, 1]) ? { fell: true } : this.lock(); }
  lock() {
    for (const [x, y, z] of this.at()) this.grid[z][y * this.size + x] = 1;
    const cleared = []; this.grid.forEach((l, z) => { if (l.every(Boolean)) cleared.push(z); });
    this.score += this.cells.length * this.level + [0, 100, 300, 700, 1500][cleared.length] * this.level;
    this.grid = this.grid.filter((_, z) => !cleared.includes(z)); while (this.grid.length < this.depth) this.grid.unshift(new Array(this.size ** 2).fill(0));
    this.layers += cleared.length; this.spawn(); return { locked: true, cleared };
  }
}
