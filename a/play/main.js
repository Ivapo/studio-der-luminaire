import * as THREE from 'three';
import { NOISE, VERT } from '../../shared/wool3d.js';
import { Well } from './well.js';
const $ = s => document.querySelector(s), touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: true, powerPreference: 'high-performance' }); } catch { $('#text').textContent = 'This game needs WebGL, which is turned off in this browser.'; $('#start').hidden = true; throw new Error('WebGL unavailable'); }
const well = new Well(), N = well.size, D = well.depth, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .1, 60), uTime = { value: 0 }; scene.background = new THREE.Color('#12043a');
// Every depth has its own colour, so you can read how full the well is.
const LAYER = ['#ff4fa3', '#ff7a3c', '#ffc928', '#b6d92a', '#2fc58c', '#19b7d8', '#2f7bf0', '#6a4df0', '#b03fe0', '#ff4f6d'].map(c => new THREE.Color(c)).reverse();
const store = { get: () => { try { return +localStorage.getItem('well-best') || 0; } catch { return 0; } }, set: v => { try { localStorage.setItem('well-best', v); } catch {} } };
const world = (x, y, z) => new THREE.Vector3(x - N / 2 + .5, y - N / 2 + .5, -z - .5);

// ---- the well: the wool tunnel of the site, stood on its end
const wallMat = () => new THREE.ShaderMaterial({ uniforms: { uTime }, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: `
  varying vec3 vW;uniform float uTime;${NOISE}
  void main(){float dep=-vW.z;bool fl=dep>${(D - .02).toFixed(2)};vec2 q=fl?vW.xy:vec2(abs(vW.x)>${(N / 2 - .02).toFixed(2)}?vW.y:vW.x,dep);
    float w=fbm(vec3(q*1.1,3.)),fib=n3(vec3(q.x*(fl?20.:26.)+w*18.,q.y*(fl?20.:6.)+w*12.,1.));
    vec3 c=mix(vec3(.10,.012,.32),vec3(.01,.10,.15),dep/${D.toFixed(1)})*(.4+1.1*fib)*(.7+.6*w);
    vec2 g=abs(fract(q+(fl?${(N / 2 % 1).toFixed(1)}:0.))-.5);if(!fl)g.x=abs(fract(q.x+${(N / 2 % 1).toFixed(1)})-.5);float l=smoothstep(.455,.495,max(g.x,g.y)+(fib-.5)*.02);
    c+=mix(vec3(1.,.08,.42),vec3(.04,.5,.85),dep/${D.toFixed(1)})*l*(.35+.5*fib)*(.85+.15*sin(uTime*1.5-dep));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }` });
const box = new THREE.Group(); scene.add(box);
[[[N, D], [0, N / 2, -D / 2], [Math.PI / 2, 0, 0]], [[N, D], [0, -N / 2, -D / 2], [-Math.PI / 2, 0, 0]], [[D, N], [-N / 2, 0, -D / 2], [0, Math.PI / 2, 0]], [[D, N], [N / 2, 0, -D / 2], [0, -Math.PI / 2, 0]], [[N, N], [0, 0, -D], [0, 0, 0]]].forEach(([s, p, r]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(...s), wallMat()); m.position.set(...p); m.rotation.set(...r); box.add(m); });
const rimMat = new THREE.ShaderMaterial({ uniforms: { uTime }, vertexShader: VERT, fragmentShader: `varying vec3 vW;uniform float uTime;${NOISE} void main(){float r=max(abs(vW.x),abs(vW.y))-${(N / 2).toFixed(1)};float w=fbm(vec3(vW.xy*.9,1.)),f=n3(vec3(vW.xy*14.+w*22.,2.));vec3 c=mix(vec3(.12,.012,.36),vec3(.02,.004,.09),smoothstep(0.,5.,r))*(.4+f)+vec3(1.4,.12,.55)*exp(-r*5.)*(.6+.4*f)+vec3(.5,.02,.2)*exp(-r*1.1)*.5;gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` });
const hole = new THREE.Shape([[-40, -40], [40, -40], [40, 40], [-40, 40]].map(p => new THREE.Vector2(...p))); hole.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => new THREE.Vector2(a * N / 2, b * N / 2)))); scene.add(new THREE.Mesh(new THREE.ShapeGeometry(hole), rimMat));

// ---- landed wool: rounded cubes drawn as thin shells of strands
const SH = touch ? 7 : 11, MAX = N * N * D, base = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6), bp = base.attributes.position, bn = base.attributes.normal, v = new THREE.Vector3(), q = new THREE.Vector3();
for (let i = 0; i < bp.count; i++) { v.fromBufferAttribute(bp, i); q.copy(v).clampScalar(-.3, .3); const n = v.clone().sub(q).normalize(); v.copy(q).addScaledVector(n, .145); bp.setXYZ(i, v.x, v.y, v.z); bn.setXYZ(i, n.x, n.y, n.z); }
const cg = new THREE.InstancedBufferGeometry(); cg.index = base.index; cg.setAttribute('position', bp); cg.setAttribute('normal', bn);
const iPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * SH * 4), 4), iCol = new THREE.InstancedBufferAttribute(new Float32Array(MAX * SH * 3), 3); cg.setAttribute('iPos', iPos); cg.setAttribute('iCol', iCol); cg.instanceCount = 0;
const cubes = new THREE.Mesh(cg, new THREE.ShaderMaterial({ vertexShader: `attribute vec4 iPos;attribute vec3 iCol;varying vec3 vC,vN,vL;varying float vS;void main(){vS=iPos.w;vC=iCol;vN=normal;vL=position+iPos.xyz*1.37;gl_Position=projectionMatrix*viewMatrix*vec4(position*1.02+iPos.xyz+normal*vS*.055,1.);}`, fragmentShader: `varying vec3 vC,vN,vL;varying float vS;${NOISE}
  void main(){float s=n3(vL*34.+fbm(vL*3.)*8.)*.7+n3(vL*70.)*.3;if(vS>0.&&s<.3+vS*.4)discard;float k=.42+.6*max(dot(vN,normalize(vec3(.3,.6,.8))),0.)+.25*max(vN.z,0.);vec3 c=mix(vC,vec3(.9,.85,.8),smoothstep(.62,.8,fbm(vL*1.6))*.4);c*=k*(.5+.65*vS+.25*s);gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` })); cubes.frustumCulled = false; scene.add(cubes);
function drawCubes() {
  let n = 0; well.grid.forEach((l, z) => l.forEach((f, i) => { if (!f) return; const p = world(i % N, Math.floor(i / N), z), c = LAYER[z]; for (let s = 0; s < SH; s++, n++) { iPos.setXYZW(n, p.x, p.y, p.z, s / (SH - 1)); iCol.setXYZ(n, c.r, c.g, c.b); } }));
  cg.instanceCount = n; iPos.needsUpdate = iCol.needsUpdate = true;
}

// ---- the falling block: an outline of glowing yarn you can see through
const piece = new THREE.Group(), fill = new THREE.InstancedMesh(new THREE.BoxGeometry(.98, .98, .98), new THREE.MeshBasicMaterial({ color: '#ffd9c9', transparent: true, opacity: .13, depthWrite: false }), 8), yarn = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#fff3ea' }), 96); fill.frustumCulled = yarn.frustumCulled = false; piece.add(fill, yarn); scene.add(piece);
const ghost = new THREE.InstancedMesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshBasicMaterial({ color: '#fff3ea', transparent: true, opacity: .38, depthWrite: false }), 8); ghost.frustumCulled = false; scene.add(ghost);
const flash = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(N, N), new THREE.MeshBasicMaterial({ color: '#fff3ea', transparent: true, opacity: 0, depthWrite: false })); scene.add(m); return m; });
const M = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), off = new THREE.Vector3(), spin = new THREE.Quaternion();
function drawPiece() {
  // Edges shared by blocks on one face are hidden, so only the outline stays.
  const E = new Map(); well.cells.forEach(([x, y, z], i) => { M.setPosition(x, y, -z); fill.setMatrixAt(i, M);
    for (let ax = 0; ax < 3; ax++) for (const s of [-.5, .5]) for (const t of [-.5, .5]) { const e = [x, y, -z]; e[(ax + 1) % 3] += s; e[(ax + 2) % 3] += t; const k = ax + ':' + e.join(); (E.get(k) || E.set(k, { ax, e, by: [] }).get(k)).by.push([x, y, z]); } });
  fill.count = well.cells.length; let n = 0; for (const { ax, e, by } of E.values()) { if (by.length === 4 || (by.length === 2 && by[0].filter((c, i) => c !== by[1][i]).length === 1)) continue; const s = new THREE.Vector3(.042, .042, .042); s.setComponent(ax, 1.03); yarn.setMatrixAt(n++, M.clone().compose(new THREE.Vector3(...e), Q0, s)); } yarn.count = n;
  M.identity(); fill.instanceMatrix.needsUpdate = yarn.instanceMatrix.needsUpdate = true;
  const land = well.landing(), low = new Map(); well.at().forEach(([x, y, z]) => { const k = x + ',' + y; low.set(k, Math.max(low.get(k) ?? -1, z)); }); n = 0;
  for (const [k, z] of low) { const [x, y] = k.split(',').map(Number); ghost.setMatrixAt(n++, new THREE.Matrix4().setPosition(world(x, y, z + land).add(new THREE.Vector3(0, 0, -.44)))); } ghost.count = n; ghost.instanceMatrix.needsUpdate = true;
}
const home = () => world(...well.pos);

// ---- playing
let state = 'ready'; const panel = $('#panel');
const say = (t, p, b) => { $('#title').textContent = t; $('#text').textContent = p; $('#start').textContent = b; panel.hidden = false; $('#start').focus({ preventScroll: true }); };
const score = () => { $('#score').textContent = well.score; $('#layers').textContent = well.layers; $('#best').textContent = Math.max(store.get(), well.score); };
function start() { if (state !== 'paused') { well.reset(); off.set(0, 0, 0); spin.identity(); drawCubes(); } state = 'play'; panel.hidden = true; document.activeElement?.blur(); piece.visible = ghost.visible = true; drawPiece(); score(); }
function pause() { if (state === 'play') { state = 'paused'; say('Paused', 'The block is waiting for you.', 'Continue'); } else if (state === 'paused') start(); }
function landed(r, dropped) {
  if (!r?.locked) return; off.set(0, 0, dropped ? 0 : 0); spin.identity(); r.cleared.forEach((z, i) => { flash[i].position.set(0, 0, -z + .02); flash[i].material.opacity = .95; }); if (!calm) shake = .12 + r.cleared.length * .12; drawCubes(); score();
  if (well.over) { const best = well.score > store.get(); if (best) store.set(well.score); state = 'over'; piece.visible = ghost.visible = false; say(best ? 'Your best yet' : 'The well is full', `You scored ${well.score} and cleared ${well.layers} ${well.layers === 1 ? 'layer' : 'layers'}.`, 'Play again'); } else drawPiece();
}
let shake = 0;
const move = (x, y) => { const a = home(); if (well.move(x, y)) { off.add(a.sub(home())); drawPiece(); } };
const AX = [[1, 0, 0], [0, 1, 0], [0, 0, -1]].map(a => new THREE.Vector3(...a));
const turn = (axis, dir) => { const a = home(); if (well.rotate(axis, dir)) { off.add(a.sub(home())); if (!calm) spin.premultiply(new THREE.Quaternion().setFromAxisAngle(AX[axis], (axis === 2 ? -1 : 1) * dir * Math.PI / 2 * (axis === 2 ? -1 : 1))); drawPiece(); } };
const act = { left: () => move(-1, 0), right: () => move(1, 0), up: () => move(0, 1), down: () => move(0, -1), tipx: () => turn(0, 1), tipy: () => turn(1, 1), spin: () => turn(2, 1), tipxb: () => turn(0, -1), tipyb: () => turn(1, -1), spinb: () => turn(2, -1), drop: () => landed(well.drop(), true) };
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyQ: 'tipx', KeyW: 'tipy', KeyE: 'spin', KeyA: 'tipxb', KeyS: 'tipyb', KeyD: 'spinb', Space: 'drop' };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.code === 'KeyP' || e.code === 'Escape') return pause(); const a = KEYS[e.code]; if (!a || state !== 'play') return; e.preventDefault(); if (e.repeat && !e.code.startsWith('Arrow')) return; act[a](); });
$('#start').onclick = start; $('#pad').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b && state === 'play') { e.preventDefault(); act[b.dataset.a](); } });
$('#pad').addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail === 0 && state === 'play') act[b.dataset.a](); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(); });

const resize = () => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; const top = innerWidth < 640 ? 96 : 40, bottom = touch ? 190 : 30, room = Math.min(innerWidth - 24, innerHeight - top - bottom);
  camera.fov = 2 * Math.atan(innerHeight / room * (N + .3) / 2 / 6.2) * 180 / Math.PI; camera.position.set(0, 0, 6.2); camera.setViewOffset(innerWidth, innerHeight, 0, (bottom - top) / 2, innerWidth, innerHeight); camera.updateProjectionMatrix(); };
resize(); addEventListener('resize', resize);
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000, .05); last = now; if (document.hidden) return; uTime.value += calm ? 0 : dt;
  if (state === 'play') { const a = home(), r = well.tick(dt); if (r?.fell) { off.add(a.sub(home())); drawPiece(); } landed(r); }
  const k = 1 - Math.exp(-dt * 20); off.lerp(v.set(0, 0, 0), k); spin.slerp(Q0, k); piece.position.copy(home()).add(off); piece.quaternion.copy(spin);
  flash.forEach(f => f.material.opacity *= Math.exp(-dt * 6)); shake *= Math.exp(-dt * 12); camera.position.set(Math.sin(now * .07) * shake * .4, Math.cos(now * .09) * shake * .4, 6.2 - shake * .5);
  renderer.render(scene, camera);
}
piece.visible = ghost.visible = false; score(); requestAnimationFrame(frame);
