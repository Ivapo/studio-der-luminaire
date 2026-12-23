import * as THREE from 'three';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
import { PROJECTS } from '../shared/projects.js';
import { openProject } from '../shared/gallery.js';
import { NOISE, FOG, VERT, makeSun, makeWool } from '../shared/wool3d.js';

document.querySelector('#portfolio').innerHTML = Object.entries(PROJECTS).map(([k, p]) =>
  `<section class="project" id="${k}"><div class="pin"><div class="copy"><h2>${p.title}</h2><p>${p.text}</p><button type="button" data-project="${k}">See ${p.title} pictures</button></div></div></section>`).join('');

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600;
const canvas = document.querySelector('#scene');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' }); }
catch { document.documentElement.classList.add('no-webgl'); }
if (renderer) start();

function start() {
  const STEP = 9;                       // metres walked per screen of scroll
  const R0 = small ? 4.1 : 5.7, CY = 2.9;  // radius of the tunnel and height of its centre
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, .1, 260);
  const col = h => new THREE.Color(h);
  const G = { uTime: { value: 0 }, uFog: { value: col('#22086e') }, uCam: { value: new THREE.Vector3() }, uDay: { value: 0 } };

  // Where the lava seam runs across the floor; the camera follows it too.
  const SEAM = `float seam(float z){return sin(z*.21)*.9+sin(z*.53+1.)*.35+sin(z*1.7)*.09;}`;
  const seam = z => Math.sin(z * .21) * .9 + Math.sin(z * .53 + 1) * .35;

  // ---- the tunnel: one round felt tube whose floor curves up into the walls
  const tubeAt = (a, r = R0) => { const y = CY + Math.cos(a) * r; return [Math.sin(a) * r, (y + Math.sqrt(y * y + .5)) / 2]; }; // a = 0 is the top
  const tubeMat = new THREE.ShaderMaterial({ uniforms: G, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: `
    varying vec3 vW;varying vec2 vUv;uniform float uTime;${NOISE}${FOG}${SEAM}
    void main(){
      vec3 p=vW;vec2 q=vUv;float warp=fbm(p*.7);
      // walls: soft padded rings, coloured by the part of the site you are in
      float wf=n3(vec3(q.x*3.5+warp*7.,q.y*26.+warp*22.,2.)),wp=fbm(vec3(q*.55,8.)+warp*.6);
      float ring=abs(sin((p.z+(warp-.5)*1.1)*.62));
      vec3 wall=mix(uFog*.10+vec3(.006,.002,.03),uFog*.95+vec3(.02,.004,.05),smoothstep(.3,.75,wp))*(.45+wf);
      wall*=.42+.75*pow(ring,.55);wall+=uFog.brg*.5*smoothstep(.6,.8,wp)*wf;wall+=vec3(.55,.03,.20)*exp(-p.y*.9)*.4*(.5+wf);
      // floor: the Yakumama rug and its river
      float fp=fbm(vec3(p.x*.8,1.,p.z*.8)+warp),fib=n3(vec3(p.x*22.+warp*30.,3.,p.z*22.-warp*26.));
      vec3 c=mix(vec3(.004,.035,.06),vec3(.02,.17,.19),smoothstep(.25,.75,fp))*(.55+.8*fib);
      float d=abs(p.x-seam(p.z)+(fib-.5)*.16+(warp-.5)*.5),w=.10+.20*pow(n3(vec3(p.z*.35,0.,4.)),2.),pulse=.75+.25*sin(p.z*.9+uTime*2.2);
      c=mix(c,vec3(.75,.16,.03)*(.6+fib),smoothstep(w*4.2,w*1.2,d)*.75);
      c+=vec3(2.4,.12,.42)*smoothstep(w*1.35,w*.35,d)*(.45+fib)*pulse;c+=vec3(.55,.03,.16)*exp(-d*1.6)*.5;
      c=mix(c,wall,smoothstep(.22,1.25,p.y+(warp-.5)*1.1+(fib-.5)*.25));
      gl_FragColor=vec4(fogged(c,vW,.036),1.);
      #include <colorspace_fragment>
    }` });
  const hall = new THREE.Group(); scene.add(hall);

  // ---- glowing yarn along the walls instead of neon tubes
  const yarnMat = c => new THREE.ShaderMaterial({ uniforms: { ...G, uC: { value: c } }, vertexShader: VERT, fragmentShader: `
    varying vec3 vW;varying vec2 vUv;uniform vec3 uC;uniform float uTime;${NOISE}${FOG}
    void main(){float twist=sin(vUv.y*6.283*3.+vW.z*9.);float run=.65+.35*sin(vW.z*.35+uTime*1.3);
    vec3 c=uC*(.55+.45*twist)*run*(.7+.6*n3(vW*vec3(30.,30.,8.)));gl_FragColor=vec4(fogged(c,vW,.03),1.);
    #include <colorspace_fragment>
    }` });

  // ---- sun at the end of the hall, after the studio's own lamp
  const sun = makeSun(G);
  scene.add(sun);

  const { fuzzy, fuzzies, SHELLS } = makeWool(scene, G, small);

  // ---- artworks
  const loader = new THREE.TextureLoader(), clickable = [];
  function hang(name, key, { x, y, z, w, tilt = .62, glow = '#ff4fa3', cut = false }) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -Math.sign(x) * tilt; g.visible = false; scene.add(g);
    loader.load(`../img/${name}.webp`, t => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const h = w * t.image.height / t.image.width;
      const back = new THREE.Mesh(new THREE.PlaneGeometry(w + 3, h + 3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...G, uC: { value: col(glow) }, uS: { value: new THREE.Vector2(w, h) } }, vertexShader: VERT, fragmentShader: `
        varying vec2 vUv;varying vec3 vW;uniform vec3 uC,uCam;uniform vec2 uS;uniform float uTime;
        void main(){vec2 p=(vUv-.5)*(uS+3.);vec2 q=abs(p)-uS*.5+.12;float d=length(max(q,0.));
        float a=exp(-d*2.6)*smoothstep(1.5,.7,d)*exp(-pow(distance(vW,uCam)*.03,1.6));gl_FragColor=vec4(uC*a*.95,1.);
        #include <colorspace_fragment>
        }` })); back.position.z = -.12; g.add(back);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: cut, uniforms: { ...G, uT: { value: t } }, vertexShader: VERT, fragmentShader: `
        varying vec2 vUv;varying vec3 vW;uniform sampler2D uT;${FOG}
        void main(){vec4 c=texture2D(uT,vUv);if(c.a<.03)discard;gl_FragColor=vec4(fogged(c.rgb*.96,vW,.026),c.a);
        #include <colorspace_fragment>
        }` })); m.userData.key = key; g.add(m); if (key) clickable.push(m);
    });
    g.userData.z = z; pieces.push(g); return g;
  }
  const pieces = [];

  // ---- layout: each work sits where its text is on screen
  const vh = () => innerHeight;
  const spot = id => { const e = document.getElementById(id); return 6 - ((e.offsetTop + e.offsetHeight / 2) / vh() - .5) * STEP; };
  const sx = small ? .56 : 1, sw = small ? .74 : 1, up = small ? .75 : 0;
  const P = { a: '#ff1f7a', b: '#0086c9', c: '#d9d400' };
  let end;
  {
    const total = document.documentElement.scrollHeight / vh() - 1; end = 6 - total * STEP;
    const L = 14 - (end - 7); // the tunnel opens just before the sun
    const SIDES = 72, RINGS = Math.ceil(L / 1.5), tp = [], tu = [], ti = [];
    for (let r = 0; r <= RINGS; r++) for (let k = 0; k <= SIDES; k++) { const a = (k / SIDES * 2 - 1) * Math.PI, [x, y] = tubeAt(a), z = 14 - L * r / RINGS; tp.push(x, y, z); tu.push(z, a * R0); }
    for (let r = 0; r < RINGS; r++) for (let k = 0; k < SIDES; k++) { const n = r * (SIDES + 1) + k, m = n + SIDES + 1; ti.push(n, m, n + 1, m, m + 1, n + 1); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2)); tg.setIndex(ti); hall.add(new THREE.Mesh(tg, tubeMat));
    // yarn follows the curve of the wall and winds slowly around it
    [[-.75, [2.2, .12, .75]], [-1.9, [2.3, .45, .06]], [.6, [.12, .9, 2.0]], [1.85, [2.2, .12, .75]]].forEach(([a, c], i) => {
      const pts = []; for (let k = 0; k <= 160; k++) { const [x, y] = tubeAt(a + Math.sin(k * .3 + i * 2) * .07 + Math.sin(k * .11 + i) * .16, R0 - .14); pts.push(new THREE.Vector3(x, y, 14 - L * k / 160)); }
      hall.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 900, .045, 6), yarnMat(new THREE.Color(...c))));
    });
    sun.position.set(0, small ? 4.6 : 3.6, end - 17);
    const cloud = fuzzy({ r: 2.1, pos: [2.6, small ? 5.2 : 4.3, end - 13.5], kind: 2, squash: [1.35, .72, .8], a: '#3a12b8', b: '#1c0870', c: '#5a0a78', len: .11, detail: small ? 14 : 22, seed: 7 }); cloud.float = .15; cloud.spin = 0;

    // entrance: rocks on the floor
    const R = (r, x, y, z, s, seed) => fuzzy({ r, pos: [x, y, z], squash: s, seed, ...P });
    R(1.3, small ? 1.1 : 3.5, .8, -2.6, [1.25, .85, 1], 3.2); R(.55, small ? -1 : 1.5, .4, -.9, [1.15, .85, 1], 11.4); R(.42, small ? .5 : 2.7, .28, .3, [1.2, .8, 1], 24.1);
    R(.9, small ? -1.8 : -3.6, .6, -8.5, [1.2, .8, 1], 33);

    let z = spot('bio'); hang('portrait', null, { x: 2.7 * sx, y: 2.75 + up, z: z - 6.2, w: 3.7 * sw, glow: '#ff6a2b' });
    hang('making', null, { x: -4.1 * sx, y: 3.3 + up, z: z - 12, w: 2.6 * sw, glow: '#1fb4ff' });
    z = spot('homo-lazy'); for (let i = 0; i < 5; i++) { const o = R(.32 + (i % 3) * .16, (i % 2 ? 1 : -1) * (2.2 + i * .35) * sx, 1.2 + i * .85, z - 6 - i * 1.6, [1.1, .85, 1], i * 9 + 2); o.float = .25; }

    z = spot('playground'); hang('playground-climb', 'playground', { x: 2.5 * sx, y: 3 + up, z: z - 6.3, w: 4.3 * sw });
    hang('playground-night', 'playground', { x: -3.6 * sx, y: 3.6 + up, z: z - 9.5, w: 3 * sw, glow: '#8a3cff' }); hang('playground-sleep', 'playground', { x: 3.7 * sx, y: 3.2 + up, z: z - 12.5, w: 3.6 * sw });
    if (!small) { R(.7, 1.5, .5, z - 7.4, [1.25, .85, 1], 41); R(.45, 3.9, .32, z - 4.6, [1.2, .85, 1], 52); }

    z = spot('woolographic'); hang('cut-woolo-sun', 'woolographic', { x: -2.5 * sx, y: 3 + up, z: z - 6.3, w: 3.5 * sw, cut: true, glow: '#ff8a1f' });
    hang('cut-woolo-coast', 'woolographic', { x: 3.4 * sx, y: 3.5 + up, z: z - 9.6, w: 3 * sw, cut: true, glow: '#19b7d8' }); hang('cut-woolo-night', 'woolographic', { x: -3.6 * sx, y: 3.4 + up, z: z - 12.6, w: 3.2 * sw, cut: true, glow: '#ff3f6a' });

    z = spot('meteoros'); hang('meteoros-sun', 'meteoros', { x: 2.7 * sx, y: 3 + up, z: z - 6.6, w: 3.6 * sw, glow: '#ff6a2b' }); hang('cut-meteor', 'meteoros', { x: -3.4 * sx, y: 3.9 + up, z: z - 10, w: 2.4 * sw, cut: true });
    [['#ffd21f', '#ff5a1f', '#e0104f'], ['#2a1ab8', '#5a1280', '#e01050'], ['#ff2f7f', '#a01090', '#20106a'], ['#1fc0c8', '#1f4fd0', '#1a0a60']].forEach((c, i) => {
      const o = fuzzy({ r: [.75, .5, .36, .6][i], pos: [[-.4, 1.2, -1.2, .7][i] * (small ? .8 : 1), [3.6, 4.9, 4.9, 2.5][i] + up, z - [8.5, 6.8, 5.6, 12][i]], kind: 1, a: c[0], b: c[1], c: c[2], seed: i * 7 + 1, len: .06 }); o.float = .3; o.meteor = true;
    });

    z = spot('yakumama'); hang('yakumama-cloud', 'yakumama', { x: -2.6 * sx, y: 3.05 + up, z: z - 6.4, w: 3 * sw, glow: '#19b7d8' }); hang('cut-yakumama', 'yakumama', { x: 3.5 * sx, y: 3.2 + up, z: z - 9.8, w: 3 * sw, cut: true });
    const yc = fuzzy({ r: .95, pos: [.3, 4.5 + up * .5, z - 8], kind: 2, squash: [1.5, .7, .9], a: '#cfc3e6', b: '#ff4f98', c: '#5b6fb0', seed: 19, len: .1 }); yc.float = .12;
    rainZ = z - 8;
    z = spot('light'); hang('light', 'light', { x: 2.6 * sx, y: 3 + up, z: z - 6.4, w: 3.1 * sw, glow: '#ffa21f' });
    if (!small) R(1, 4, .7, end - 6, [1.25, .85, 1], 61); if (!small) R(.5, 2.3, .38, end - 4.6, [1.2, .85, 1], 72);
    hang('sun-cloud-tall', 'light', { x: -3.5 * sx, y: 3.5 + up, z: z - 10.5, w: 2.7 * sw, glow: '#ff4fa3' });
  }
  var rainZ;

  // ---- metal rain, only around Yakumama
  const N = small ? 260 : 620, rp = new Float32Array(N * 6), re = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { const x = (Math.random() * 2 - 1) * R0 * .85, z = (Math.random() * 2 - 1) * 8, y = Math.random() * 9; rp.set([x, y, z, x, y, z], i * 6); re[i * 2 + 1] = 1; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('e', new THREE.BufferAttribute(re, 1));
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: G, vertexShader: `attribute float e;uniform float uTime;varying float a;void main(){vec3 p=position;float s=2.6+fract(p.x*7.3)*1.6;float top=${CY.toFixed(1)}+sqrt(${(R0 * R0).toFixed(2)}-p.x*p.x);p.y=mod(p.y-uTime*s,top)+e*.22;a=e*smoothstep(8.,4.,abs(p.z));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, fragmentShader: `varying float a;void main(){gl_FragColor=vec4(vec3(.45,.95,1.1)*a*.75,1.);
    #include <colorspace_fragment>
    }` }));
  rain.position.z = rainZ; rain.frustumCulled = false; scene.add(rain);

  // ---- pointer: press the rocks, open the works
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2(9, 9), sph = new THREE.Sphere(), hit = new THREE.Vector3(); let down = null, mx = 0, my = 0;
  const pick = e => {
    nd.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(nd, camera);
    let best = null, bd = 60;
    for (const o of fuzzies) { if (!o.m.visible) continue; sph.set(o.m.position, o.r * 1.08); if (ray.ray.intersectSphere(sph, hit)) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = { o, p: hit.clone() }; } } }
    const w = ray.intersectObjects(clickable.filter(m => m.parent.visible))[0];
    return w && w.distance < bd && w.distance < 22 ? { key: w.object.userData.key } : best;
  };
  const press = b => { const l = b.o.m.worldToLocal(b.p.clone()).normalize(); b.o.u.uHit.value.copy(l); b.o.held = true; b.o.rv += (b.p.x < b.o.m.position.x ? 1 : -1) * .9; };
  // Text sits above the canvas but lets the pointer through, so listen on the window.
  const free = e => !e.target.closest('a,button,dialog');
  addEventListener('pointerdown', e => { if (!free(e)) return; down = { b: pick(e), x: e.clientX, y: e.clientY }; if (down.b?.o) press(down.b); });
  addEventListener('pointerup', e => { fuzzies.forEach(o => o.held = false); if (down?.b?.key && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 && free(e)) openProject(down.b.key); down = null; });
  addEventListener('pointercancel', () => { fuzzies.forEach(o => o.held = false); down = null; });
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; if (e.pointerType === 'mouse') document.documentElement.style.cursor = free(e) && pick(e) ? 'pointer' : ''; });

  // ---- the gradient you walk through
  const stops = [['entrance', '#22086e'], ['bio', '#4a0a94'], ['homo-lazy', '#7d0b7c'], ['playground', '#a01060'], ['woolographic', '#a8302a'], ['meteoros', '#1b1f9c'], ['yakumama', '#04606a'], ['light', '#8f3a08'], ['contact', '#5a0a8c']].map(([id, c]) => [document.getElementById(id), col(c)]);
  let composer, bloom, cap = small ? 1.5 : 1.6, plain = small;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio, cap); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 74 : 58; camera.updateProjectionMatrix();
    if (!plain) {
      if (!composer) { composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .5, .6, 1); composer.addPass(bloom); composer.addPass(new OutputPass()); }
      composer.setPixelRatio(dpr); composer.setSize(innerWidth, innerHeight);
    }
  };
  resize(); addEventListener('resize', resize);

  const links = [...document.querySelectorAll('nav a')], areas = ['bio', 'portfolio', 'contact'].map(i => document.getElementById(i));
  let cur = scrollY / vh(), last = performance.now(), sxm = 0, sym = 0, slow = 0, frames = 0;
  const fogT = new THREE.Color();
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now; if (document.hidden) return;
    if (document.querySelector('dialog[open]')) return;
    // On slower machines give up sharpness first, then the bloom.
    if (raw < .2) slow = slow * .96 + raw * .04;
    if (++frames > 90 && slow > .021 && (cap > .8 || !plain)) { if (cap > 1) cap = Math.max(1, cap - .3); else if (!plain) { plain = true; composer = null; } else cap = .75; frames = 0; slow = 0; resize(); }
    const target = scrollY / vh(); cur += calm ? target - cur : (target - cur) * (1 - Math.exp(-dt * 7));
    if (!calm) G.uTime.value += dt;
    const t = G.uTime.value, z = 6 - cur * STEP;
    sxm += (mx - sxm) * dt * 3; sym += (my - sym) * dt * 3;
    const sway = calm ? 0 : seam(z) * .3, fade = THREE.MathUtils.smoothstep(z - end, 0, 14);
    camera.position.set(sway * fade + (calm ? 0 : sxm * .25), 2.1 - (calm ? 0 : sym * .12), z);
    camera.lookAt((sway * .4) * fade + (calm ? 0 : sxm * .7), 2.5 + (small ? .5 : 0) + (1 - fade) * .5, z - 10); G.uCam.value.copy(camera.position);
    const y = cur * vh() + vh() * .5; let i = 0; while (i < stops.length - 1 && stops[i + 1][0].offsetTop + stops[i + 1][0].offsetHeight * .3 < y) i++;
    fogT.copy(stops[i][1]); G.uFog.value.lerp(fogT, calm ? 1 : 1 - Math.exp(-dt * 1.6)); scene.background = G.uFog.value;
    for (const g of pieces) g.visible = g.userData.z < z + 2 && g.userData.z > z - 46;
    rain.visible = Math.abs(rainZ - z) < 34;
    for (const o of fuzzies) {
      const far = z - o.home.z; o.m.visible = far > -2 && far < 34 || (o.m === fuzzies[0].m && far > 0 && far < 80);
      if (!o.m.visible) continue;
      o.m.geometry.instanceCount = far > 18 ? Math.ceil(SHELLS / 2) : SHELLS;
      const goal = o.held ? 1 : 0; o.vel += ((goal - o.press) * 150 - o.vel * 9) * dt; o.press += o.vel * dt; o.u.uPress.value = o.press; o.m.scale.set(o.sq[0] * (1 + o.press * .14), o.sq[1] * (1 - o.press * .3), o.sq[2] * (1 + o.press * .14));
      o.rv *= Math.exp(-dt * 1.4); if (!calm) { o.m.rotation.y += (o.rv + (o.float ? o.spin : 0)) * dt; o.m.position.y = o.home.y + Math.sin(t * .8 + o.phase) * o.float; }
    }
    document.documentElement.classList.toggle('inside', target > .7);
    const at = scrollY + vh() * .5; let k = -1; areas.forEach((a, n) => { if (a.offsetTop <= at) k = n; }); if (at > areas[0].offsetTop + areas[0].offsetHeight && k === 0) k = -1;
    links.forEach((l, n) => n === k ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
    composer ? composer.render() : renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
