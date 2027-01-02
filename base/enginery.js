// Draws what engines.js, ablaze.js and storm.js only reckon: a trebuchet with everything on it that moves, stones in the air and where they have come to rest, the earth
// they throw up, and everything that burns. One of these belongs to a battle that is looked at.
//   new Enginery(stage, mat, battle, { up, sound, at })    mat: what houses are drawn with; at(m, part): where somebody's chest or head is now, or null
//     update(dt), end()
import * as THREE from './vendor/three.module.min.js';
import { Mason, given } from './blocks.js';
import { WOOD, IRON, STONE, EARTH, STRAW } from './stuff.js';
import { drum } from './homestead.js';
import { COMMON, FRAG } from './glsl.js';
import { Spray, Vapour, STUFF } from './spray.js';
import { KINDS } from './engines.js';
import { hash } from './random.js';
import { Stormery } from './stormery.js';

const { sin, cos, hypot, atan2, min, max, sqrt, PI, abs } = Math,
  no = { solid: false },
  wood = { mat: WOOD, ...no },
  iron = { mat: IRON, ...no },
  rope = { mat: STRAW, ...no };
export const between = (b, p, q, w, d = w, o = wood) => {
  // a squared beam from p to q
  const v = q.map((c, i) => c - p[i]),
    l = hypot(...v),
    e = v.map(c => c / l),
    f = abs(e[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0],
    cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    U = cr(e, f),
    n = hypot(...U),
    u = U.map(c => c / n),
    s = cr(e, u),
    at = (m, x, y) => m.map((c, i) => c + u[i] * x * d * 0.5 + s[i] * y * w * 0.5);
  // the lower four first
  const ends = m => [at(m, -1, -1), at(m, 1, -1), at(m, 1, 1), at(m, -1, 1)];
  b.hex([...ends(p), ...ends(q)], { ...o });
};
// The parts of an engine, each about the point it turns round. -z is towards the enemy.
function parts(kind) {
  const K = KINDS[kind],
    { high: H, long: L, short: s, hangs } = K,
    big = kind === 'trebuchet',
    half = big ? 1.5 : 0.62, // half as wide as it is between the two sides
    F = new Mason(0.4),
    B = new Mason(0.5),
    W = new Mason(0.6),
    k = big ? 1 : 0.55;
  for (const e of [-1, 1]) {
    const x = e * half;
    // the foot, two legs that meet at the axle, one upright, and struts out to the side
    between(F, [x * 1.02, 0.16 * k, -K.front], [x * 1.02, 0.16 * k, big ? 6.2 : 2], 0.34 * k, 0.34 * k);
    between(F, [x * 1.02, 0.2, -K.front * 0.72], [x, H + 0.1, -0.16], 0.3 * k, 0.3 * k);
    between(F, [x * 1.02, 0.2, (big ? 4.3 : 1.5) * 1], [x, H + 0.1, 0.16], 0.3 * k, 0.3 * k);
    between(F, [x, 0.2, 0], [x, H - 0.15, 0], 0.24 * k, 0.24 * k);
    between(F, [x * (big ? 2.5 : 2.2), 0.1, 0], [x, H * 0.68, 0], 0.22 * k, 0.22 * k);
    between(F, [x * (big ? 2.55 : 2.25), 0.12 * k, 0], [x * 0.9, 0.12 * k, 0], 0.26 * k, 0.26 * k);
    for (const y of big ? [0.34, 0.62] : [0.5])
      between(F, [x * 1.06, H * y, -K.front * 0.72 * (1 - y) - 0.1], [x * 1.06, H * y, (big ? 4.3 : 1.5) * (1 - y) + 0.1], 0.2 * k, 0.16 * k); // prettier-ignore
    F.box(x - 0.22 * k, x + 0.22 * k, H - 0.2 * k, H + 0.24 * k, -0.34 * k, 0.34 * k, { ...wood, course: 1 });
    // iron round the head of it
    F.box(x - 0.235 * k, x + 0.235 * k, H + 0.1 * k, H + 0.16 * k, -0.36 * k, 0.36 * k, iron);
  }
  for (const z of big ? [-K.front + 0.3, -1.6, 1.8, 5.9] : [-K.front + 0.2, 1.8]) between(F, [-half * 1.15, 0.3 * k, z], [half * 1.15, 0.3 * k, z], 0.28 * k, 0.28 * k); // prettier-ignore
  if (big) {
    // the trough under it in which the stone slides, the windlass behind with its bars, and a heap of stones for later
    F.box(-0.48, 0.48, 0.04, 0.12, -3.6, 6, wood);
    for (const e of [-1, 1]) F.box(e * 0.52 - 0.05, e * 0.52 + 0.05, 0.06, 0.3, -3.6, 6, wood);
    drum(F, [-half * 1.25, 0.95, 5.4], [half * 1.25, 0.95, 5.4], 0.2, wood, 10);
    drum(F, [-0.45, 0.95, 5.4], [0.45, 0.95, 5.4], 0.27, rope, 10);
    for (const e of [-1, 1]) {
      between(F, [e * half, 0.2, 5.4], [e * half, 1.2, 5.4], 0.24, 0.24);
      for (const a of [0.3, 1.87]) between(F, [e * half * 1.17, 0.95 + sin(a) * 0.95, 5.4 + cos(a) * 0.95], [e * half * 1.17, 0.95 - sin(a) * 0.95, 5.4 - cos(a) * 0.95], 0.08, 0.08); // prettier-ignore
    }
    for (let i = 0; i < 6; i++)
      boulder(F, [3.4 + 0.75 * (i % 3) + 0.2 * hash(i, 1, 7), 0.28, 2.6 + 0.8 * (i > 2)], 0.33, i);
  }
  drum(B, [-half - 0.35 * k, 0, 0], [half + 0.35 * k, 0, 0], 0.13 * k, iron, 8);
  // the beam gets thinner towards its long end, and is bound with rope all along
  const wide = big ? 0.5 : 0.2;
  between(B, [0, 0, s + 0.25 * k], [0, 0, -L * 0.45], wide, wide * 0.8);
  between(B, [0, 0, -L * 0.42], [0, 0, -L * 0.99], wide * 0.66, wide * 0.56);
  for (let i = 0; i < 7; i++) {
    const z = s - 0.2 - (i * (L + s - 0.8)) / 7,
      w = (z < -L * 0.43 ? 0.37 : 0.55) * wide;
    B.box(-w * 0.86, w * 0.86, -w, w, z - 0.12 * k, z + 0.12 * k, rope);
  }
  drum(B, [0, 0, -L * 0.98], [0, 0.05, -L - 0.14 * k], 0.035 * k, iron, 6);
  if (big) {
    // the box: hangs from the short end, as wide as there is room, full of earth and stones
    const w = half - 0.28,
      y0 = -hangs - 0.95,
      y1 = -hangs + 0.75,
      d = 1.15;
    for (const e of [-1, 1]) {
      between(W, [e * 0.42, 0.1, 0], [e * w * 0.82, y1 + 0.1, 0], 0.2, 0.14);
      W.box(e * w - 0.06, e * w + 0.06, y0, y1, -d, d, wood);
      W.box(-w, w, y0, y1, e * d - 0.06, e * d + 0.06, wood);
      for (const z of [-0.6, 0.6]) W.box(e * (w + 0.085) - 0.03, e * (w + 0.085) + 0.03, y0 - 0.05, y1 + 0.03, z - 0.06, z + 0.06, iron); // prettier-ignore
    }
    W.box(-w - 0.04, w + 0.04, y0 - 0.1, y0, -d - 0.05, d + 0.05, wood);
    W.box(-w + 0.05, w - 0.05, y1 - 0.3, y1 - 0.12, -d + 0.05, d - 0.05, { mat: EARTH, ...no });
    for (let i = 0; i < 9; i++) boulder(W, [(hash(i, 2, 7) - 0.5) * w * 1.5, y1 - 0.06, (hash(i, 3, 7) - 0.5) * d * 1.6], 0.2, i + 9); // prettier-ignore
    drum(W, [-0.5, 0, 0], [0.5, 0, 0], 0.09, iron, 8);
  } else {
    // a bar across, from which the ropes of those who pull hang down
    drum(B, [-0.95, 0, s + 0.1], [0.95, 0, s + 0.1], 0.06, wood, 7);
  }
  return [F, B, W].map(m => (m.p.length ? given(m.geometry()) : null));
}
// A stone that has been knocked round: as good as its mason was, which is not very.
export function boulder(b, [x, y, z], r, n = 0) {
  const rows = [];
  for (let j = 0; j <= 6; j++) {
    const a = (j / 6) * PI;
    rows.push(Array.from({ length: 9 }, (_, i) => {
      const t = (i / 9) * 2 * PI,
        k = r * (j % 6 ? 0.9 + 0.17 * hash(i * 7 + j, n, 77) : 0.94);
      return [x + k * sin(a) * cos(t), y - k * cos(a), z + k * sin(a) * sin(t)];
    })); // prettier-ignore
  }
  b.loft(rows, { mat: STONE, course: -2, seed: hash(n, 5, 77), above: true });
}
function ball(r, n) {
  const b = new Mason(0.3);
  boulder(b, [0, 0, 0], r, n);
  return given(b.geometry());
}

// ---- everything that burns: one call, however many flames there are. The flame itself is that of a torch (flame.js), many times.
const MOST = 160,
  V = `${COMMON}
attribute vec4 aAt,aHow;varying vec2 vQ;varying vec2 vW;
void main(){vQ=position.xy;vW=aHow.zw;vec3 at=aAt.xyz,s=normalize(vec3(-at.z,0.,at.x)+vec3(1e-4,0.,0.));float h=max(position.y,0.);vec3 p=at+s*position.x*aHow.x+vec3(0.,position.y*aHow.y,0.);p-=normalize(at)*.2;gl_Position=aHow.z<.01?vec4(0.,0.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
  F = `${FRAG}
varying vec2 vQ;varying vec2 vW;
void main(){
  float y=vQ.y*.62+.42,t=uTime+vW.y*37.;vec2 q=vec2(vQ.x*1.25,y);
  float n=texture2D(tN,vec2(q.x*.17+vW.y,q.y*.19-t*.30)).x-.5,m=texture2D(tN,vec2(q.x*.36+.4,q.y*.4-t*.55+vW.y)).y-.5;
  q.x+=(n*1.7+m*.9)*smoothstep(-.05,.9,y);
  float w=.78*pow(max(1.-y,0.),.6)*smoothstep(-.18,.12,y)*(.75+.9*(m+.5)*.6),d=abs(q.x)/max(w,.001),a=(1.-smoothstep(.4,1.1,d+max(0.,y-.3)*(1.3+3.*m)))*step(y,1.)*smoothstep(-.2,-.05,y);
  float core=a*(1.-smoothstep(.0,.7,d+y*.95));vec3 c=mix(vec3(.80,.17,.015),vec3(1.,.50,.09),smoothstep(.15,.7,a))*a;c=mix(c,vec3(1.,.86,.48),core);
  float glow=exp(-dot(vQ,vQ)*3.5)*(1.-smoothstep(.7,1.,max(abs(vQ.x),abs(vQ.y))));
  for(int i=0;i<3;i++){float k=float(i),g=fract(t*(.45+.13*k)+k*.27);vec2 e=vec2(.5*g*sin(k*2.4+t*1.3),-.3+g*1.25);c+=vec3(1.,.5,.12)*(1.-g)*smoothstep(.022,.006,length(vQ-e));}
  float pw=min(1.,vW.x);gl_FragColor=vec4(c*1.15+vec3(1.,.38,.08)*glow*mix(.07,.30,uNight),a*.8)*pw;}`;
export class Blaze {
  constructor(stage) {
    this.stage = stage;
    this.list = []; // { x, y, z, wide, high, power, hand }
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const n of ['aAt', 'aHow']) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
    }
    const mesh = (this.mesh = new THREE.Mesh(g, stage.mat(V, F, {}, { transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide }))); // prettier-ignore
    mesh.frustumCulled = false;
    mesh.renderOrder = 12;
    stage.scene.add(mesh);
    this.goes = () => this.#fills();
    stage.before.push(this.goes);
  }
  #fills() {
    const { aAt, aHow } = this.g.attributes,
      e = this.stage.eye,
      // the furthest first, for they are seen through each other
      l = this.list.map(f => ((f.d = hypot(f.x - e.x, f.z - e.z)), f)).sort((a, b) => a.d - b.d).slice(0, MOST).reverse(); // prettier-ignore
    l.forEach((f, i) => {
      aAt.array.set([f.x - e.x, f.y - e.y, f.z - e.z, 0], i * 4);
      aHow.array.set([f.wide, f.high, f.power, f.hand], i * 4);
    });
    this.g.instanceCount = l.length;
    this.mesh.visible = l.length > 0;
    aAt.needsUpdate = aHow.needsUpdate = true;
  }
  end() {
    const i = this.stage.before.indexOf(this.goes);
    if (i >= 0) this.stage.before.splice(i, 1);
    this.mesh.removeFromParent();
    this.g.dispose();
  }
}

const UP = new THREE.Vector3(0, 1, 0),
  WAY = new THREE.Vector3();
export class Enginery {
  constructor(stage, mat, battle, { sound = null, at = () => null } = {}) {
    Object.assign(this, { stage, mat, battle, sound, at, E: battle.engines });
    this.drawn = new Map();
    this.stones = [];
    this.lie = [];
    this.puffs = [];
    this.t = 0;
    this.fort = battle.fort && new Stormery(stage, mat, battle, { sound });
    const { E } = this;
    // whoever asked before to be told of it still is
    const also = (k, f) => {
      const was = E[k];
      E[k] = (...l) => (was?.(...l), f(...l));
    };
    also('onLands', (o, down) => this.#lands(o, down));
    also('onSwing', e => this.sound?.('groans', e));
    also('onLets', e => this.sound?.('lets', e));
    also('onStruck', (q, o, v) => this.sound?.('struck', o, v));
    also('onBursts', o => this.sound?.('bursts', o));
  }
  #put(g, at, casts = true) {
    const m = new THREE.Mesh(g, this.mat);
    m.renderOrder = 1;
    return this.stage.put(m, at, casts);
  }
  #engine(e) {
    let D = this.drawn.get(e);
    if (D) return D;
    const made = (Enginery.made ??= {}),
      [F, B, W] = (made[e.kind] ??= parts(e.kind)),
      at = { x: e.x, y: e.y, z: e.z },
      line = () => this.#put((made.rope ??= given(ropeOf())), { ...at }, false);
    D = { frame: this.#put(F, at), beam: this.#put(B, { ...at }), box: W && this.#put(W, { ...at }), ropes: [line(), line()], pulls: [], stone: null }; // prettier-ignore
    if (e.K.pulls) D.pulls = e.crew.map(line);
    D.frame.object.rotation.order = 'YXZ';
    D.beam.object.rotation.order = 'YXZ';
    if (D.box) D.box.object.rotation.order = 'YXZ';
    for (const p of [D.frame, D.beam, D.box]) if (p) p.object.frustumCulled = false;
    this.drawn.set(e, D);
    return D;
  }
  // A rope, or anything straight, from p to q.
  #spans(r, p, q, thick) {
    WAY.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const l = WAY.length() || 1e-3;
    r.object.quaternion.setFromUnitVectors(UP, WAY.divideScalar(l));
    r.object.scale.set(thick, l, thick);
    Object.assign(r.at, { x: p[0], y: p[1], z: p[2] });
  }
  #shows(e) {
    const D = this.#engine(e),
      { K } = e,
      fx = -sin(e.yaw),
      fz = -cos(e.yaw),
      // at rest it stands cocked, as the first moment of a throw has it; after one it takes a while to be wound down again
      first = (this.first ??= {}),
      ready = (first[e.kind] ??= null),
      S = e.S;
    let [th, ps, ph] = S ? S.at(max(0, e.t)) : (ready ?? [PI + Math.asin((K.high - 0.55) / K.long), 0, 0]);
    if (S && e.t < 0) {
      const wound = max(0, min(1, 1 - (e.wait - 2) / (K.again - 6))),
        from = e.rest ?? [th, ps, ph];
      [th, ps, ph] = S.at(0).map(
        (v, i) => from[i] + (v - from[i]) * (e.rest ? wound * wound * (3 - 2 * wound) : 1),
      );
    }
    const at = (x, y, side = 0) => [e.x + fx * x - fz * side, e.y + K.high + y, e.z + fz * x + fx * side],
      tip = [K.long * cos(th), K.long * sin(th)],
      end = [-K.short * cos(th), -K.short * sin(th)];
    D.frame.object.rotation.y = e.yaw;
    D.beam.at.y = e.y + K.high;
    D.beam.object.rotation.set(th, e.yaw, 0);
    if (D.box) {
      const [x, y, z] = at(...end);
      Object.assign(D.box.at, { x, y, z });
      D.box.object.rotation.set(ps, e.yaw, 0);
    }
    // the two ropes of the sling, and what lies in it; once it has let go they trail behind the beam
    const full = !e.gone || e.t < 0,
      l = K.sling * (full ? 1 : 0.96),
      bag = [tip[0] + l * cos(ph), max(0.2 - K.high, tip[1] + l * sin(ph))];
    D.ropes.forEach((r, i) => {
      const s = (i ? 1 : -1) * (full ? 0.16 : i ? 0.1 : 0.02) * (K.pulls ? 0.5 : 1);
      this.#spans(r, at(...tip), at(bag[0] - (i && !full ? 1.1 : 0), bag[1], s), K.pulls ? 0.012 : 0.022);
    });
    // those who pull have hold of a rope each, and it is taut as long as they have
    D.pulls.forEach((r, i) => {
      const m = e.crew[i],
        on = m.mode === 'fight' && m.serves === e;
      r.object.visible = on;
      if (!on) return;
      const side = ((i % 5) - 2) * 0.42,
        // in both hands before the chest
        x = m.x - sin(m.yaw) * 0.3,
        z = m.z - cos(m.yaw) * 0.3;
      this.#spans(r, at(...end, side), [x, e.y + 1.25 - 0.45 * max(0, min(1, (-end[1] / K.short) * 0.5 + 0.5)) + 0.35, z], 0.011); // prettier-ignore
    });
    // what is still being built: first the frame, then the beam, and last what hangs from it
    const made = e.made ?? 1;
    D.beam.object.visible = made > 0.55;
    if (D.box) D.box.object.visible = made > 0.8;
    for (const r of D.ropes) r.object.visible = made >= 1;
    const shows = made >= 1 && full && (e.shots > 0 || e.t >= 0) && (e.t >= 0 || e.wait < K.again * 0.3);
    if (shows && !D.stone) D.stone = this.#put(this.#ball(e.load === 'stones' || e.load === 'fire' ? 0.22 : e.load === 'block' ? 0.31 : 0.36, 3), {}); // prettier-ignore
    if (D.stone) {
      D.stone.object.visible = shows;
      const [x, y, z] = at(...bag);
      Object.assign(D.stone.at, { x, y, z });
    }
    if (e.t >= 0) this.stage.dirty();
  }
  #ball(r, n) {
    const made = (Enginery.made ??= {}),
      k = 'ball' + r.toFixed(2) + (n % 4);
    return (made[k] ??= ball(r, n % 4));
  }
  #flies() {
    const { E, stones, lie } = this,
      l = E.flying;
    l.forEach((o, i) => {
      const r = o.r < 0.1 ? 0.07 : o.r,
        s = (stones[i] ??= this.#put(this.#ball(0.36, i), {}));
      s.object.visible = true;
      s.object.scale.setScalar(r / 0.36);
      s.object.rotation.set(-o.turn, atan2(-o.vx, -o.vz), 0, 'YXZ');
      Object.assign(s.at, { x: o.x, y: o.y, z: o.z });
    });
    for (let i = l.length; i < stones.length; i++) stones[i].object.visible = false;
    while (lie.length < E.lying.length) {
      const o = E.lying[lie.length],
        s = this.#put(this.#ball(0.36, lie.length), { x: o.x, y: o.y, z: o.z });
      s.object.scale.setScalar(o.r / 0.36);
      s.object.rotation.set(-o.turn, o.yaw, 0, 'YXZ');
      lie.push(s);
    }
  }
  // Clods and dust where a stone has come down. down: how fast it came.
  #lands(o, down) {
    const n = o.r > 0.1 ? 1 : 0.16;
    if (this.puffs.length > 26 || (n < 1 && o.hops > 1)) return;
    const v = hypot(o.vx, o.vz) || 1,
      ux = o.vx / v,
      uz = o.vz / v,
      h = q => hash(this.puffs.length * 53 + Math.round(o.x * 97), q, 7177),
      clods = Array.from({ length: Math.round(46 * n) }, (_, i) => {
        const a = h(i) * 6.28,
          out = 1 + 3.4 * h(i + 100),
          up = min(7, 1.2 + down * 0.32 * (0.3 + h(i + 200)));
        return { t: 0, p: [0, 0.05, 0], v: [cos(a) * out + ux * v * 0.28 * h(i + 300), up, sin(a) * out + uz * v * 0.28 * h(i + 300)], size: 0.02 + 0.085 * h(i + 400) ** 2.5, lands: (2 * up) / 9.8, stuff: STUFF.earth }; // prettier-ignore
      }),
      dust = Array.from({ length: Math.round(15 * n) + 1 }, (_, i) => {
        const a = h(i + 500) * 6.28;
        return { t: 0.02 * i, p: [cos(a) * 0.3, 0.2, sin(a) * 0.3], v: [cos(a) * 2.4 + ux * v * 0.2, 1.2 + 1.6 * h(i + 600), sin(a) * 2.4 + uz * v * 0.2], size: (1.1 + 1.5 * h(i + 700)) * sqrt(n), long: 2.2 + 2.2 * h(i + 800), much: 0.42 }; // prettier-ignore
      }),
      at = { x: o.x, y: this.battle.up(o.x, o.z), z: o.z };
    this.puffs.push({
      t: 0,
      a: new Spray(this.stage, at, clods),
      b: new Vapour(this.stage, at, dust, [0.34, 0.27, 0.19]),
    });
    this.sound?.('lands', o, down);
  }
  // Somebody, or something, that burns.
  #burning() {
    const { fires } = this.E,
      l = [];
    if (!fires) return l;
    for (const p of fires.pools) {
      const s = fires.strength(p),
        n = Math.round(5 + p.r * 4);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + p.hand * 6,
          d = p.r * 0.85 * sqrt((i + 0.3) / n),
          x = p.x + cos(a) * d,
          z = p.z + sin(a) * d,
          k = 0.55 + 0.6 * hash(i, 3, 41 + Math.round(p.hand * 99));
        l.push({ x, y: this.battle.up(x, z) + 0.34 * k * s, z, wide: 0.42 * k, high: 0.75 * k * s, power: s, hand: (p.hand + i * 0.37) % 1 }); // prettier-ignore
      }
    }
    for (const m of fires.on) {
      const k = min(1, m.fire.much * 1.4 + 0.25);
      for (const [i, part] of ['chest', 'hips', 'head', 'armR', 'legL'].entries()) {
        if (i > 1 && m.fire.much < 0.15 * i) continue;
        const q = this.at(m, part);
        if (q) l.push({ x: q[0], y: q[1] + 0.16 * k, z: q[2], wide: 0.34 * k, high: 0.62 * k, power: k, hand: (m.hand + i * 0.29) % 1 }); // prettier-ignore
      }
    }
    return l;
  }
  update(dt) {
    this.t += dt;
    for (const e of this.E.list) this.#shows(e);
    this.#flies();
    for (const p of this.puffs) {
      p.t += dt;
      p.a.show(p.t);
      p.b.show(p.t);
      if (p.t > 6 && p.b.mesh) p.b.end();
    }
    this.fort?.update(dt);
    const l = this.#burning().concat(this.fort?.flames() ?? []);
    if (l.length && !this.blaze) this.blaze = new Blaze(this.stage);
    if (this.blaze) this.blaze.list = l;
  }
  end() {
    const { stage } = this;
    for (const D of this.drawn.values()) for (const p of [D.frame, D.beam, D.box, D.stone, ...D.ropes, ...D.pulls]) if (p) stage.take(p); // prettier-ignore
    for (const s of [...this.stones, ...this.lie]) stage.take(s);
    for (const p of this.puffs) (p.a.end(), p.b.end());
    this.blaze?.end();
    this.fort?.end();
    this.drawn.clear();
  }
}
function ropeOf() {
  const b = new Mason(0.2);
  b.round([0, 0, 0], [0, 1, 0], 1, 1, { mat: STRAW, course: 0, seed: 0.4 }, 5);
  return b.geometry();
}
