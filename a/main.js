import * as THREE from 'three';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
import { PROJECTS } from '../shared/projects.js';
import { openProject } from '../shared/gallery.js';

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
  const HW = small ? 3.6 : 5.6, H = 6;  // half width and height of the hall
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, .1, 260);
  const col = h => new THREE.Color(h);
  const G = { uTime: { value: 0 }, uFog: { value: col('#22086e') }, uCam: { value: new THREE.Vector3() } };

  const NOISE = `
  float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fbm(vec3 p){return n3(p)*.5+n3(p*2.1)*.3+n3(p*4.3)*.2;}`;
  const FOG = `uniform vec3 uFog,uCam;vec3 fogged(vec3 c,vec3 w,float d){float f=1.-exp(-pow(distance(w,uCam)*d,1.6));return mix(c,uFog,f);}`;
  const VERT = `varying vec3 vW;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
  // Where the lava seam runs across the floor; the camera follows it too.
  const SEAM = `float seam(float z){return sin(z*.21)*.9+sin(z*.53+1.)*.35+sin(z*1.7)*.09;}`;
  const seam = z => Math.sin(z * .21) * .9 + Math.sin(z * .53 + 1) * .35;

  // ---- hall, sized after layout
  const hallMat = floor => new THREE.ShaderMaterial({
    uniforms: G, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: `
    varying vec3 vW;uniform float uTime;${NOISE}${FOG}${SEAM}
    void main(){
      vec3 p=vW; float warp=fbm(p*.7);
      ${floor ? `
      float puff=fbm(vec3(p.x*.8,1.,p.z*.8)+warp);
      float fib=n3(vec3(p.x*22.+warp*30.,3.,p.z*22.-warp*26.));
      vec3 c=mix(vec3(.004,.035,.06),vec3(.02,.17,.19),smoothstep(.25,.75,puff))*(.55+.8*fib);
      float d=abs(p.x-seam(p.z)+(fib-.5)*.16+(warp-.5)*.5);
      float w=.10+.20*pow(n3(vec3(p.z*.35,0.,4.)),2.);
      float pulse=.75+.25*sin(p.z*.9+uTime*2.2);
      c=mix(c,vec3(.75,.16,.03)*(.6+fib),smoothstep(w*4.2,w*1.2,d)*.75);
      c+=vec3(2.4,.12,.42)*smoothstep(w*1.35,w*.35,d)*(.45+fib)*pulse;
      c+=vec3(.55,.03,.16)*exp(-d*1.6)*.5;`
      : `
      float side=abs(p.x)>${(HW - .3).toFixed(2)}?1.:0.;
      vec2 q=side>.5?vec2(p.z,p.y):vec2(p.z,p.x);
      float fib=n3(vec3(q.x*3.5+warp*7.,q.y*26.+warp*22.,2.));
      float puff=fbm(vec3(q*.55,8.)+warp*.6);
      vec3 c=mix(uFog*.10+vec3(.006,.002,.03),uFog*.95+vec3(.02,.004,.05),smoothstep(.3,.75,puff))*(.45+fib);
      c+=vec3(.55,.03,.20)*exp(-p.y*1.1)*.35*side*(.5+fib);
      c+=uFog.brg*.5*smoothstep(.6,.8,puff)*fib;`}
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
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: G, vertexShader: VERT, fragmentShader: `
    varying vec2 vUv;uniform float uTime;${NOISE}
    void main(){vec2 p=(vUv-.5)*40.;float r=length(p)/5.4;float f=n3(vec3(p*7.,uTime*.15));
    vec3 c=mix(vec3(1.25,.12,.55),vec3(1.5,.16,.05),smoothstep(.1,.86,r));c+=vec3(.9,.28,.0)*exp(-pow((r-.95)*13.,2.));
    c*=.93+.14*f;float a=smoothstep(1.02,.985,r);vec3 halo=vec3(.75,.05,.30)*exp(-max(r-1.,0.)*2.1)*smoothstep(3.6,1.6,r);
    gl_FragColor=vec4(mix(halo,c,a),max(a,exp(-max(r-1.,0.)*2.1)*smoothstep(3.6,1.6,r)));
    #include <colorspace_fragment>
    }` }));
  scene.add(sun);

  // ---- fuzzy wool: many thin shells, each keeping only the strands that reach it
  const SHELLS = small ? 14 : 24;
  const shellId = new Float32Array(SHELLS).map((_, i) => i / (SHELLS - 1));
  const fuzzies = [];
  // Rock and cloud shapes are worked out once here, not on every frame.
  const fr = v => v - Math.floor(v), sm = f => f * f * (3 - 2 * f);
  const h3 = (x, y, z) => { x = fr(x * .3183099 + .1) * 17; y = fr(y * .3183099 + .1) * 17; z = fr(z * .3183099 + .1) * 17; return fr(x * y * z * (x + y + z)); };
  const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = sm(x - i), v = sm(y - j), w = sm(z - k), L = (a, b, t) => a + (b - a) * t;
    return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); };
  function rockGeometry(kind, seed, detail) {
    const src = new THREE.IcosahedronGeometry(1, detail).attributes.position, seen = new Map(), dir = [], pos = [], comb = [], index = [];
    for (let i = 0; i < src.count; i++) {
      const x = src.getX(i), y = src.getY(i), z = src.getZ(i), key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
      if (!seen.has(key)) {
        seen.set(key, dir.length / 3);
        const c = kind > 1, a = c ? 2.6 : 1.5, l = n3(x * a + seed, y * a + seed, z * a + seed);
        const d = 1 + ((c ? 1 - Math.abs(l * 2 - 1) : l) - .5) * (c ? .42 : .55) + (n3(x * 3.7 + seed, y * 3.7 + seed, z * 3.7 + seed) - .5) * .14;
        dir.push(x, y, z); pos.push(x * d, y * d, z * d); comb.push(n3(x * 3 + seed, y * 3 + seed, z * 3 + seed) - .5, -.35, n3(x * 3 + seed + 9, y * 3 + seed + 9, z * 3 + seed + 9) - .5);
      }
      index.push(seen.get(key));
    }
    const g = new THREE.InstancedBufferGeometry(), at = (n, a) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
    g.setIndex(index); at('position', pos); at('dir', dir); at('comb', comb); g.computeVertexNormals(); return g;
  }
  function fuzzy({ r = 1, pos, kind = 0, squash = [1, 1, 1], len = .055, a = '#fff', b = '#fff', c = '#fff', seed = Math.random() * 50, detail = small ? 11 : 17, poke = true, dens = 58 }) {
    const g = rockGeometry(kind, seed, detail);
    g.setAttribute('shell', new THREE.InstancedBufferAttribute(shellId, 1)); g.instanceCount = SHELLS;
    const u = { ...G, uLen: { value: len }, uSeed: { value: seed }, uA: { value: col(a) }, uB: { value: col(b) }, uC: { value: col(c) }, uHit: { value: new THREE.Vector3(0, 1, 0) }, uPress: { value: 0 }, uKind: { value: kind }, uDens: { value: dens } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: `
      attribute float shell;attribute vec3 dir,comb;uniform float uLen,uPress,uTime;uniform vec3 uHit;varying vec3 vP,vN,vW;varying float vS;
      void main(){vP=dir;vS=shell;vec3 p0=position;float d=distance(dir,uHit);p0-=dir*uPress*.55*exp(-d*d*2.4);p0+=dir*uPress*.08;
        p0+=(normal+comb*shell*.8)*shell*uLen;p0+=comb*.012*sin(uTime*1.4+dir.x*5.)*shell;
        vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(p0,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `
      uniform vec3 uA,uB,uC;uniform float uSeed,uKind,uDens,uTime;varying vec3 vP,vN,vW;varying float vS;${NOISE}${FOG}
      void main(){
        vec3 q=vP*uDens+(fbm(vP*4.+uSeed)-.5)*7.;float strand=n3(q)*.75+n3(q*2.3)*.25;
        if(vS>0.&&strand<.30+vS*.42)discard;
        vec3 s=vP*1.9+uSeed;float w=fbm(vP*6.+uSeed)*.35;vec3 c;
        if(uKind<.5){ // white rock with pigment blots
          c=vec3(.86,.80,.74);
          c=mix(c,uA,smoothstep(.84,.98,n3(s)+w*.75)*.9);c=mix(c,uB,smoothstep(.84,.98,n3(s+17.)+w*.75)*.9);
          c=mix(c,uC,smoothstep(.84,.98,n3(s+31.)+w*.75)*.9);
          c=mix(c,vec3(.01),smoothstep(.055,.0,abs(n3(s*1.3+50.)-.5+(w-.17)*.5))*.45);
        }else{float k=clamp(vP.y*.45+.5+(w-.17)*1.6,0.,1.);c=k<.5?mix(uC,uB,k*2.):mix(uB,uA,k*2.-1.);}
        c*=.42+.72*vS+.25*(strand-.5);
        float key=max(dot(vN,normalize(vec3(.25,.75,.65))),0.),back=pow(max(dot(vN,normalize(vec3(0.,.1,-1.)))+.35,0.),2.),low=max(-vN.y,0.);
        vec3 v=normalize(uCam-vW);float rim=pow(1.-max(dot(vN,v),0.),3.);
        c=c*(vec3(.30,.24,.50)+key*vec3(1.05,.92,.95))+c*low*vec3(1.1,.08,.35)+(back*vec3(.55,.07,.12)+rim*vec3(.55,.06,.42))*(.25+.6*vS)*.7;
        gl_FragColor=vec4(fogged(c,vW,.03),1.);
        #include <colorspace_fragment>
      }` }));
    m.position.set(...pos); m.scale.set(r * squash[0], r * squash[1], r * squash[2]); m.frustumCulled = false; scene.add(m);
    const o = { m, u, r, sq: squash.map(v => v * r), poke, vel: 0, press: 0, held: false, spin: (Math.random() - .5) * .25, home: new THREE.Vector3(...pos), phase: seed, float: 0, rv: 0 };
    fuzzies.push(o); return o;
  }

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
    const L = 14 - (end - 7), mid = 14 - L / 2; // the hall opens just before the sun
    const plane = (w, h, x, y, rx, ry, f) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), hallMat(f)); m.position.set(x, y, mid); m.rotation.set(rx, ry, 0, 'YXZ'); hall.add(m); };
    plane(HW * 2, L, 0, 0, -Math.PI / 2, 0, true); plane(HW * 2, L, 0, H, Math.PI / 2, 0, false);
    plane(L, H, -HW, H / 2, 0, Math.PI / 2, false); plane(L, H, HW, H / 2, 0, -Math.PI / 2, false);
    [[-1, 4.9, [2.2, .12, .75]], [-1, .5, [2.3, .45, .06]], [1, 5.1, [.12, .9, 2.0]], [1, .75, [2.2, .12, .75]]].forEach(([s, y, c], i) => {
      const pts = []; for (let k = 0; k <= 160; k++) { const z = 14 - L * k / 160; pts.push(new THREE.Vector3(s * (HW - .16), y + Math.sin(k * .55 + i * 2) * .22 + Math.sin(k * .21 + i) * .3, z)); }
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
  for (let i = 0; i < N; i++) { const x = (Math.random() * 2 - 1) * HW, z = (Math.random() * 2 - 1) * 8, y = Math.random() * H; rp.set([x, y, z, x, y, z], i * 6); re[i * 2 + 1] = 1; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('e', new THREE.BufferAttribute(re, 1));
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: G, vertexShader: `attribute float e;uniform float uTime;varying float a;void main(){vec3 p=position;float s=2.6+fract(p.x*7.3)*1.6;p.y=mod(p.y-uTime*s,${H.toFixed(1)})+e*.22;a=e*smoothstep(8.,4.,abs(p.z));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, fragmentShader: `varying float a;void main(){gl_FragColor=vec4(vec3(.45,.95,1.1)*a*.75,1.);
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
