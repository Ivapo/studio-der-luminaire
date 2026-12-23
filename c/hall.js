// The hall: one big felt room with arched windows. Used by the site and by its playground.
import * as THREE from 'three';
import { NOISE, FOG, VERT, makeSun } from '../shared/wool3d.js';
export const HALL = { hw: 11, z0: 3, z1: -42, h: 9.4, corner: 6, cove: 2.2 };
export const WINDOWS = [-7, -14, -21, -28];
const c3 = h => new THREE.Color(h);

// The day passes through these: light, top of the wall, middle, felt hills, air.
export const HOURS = {
  morning: [1, '#a9d6f2', '#ffeadb', '#f59fb0', '#ffe9df'], late: [.95, '#ffc9bb', '#fff0d2', '#ef7f98', '#ffe6d2'],
  noon: [.9, '#ffdc85', '#fff1d4', '#2fa3c6', '#fff0d0'], gold: [.66, '#ff9f66', '#ffd2a4', '#d2315f', '#ffc59a'],
  sunset: [.42, '#d8447e', '#ff8f68', '#4a2399', '#d9607a'], blue: [.2, '#155f7d', '#4fa5a2', '#083b55', '#1c5a70'],
  dusk: [.08, '#34157c', '#9c2f6c', '#5c1546', '#4a1666'], night: [0, '#17084f', '#460d7c', '#24065c', '#250a66'],
};
export function makeAir() {
  return { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uDay: { value: 1 }, uTop: { value: c3('#fff') }, uMid: { value: c3('#fff') }, uLow: { value: c3('#fff') }, uFog: { value: c3('#fff') } };
}
const hours = Object.fromEntries(Object.entries(HOURS).map(([k, [d, ...c]]) => [k, [d, ...c.map(c3)]]));
export function setHour(G, name, k = 1) {
  const [d, ...c] = hours[name]; G.uDay.value += (d - G.uDay.value) * k;
  [G.uTop, G.uMid, G.uLow, G.uFog].forEach((u, i) => u.value.lerp(c[i], k));
}

export function buildHall(scene, G) {
  const { hw, z0, z1, h, corner, cove } = HALL;
  const AIR = `uniform vec3 uTop,uMid,uLow;uniform float uDay,uTime;`;
  const WIN = `float win(float z,float y){float d=9.;${WINDOWS.map(z => `d=min(d,max(abs(z-(${z.toFixed(1)}))-1.35,y-5.));d=min(d,length(vec2(z-(${z.toFixed(1)}),max(y-5.,0.)))-1.35);`).join('')}return max(d,1.1-y);}`;

  // walls: the outline of the room, pulled up and curved over into the ceiling
  const plan = []; const arc = (cx, cz, a0) => { for (let i = 0; i <= 14; i++) { const a = a0 + Math.PI / 2 * i / 14; plan.push([cx + Math.cos(a) * corner, cz + Math.sin(a) * corner, Math.cos(a), Math.sin(a)]); } };
  arc(hw - corner, z0 - corner, 0); arc(-hw + corner, z0 - corner, Math.PI / 2); arc(-hw + corner, z1 + corner, Math.PI); arc(hw - corner, z1 + corner, Math.PI * 1.5); plan.push(plan[0]);
  const prof = [[0, 0], [0, h - cove]]; for (let i = 1; i <= 10; i++) { const a = Math.PI / 2 * i / 10; prof.push([cove * (1 - Math.cos(a)), h - cove + cove * Math.sin(a)]); }
  const pos = [], uv = [], idx = []; let run = 0;
  plan.forEach(([x, z, nx, nz], i) => { if (i) run += Math.hypot(x - plan[i - 1][0], z - plan[i - 1][1]); prof.forEach(([inn, y]) => { pos.push(x - nx * inn, y, z - nz * inn); uv.push(run, y + inn * .5); }); });
  const n = prof.length; for (let i = 0; i < plan.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: G, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: `
    varying vec3 vW;varying vec2 vUv;${AIR}${NOISE}${FOG}${WIN}
    void main(){vec2 q=vUv;float w=fbm(vec3(q*.7,3.));
      float fib=n3(vec3(q.x*5.+w*9.,q.y*24.+w*16.,2.))*.6+n3(vec3(q.x*30.+w*8.,q.y*9.,5.))*.4;
      // the wall is one long Woolographic: felt hills under a changing sky
      vec3 c=mix(uMid,uTop,smoothstep(2.2,8.5,q.y+(w-.5)*4.));
      c=mix(c,vec3(1.,.97,.94)*(.25+.75*uDay)+uMid*.3,smoothstep(.55,.75,fbm(vec3(q.x*.22,q.y*.5,7.)))*.35);
      for(int i=0;i<2;i++){float k=float(i);float top=2.7-k*1.1+(n3(vec3(q.x*.28+k*9.,k,1.))-.5)*2.6+(n3(vec3(q.x*1.1,k,4.))-.5)*.5+(fib-.5)*.12;
        float m=smoothstep(top+.05,top-.05,q.y);float puff=fbm(vec3(q*vec2(.7,.9)+k*5.,9.));
        c=mix(c,mix(uLow,uMid,.32-k*.3+(puff-.5)*.5)*(.62+.75*puff),m);}
      c*=(.72+.5*fib)*mix(.62,1.,uDay)*(.86+.14*smoothstep(0.,2.,q.y));
      if(vW.x<-${(hw - .05).toFixed(2)}){float d=win(vW.z,vW.y);
        vec3 sky=mix(uMid,uTop,clamp((vW.y-1.)/5.5,0.,1.))*(.9+.06*uDay);sky=mix(sky,vec3(.98),smoothstep(.5,.75,fbm(vec3(vW.z*.5+uTime*.03,vW.y*.9,1.)))*.6*uDay);
        float bar=min(abs(abs(fract(vW.z/7.+.0)-.5)*7.-0.),abs(vW.y-3.6));sky*=mix(.55,1.,smoothstep(.035,.06,bar));
        c=mix(c,sky,smoothstep(.02,-.02,d));c*=1.-.35*uDay*smoothstep(.35,0.,abs(d-.05));
        float ln=smoothstep(.085,.04,abs(d-.12));float tw=.82+.18*sin((vW.y+vW.z)*22.);
        c=mix(c,mix(vec3(2.6,.18,.85),vec3(.15,1.2,2.4),step(.5,fract(floor(vW.z/7.)*.5)))*tw,ln*(1.-uDay));c=mix(c,vec3(.95,.90,.85),ln*uDay*.8);
        c+=vec3(.8,.06,.4)*exp(-max(d,0.)*1.8)*(1.-uDay)*.22;}
      // a line of yarn runs around the whole room and lights up at night
      float yl=abs(vW.y-7.05-sin(q.x*.55)*.12);c=mix(c,vec3(2.5,.5,.12)*(.7+.3*sin(q.x*26.)),smoothstep(.06,.03,yl)*(1.-uDay));c+=vec3(.7,.12,.05)*exp(-yl*2.4)*(1.-uDay)*.35;
      gl_FragColor=vec4(fogged(c,vW,.0135*(1.-.4*uDay)),1.);
      #include <colorspace_fragment>
    }` })));

  // ceiling with an oval skylight
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, z0 - z1), new THREE.ShaderMaterial({ uniforms: G, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: `
    varying vec3 vW;${AIR}${NOISE}${FOG}
    void main(){float w=fbm(vec3(vW.xz*.4,1.));float fib=n3(vec3(vW.x*18.+w*12.,vW.z*5.+w*9.,2.));vec3 c=uTop*(.72+.4*fib)*mix(.6,1.,uDay);
      vec2 e=vec2(vW.x/4.6,(vW.z+19.5)/14.5);float d=(length(e)-1.)*4.6;
      vec3 sky=mix(uTop,uMid,.35+.5*w)*.95;sky=mix(sky,vec3(.97),smoothstep(.42,.7,fbm(vec3(vW.xz*.35+uTime*.03,4.)))*.7*uDay);float st=n3(vec3(vW.xz*7.,1.));sky+=vec3(1.6,1.4,1.8)*smoothstep(.93,.99,st)*(1.-uDay);
      c=mix(c,sky,smoothstep(.05,-.05,d));c=mix(c,mix(vec3(.2,1.3,2.3),vec3(.95),uDay),smoothstep(.11,.05,abs(d-.1)));c+=vec3(.05,.4,.75)*exp(-abs(d)*1.2)*(1.-uDay)*.4;
      gl_FragColor=vec4(fogged(c,vW,.0135*(1.-.4*uDay)),1.);
      #include <colorspace_fragment>
    }` })); ceil.rotation.x = -Math.PI / 2; ceil.position.set(0, h - .01, (z0 + z1) / 2); scene.add(ceil);

  // floor: sun from the windows by day, the lava seam by night
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, z0 - z1), new THREE.ShaderMaterial({ uniforms: G, vertexShader: VERT, fragmentShader: `
    varying vec3 vW;${AIR}${NOISE}${FOG}
    void main(){vec2 p=vW.xz;float w=fbm(vec3(p*.6,1.));float fib=n3(vec3(p.x*20.+w*26.,3.,p.y*20.-w*22.));float puff=fbm(vec3(p*.8+w,5.));
      vec3 c=mix(mix(vec3(.01,.06,.09),vec3(.02,.16,.19),puff),mix(uMid,vec3(.74,.66,.68),.62)*(.58+.4*puff),uDay)*(.68+.55*fib);
      float in_=p.x+${hw.toFixed(1)};float patch_=0.;${WINDOWS.map(z => `patch_=max(patch_,smoothstep(1.55,1.25,abs(p.y-(${z.toFixed(1)})-in_*.38)));`).join('')}
      patch_*=smoothstep(1.2,2.,in_)*smoothstep(10.5,8.5,in_);c=min(c+c*patch_*vec3(.55,.42,.24)*uDay,vec3(.97));
      // metal-blue puddles under the rocks, as in Playground 3000
      vec2 k=p-vec2(-3.6,-15.2);float a=atan(k.y,k.x);float pd=length(k*vec2(1.,1.25))-(3.7+.6*sin(a*3.+1.)+.35*sin(a*5.));
      c=mix(c,mix(vec3(.03,.08,.14),vec3(.30,.42,.50),uDay)*(.85+.3*n3(vec3(p*1.3,2.))),smoothstep(.05,-.05,pd)*.85);
      float sx=sin(p.y*.21)*1.1+sin(p.y*.53+1.)*.4;float d=abs(p.x-sx+(fib-.5)*.16+(w-.5)*.5);float g=1.-smoothstep(.0,.75,uDay);
      c=mix(c,vec3(.8,.17,.03)*(.6+fib),smoothstep(.75,.2,d)*.75*g);c+=(vec3(2.4,.12,.42)*smoothstep(.24,.06,d)*(.45+fib)*(.75+.25*sin(p.y*.9+uTime*2.))+vec3(.3,.02,.09)*exp(-d*1.4))*g;
      c*=.75+.25*smoothstep(0.,2.5,min(${hw.toFixed(1)}-abs(p.x),min(${z0.toFixed(1)}-p.y,p.y+${(-z1).toFixed(1)})));
      gl_FragColor=vec4(fogged(c,vW,.0135*(1.-.4*uDay)),1.);
      #include <colorspace_fragment>
    }` })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, (z0 + z1) / 2); scene.add(floor);

  // The sun hangs clear of the curve above the end wall.
  const sun = makeSun(G); sun.scale.setScalar(.56); sun.position.set(0, 4.6, z1 + 2.4); sun.renderOrder = 1; scene.add(sun);
  return { sun };
}
