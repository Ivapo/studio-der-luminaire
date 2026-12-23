import * as THREE from 'three';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
import { PROJECTS } from '../shared/projects.js';
import { openProject } from '../shared/gallery.js';
import { NOISE, FOG, VERT, makeWool } from '../shared/wool3d.js';
import { buildHall, makeAir, setHour, HOURS, HALL } from './hall.js';

document.querySelector('#portfolio').innerHTML = Object.entries(PROJECTS).map(([k, p]) =>
  `<section class="project" id="${k}"><div class="pin"><div class="label"><h2>${p.title}</h2><p>${p.text}</p><button type="button" data-project="${k}">See ${p.title} pictures</button></div></div></section>`).join('');

// Where you stand and what you look at in each part of the hall, and what time it is.
const STOPS = [
  ['entrance', [0, 3, 1.2], [0, 3.5, -30], 'morning', 0], ['bio', [2.6, 2.7, -8.6], [10.8, 3, -10.4], 'late', 1],
  ['playground', [.6, 2.7, -7], [-3.6, 2.2, -16], 'noon', 1], ['woolographic', [1.6, 3.1, -22.6], [10.8, 3.5, -24.4], 'gold', 1],
  ['meteoros', [1.6, 3, -20.5], [-6.4, 4.2, -24.9], 'sunset', 1], ['yakumama', [2.6, 4, -25.8], [-3.2, 1.9, -33.2], 'blue', 1],
  ['light', [2.6, 2.9, -31.4], [10.8, 3.4, -33.8], 'dusk', 1], ['contact', [0, 2.9, -25.5], [0, 4.3, -42], 'night', 1],
].map(([id, p, l, hour, shift]) => ({ id, p: new THREE.Vector3(...p), l: new THREE.Vector3(...l), hour, shift, day: HOURS[hour][0] }));

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = Math.min(innerWidth, innerHeight) < 600;
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('#scene'), antialias: !small, powerPreference: 'high-performance' }); }
catch { document.documentElement.classList.add('no-webgl'); }
if (renderer) start();

function start() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, .1, 120), G = makeAir(); setHour(G, 'morning');
  buildHall(scene, G);
  const { fuzzy, fuzzies, SHELLS } = makeWool(scene, G, small), loader = new THREE.TextureLoader(), clickable = [];

  // ---- works on the walls, or hanging from the ceiling on yarn
  function hang(name, key, { p, w, ry = 0, cut = false, glow = '#ff4fa3', yarn = false }) {
    const g = new THREE.Group(); g.position.set(...p); g.rotation.y = ry; scene.add(g);
    loader.load(`../img/${name}.webp`, t => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const h = w * t.image.height / t.image.width;
      const back = new THREE.Mesh(new THREE.PlaneGeometry(w + 3, h + 3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...G, uC: { value: new THREE.Color(glow) }, uS: { value: new THREE.Vector2(w, h) } }, vertexShader: VERT, fragmentShader: `
        varying vec2 vUv;uniform vec3 uC;uniform vec2 uS;uniform float uDay;
        void main(){vec2 p=(vUv-.5)*(uS+3.);vec2 q=abs(p+vec2(0.,.12*uDay))-uS*.5+.12;float d=length(max(q,0.));float a=exp(-d*mix(2.4,5.,uDay))*smoothstep(1.4,.6,d);
        gl_FragColor=vec4(mix(uC*1.1,vec3(.12,.03,.12),smoothstep(.25,.6,uDay)),a*mix(.85,.42,uDay));
        #include <colorspace_fragment>
        }` })); back.position.z = -.06; if (!yarn) g.add(back);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: cut, side: THREE.DoubleSide, uniforms: { ...G, uT: { value: t } }, vertexShader: VERT, fragmentShader: `
        varying vec2 vUv;varying vec3 vW;uniform sampler2D uT;${FOG}
        void main(){vec4 c=texture2D(uT,vUv);if(c.a<.03)discard;gl_FragColor=vec4(fogged(c.rgb*.97,vW,.0125),c.a);
        #include <colorspace_fragment>
        }` })); m.userData.key = key; m.renderOrder = 2; g.add(m); if (key) clickable.push(m);
      if (yarn) for (const s of [-1, 1]) { const len = HALL.h - p[1] - h / 2, y = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, len, 5), new THREE.MeshBasicMaterial({ color: glow })); y.position.set(s * w * .42, h / 2 + len / 2, 0); g.add(y); }
    });
  }
  const R = -Math.PI / 2, L = Math.PI / 2, x = HALL.hw - .12;
  hang('portrait', null, { p: [x, 3.3, -9.2], w: 4, ry: R, glow: '#ff6a2b' }); hang('making', null, { p: [x, 3.6, -14], w: 2.7, ry: R, glow: '#1fb4ff' });
  hang('playground-climb', 'playground', { p: [-5.6, 4.9, -17], w: 4.2, ry: .35, yarn: true, glow: '#ff4fa3' }); hang('playground-night', 'playground', { p: [-2, 4.9, -18.4], w: 2.8, ry: -.1, yarn: true, glow: '#8a5cff' });
  hang('cut-woolo-sun', 'woolographic', { p: [x, 3.7, -20], w: 3.6, ry: R, cut: true, glow: '#ff8a1f' }); hang('cut-woolo-coast', 'woolographic', { p: [x, 3.7, -24.3], w: 3.2, ry: R, cut: true, glow: '#19b7d8' }); hang('cut-woolo-night', 'woolographic', { p: [x, 3.7, -28.6], w: 3.4, ry: R, cut: true, glow: '#ff3f6a' });
  hang('meteoros-sun', 'meteoros', { p: [-x, 3.9, -24.5], w: 3.2, ry: L, glow: '#ff6a2b' });
  hang('light', 'light', { p: [x, 3.6, -33.3], w: 2.7, ry: R, glow: '#ffa21f' });

  // ---- Playground 3000 in the middle of the room
  const P = { a: '#ff1f7a', b: '#0086c9', c: '#d9d400' }, rock = (r, x, y, z, s, seed) => fuzzy({ r, pos: [x, y, z], squash: s, seed, len: .055 / Math.max(1, r * .85), dens: 58 * Math.max(1, r * .85), ...P });
  rock(1.9, -4.2, 1.15, -16, [1.35, .8, 1], 3.2); rock(1.05, -1.9, .7, -14.4, [1.25, .8, 1], 41); rock(.62, -5.9, .42, -13.4, [1.2, .85, 1], 11.4); rock(.45, -3.4, .3, -12.6, [1.2, .8, 1], 24.1); rock(.38, -.7, .26, -12.7, [1.15, .85, 1], 52); rock(.7, 3.6, .48, -5.6, [1.25, .85, 1], 61);
  rock(1.1, 4.8, .75, -36, [1.3, .8, 1], 72); rock(.55, 2.9, .38, -34.4, [1.2, .85, 1], 33);
  // ---- Meteoros, hanging in the air
  [[.95, -4.6, 4.9, -24, '#ffd21f', '#ff5a1f', '#e0104f'], [.55, -2.6, 6.1, -23, '#2a1ab8', '#7a1590', '#e01050'], [.42, -2.4, 3.1, -27, '#ff2f7f', '#a01090', '#20106a'], [.65, -6.9, 6.3, -26, '#1fc0c8', '#1f4fd0', '#1a0a60'], [.36, -4.4, 6.9, -26, '#ff8a1f', '#ff3f6a', '#7a1590']].forEach(([r, x, y, z, a, b, c], i) => { const o = fuzzy({ r, pos: [x, y, z], kind: 1, a, b, c, seed: i * 7 + 1, len: .06 }); o.float = .22; });

  // ---- Yakumama: the rug has real hills, and rains under its cloud
  const rug = new THREE.PlaneGeometry(4.5, 6, 70, 90), rp = rug.attributes.position, hills = [[.35, .72, .2, .55], [.2, .27, .13, .3], [.76, .3, .19, .45]];
  for (let i = 0; i < rp.count; i++) { const u = rp.getX(i) / 4.5 + .5, v = rp.getY(i) / 6 + .5; rp.setZ(i, hills.reduce((h, [a, b, s, k]) => h + k * Math.exp(-(((u - a) / s) ** 2 + ((v - b) / s * 1.33) ** 2) * 1.6), .05)); }
  loader.load('../img/cut-yakumama.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(rug, new THREE.ShaderMaterial({ transparent: true, uniforms: { ...G, uT: { value: t } }, vertexShader: VERT, fragmentShader: `
    varying vec2 vUv;varying vec3 vW;uniform sampler2D uT;uniform float uDay;${FOG}
    void main(){vec4 c=texture2D(uT,vUv);if(c.a<.5)discard;float hot=smoothstep(.1,.35,c.r-c.g);vec3 k=c.rgb*1.15+vec3(1.5,.12,.3)*hot*(1.-uDay)*.7;gl_FragColor=vec4(fogged(k,vW,.0125),1.);
    #include <colorspace_fragment>
    }` })); m.rotation.set(-Math.PI / 2, 0, .22); m.position.set(-3.4, .02, -33); m.userData.key = 'yakumama'; scene.add(m); clickable.push(m); });
  const cloud = fuzzy({ r: 1.25, pos: [-3.4, 4.5, -33], kind: 2, squash: [1.5, .68, .95], a: '#d9cfee', b: '#ff5fa2', c: '#5b6fb0', seed: 19, len: .06 }); cloud.float = .12;
  const N = small ? 90 : 170, d = new Float32Array(N * 6), e = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()), X = Math.cos(a) * q * 1.7, Z = Math.sin(a) * q * 1.1, Y = Math.random() * 4; d.set([X, Y, Z, X, Y, Z], i * 6); e[i * 2 + 1] = 1; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(d, 3)); rg.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: G, vertexShader: `attribute float e;uniform float uTime;varying float a;void main(){vec3 p=position;p.y=mod(p.y-uTime*(2.4+fract(p.x*7.3)*1.4),4.)+e*.2;a=e;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, fragmentShader: `varying float a;uniform float uDay;void main(){gl_FragColor=vec4(mix(vec3(.6,1.2,1.4),vec3(.15,.3,.5),uDay),a*.75);
    #include <colorspace_fragment>
    }` })); rain.position.set(-3.4, .2, -33); rain.frustumCulled = false; scene.add(rain);
  const sunCloud = fuzzy({ r: 1.5, pos: [1.8, 5.3, -37.9], kind: 2, squash: [1.4, .68, .8], a: '#3a12b8', b: '#1c0870', c: '#5a0a78', len: .1, detail: small ? 13 : 20, seed: 7 }); sunCloud.float = .14; sunCloud.spin = 0;

  // ---- pointer
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), sph = new THREE.Sphere(), hit = new THREE.Vector3(); let down = null, mx = 0, my = 0;
  const free = e => !e.target.closest('a,button,dialog,.label');
  const pick = e => { nd.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(nd, camera); let best = null, bd = 30;
    for (const o of fuzzies) { sph.set(o.m.position, o.r * 1.05); if (ray.ray.intersectSphere(sph, hit)) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = { o, p: hit.clone() }; } } }
    const w = ray.intersectObjects(clickable)[0]; return w && w.distance < bd ? { key: w.object.userData.key } : best; };
  addEventListener('pointerdown', e => { if (!free(e)) return; const b = pick(e); down = { b, x: e.clientX, y: e.clientY }; if (b?.o) { b.o.u.uHit.value.copy(b.o.m.worldToLocal(b.p.clone()).normalize()); b.o.held = true; b.o.rv += b.p.x < b.o.m.position.x ? .9 : -.9; } });
  const up = () => fuzzies.forEach(o => o.held = false);
  addEventListener('pointerup', e => { up(); if (down?.b?.key && free(e) && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) openProject(down.b.key); down = null; }); addEventListener('pointercancel', () => { up(); down = null; });
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; if (e.pointerType === 'mouse') document.documentElement.style.cursor = free(e) && pick(e) ? 'pointer' : ''; });

  // ---- size and quality
  let composer, bloom, cap = small ? 1.5 : 1.6, plain = small, slow = 0, frames = 0;
  const resize = () => { const dpr = Math.min(devicePixelRatio, cap); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 76 : 56;
    if (!plain) { if (!composer) { composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .45, .6, 1); composer.addPass(bloom); composer.addPass(new OutputPass()); } composer.setPixelRatio(dpr); composer.setSize(innerWidth, innerHeight); } };
  resize(); addEventListener('resize', resize);

  STOPS.forEach(s => { s.el = document.getElementById(s.id); s.pin = s.el.querySelector('.pin'); });
  document.documentElement.classList.add('walk');
  // The route is one curve through all the stops, so there are no corners in it.
  const path = new THREE.CatmullRomCurve3(STOPS.map(s => s.p), false, 'catmullrom', .5), gaze = new THREE.CatmullRomCurve3(STOPS.map(s => s.l), false, 'catmullrom', .5);
  // Cards are faded out while you are elsewhere; keyboard focus walks you to them.
  document.querySelector('main').addEventListener('focusin', e => { const n = STOPS.findIndex(s => s.el.contains(e.target)); if (n > 0 && STOPS[n].pin.classList.contains('away')) scrollTo({ top: n === STOPS.length - 1 ? 1e6 : STOPS[n].el.offsetTop + STOPS[n].el.offsetHeight / 2 - innerHeight / 2 }); });
  const links = [...document.querySelectorAll('nav a')], areas = ['bio', 'portfolio', 'contact'].map(i => document.getElementById(i)), root = document.documentElement;
  let cur = scrollY, last = performance.now(), sx = 0, sy = 0, first = true; const pos = new THREE.Vector3(), look = new THREE.Vector3(), side = new THREE.Vector3();
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now; if (document.hidden || document.querySelector('dialog[open]')) return;
    if (raw < .2) slow = slow * .96 + raw * .04;
    if (++frames > 90 && slow > .021 && (cap > .8 || !plain)) { if (cap > 1) cap = Math.max(1, cap - .3); else if (!plain) { plain = true; composer = null; } else cap = .75; frames = 0; slow = 0; resize(); }
    cur += calm || first ? scrollY - cur : (scrollY - cur) * (1 - Math.exp(-dt * 5)); if (!calm) G.uTime.value += dt; const t = G.uTime.value;
    const H = innerHeight, mid = e => e.offsetTop + e.offsetHeight / 2 - H / 2, at = STOPS.map((s, n) => n ? n === STOPS.length - 1 ? document.documentElement.scrollHeight - H : mid(s.el) : 0);
    let i = 0; while (i < STOPS.length - 2 && at[i + 1] <= cur) i++;
    const A = STOPS[i], B = STOPS[i + 1], q = THREE.MathUtils.clamp((cur - at[i]) / (at[i + 1] - at[i]), 0, 1);
    const k = q - .55 * Math.sin(q * Math.PI * 2) / (Math.PI * 2), along = (i + k) / (STOPS.length - 1); // slower near a work, never still
    path.getPoint(along, pos); gaze.getPoint(along, look);
    STOPS.forEach((s, n) => { const d = i + q - n, o = 1 - THREE.MathUtils.smoothstep(Math.abs(d), .3, .47); if (o === s.o) return; s.o = o; s.pin.style.opacity = o; s.pin.style.transform = calm ? '' : `translate3d(0,${(-Math.sign(d) * (1 - o) * 5).toFixed(2)}vh,0)`; s.pin.classList.toggle('away', o < .5); }); sx += (mx - sx) * dt * 3; sy += (my - sy) * dt * 3;
    camera.position.copy(pos); camera.lookAt(look);
    if (!calm) { side.set(1, 0, 0).applyQuaternion(camera.quaternion); camera.position.addScaledVector(side, sx * .35); camera.position.y -= sy * .15; camera.lookAt(look.addScaledVector(side, sx * .5)); }
    const shift = A.shift + (B.shift - A.shift) * k, tall = camera.aspect < 1; camera.setViewOffset(innerWidth, H, tall ? 0 : -innerWidth * .13 * shift, tall ? H * .17 * shift : 0, innerWidth, H); camera.updateProjectionMatrix(); G.uCam.value.copy(camera.position);
    setHour(G, A.hour); setHour(G, B.hour, THREE.MathUtils.smoothstep(k, 0, 1)); first = false; // the light follows the scroll
    for (const o of fuzzies) { const far = o.home.distanceTo(camera.position); o.m.geometry.instanceCount = far > 16 ? Math.ceil(SHELLS / 2) : SHELLS;
      o.vel += (((o.held ? 1 : 0) - o.press) * 150 - o.vel * 9) * dt; o.press += o.vel * dt; o.u.uPress.value = o.press; o.m.scale.set(o.sq[0] * (1 + o.press * .14), o.sq[1] * (1 - o.press * .3), o.sq[2] * (1 + o.press * .14));
      o.rv *= Math.exp(-dt * 1.4); if (!calm) { o.m.rotation.y += (o.rv + (o.float ? o.spin : 0)) * dt; o.m.position.y = o.home.y + Math.sin(t * .8 + o.phase) * o.float; } }
    root.classList.toggle('inside', scrollY > H * .45); root.classList.toggle('night', G.uDay.value < .5);
    const y = scrollY + H * .5; let n = -1; areas.forEach((a, q) => { if (a.offsetTop <= y) n = q; }); links.forEach((l, q) => q === n ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
    if (bloom) bloom.strength = .5 * (1 - G.uDay.value);
    composer ? composer.render() : renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
