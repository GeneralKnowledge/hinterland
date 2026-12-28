// What flies over water: midges dancing in a column where the air is still, and dragonflies that hang, dart and hang again.
//   const w = new Overwater(stage); w.spots = [{ id, x, y: the water, z, r, midges: 0..1 }, ...], the nearest first;
//   every frame w.update(dt, { dance: 0..1 how many midges are up, hunt: 0..1 how many dragonflies })
// Two draw calls, and none while nothing is about.
import * as THREE from './vendor/three.module.min.js';
import { FRAG } from './glsl.js';
import { hash } from './random.js';

const COLUMNS = 6,
  EACH = 70, // midges in a column
  DRAGONS = 12;
const midgeV = `attribute vec4 aR;attribute float aK;uniform vec4 uAt[${COLUMNS}];uniform float uTime,uPx;varying float vA;varying vec3 vP;
void main(){vec4 c=uAt[int(aK+.5)];float t=uTime*(1.1+.9*aR.x)+aR.w*40.;
// each goes up and down by itself, and the whole column sways
vec3 p=vec3(sin(t*1.7+aR.x*20.)*.34+sin(t*4.3)*.07,(aR.y-.5)*1.5+.32*sin(t*2.6+aR.z*9.),cos(t*1.5+aR.z*20.)*.34+cos(t*3.9)*.07);
p.x+=.28*sin(uTime*.37+aK*2.)*(1.+p.y*.4);p.z+=.28*cos(uTime*.31+aK*3.)*(1.+p.y*.4);vP=c.xyz+p;
float d=length(vP),s=uPx*17./d;vA=step(aR.w,c.w)*min(1.,s/1.4)*(1.-smoothstep(26.,38.,d))*smoothstep(.35,1.1,d);gl_PointSize=clamp(s,2.,9.);
gl_Position=vA>.01?projectionMatrix*viewMatrix*vec4(vP,1.):vec4(0.,0.,2.,1.);}`;
const midgeF = `${FRAG}
varying float vA;varying vec3 vP;void main(){float a=1.-smoothstep(.2,.5,length(gl_PointCoord-.5));if(a<=0.)discard;vec3 V=-normalize(vP);
float to=pow(sat(dot(-V,uLight)*.5+.5),5.),s=softSand(vP.xz,vP.y+uCam.y);vec3 c=vec3(.035,.032,.028)*(uAmbUp+uAmbSide)+uLightCol*s*(.02+1.3*to); // dark against the sky, sparks against the sun
gl_FragColor=vec4(film(air(c,vP)),a*vA*.85);}`;
const dragonV = `attribute vec4 aAt,aHow;attribute vec2 aPart;uniform vec3 uFrom;uniform float uTime;varying vec3 vP,vN;varying vec2 vK;varying float vTone;
void main(){vec3 p=position;float f=sin(uTime*(aPart.y>0.?88.:92.)+aHow.y*30.+aPart.y);if(aPart.x>.5)p.y+=abs(p.x)*f*.75;
p.yz=mat2(cos(aHow.z),sin(aHow.z),-sin(aHow.z),cos(aHow.z))*p.yz;float c=cos(aAt.w),s=sin(aAt.w);p.xz=mat2(c,-s,s,c)*p.xz;
vN=vec3(0.,1.,0.);vP=aAt.xyz+uFrom+p*aHow.x;vK=aPart;vTone=aHow.y;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const dragonF = `${FRAG}
varying vec3 vP,vN;varying vec2 vK;varying float vTone;void main(){float d=length(vP),s=softSand(vP.xz,vP.y+uCam.y);vec3 V=-vP/d;
vec3 body=vTone<.4?vec3(.015,.09,.26):vTone<.7?vec3(.05,.30,.10):vec3(.28,.06,.02);float gl=pow(sat(dot(normalize(uLight+V),vec3(0.,1.,0.))),24.);
vec3 c=vK.x>.5?vec3(.34,.37,.36)*(uAmbUp*.4+uLightCol*s*.12)+uLightCol*s*gl*.25:body*(uAmbUp*.35+uAmbSide*.2+uLightCol*s*.22)+uLightCol*s*gl*.05;
gl_FragColor=vec4(film(air(c,vP)),(vK.x>.5?.34+.4*gl*s:1.)*(1.-smoothstep(38.,52.,d)));}`;
// A dragonfly one unit long, looking along -z: a thin body with a thicker chest, and four wings.
function dragonfly() {
  const P = [],
    K = [],
    I = [],
    quad = (l, wing, back = 0) => {
      const n = P.length / 3;
      for (const p of l) {
        P.push(...p);
        K.push(wing, back);
      }
      I.push(n, n + 1, n + 2, n, n + 2, n + 3);
    },
    tube = (z0, z1, r) => {
      quad([[-r, 0, z0], [r, 0, z0], [r, 0, z1], [-r, 0, z1]], 0); // prettier-ignore
      quad([[0, -r, z0], [0, r, z0], [0, r, z1], [0, -r, z1]], 0); // prettier-ignore
    };
  tube(-0.5, -0.38, 0.07);
  tube(-0.38, -0.08, 0.055);
  tube(-0.08, 0.55, 0.022);
  for (const [z, l, w, back] of [
    [-0.26, 0.68, 0.075, 0],
    [-0.12, 0.62, 0.1, 1],
  ])
    for (const s of [-1, 1])
      quad([[0.03 * s, 0.05, z - 0.02], [l * s, 0.07, z - w * 0.6], [l * s * 0.97, 0.07, z + w], [0.03 * s, 0.05, z + 0.05]], 1, back); // prettier-ignore
  return { P, K, I };
}
export class Overwater {
  constructor(stage) {
    this.stage = stage;
    this.spots = [];
    this.columns = Array.from({ length: COLUMNS }, () => ({ id: null, x: 0, y: 0, z: 0, k: 0 }));
    const n = COLUMNS * EACH,
      g = new THREE.BufferGeometry(),
      add = (g, m, order) => {
        Object.assign(m, { frustumCulled: false, renderOrder: order, visible: false });
        stage.scene.add(m);
        return m;
      };
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute(
      'aR',
      new THREE.BufferAttribute(
        new Float32Array(n * 4).map((_, i) => hash(i, 1, 1961)),
        4,
      ),
    );
    g.setAttribute(
      'aK',
      new THREE.BufferAttribute(
        new Float32Array(n).map((_, i) => i % COLUMNS),
        1,
      ),
    );
    this.at = { value: this.columns.map(() => new THREE.Vector4()) };
    this.px = { value: 2 };
    this.midges = add(
      g,
      new THREE.Points(
        g,
        stage.mat(midgeV, midgeF, { uAt: this.at, uPx: this.px }, { transparent: true, depthWrite: false }),
      ),
      12,
    );
    const { P, K, I } = dragonfly(),
      q = (this.g = new THREE.InstancedBufferGeometry()),
      A = () =>
        new THREE.InstancedBufferAttribute(new Float32Array(DRAGONS * 4), 4).setUsage(THREE.DynamicDrawUsage);
    q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    q.setAttribute('aPart', new THREE.Float32BufferAttribute(K, 2));
    q.setAttribute('aAt', (this.where = A()));
    q.setAttribute('aHow', (this.how = A()));
    q.setIndex(I);
    this.from = { value: new THREE.Vector3() };
    this.dragons = add(
      q,
      new THREE.Mesh(
        q,
        stage.mat(
          dragonV,
          dragonF,
          { uFrom: this.from },
          { transparent: true, depthWrite: false, side: THREE.DoubleSide },
        ),
      ),
      12,
    );
    this.flock = Array.from({ length: DRAGONS }, (_, i) => ({
      spot: null,
      wait: 0,
      tone: hash(i, 2, 1961),
      size: 0.1 + 0.05 * hash(i, 3, 1961),
      yaw: 0,
      v: 0,
    }));
    stage.before.push(() => this.#place());
  }
  // Everything is kept in the world's own numbers and only here set down as seen from the eye.
  #place() {
    const { eye } = this.stage;
    this.from.value.set(-eye.x, -eye.y, -eye.z);
    this.columns.forEach((c, i) => this.at.value[i].set(c.x - eye.x, c.y - eye.y, c.z - eye.z, c.k));
  }
  #somewhere(s) {
    const a = Math.random() * 6.283,
      d = s.r * Math.sqrt(Math.random());
    return [s.x + Math.cos(a) * d, s.y + 0.25 + 1.1 * Math.random() ** 1.6, s.z + Math.sin(a) * d];
  }
  update(dt, { dance = 0, hunt = 0 }) {
    const { stage, spots, columns } = this,
      want = spots.filter(s => (s.midges ?? 1) > 0).slice(0, COLUMNS);
    // a column that is no longer wanted thins out before it is needed elsewhere
    for (const c of columns) {
      const s = want.find(s => s.id === c.id);
      c.k += ((s ? dance * (s.midges ?? 1) : 0) - c.k) * (1 - Math.exp(-dt * 0.9));
      if (!s && c.k < 0.03) c.id = null;
    }
    for (const s of want)
      if (!columns.some(c => c.id === s.id)) {
        const c = columns.find(c => c.id === null);
        if (c) Object.assign(c, { id: s.id, x: s.x, y: s.y + 1.9, z: s.z, k: 0 });
      }
    this.px.value = stage.size.px;
    this.midges.visible = columns.some(c => c.k > 0.02);
    const n = spots.length ? Math.round(DRAGONS * hunt) : 0;
    let k = 0;
    this.flock.forEach((f, i) => {
      if (i >= n) {
        f.spot = null;
        return;
      }
      const s = spots[i % spots.length];
      if (!f.spot || !spots.some(q => q.id === f.spot.id)) {
        f.spot = s;
        [f.x, f.y, f.z] = f.to = this.#somewhere(s);
        f.wait = Math.random() * 2;
      }
      f.wait -= dt;
      const dx = f.to[0] - f.x,
        dy = f.to[1] - f.y,
        dz = f.to[2] - f.z,
        d = Math.hypot(dx, dy, dz);
      if (d > 0.05) {
        const v = Math.min(d / dt, Math.min(7, 1 + d * 5));
        f.x += (dx / d) * v * dt;
        f.y += (dy / d) * v * dt;
        f.z += (dz / d) * v * dt;
        f.v += (Math.min(1, v / 6) - f.v) * Math.min(1, dt * 9);
        const w = Math.atan2(-dx, -dz) - f.yaw;
        f.yaw += (w - 6.28318 * Math.round(w / 6.28318)) * Math.min(1, dt * 14);
      } else {
        f.v *= Math.exp(-dt * 8);
        if (f.wait <= 0) {
          f.to = this.#somewhere(f.spot);
          f.wait = 0.3 + 2.6 * Math.random() ** 2;
        }
      }
      this.where.setXYZW(k, f.x, f.y + 0.012 * Math.sin(performance.now() / 160 + i), f.z, f.yaw);
      this.how.setXYZW(k++, f.size, f.tone, -0.25 * f.v, 0);
    });
    this.g.instanceCount = k;
    this.dragons.visible = k > 0;
    this.where.needsUpdate = this.how.needsUpdate = true;
  }
}
