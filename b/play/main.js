import { makeLand, ZONES } from '../land.js';
import { Flight, R, GATE, GROUND } from './flight.js';
const $ = s => document.querySelector(s), game = new Flight(), land = makeLand($('#land')), cv = $('#sky'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PLACES = ZONES.map((_, i) => i * 1.6), END = PLACES.at(-1); const stone = new Image(); stone.src = '../../img/cut-meteor.webp';
try { game.best = +localStorage.getItem('flight-best') || 0; } catch {}
let W, H, dpr, rocks = [], palette = 0;

// ---- soft rocks, drawn once strand by strand
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function felt(w, h, seed) {
  const pad = w * .1, c = document.createElement('canvas'); c.width = w + pad * 2; c.height = h + pad * 2; const x = c.getContext('2d'), r = rng(seed * 991 + 7), P = ['#ee2d7a', '#1290c8', '#dccf1c', '#ff7a3c'];
  x.translate(c.width / 2, c.height / 2); const wob = [0, 1, 2].map(() => [r() * 6.3, .02 + r() * .045]), edge = a => 1 + wob.reduce((t, [p, k], i) => t + Math.sin(a * (i + 2) + p) * k, 0);
  const blots = Array.from({ length: 4 }, () => ({ a: r() * 6.3, d: .3 + r() * .6, s: .22 + r() * .26, c: P[Math.floor(r() * P.length)] }));
  x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, e = edge(a); x.lineTo(Math.cos(a) * w / 2 * e * .97, Math.sin(a) * h / 2 * e * .97); } x.fillStyle = '#d9d0ca'; x.fill();
  const n = Math.min(6500, w * h / 5), len = w * .055; x.lineCap = 'round'; x.lineWidth = Math.max(.7, w / 190);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, q = Math.sqrt(r()), e = edge(a), u = Math.cos(a) * q * e, v = Math.sin(a) * q * e; let col = null; for (const b of blots) if (Math.hypot(u - Math.cos(b.a) * b.d, v - Math.sin(b.a) * b.d) < b.s * (.65 + r() * .6)) col = b.c;
    const light = Math.max(0, Math.min(1, .62 - v * .4 - u * .16 - q ** 4 * .22 + (r() - .5) * .3)); x.globalAlpha = col ? .72 : .8; x.strokeStyle = col ? `color-mix(in srgb, ${col} ${Math.round(60 + light * 40)}%, ${light > .55 ? '#fff' : '#40205a'})` : `rgb(${150 + light * 105},${138 + light * 110},${142 + light * 100})`;
    const dir = Math.sin(u * 4 + seed) + Math.cos(v * 5) + r() * 1.6, l = len * (.5 + r()); x.beginPath(); x.moveTo(u * w / 2, v * h / 2); x.quadraticCurveTo(u * w / 2 + Math.cos(dir) * l * .6, v * h / 2 + Math.sin(dir) * l * .3, u * w / 2 + Math.cos(dir + .7) * l, v * h / 2 + Math.sin(dir + .7) * l); x.stroke();
  }
  return { c, pad, w, h };
}
function resize() {
  dpr = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr;
  rocks = Array.from({ length: 9 }, (_, i) => felt(GATE * H * dpr * (1 + (i % 3) * .05), GATE * H * dpr * [.62, .78, .55, .7, .9, .6, .74, .66, .84][i], i + 1));
}
resize(); let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(resize, 120); });

// A tower: rocks stacked away from the gap until they leave the screen.
function tower(cx, from, dir, id) { let y = from, i = id * 3 + (dir > 0 ? 1 : 5); const lim = dir > 0 ? H * dpr * 1.02 : -4; while (dir > 0 ? y < lim : y > lim) { const k = rocks[i++ % rocks.length], top = dir > 0 ? y : y - k.h; g.drawImage(k.c, cx - k.c.width / 2 + ((i * 7) % 5 - 2) * dpr * 1.6, top - k.pad); y += dir * k.h * .88; } }

const panel = $('#panel'); let state = 'ready', overAt = 0;
const press = () => { if (state === 'over' && performance.now() - overAt < 550) return; if (state !== 'fly') { game.reset(); state = 'fly'; panel.hidden = true; $('#score').hidden = false; document.activeElement?.blur(); } game.flap(); };
function end() { state = 'over'; overAt = performance.now(); try { localStorage.setItem('flight-best', game.best); } catch {} const top = game.score > 0 && game.score === game.best; $('#title').textContent = top ? 'Your best flight' : 'A soft landing'; $('#text').textContent = `You passed ${game.score} ${game.score === 1 ? 'tower' : 'towers'}. Your best is ${game.best}.`; $('#start').textContent = 'Fly again'; $('#score').hidden = true; panel.hidden = false; }
cv.addEventListener('pointerdown', e => { e.preventDefault(); press(); }); $('#start').addEventListener('click', press); addEventListener('keydown', e => { if (['Space', 'ArrowUp', 'KeyW'].includes(e.code) && !e.target.closest('a')) { if (e.target.closest('button')) { if (e.code === 'Space') return; } e.preventDefault(); if (!e.repeat) press(); } });

let last = performance.now(), acc = 0, time = 0, tilt = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000, .05); last = now; if (document.hidden) return; time += dt; acc += dt;
  while (acc >= 1 / 120) { game.step(1 / 120, W / H + .4); acc -= 1 / 120; } if (game.over && state === 'fly') end();
  // The colours travel through all the lands and back again.
  if (!game.over) palette += dt * (game.flying ? .16 : .05); const m = palette % (END * 2); land?.(game.x * H / W * 1, calm ? 0 : time, PLACES, m > END ? END * 2 - m : m);
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); const h = H * dpr, bx = Math.min(W * .3, H * .5) * dpr;
  for (const t of game.gates) { const x = bx + (t.x - game.x) * h; if (x < -GATE * h || x > cv.width + GATE * h) continue; tower(x, (t.c - t.gap / 2) * h, -1, t.id); tower(x, (t.c + t.gap / 2) * h, 1, t.id); }
  const y = game.flying || game.over ? game.y : .22 + (calm ? 0 : Math.sin(time * 2.4) * .018); tilt += ((game.over ? 1.1 : Math.max(-.45, Math.min(.8, game.v * .8))) - tilt) * Math.min(1, dt * 9);
  if (stone.complete && stone.naturalWidth) { const s = R * 2.5 * h, q = game.squash * .22; g.save(); g.translate(bx, y * h); g.rotate(tilt); g.scale(1 + q, 1 - q); g.shadowColor = '#17105c66'; g.shadowBlur = 16 * dpr; g.shadowOffsetY = 9 * dpr; g.drawImage(stone, -s / 2, -s / 2 * stone.naturalHeight / stone.naturalWidth, s, s * stone.naturalHeight / stone.naturalWidth); g.restore(); }
  $('#score').textContent = game.score;
}
requestAnimationFrame(frame); globalThis.flight = game;
