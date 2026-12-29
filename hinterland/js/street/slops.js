// What becomes of a pot that is emptied from a window or a step (rules.js, #toss), as it is seen: the shout, what flies, where it lands and how long the
// stones stay wet, and whoever is passing getting out of the way. It decides nothing and keeps nothing; all of it follows from the plan of the day.
import * as THREE from 'base/vendor/three.module.min.js';
import { Splash, Flung } from 'base/splash.js';
import { FRAG } from 'base/glsl.js';
import { cry } from 'base/calls.js';
import { hash, smooth } from 'base/random.js';
import { Mason } from 'base/blocks.js';
import { WOOD, BURNT, windowOf } from 'base/homes.js';
import { TOSS } from './rules.js';

const TINT = [0.03, 0.031, 0.019],
  WET = 28, // so many patches at once, the nearest
  DRY = 260, // seconds until one has dried
  OPEN = [-3.8, -2.7, 2.9, 4.1], // and the window is pushed open, before anybody is at it, and pulled to when they have gone
  WARN = 1.9, // seconds before it flies, somebody calls
  { sin, cos, hypot, atan2, sign, abs, min } = Math;

const V = `attribute vec4 aAt;attribute vec2 aHow;uniform vec3 uFrom;varying vec2 vQ;varying vec3 vP;varying vec2 vH;
void main(){vQ=position.xy;vH=aHow;vP=aAt.xyz+uFrom+vec3(position.x,0.,position.y)*aAt.w;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  F = `${FRAG}
varying vec2 vQ;varying vec3 vP;varying vec2 vH;
void main(){vec4 a=texture2D(tN,vQ*.23+vH.y),b=texture2D(tN,vQ*.9+vH.y*3.);float r=length(vQ)+(a.x-.5)*.7+(b.y-.5)*.35,w=1.-smoothstep(.55,.62,r),far=1.-smoothstep(.6,.85,r);
if(far<.01)discard;float d=length(vP);vec3 E=-vP/d,n=normalize(vec3((b.z-.5)*.3,1.,(b.w-.5)*.3));
float s=softSand(vP.xz,vP.y+uCam.y);if(s>0.)s*=builtShadow(vP,vec3(0.,1.,0.));
float bits=smoothstep(.62,.7,b.x*.6+a.y*.5);vec3 c=mix(vec3(.040,.032,.018),vec3(.15,.12,.06),bits*w)*(uAmbUp*.9+uLightCol*s*max(uLight.y,.05)),q=reflect(-E,n);q.y=abs(q.y);
c+=w*(1.-bits)*vH.x*(skyAt(normalize(q))*(.03+.6*pow(1.-max(dot(n,E),.02),5.))+uLightCol*s*pow(sat(dot(q,uLight)),200.));
gl_FragColor=vec4(film(air(c,vP)),max(w*.85,far*.45)*sqrt(vH.x));}`;

const wets = (stage, uFrom) =>
  stage.mat(V, F, { uFrom }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); // prettier-ignore

export class Slops {
  constructor(city, life) {
    Object.assign(this, { city, life });
    this.list = []; // today's: { u, id, h, high, from, to }
    this.flying = [];
    this.wide = new Map(); // windows that stand open now
    this.reek = 0;
    if (city.stage?.soon) city.stage.soon(new THREE.Mesh(new THREE.BufferGeometry(), wets(city.stage, { value: new THREE.Vector3() }))); // prettier-ignore
  }
  // The upper window of the house somebody lives in, and where one stands behind it; nothing if there is none, or it is not drawn yet.
  window(p) {
    const h = this.life.street.of(p),
      w = h && this.city.window(h.home);
    // the window is in the wall, and they lean out of it
    return w && { x: w.x + 0.02 * sin(w.yaw), y: w.y + 0.1, z: w.z + 0.02 * cos(w.yaw), yaw: w.yaw };
  }
  get reeks() {
    return this.reek > 0;
  }
  #today() {
    const { street, bodies, day } = this.life,
      { s } = street;
    if (this.day === day) return;
    this.day = day;
    this.list = [];
    for (const id in s.way)
      for (const w of s.way[id])
        if (w[5]?.toss && bodies.get(+id)) this.list.push({ u: w[1] + TOSS / street.set.secs, id: +id, x: w[2], z: w[3], yaw: w[5].yaw, high: w[5].toss === 'window' }); // prettier-ignore
    this.list.sort((a, b) => a.u - b.u);
  }
  // From where to where it goes: known once the house is there.
  #lie(e) {
    if (e.to) return true;
    const { city, life } = this,
      p = life.street.s.people[e.id];
    if (!p) return false;
    let o = e.high ? this.window(p) : null;
    if (e.high && !o) return false;
    if (!o) {
      const x = city.at.x + e.x,
        z = city.at.z + e.z,
        { h = 0 } = life.at.get(life.street.of(p).home) ?? {};
      o = { x, z, y: city.up(x, z) + h, yaw: life.turn(e.yaw, e.x, e.z) };
    }
    const f = [-sin(o.yaw), -cos(o.yaw)],
      reach = e.high ? 1.05 : 0.8,
      far = this.#free(o, f, reach, e.high ? 2.3 : 2.1),
      to = [o.x + f[0] * far, 0, o.z + f[1] * far];
    to[1] = city.up(to[0], to[2]);
    e.yaw = o.yaw;
    e.from = [o.x + f[0] * reach, o.y + 1.25, o.z + f[1] * reach];
    e.to = to;
    return true;
  }
  // How far it can go before there is a wall: some alleys are not two metres wide.
  #free(o, f, from, far) {
    const { city } = this,
      y = city.up(o.x + f[0], o.z + f[1]) + 1;
    for (let d = from; d < far; d += 0.15) {
      const x = o.x + f[0] * (d + 0.2),
        z = o.z + f[1] * (d + 0.2);
      for (const t of city.around(x, z, 0.1))
        for (const h of t.solids) {
          const c = cos(t.d.yaw),
            s = sin(t.d.yaw),
            u = (x - t.d.x) * c - (z - t.d.z) * s,
            v = (x - t.d.x) * s + (z - t.d.z) * c,
            w = y - t.d.y;
          if (u < h.lo[0] || u > h.hi[0] || w < h.lo[1] || w > h.hi[1] || v < h.lo[2] || v > h.hi[2])
            continue;
          if ((h.planes ?? []).every(q => q[0] * u + q[1] * w + q[2] * v < q[3])) return d;
        }
    }
    return far;
  }
  // A window that is being opened, or shut again: two halves on their hinges, and the dark of the room behind them.
  #casement(e, on) {
    const { city, life } = this,
      t = on && e.high ? this.#since(e) : 1e9,
      had = this.wide.get(e);
    if (t < OPEN[0] || t > OPEN[3]) {
      if (had) had.forEach(m => life.look.drop(m));
      return void this.wide.delete(e);
    }
    let l = had;
    if (!l) {
      const p = life.street.s.people[e.id],
        w = p && city.window(life.street.of(p).home);
      if (!w?.size || hypot(w.x - city.eye.x, w.z - city.eye.z) > 60) return;
      const { w: W, t: H, sill, out, whose, means } = w.size,
        hole = new Mason(whose),
        at = u => ({ x: w.x - sin(w.yaw) * (out + 0.02) + cos(w.yaw) * u, y: w.y + sill, z: w.z - cos(w.yaw) * (out + 0.02) - sin(w.yaw) * u }); // prettier-ignore
      hole.block(0, 0, 0, W, H, 0.02, { mat: BURNT, solid: false });
      l = [life.look.mesh(hole, at(0))];
      for (const s of [-1, 1]) {
        const b = new Mason(whose),
          wood = { mat: WOOD, solid: false, seed: 0.4 },
          half = W / 2;
        b.block(-s * half * 0.5, 0.03, -0.03, half - 0.06, H - 0.06, 0.012, { ...windowOf(whose, means, 0.5 + s * 0.2), solid: false }); // prettier-ignore
        for (const u of [0.03, half - 0.03]) b.block(-s * u, 0, -0.03, 0.06, H, 0.035, wood);
        for (const v of [0, H - 0.06]) b.block(-s * half * 0.5, v, -0.03, half, 0.06, 0.035, wood);
        const m = life.look.mesh(b, at(s * half));
        m.s = s;
        l.push(m);
      }
      l[0].o.rotation.y = w.yaw;
      l.yaw = w.yaw;
      this.wide.set(e, l);
    }
    const a =
      smooth(OPEN[0], OPEN[1], t) * (1 - smooth(OPEN[2], OPEN[3], t)) * (1.75 + 0.3 * hash(e.id, 4, 981));
    for (const m of l.slice(1)) m.o.rotation.y = l.yaw - m.s * a;
  }
  // Seconds since each of them flew, for those that matter to whoever is in the street now.
  #since(e) {
    return (this.life.u - e.u) * this.life.street.set.secs;
  }
  // Whoever hears the shout gets out from under it, along the wall, and looks up. l: [{ m, o }] as in street.js, each.
  duck(l) {
    this.#today();
    for (const e of this.list) {
      const t = this.#since(e);
      if (t < -WARN || t > 3 || !this.#lie(e)) continue;
      const k = smooth(-WARN + 0.4, -0.4, t) * (1 - smooth(1.2, 3, t)),
        [x, , z] = e.to,
        along = [cos(e.yaw), -sin(e.yaw)];
      for (const { m, o } of l) {
        if (o.hid || m.id === e.id || o.act === 'sit-ground-idle' || o.more?.toss) continue;
        const dx = o.x - x,
          dz = o.z - z,
          d = hypot(dx, dz);
        if (d > 1.7) continue;
        const side = sign(dx * along[0] + dz * along[1]) || (m.i % 2 ? 1 : -1),
          by = (1.8 - d) * k;
        o.exact = true; // nobody else is to move them about meanwhile
        o.x += along[0] * side * by;
        o.z += along[1] * side * by;
        if (t < -0.4 || (t > 1.2 && !o.go)) o.go = o.go || 1.1;
        else if (!o.go) o.yaw = atan2(-(e.from[0] - o.x), -(e.from[2] - o.z));
      }
    }
  }
  show(on, dt) {
    const { g, stage, eye, at: C } = this.city,
      { st } = g,
      { u } = this.life;
    this.reek = Math.max(0, this.reek - dt);
    this.#today();
    for (const e of this.wide.keys()) if (!this.list.includes(e)) (this.wide.get(e).forEach(m => this.life.look.drop(m)), this.wide.delete(e)); // prettier-ignore
    for (const e of this.list) if (e.high) this.#casement(e, on);
    const was = this.was ?? u;
    this.was = u;
    for (const f of this.flying) {
      f.way.update(dt);
      f.hit.update(dt);
      if (f.due > 0 && (f.due -= dt) <= 0) this.#lands(f);
    }
    if (!on) return void (this.wet && (this.wet.mesh.visible = false));
    const secs = this.life.street.set.secs,
      // a moment was passed just now, and not in a leap of hours
      now = k => u >= k && was < k && u - was < 4 / secs;
    for (const e of this.list) {
      const call = now(e.u - WARN / secs),
        flies = now(e.u);
      if ((!call && !flies) || !this.#lie(e)) continue;
      const d = hypot(e.to[0] - st.x, e.to[2] - st.z);
      if (d > 45) continue;
      if (call) {
        cry(g.sound, 'below', hash(e.id, 1, 981), 1 / (1 + (d / 7) ** 2), this.#pan(e.to));
        if (d < 7 && g.playing !== false && !this.told) {
          g.hint(e.high ? '“Mind below!”' : '“Mind your feet!”', 2.5);
          this.told = 25;
        }
        continue;
      }
      const f = this.#one();
      if (!f) continue;
      f.e = e;
      f.due = f.way.at(e.from, e.to);
    }
    this.told = Math.max(0, (this.told ?? 0) - dt);
    this.#patches(stage, C, eye);
  }
  #pan([x, , z]) {
    const { eye, g } = this.city,
      dx = x - eye.x,
      dz = z - eye.z;
    return (0.7 * (dx * cos(g.st.yaw) - dz * sin(g.st.yaw))) / (hypot(dx, dz) || 1);
  }
  #one() {
    const { stage } = this.city;
    const free = this.flying.find(f => f.due <= 0 && !f.hit.mesh.visible);
    if (free) return free;
    if (this.flying.length < 6) {
      const f = { way: new Flung(stage, TINT), hit: new Splash(stage, TINT), due: 0 };
      this.flying.push(f);
      return f;
    }
    return null;
  }
  #lands(f) {
    const { g } = this.city,
      { st } = g,
      [x, y, z] = f.e.to,
      d = hypot(x - st.x, z - st.z);
    f.hit.at(x, y + 0.02, z, 0.9);
    g.sound.slap(0.7 / (1 + (d / 5) ** 2), this.#pan(f.e.to));
    if (d < 0.75 && abs(st.y - y) < 2) {
      this.reek = 300;
      g.hint(f.e.high ? 'All of it. In your hair, down your neck. Up there somebody says sorry, and shuts the window.' : 'Over your shoes and up to the knee. “I did call,” says somebody, and shuts the door.', 6); // prettier-ignore
    }
  }
  // Where it has landed today, until it is dry: one draw for all of them.
  #patches(stage, C, eye) {
    const near = this.list
      .map(e => [e, this.#since(e)])
      .filter(([e, t]) => t > 0.75 && t < DRY && this.#lie(e))
      .map(([e, t]) => [e, t, hypot(e.to[0] - eye.x, e.to[2] - eye.z)])
      .filter(q => q[2] < 70)
      .sort((a, b) => a[2] - b[2])
      .slice(0, WET);
    if (!this.wet) {
      if (!near.length) return;
      this.#wets(stage);
    }
    const { at, how, g, mesh } = this.wet;
    near.forEach(([e, t], i) => {
      at.setXYZW(i, e.to[0], e.to[1] + 0.05, e.to[2], (0.9 + 0.5 * hash(e.id, 2, 981)) * min(1, 0.4 + t));
      how.setXY(i, 1 - t / DRY, hash(e.id, 3, 981));
    });
    at.needsUpdate = how.needsUpdate = true;
    g.instanceCount = near.length;
    mesh.visible = near.length > 0;
  }
  #wets(stage) {
    const g = new THREE.InstancedBufferGeometry(),
      A = n =>
        new THREE.InstancedBufferAttribute(new Float32Array(WET * n), n).setUsage(THREE.DynamicDrawUsage),
      at = A(4),
      how = A(2),
      from = { value: new THREE.Vector3() };
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    g.setAttribute('aAt', at);
    g.setAttribute('aHow', how);
    const mesh = new THREE.Mesh(g, wets(stage, from));
    Object.assign(mesh, { frustumCulled: false, renderOrder: 7 });
    stage.scene.add(mesh);
    stage.before.push(() => from.value.set(-stage.eye.x, -stage.eye.y, -stage.eye.z));
    this.wet = { g, at, how, mesh };
  }
}
