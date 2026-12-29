// Blood on the ground, and what is left when somebody has washed it off: flat patches, one draw call for all of them, none where there are none. They dry in an
// hour or so and go brown, rain takes them off, and time does. Those that run into each other become one, so a hundred blows are not a hundred patches.
//   const s = new Stains(stage, { up }); s.add(x, z, 0.4); every frame s.update(dt, now, rain)     now: days; rain: 0 to 1
//   s.wash(q, k)   k less of it, and the ground is wet there; s.near(x, z, r) the patches there; s.save() and s.load(o)
// A patch: { x, z, r, k: how much is left, 1 all of it; day, seed, wet: 0 to 1, gx, gz: how the ground slopes }
import * as THREE from './vendor/three.module.min.js';
import { FRAG } from './glsl.js';

const MOST = 160,
  FAR = 75,
  DRIES = 0.05, // days until it no longer shines
  LASTS = 9, // days until so little is left that nobody sees it, if it never rains
  RAIN = 0.12, // and so many in a downpour
  WET = 150, // seconds until washed stones are dry
  { hypot, min, max, exp } = Math;

const V = `attribute vec4 aAt;attribute vec4 aHow;attribute vec2 aSlope;uniform vec3 uFrom;varying vec2 vQ;varying vec3 vP;varying vec4 vH;
void main(){vQ=position.xy;vH=aHow;vec2 o=position.xy*aAt.w*1.5;vP=aAt.xyz+uFrom+vec3(o.x,dot(o,aSlope)+.03,o.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  // vH: how much blood, how fresh, seed, how wet. A pool with a ragged edge and some drops round it, darker where it dried first; where water was, only wet.
  F = `${FRAG}
varying vec2 vQ;varying vec3 vP;varying vec4 vH;
void main(){vec2 q=vQ*1.5;vec4 a=texture2D(tN,q*.21+vH.z),b=texture2D(tN,q*.83+vH.z*3.1),e=texture2D(tN,q*2.3+vH.z*7.);
float r=length(q)+(a.x-.5)*.95+(b.y-.5)*.4,pool=1.-smoothstep(.80,.88,r),drops=smoothstep(.735,.77,b.x*.62+e.y*.38)*(1.-smoothstep(1.,1.45,length(q)));
float skin=max(pool,drops),wear=smoothstep(1.-vH.x-.25,1.-vH.x+.1,.25+.5*e.x+.35*b.z),B=skin*wear*min(1.,vH.x*1.6);
float W=(1.-smoothstep(1.02,1.12,length(q)+(a.y-.5)*.6))*vH.w,edge=smoothstep(.62,.84,r)*pool;
if(B+W<.012)discard;float d=length(vP);vec3 E=-vP/d,n=normalize(vec3((b.z-.5)*.22,1.,(b.w-.5)*.22));
float s=softSand(vP.xz,vP.y+uCam.y);if(s>0.)s*=builtShadow(vP,vec3(0.,1.,0.));
vec3 old=mix(vec3(.030,.0085,.0036),vec3(.018,.005,.002),edge),fresh=mix(vec3(.052,.0026,.0010),vec3(.030,.0016,.0006),clamp(1.2-r,0.,1.));
vec3 c=mix(old,fresh,vH.y);c=mix(vec3(.020,.017,.013),c,B/max(B+W*.6,.01));c*=uAmbUp*.95+uLightCol*s*max(uLight.y,.05)*.42;
float shine=max(vH.y*pool*.35,W*(1.-B));vec3 k=reflect(-E,n);k.y=abs(k.y);c+=shine*(skyAt(normalize(k))*(.025+.5*pow(1.-max(dot(n,E),.02),5.))+uLightCol*s*pow(sat(dot(k,uLight)),180.)*.6);
gl_FragColor=vec4(film(air(c,vP)),max(B*mix(.86,.94,vH.y),W*.5)*(1.-smoothstep(${(FAR * 0.75).toFixed(1)},${FAR.toFixed(1)},d)));}`;

export class Stains {
  constructor(stage, { up = () => 0 } = {}) {
    Object.assign(this, { stage, up, list: [], now: null });
  }
  // r: metres across, about, from its middle. day: when, if not now.
  add(x, z, r = 0.3, day = this.now) {
    const { list } = this;
    let q = null,
      least = 9;
    for (const o of list) {
      const d = hypot(o.x - x, o.z - z) - 0.6 * (o.r + r);
      if (d < 0 && d < least && !o.wash) [least, q] = [d, o];
    }
    if (q) {
      // it runs into the one that is there: as much ground as both, the middle nearer to the larger
      const A = q.r * q.r * q.k,
        B = r * r,
        k = B / (A + B);
      q.x += (x - q.x) * k * 0.6;
      q.z += (z - q.z) * k * 0.6;
      q.r = min(1.1, Math.sqrt(q.r * q.r + 0.6 * B));
      q.k = min(1, q.k + k);
      q.day = max(q.day ?? 0, day ?? 0);
      this.#lies(q);
      return q;
    }
    if (list.length >= MOST) list.splice(list.reduce((s, o, i) => (o.k * o.r < list[s].k * list[s].r ? i : s), 0), 1); // prettier-ignore
    q = { x, z, r, k: 1, day, seed: Math.random(), wet: 0 };
    this.#lies(q);
    list.push(q);
    return q;
  }
  #lies(q) {
    const { up } = this,
      e = max(0.3, q.r * 0.8);
    q.y = up(q.x, q.z);
    q.gx = (up(q.x + e, q.z) - up(q.x - e, q.z)) / (2 * e);
    q.gz = (up(q.x, q.z + e) - up(q.x, q.z - e)) / (2 * e);
    // over a step it would stand in the air: there it lies flat
    if (Math.abs(q.gx) > 0.8 || Math.abs(q.gz) > 0.8) q.gx = q.gz = 0;
  }
  near(x, z, r) {
    return this.list.filter(o => hypot(o.x - x, o.z - z) < r + o.r);
  }
  wash(q, k, wet = 1) {
    q.k = max(0, q.k - k);
    q.wet = max(q.wet, wet);
  }
  update(dt, now, rain = 0) {
    const days = max(0, min(5, now - (this.now ?? now)));
    this.now = now;
    if (!this.list.length) return void (this.mesh && (this.mesh.visible = false));
    for (const q of this.list) {
      q.day ??= now; // shed before the first look at the clock
      q.wet = max(0, q.wet - dt / WET);
      q.k -= days * (1 / LASTS + rain / RAIN);
    }
    this.list = this.list.filter(q => q.k > 0.02 || q.wet > 0);
    this.#draw();
  }
  #draw() {
    const { eye } = this.stage;
    if (!eye) return;
    const near = this.list.filter(q => hypot(q.x - eye.x, q.z - eye.z) < FAR);
    for (const q of near) if (q.y === undefined) this.#lies(q);
    if (!near.length) return void (this.mesh && (this.mesh.visible = false));
    if (!this.mesh) this.#make();
    near.forEach((q, i) => {
      const age = this.now - q.day,
        grows = min(1, 0.35 + age * 240); // it takes some seconds to run out
      this.at.setXYZW(i, q.x, q.y, q.z, q.r * grows);
      this.how.setXYZW(i, max(0, q.k), exp(-max(0, age) / DRIES), q.seed, q.wet);
      this.slope.setXY(i, q.gx, q.gz);
    });
    for (const a of [this.at, this.how, this.slope]) a.needsUpdate = true;
    this.g.instanceCount = near.length;
    this.mesh.visible = true;
  }
  #make() {
    const { stage } = this,
      g = (this.g = new THREE.InstancedBufferGeometry()),
      A = n =>
        new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n).setUsage(THREE.DynamicDrawUsage),
      from = { value: new THREE.Vector3() };
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    g.setAttribute('aAt', (this.at = A(4)));
    g.setAttribute('aHow', (this.how = A(4)));
    g.setAttribute('aSlope', (this.slope = A(2)));
    this.mesh = new THREE.Mesh(g, stage.mat(V, F, { uFrom: from }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); // prettier-ignore
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 6 });
    stage.scene.add(this.mesh);
    stage.before.push(() => from.value.set(-stage.eye.x, -stage.eye.y, -stage.eye.z));
  }
  save() {
    return this.list.filter(q => q.k > 0.05).map(q => [q.x, q.z, q.r, q.k, q.day].map(v => +v.toFixed(3)));
  }
  load(l) {
    // where it lies is asked when somebody is near and the ground is there
    this.list = [];
    for (const [x, z, r, k, day] of l ?? []) {
      this.list.push({ x, z, r, k, day, seed: Math.abs(x * 7.3 + z * 3.1) % 1, wet: 0 });
    }
  }
}
