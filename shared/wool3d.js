// Everything made of wool in 3D: shared by version A, version C and their games.
import * as THREE from 'three';
const col = h => new THREE.Color(h);

export const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return n3(p)*.5+n3(p*2.1)*.3+n3(p*4.3)*.2;}`;
export const FOG = `uniform vec3 uFog,uCam;vec3 fogged(vec3 c,vec3 w,float d){float f=1.-exp(-pow(distance(w,uCam)*d,1.6));return mix(c,uFog,f);}`;
export const VERT = `varying vec3 vW;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;

export function makeSun(G) {
  return new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: G, vertexShader: VERT, fragmentShader: `
    varying vec2 vUv;uniform float uTime,uDay;${NOISE}
    void main(){vec2 p=(vUv-.5)*40.;float r=length(p)/5.4;float f=n3(vec3(p*7.,uTime*.15));
    vec3 c=mix(vec3(1.25,.12,.55),vec3(1.5,.16,.05),smoothstep(.1,.86,r));c+=vec3(.9,.28,.0)*exp(-pow((r-.95)*13.,2.));
    c*=.93+.14*f;float a=smoothstep(1.02,.985,r);vec3 halo=vec3(.75,.05,.30)*exp(-max(r-1.,0.)*2.1)*smoothstep(3.6,1.6,r);
    c=mix(c,min(c,vec3(1.))*.92+.08,uDay);gl_FragColor=vec4(mix(halo,c,a),max(a,exp(-max(r-1.,0.)*2.1)*smoothstep(3.6,1.6,r)*(1.-uDay*.75)));
    #include <colorspace_fragment>
    }` }));
}

export function makeWool(scene, G, small) {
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
      uniform vec3 uA,uB,uC;uniform float uSeed,uKind,uDens,uTime,uDay;varying vec3 vP,vN,vW;varying float vS;${NOISE}${FOG}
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
        vec3 day=c*(.50+.62*key)*vec3(1.04,1.,.97)+c*rim*.35;
        c=c*(vec3(.30,.24,.50)+key*vec3(1.05,.92,.95))+c*low*vec3(1.1,.08,.35)+(back*vec3(.55,.07,.12)+rim*vec3(.55,.06,.42))*(.25+.6*vS)*.7;c=mix(c,day,uDay);
        gl_FragColor=vec4(fogged(c,vW,.03),1.);
        #include <colorspace_fragment>
      }` }));
    m.position.set(...pos); m.scale.set(r * squash[0], r * squash[1], r * squash[2]); m.frustumCulled = false; scene.add(m);
    const o = { m, u, r, sq: squash.map(v => v * r), poke, vel: 0, press: 0, held: false, spin: (Math.random() - .5) * .25, home: new THREE.Vector3(...pos), phase: seed, float: 0, rv: 0 };
    fuzzies.push(o); return o;
  }

  return { fuzzy, fuzzies, SHELLS };
}
