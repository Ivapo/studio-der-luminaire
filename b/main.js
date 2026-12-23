import { PROJECTS } from '../shared/projects.js';
import '../shared/gallery.js';

// What hangs on the walk for each project: [file, height in % of screen, extra class]
const HANG = {
  playground: [['playground-climb', 50], ['playground-night', 34, 'low'], ['playground-sleep', 46, 'high']],
  woolographic: [['cut-woolo-sun', 58, 'cut'], ['cut-woolo-coast', 50, 'cut high'], ['cut-woolo-night', 58, 'cut']],
  meteoros: [['meteoros-sun', 56], ['cut-meteor', 30, 'cut high'], ['meteoros-wall', 38, 'low']],
  yakumama: [['cut-yakumama', 62, 'cut'], ['yakumama-cloud', 58], ['yakumama-rug', 34, 'low']],
  light: [['light', 58], ['sun-cloud', 44, 'high']],
};
document.querySelector('#portfolio').outerHTML = Object.entries(PROJECTS).map(([k, p], i) => {
  const alt = Object.fromEntries(p.images);
  const works = HANG[k].map(([f, h, c = '']) => `<button type="button" class="work ${c}" data-project="${k}" style="--h:${h}vh"><img src="../img/${f}.webp" alt="${alt[f] || p.title + ', a felted wool piece'}"></button>`);
  return `${i ? '' : '<span id="portfolio"></span>'}<section class="project" id="${k}">${works[0]}<div class="copy"><h2>${p.title}</h2><p>${p.text}</p><button type="button" class="more" data-project="${k}">See ${p.title} pictures</button></div>${works.slice(1).join('')}</section>`;
}).join('');

const $ = s => document.querySelector(s), walk = $('#walk'), track = $('#track'), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let max = 0, cur = 0;
const measure = () => { max = track.scrollWidth - innerWidth; walk.style.height = max + innerHeight + 'px'; };
new ResizeObserver(measure).observe(track); addEventListener('resize', measure); measure();

// Links and keyboard focus have to walk sideways too.
const goTo = (x, smooth = true) => scrollTo({ top: Math.max(0, Math.min(max, x)), behavior: smooth && !calm ? 'smooth' : 'auto' });
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); goTo($(a.hash).offsetLeft); history.replaceState(null, '', a.hash); });
track.addEventListener('focusin', e => { if (!e.target.matches(':focus-visible')) return; const r = e.target.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth) goTo(cur + r.left + r.width / 2 - innerWidth / 2, false); });
if (location.hash && $(location.hash)) addEventListener('load', () => goTo($(location.hash).offsetLeft, false));

// ---- the landscape: one endless Woolographic piece
const canvas = $('#land'), gl = canvas.getContext('webgl', { antialias: false });
let draw = () => {};
// sky top, sky bottom, far hills, near hills
const ZONES = [
  ['entrance', '#a9d3f0', '#fdeee6', '#f3ede6', '#fbf6ef'], ['bio', '#f7c6cf', '#fff0d8', '#f08aa0', '#fbf1e8'],
  ['playground', '#ffe08a', '#fff3dc', '#ff8f6b', '#f7efe6'], ['woolographic', '#8fdcec', '#ffe3d2', '#1f8fc0', '#f0476a'],
  ['meteoros', '#cfc4ff', '#ffe0ee', '#7a3fd0', '#ff6a2b'], ['yakumama', '#a5e6d8', '#eefbe6', '#128a80', '#0b4f5e'],
  ['light', '#ffc98a', '#fff0cc', '#f0801f', '#a01858'], ['contact', '#ffb3c4', '#ffe2c0', '#e0246a', '#3a1aa0'],
];
if (gl) {
  const Z = ZONES.length, FS = `precision highp float;uniform vec2 R;uniform float X,T;uniform float PX[${Z}];uniform vec3 CA[${Z}],CB[${Z}],CC[${Z}],CD[${Z}];
  float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){return n(p)*.5+n(p*2.03+7.)*.27+n(p*4.1+3.)*.15+n(p*8.3)*.08;}
  // Soft lumps that melt into each other, plus finer bumps, like felt over foam.
  float puffs(vec2 p){p+=(vec2(n(p*1.3),n(p*1.3+9.))-.5)*.9;vec2 i=floor(p),f=fract(p);float m=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y));vec2 o=vec2(h(i+g),h(i+g+31.))*.7+.15;vec2 d=g+o-f;m+=exp(-dot(d,d)*(5.+3.*h(i+g+77.)));}return smoothstep(0.,1.25,m)*.8+n(p*3.1)*.17+n(p*7.)*.05;}
  void pal(float x,out vec3 a,out vec3 b,out vec3 c,out vec3 d){a=CA[0];b=CB[0];c=CC[0];d=CD[0];for(int i=1;i<${Z};i++){float k=smoothstep(PX[i]-.75,PX[i]+.35,x);a=mix(a,CA[i],k);b=mix(b,CB[i],k);c=mix(c,CC[i],k);d=mix(d,CD[i],k);}}
  float strand(vec2 p,float a,float s){return n(mat2(cos(a),-sin(a),sin(a),cos(a))*p*vec2(s*.17,s));}
  float fibre(vec2 p,float s){s*=1.7;p+=(vec2(n(p*6.),n(p*6.+19.))-.5)*.07;float k=smoothstep(.35,.65,n(p*3.7+3.));
    return mix(strand(p,.35,s),strand(p,-.8,s),k)*.6+mix(strand(p+3.,1.3,s*1.7),strand(p+3.,.1,s*1.7),k)*.4;}
  void main(){vec2 u=gl_FragCoord.xy/R;float A=R.x/R.y;vec2 p=vec2(u.x*A,u.y);vec3 a,b,c,d;
    float drift=fbm(vec2(p.x*.8+X*A*.35+T*.012,p.y*1.6))-.5;pal(X+u.x+drift*.7,a,b,c,d);
    vec2 sp=p+vec2(X*A*.35,0.);vec3 col=mix(b,a,smoothstep(.2,1.,u.y+drift*.75));
    float cl=fbm(sp*vec2(1.3,2.6)+vec2(T*.01,0.));col=mix(col,vec3(1.,.985,.97),smoothstep(.5,.72,cl)*.42);
    col*=.955+.09*fibre(sp,105.);
    for(int l=0;l<3;l++){float L=float(l);vec2 q=vec2(p.x+X*A*(.5+L*.25)+L*13.7,p.y);
      float s=2.6-L*.45;float top=.27-L*.075+(n(vec2(q.x*.75,L))-.5)*(.24-L*.05);
      top+=(puffs(vec2(q.x*s,L*3.))-.5)*.10;top+=(fibre(q,60.)-.5)*.007;
      float m=smoothstep(top+.0025,top-.0025,p.y);if(m<=0.)continue;
      vec2 e=vec2(.03,0.);vec2 t=q*s*1.25+L*5.;float H=puffs(t),Hx=puffs(t+e.xy),Hy=puffs(t+e.yx);
      vec3 N=normalize(vec3((H-Hx)/e.x*.30,(H-Hy)/e.x*.30,1.));
      float li=.62+.5*max(dot(N,normalize(vec3(-.45,.75,.6))),0.)-.22*(1.-H);li*=mix(.8,1.06,smoothstep(top-.3,top,p.y));
      vec3 k=mix(c,d,L*.5);float bl=fbm(q*1.5+L*9.);k=mix(k,mix(d,a,.35),smoothstep(.5,.68,bl)*.75);k=mix(k,b,smoothstep(.62,.36,n(q*3.1+40.))*.18);
      // pigment splashes, like the Playground rocks, where the wool is white
      float wh=smoothstep(.75,.92,min(k.r,min(k.g,k.b)));float w=(fibre(q,34.)-.5)*.22;
      k=mix(k,vec3(.93,.12,.42),wh*smoothstep(.71,.86,n(q*2.6)+w)*.85);k=mix(k,vec3(.05,.52,.78),wh*smoothstep(.71,.86,n(q*2.6+21.)+w)*.85);k=mix(k,vec3(.90,.84,.10),wh*smoothstep(.71,.86,n(q*2.6+57.)+w)*.85);
      k*=li*(.86+.28*fibre(q,88.-L*14.));col=mix(col,k,m);
    }
    gl_FragColor=vec4(col,1.);}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), uR = U('R'), uX = U('X'), uT = U('T'), uP = U('PX');
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  ['CA', 'CB', 'CC', 'CD'].forEach((k, i) => gl.uniform3fv(U(k), ZONES.flatMap(z => rgb(z[i + 1]))));
  const size = () => { const d = Math.min(devicePixelRatio, innerWidth < 700 ? 1.25 : 1); canvas.width = innerWidth * d; canvas.height = innerHeight * d; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(uR, canvas.width, canvas.height); };
  addEventListener('resize', size); size();
  draw = (x, t) => { gl.uniform1fv(uP, ZONES.map(z => document.getElementById(z[0]).offsetLeft / innerWidth)); gl.uniform1f(uX, x / innerWidth); gl.uniform1f(uT, t); gl.drawArrays(gl.TRIANGLES, 0, 3); };
} else document.body.style.background = 'linear-gradient(#8fdcec,#ffe3d2 60%,#f0476a)';

const links = [...document.querySelectorAll('nav a')];
let last = performance.now(), time = 0, drawn = -1, tick = 0;
cur = scrollY;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000, .05); last = now; if (document.hidden) return;
  cur += calm ? scrollY - cur : (scrollY - cur) * (1 - Math.exp(-dt * 9)); if (Math.abs(scrollY - cur) < .3) cur = scrollY;
  track.style.transform = `translate3d(${-cur}px,0,0)`;
  if (!calm) time += dt;
  // Full speed while walking, a slow drift when standing still.
  if (cur !== drawn || (!calm && ++tick % 3 === 0)) { draw(cur, time); drawn = cur; }
  root.classList.toggle('inside', cur > innerWidth * .6);
  const at = cur + innerWidth * .5, on = [$('#bio'), $('#portfolio'), $('#contact')].reduce((k, e, i) => e.offsetLeft <= at ? i : k, -1);
  links.forEach((l, i) => i === on ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
}
requestAnimationFrame(frame);
