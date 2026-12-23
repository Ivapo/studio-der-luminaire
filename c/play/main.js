import * as THREE from 'three';
import { makeWool } from '../../shared/wool3d.js';
import { buildHall, makeAir, setHour } from '../hall.js';
import { step } from './bounce.js';
const $ = s => document.querySelector(s), small = Math.min(innerWidth, innerHeight) < 600;
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: !small, powerPreference: 'high-performance' }); } catch { $('#hint').textContent = 'This playground needs WebGL, which is turned off in this browser.'; throw new Error('WebGL unavailable'); }
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, .1, 120), G = makeAir(); setHour(G, 'morning'); buildHall(scene, G);
const { fuzzy, SHELLS } = makeWool(scene, G, small), balls = [], MAX = small ? 14 : 22; let float = false, night = false;
const COLORS = [[0, '#ff1f7a', '#0086c9', '#d9d400'], [0, '#ff1f7a', '#0086c9', '#d9d400'], [1, '#ffd21f', '#ff5a1f', '#e0104f'], [0, '#ff6a2b', '#17a398', '#ff1f7a'], [1, '#1fc0c8', '#1f4fd0', '#5a12a0'], [1, '#ff8ac0', '#d0207a', '#4a1a9a']];
function add(p, v = [0, 0, 0]) {
  const n = balls.length, [kind, a, b, c] = COLORS[n % COLORS.length], r = [1.15, .7, .9, .5, .62, .8, .42][n % 7] * (small ? .82 : 1);
  const o = fuzzy({ r, pos: p, kind, a, b, c, seed: n * 7.7 + 2, squash: [1.08, .92, 1.04], detail: small ? 9 : 13 }); balls.push({ p: [...p], v: [...v], r, o, held: false });
}
for (let i = 0; i < (small ? 8 : 12); i++) add([(i % 4 - 1.5) * 3 + Math.sin(i * 5), 3 + i * .9, -7 - (i % 3) * 2.4]);

const hint = () => $('#hint').classList.add('gone');
const jump = (b, f = 1) => { b.v[1] = Math.max(b.v[1], 0) + (float ? 3 : 7.4) * f; b.v[0] += (Math.random() - .5) * 2.4; b.v[2] += (Math.random() - .5) * 2.4; b.o.vel += 9; b.o.u.uHit.value.set(0, -1, 0); };
const jumpAll = () => { balls.forEach(b => jump(b, .7 + Math.random() * .55)); hint(); };
const setFloat = () => { float = !float; $('#float').setAttribute('aria-pressed', float); $('#float').textContent = float ? 'Land' : 'Float'; if (float) balls.forEach(b => b.v[1] += 1.5 + Math.random()); hint(); };
const setNight = () => { night = !night; $('#night').setAttribute('aria-pressed', night); $('#night').textContent = night ? 'Day' : 'Night'; document.documentElement.classList.toggle('night', night); };
$('#jump').onclick = jumpAll; $('#float').onclick = setFloat; $('#night').onclick = setNight;
$('#add').onclick = () => { add([(Math.random() - .5) * 6, 7.5, -8 - Math.random() * 3], [0, -2, 0]); if (balls.length >= MAX) { $('#add').disabled = true; $('#add').textContent = 'Room is full'; } hint(); };
addEventListener('keydown', e => { if (e.repeat || e.target.closest('button,a')) return; if (e.code === 'Space') { e.preventDefault(); jumpAll(); } if (e.key === 'f') setFloat(); if (e.key === 'n') setNight(); });

const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), sph = new THREE.Sphere(), hit = new THREE.Vector3(), plane = new THREE.Plane(), at = new THREE.Vector3(), held = new Map();
const aim = e => { nd.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(nd, camera); };
const pick = () => { let best = null, bd = 99; for (const b of balls) { sph.set(b.o.m.position, b.r * 1.1); if (ray.ray.intersectSphere(sph, hit)) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = b; at.copy(hit); } } } return best; };
const cv = $('#scene');
cv.addEventListener('pointerdown', e => { aim(e); const b = pick(); if (!b || b.held) return; cv.setPointerCapture(e.pointerId); b.held = true; b.o.u.uHit.value.copy(b.o.m.worldToLocal(at.clone()).normalize());
  held.set(e.pointerId, { b, x: e.clientX, y: e.clientY, t: performance.now(), moved: false, z: b.p[2], to: [...b.p] }); hint(); });
cv.addEventListener('pointermove', e => { aim(e); const h = held.get(e.pointerId); if (!h) { if (e.pointerType === 'mouse') cv.style.cursor = pick() ? 'grab' : ''; return; } cv.style.cursor = 'grabbing';
  if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > 7) h.moved = true; plane.set(new THREE.Vector3(0, 0, 1), -h.z); if (h.moved && ray.ray.intersectPlane(plane, hit)) h.to = [THREE.MathUtils.clamp(hit.x, -7.2, 7.2), THREE.MathUtils.clamp(hit.y, h.b.r, 8), h.z]; });
const drop = e => { const h = held.get(e.pointerId); if (!h) return; held.delete(e.pointerId); h.b.held = false; cv.style.cursor = ''; if (!h.moved) { h.b.v = [0, 0, 0]; jump(h.b, 1.15); } else { const s = Math.hypot(...h.b.v); if (s > 16) h.b.v = h.b.v.map(v => v * 16 / s); h.b.v[2] -= Math.min(6, s * .3); } };
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);

let cap = 1.5, slow = 0, frames = 0;
const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, cap)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 80 : 54; camera.position.set(0, 3.7, 2.4); camera.lookAt(0, 3.1, -12); camera.updateProjectionMatrix(); G.uCam.value.copy(camera.position); };
resize(); addEventListener('resize', resize);
const axis = new THREE.Vector3(), turn = new THREE.Quaternion(), inv = new THREE.Quaternion(), dir = new THREE.Vector3(); let last = performance.now(), acc = 0;
const onHit = (b, n, s) => { inv.copy(b.o.m.quaternion).invert(); b.o.u.uHit.value.copy(dir.set(...n).applyQuaternion(inv)); b.o.vel += Math.min(11, s * 1.5); };
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now; if (document.hidden) return; G.uTime.value += dt;
  if (raw < .2) slow = slow * .96 + raw * .04; if (++frames > 90 && slow > .021 && cap > .8) { cap = Math.max(.75, cap - .25); frames = 0; slow = 0; resize(); }
  for (const h of held.values()) if (h.moved) h.b.v = h.b.p.map((p, k) => { const v = (h.to[k] - p) * 14; h.b.p[k] += v * dt; return h.b.v[k] * .6 + v * .4; });
  acc += dt; while (acc >= 1 / 120) { step(balls, 1 / 120, { float, time: G.uTime.value, onHit }); acc -= 1 / 120; }
  for (const b of balls) { const o = b.o; o.m.position.set(...b.p); const s = Math.hypot(b.v[0], b.v[2]); if (s > .05 && !b.held) { axis.set(b.v[2], 0, -b.v[0]).normalize(); turn.setFromAxisAngle(axis, s / b.r * dt * (float ? .4 : .9)); o.m.quaternion.premultiply(turn); }
    o.vel += (((b.held ? .7 : 0) - o.press) * 170 - o.vel * 9) * dt; o.press = Math.max(-.35, Math.min(1, o.press + o.vel * dt)); o.u.uPress.value = o.press; const q = 1 - o.press * .08; o.m.scale.set(o.sq[0] * q, o.sq[1] * q, o.sq[2] * q); o.m.geometry.instanceCount = SHELLS; }
  setHour(G, night ? 'night' : 'morning', 1 - Math.exp(-dt * 2.2)); renderer.render(scene, camera);
}
requestAnimationFrame(frame);
