// Run: node --test test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { Well, SHAPES } from '../a/play/well.js';
import { Flight } from '../b/play/flight.js';
import { step, ROOM } from '../c/play/bounce.js';
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

test('well: a full layer clears, scores and drops what is above', () => {
  const w = new Well({ random: rng(5) }), n = w.depth - 1;
  w.grid[n].fill(1); w.grid[n][12] = 0; w.grid[n][13] = 0; w.grid[n - 1][0] = 1;
  w.cells = [[0, 0, 0], [1, 0, 0]]; w.pos = [2, 2, 0];
  const r = w.drop(); assert.deepEqual(r.cleared, [n]); assert.equal(w.layers, 1); assert.ok(w.score >= 100);
  assert.equal(w.grid[n][0], 1); assert.equal(w.grid[n].filter(Boolean).length, 1); assert.equal(w.grid.length, w.depth);
});
test('well: four equal turns give the same shape, on every axis', () => {
  for (const s of SHAPES) for (const axis of [0, 1, 2]) for (const dir of [1, -1]) {
    const w = new Well(); w.cells = s.map(c => [...c]); w.pos = [2, 2, 4]; const a = JSON.stringify(w.at());
    for (let i = 0; i < 4; i++) assert.ok(w.rotate(axis, dir)); assert.equal(JSON.stringify(w.at()), a);
  }
});
test('well: random play stays inside, never overlaps, and ends', () => {
  for (let g = 1; g <= 40; g++) {
    const r = rng(g * 99), w = new Well({ random: r }); let n = 0;
    while (!w.over && n++ < 5000) { const k = r(); if (k < .4) w.move(Math.floor(r() * 3) - 1, Math.floor(r() * 3) - 1); else if (k < .7) w.rotate(Math.floor(r() * 3), r() < .5 ? 1 : -1); else if (k < .8) w.drop(); else w.tick(2); if (!w.over) assert.ok(w.fits(w.cells, w.pos)); }
    assert.ok(w.over);
  }
});
test('flight: a simple pilot can pass 60 gates, so every gap is reachable', () => {
  for (let s = 1; s <= 25; s++) { const f = new Flight(rng(s * 77)); f.flap(); let n = 0;
    while (!f.over && f.score < 60 && n++ < 60000) { const g = f.gates.find(g => g.x + .11 > f.x), t = g ? g.c + .06 : .5; if (f.y > t && f.v > -.05) f.flap(); f.step(1 / 120); }
    assert.equal(f.score, 60, 'seed ' + s + ' crashed at ' + f.score); }
});
test('flight: doing nothing after take-off ends the flight', () => { const f = new Flight(rng(3)); f.flap(); for (let i = 0; i < 600; i++) f.step(1 / 120); assert.ok(f.over); });
test('playground: rocks stay in the room, settle on the floor and float when asked', () => {
  const r = rng(11), balls = Array.from({ length: 20 }, () => ({ p: [(r() - .5) * 12, 1 + r() * 7, -5 - r() * 9], v: [(r() - .5) * 20, r() * 10, (r() - .5) * 20], r: .4 + r() * .7 }));
  const inside = () => balls.every(b => Math.abs(b.p[0]) < ROOM.x + .3 && b.p[1] > -.3 && b.p[1] < ROOM.top + .3 && b.p[2] > ROOM.z0 - .3 && b.p[2] < ROOM.z1 + .3);
  for (let i = 0; i < 2400; i++) { step(balls, 1 / 120); assert.ok(inside(), 'escaped at ' + i); }
  assert.ok(Math.max(...balls.map(b => Math.hypot(...b.v))) < .6, 'not settled');
  for (let i = 0; i < 1500; i++) step(balls, 1 / 120, { float: true, time: i / 120 });
  assert.ok(balls.every(b => b.p[1] > 1.2)); assert.ok(inside());
});
