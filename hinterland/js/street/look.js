// What of the street (rules.js) can be seen besides its people: the gutter and what lies in it, the baker's board with as many loaves as there are, stalls,
// sacks on shoulders, trays, the lantern of the watch, and what hangs at a door to say whose it is. Only what is near is drawn, and things are built when they are first needed.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { WOOD, IRON, STRAW, EARTH, OLD, GLOW } from 'base/homes.js';
import { put, stick, wheel, sack, bucket, barrel, basket, rag } from 'base/goods.js';
import { waterV } from 'base/glsl-green.js';
import { FRAG } from 'base/glsl.js';
import { rough } from 'base/handmade.js';
import { hash } from 'base/random.js';

const X = (r, a) => Math.cos(a) * r,
  Z = (r, a) => Math.sin(a) * r,
  out = a => Math.PI / 2 - a,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  LOAF = [6, 14, 26, 45, 70, 100], // more loaves than these: so many rows on the board
  DOOR = { seat: 13, key: 7 };

// Slops running down the middle of the street: narrow and dull when it has been raked, broad and shining when it has not. vR: metres across, metres along.
const foulF = /* glsl */ `
${FRAG}
varying vec3 vP;varying vec4 vF;varying vec2 vR;uniform float uFoul;
void main(){
  float d=length(vP);vec3 V=-vP/d;float u=vR.x,t=uTime*.05;
  vec4 a=texture2D(tN,vec2(vR.y/5.1,u/3.1)),b=texture2D(tN,vec2(vR.y/1.3-t,u/.8)),e=texture2D(tN,vec2(vR.y/.55-t*2.3,u/.4));
  float w=.10+.42*uFoul+(a.x-.5)*(.18+.5*uFoul),q=abs(u+(a.y-.5)*.22),wet=1.-smoothstep(w-.05,w+.03,q),mud=1.-smoothstep(w+.05,w+.45+.55*uFoul,q+(e.x-.5)*.16);
  vec2 bp=(b.zw-.5)*.30+(e.zw-.5)*.22;vec3 n=normalize(vec3(bp.x*wet,1.,bp.y*wet));
  float s=softSand(vP.xz,vP.y+uCam.y);if(s>0.)s*=builtShadow(vP,vec3(0.,1.,0.));
  vec3 mire=mix(vec3(.050,.038,.022),vec3(.030,.030,.014),b.y),soil=vec3(.085,.062,.040)*(.6+.7*e.y);
  float bits=smoothstep(.66,.74,e.x*.6+b.y*.45)*uFoul;mire=mix(mire,vec3(.16,.13,.07),bits);
  vec3 c=mix(soil,mire,wet)*(uAmbUp*.9+uLightCol*s*max(uLight.y,.05));
  float fr=.03+.6*pow(1.-max(dot(n,V),.02),5.);vec3 r=reflect(-V,n);r.y=abs(r.y);
  c+=wet*(1.-bits)*(skyAt(normalize(r))*fr*.8+uLightCol*s*pow(sat(dot(r,uLight)),220.)*1.1);
  gl_FragColor=vec4(film(air(c,vP)),max(wet*.96,mud*(.35+.4*uFoul)));
}`;

const loaf = (b, x, y, z, yaw) => {
  b.block(x, y, z, 0.27, 0.07, 0.17, { mat: 10, ...no, yaw, tx: 1.05, tz: 1.08, seed: 0.3 });
  b.block(x, y + 0.07, z, 0.28, 0.055, 0.18, { mat: 10, ...no, yaw, tx: 0.62, tz: 0.55, seed: 0.5 });
};
const WARES = {
  weaver(b) {
    for (let i = 0; i < 7; i++)
      b.block(
        -1 + i * 0.33,
        0.86,
        ((i % 2) - 0.5) * 0.3,
        0.28,
        0.17,
        0.62,
        rag([3, 7, 0, 2, 5, 12, 4][i], { yaw: 0.1 * (i % 3) }),
      );
    for (let i = 0; i < 3; i++) b.block(-0.7 + i * 0.7, 1.35, 0.86, 0.5, 0.95, 0.04, rag([4, 0, 3][i]));
  },
  cobbler(b) {
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.block(-1.05 + i * 0.3 + s * 0.055, 0.86, (i % 2) * 0.35 - 0.2, 0.09, 0.09, 0.25, { ...w, tz: 0.7, seed: 0.1 * i }); // prettier-ignore
  },
  potter(b) {
    for (let i = 0; i < 11; i++) {
      const x = -1.1 + (i % 6) * 0.43,
        z = i > 5 ? 0.22 : -0.25,
        k = 0.75 + 0.5 * hash(i, 3, 971);
      b.block(x, 0.86, z, 0.17 * k, 0.17 * k, 0.17 * k, { mat: 19, ...no, tx: 1.45, tz: 1.45 }).block(x, 0.86 + 0.17 * k, z, 0.25 * k, 0.15 * k, 0.25 * k, { mat: 19, ...no, tx: 0.6, tz: 0.6 }); // prettier-ignore
    }
  },
  chandler(b) {
    for (let i = 0; i < 16; i++) b.block(-1.1 + i * 0.145, 1.3, 0.1, 0.035, 0.3, 0.035, rag(5));
    stick(b, [-1.25, 1.62, 0.1], [1.25, 1.62, 0.1], 0.015);
    for (let i = 0; i < 5; i++) b.block(-0.8 + i * 0.4, 0.86, -0.2, 0.2, 0.14, 0.2, rag(14, { yaw: i }));
  },
  cooper(b) {
    for (const x of [-0.9, -0.2]) bucket(put(b, x, 0.86, 0));
    barrel(put(b, 1.75, 0, -0.1), false);
    barrel(put(b, 1.9, 0, 0.65), false);
    b.block(0.7, 0.86, 0, 0.4, 0.2, 0.4, { ...w, tx: 1.3, tz: 1.3 });
  },
};
Object.assign(WARES, {
  greens(b) {
    for (let i = 0; i < 4; i++) {
      const p = put(b, -0.95 + i * 0.62, 0.86, 0.05);
      basket(p);
      for (let j = 0; j < 5; j++)
        p.block((hash(i, j, 977) - 0.5) * 0.25, 0.2, (hash(i, j, 978) - 0.5) * 0.25, 0.17, 0.15, 0.17, {
          mat: i % 2 ? 20 : 15,
          ...no,
          yaw: j,
          tx: 0.7,
          tz: 0.7,
        });
    }
  },
  cheese(b) {
    for (let i = 0; i < 9; i++)
      b.block(
        -1 + (i % 5) * 0.48 + (i > 4 ? 0.24 : 0),
        i > 4 ? 0.99 : 0.86,
        0,
        0.36,
        0.13,
        0.36,
        rag(i % 3 ? 5 : 14, { yaw: 0.78 * i, tx: 0.9, tz: 0.9 }),
      );
  },
  fish(b) {
    for (let i = 0; i < 12; i++)
      b.block(-1.05 + i * 0.19, 0.86, (i % 2) * 0.16 - 0.1, 0.09, 0.05, 0.46, {
        mat: IRON,
        ...no,
        yaw: 0.12 * ((i % 3) - 1),
        tx: 0.5,
        tz: 0.8,
      });
    barrel(put(b, 1.75, 0, 0), false);
  },
  eggs(b) {
    for (let i = 0; i < 3; i++) {
      const p = put(b, -0.8 + i * 0.8, 0.86, 0);
      basket(p);
      for (let j = 0; j < 7; j++)
        p.block(
          0.11 * Math.cos(j * 0.9),
          0.19,
          0.11 * Math.sin(j * 0.9),
          0.07,
          0.07,
          0.09,
          rag(5, { yaw: j, tx: 0.6, tz: 0.6 }),
        );
    }
  },
});
const CLOTH = {
  greens: 9,
  cheese: 12,
  fish: 3,
  eggs: 10,
  weaver: 7,
  cobbler: 11,
  potter: 9,
  chandler: 14,
  cooper: 2,
};
// A table on trestles with a cloth over it, that can be gone in five minutes. Its front is towards -z, the seller stands at +z.
function stall(b, trade) {
  for (const x of [-1, 1])
    for (const z of [-0.35, 0.35]) stick(b, [x, 0, z * 1.3], [x * 0.95, 0.82, z * 0.4], 0.035);
  b.block(0, 0.8, 0, 2.5, 0.06, 0.95, w).block(0, 0.35, -0.47, 2.5, 0.48, 0.02, rag(CLOTH[trade]));
  for (const x of [-1.25, 1.25]) {
    stick(b, [x, 0, -0.62], [x, 2.15, -0.62], 0.03);
    stick(b, [x, 0, 0.95], [x, 2.5, 0.95], 0.03);
  }
  for (let i = 0; i < 6; i++)
    b.block(
      -1.25 + i * 0.5,
      2.28 + 0.03 * (i % 2),
      0.12,
      0.51,
      0.03,
      2.0,
      rag(i % 2 ? 5 : CLOTH[trade], { pitch: -0.2 }),
    );
  WARES[trade](b);
}

export class Look {
  constructor(city, life) {
    Object.assign(this, { city, life });
    this.at = { ...city.at };
    this.uFoul = { value: 0.2 };
    this.used = {};
    this.pools = {};
    this.stalls = {};
    this.lamps = [0, 1, 2].map(() => [0, -99, 0, 0, 0]); // two lanterns and the oven's mouth, among the lamps of the city
    this.on = true;
  }
  mesh(b, at, casts = false) {
    const { homes, stage } = this.city,
      o = new THREE.Mesh(b.geometry(), homes.mat);
    o.renderOrder = 1;
    return { o, at, e: stage.put(o, at, casts) };
  }
  drop(m) {
    this.city.stage.take(m.e);
    m.o.geometry.dispose();
  }
  // Everything that stands where it is.
  build() {
    const { city, life } = this,
      { set } = life,
      b = new Mason(0.3),
      heap = (this.heap = new Mason(0.4)),
      [a0, a1] = set.span,
      long = (a1 - a0) * set.r,
      B = Math.round(long / 16);
    // boards laid across the gutter, and what collects beside it
    for (let i = 0; i < B; i++) {
      const a = a0 + ((i + 0.5 + 0.5 * (hash(i, 1, 972) - 0.5)) / B) * (a1 - a0),
        p = put(b, X(set.r, a), 0, Z(set.r, a), out(a));
      for (const x of [-0.2, 0.07])
        p.block(x, 0.06, 0, 0.24, 0.05, 2.3, { ...w, yaw: 0.05 * x, seed: hash(i, 2, 972) });
    }
    for (let i = 0; i < 3 * B; i++) {
      const a = a0 + hash(i, 3, 972) * (a1 - a0),
        r = set.r + (i % 2 ? 1 : -1) * (0.75 + 0.7 * hash(i, 4, 972)),
        k = 0.5 + 0.9 * hash(i, 5, 972),
        p = put(heap, X(r, a), 0, Z(r, a), i);
      p.block(0, -0.1, 0, 1.0 * k, 0.3 * k, 0.8 * k, { mat: EARTH, ...no, tx: 0.45, tz: 0.4 });
      for (let j = 0; j < 4; j++) p.block((hash(i, j, 973) - 0.5) * k, 0.12 * k, (hash(i, j, 974) - 0.5) * 0.7 * k, 0.2, 0.05, 0.08, { mat: [STRAW, WOOD, 15, 20][j], ...no, yaw: j * 1.3, roll: 0.4 }); // prettier-ignore
    }
    this.still = this.mesh(b, this.at);
    this.heaps = this.mesh(heap, { ...this.at });
    // the gutter
    const n = Math.round(long / 1.5),
      P = [],
      R = [],
      I = [],
      cols = [-1.9, -0.6, 0, 0.6, 1.9];
    for (let i = 0; i <= n; i++)
      for (const u of cols) {
        const a = a0 + ((a1 - a0) * i) / n;
        P.push(X(set.r + u, a), 0.045, Z(set.r + u, a));
        R.push(u, (i / n) * long);
      }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < cols.length - 1; j++) {
        const k = i * cols.length + j;
        I.push(k, k + 1, k + cols.length, k + 1, k + cols.length + 1, k + cols.length);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('aRun', new THREE.BufferAttribute(new Float32Array(R), 2));
    g.setAttribute('aFlow', new THREE.BufferAttribute(new Float32Array((P.length / 3) * 4), 4));
    g.setIndex(I);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, city.stage.mat(waterV, foulF, { uFoul: this.uFoul }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); // prettier-ignore
    m.renderOrder = 6;
    this.gutter = { o: m, at: this.at, e: city.stage.put(m, this.at, false) };
  }
  // Where the wall is that a door is in, from the middle of the city, and which way it faces: [x, z, yaw], its front towards -z. A house that grew
  // (../quarter.js) faces where it likes.
  wall({ r, a, fx, fz }) {
    if (fx !== undefined) return [X(r, a) - fx * 0.8, Z(r, a) - fz * 0.8, Math.atan2(-fx, -fz)];
    const side = Math.sign(r - this.life.set.r);
    return [X(r + side * 0.9, a), Z(r + side * 0.9, a), out(a) + (side > 0 ? 0 : Math.PI)];
  }
  // At each door, what tells whose it is; new when somebody has moved.
  doors() {
    const { life } = this,
      S = life.street,
      { set } = life,
      sig = set.homes.map(o => {
        const h = S.houses.find(h => h.home === o.i);
        return h ? S.rank(h)[0] + h.trade[0] + (S.owns(h).length > 0) : '-';
      });
    if (this.sig === sig.join()) return;
    this.sig = sig.join();
    if (this.signs) this.drop(this.signs);
    const b = new Mason(0.5);
    for (const o of set.homes) {
      const h = S.houses.find(h => h.home === o.i),
        [x, z, yaw] = this.wall(o),
        p = put(b, x, 0, z, yaw), // its front towards -z
        q = i => hash(o.i, i, 975);
      if (!h) {
        // nobody: boards across it
        for (const [y, t] of [[0.7, 0.2], [1.3, -0.15], [1.8, 0.1]]) p.block(0, y, -0.2, 1.7, 0.17, 0.05, { ...w, roll: t }); // prettier-ignore
        continue;
      }
      const rank = S.rank(h);
      if (rank === 'seat') {
        for (const x of [-1.25, 1.25]) {
          stick(p, [x, 3.35, 0], [x, 3.35, -0.75], 0.03, { mat: IRON, ...no });
          p.block(x, 1.75, -0.42, 0.04, 1.6, 0.6, rag(DOOR.seat));
          p.block(x, 1.55, -0.42, 0.045, 0.2, 0.6, rag(0));
        }
        p.block(0.95, 2.45, -0.45, 0.2, 0.28, 0.2, { mat: GLOW, ...no }).block(
          0.95,
          2.73,
          -0.45,
          0.28,
          0.06,
          0.28,
          { mat: IRON, ...no },
        );
      } else if (rank === 'key') {
        // whoever has a door of their own hangs a key over it, as long as an arm
        const i = { mat: IRON, ...no };
        p.block(0, 2.42, -0.36, 0.72, 0.07, 0.05, i)
          .block(0.26, 2.27, -0.36, 0.07, 0.17, 0.05, i)
          .block(0.12, 2.3, -0.36, 0.06, 0.14, 0.05, i);
        for (let k = 0; k < 8; k++)
          p.block(
            -0.48 + 0.14 * Math.cos(k * 0.785),
            2.42 + 0.14 * Math.sin(k * 0.785),
            -0.36,
            0.12,
            0.07,
            0.05,
            i,
          );
        p.block(-1.0, 0, -0.55, 0.5, 0.35, 0.5, { mat: 19, ...no, tx: 1.2, tz: 1.2 }).block(-1.0, 0.35, -0.55, 0.45, 0.3, 0.45, { mat: 12, ...no, tx: 0.6, tz: 0.6 }); // prettier-ignore
      } else if (rank === 'tenant')
        p.block(1.7, 0.4, -0.45, 1.3, 0.07, 0.35, w)
          .block(1.2, 0, -0.45, 0.08, 0.4, 0.3, w)
          .block(2.2, 0, -0.45, 0.08, 0.4, 0.3, w);
      else if (q(1) < 0.7) bucket(put(p, -0.95, 0, -0.5), q(2) < 0.4);
      if (h.trade === 'baker') {
        // the board under a small roof, and wood for the oven
        p.block(1.9, 0.82, -1.25, 2.3, 0.07, 0.75, w);
        for (const x of [0.9, 2.9])
          stick(p, [x, 0, -1.25], [x, 0.82, -1.25], 0.05).block?.(0, 0, 0, 0.01, 0.01, 0.01, no);
        for (let i = 0; i < 5; i++)
          p.block(0.9 + i * 0.5, 2.35, -0.85, 0.51, 0.03, 1.7, rag(i % 2 ? 5 : 0, { pitch: 0.2 }));
        for (const x of [0.7, 3.1]) stick(p, [x, 0, -1.65], [x, 2.2, -1.65], 0.035);
        for (let i = 0; i < 12; i++)
          p.block(3.9 + 0.17 * (i % 4), 0.16 * Math.floor(i / 4), -0.4, 0.15, 0.15, 0.6, {
            ...w,
            seed: q(i + 9),
          });
      }
    }
    this.signs = this.mesh(b, this.at, true);
  }
  // One of a kind of thing that comes and goes, at a place, for this frame.
  one(kind, make, x, y, z, yaw = 0) {
    const l = (this.pools[kind] ??= []),
      n = (this.used[kind] = (this.used[kind] ?? -1) + 1);
    if (!l[n]) {
      const b = new Mason(0.2 + 0.1 * (n % 5));
      rough(b, hash(kind.length, n, 978), q => make(q, n), 0.008);
      l[n] = this.mesh(b, { x, y, z });
      if (n) {
        l[n].o.geometry.dispose();
        l[n].o.geometry = l[0].o.geometry;
      }
    }
    const m = l[n];
    m.o.visible = true;
    m.o.rotation.y = yaw;
    m.at.x = x;
    m.at.y = y;
    m.at.z = z;
    return m;
  }
  here(r, a, up = 0) {
    const { at } = this;
    return [at.x + X(r, a), at.y + up, at.z + Z(r, a)];
  }
  // people: [{ m, o, more, load, tall }] whoever of the street is out of doors, with where they are now; near: how far the eye is from the street.
  show(people, near, u, dt) {
    const { life } = this,
      S = life.street,
      { s } = S,
      { set } = life;
    this.used = {};
    const on = near < 190;
    if (on && !this.gutter) this.build();
    if (on !== this.on) {
      this.on = on;
      for (const m of [this.gutter, this.heaps, this.still, this.signs, ...Object.values(this.stalls)])
        if (m) m.o.visible = on;
    }
    this.lamps.forEach(l => ((l[1] = -99), (l[3] = l[4] = 0)));
    if (on) {
      this.uFoul.value += (S.foul - this.uFoul.value) * Math.min(1, dt);
      this.heaps.at.y = this.at.y - 0.42 * (1 - Math.min(1, S.foul * 1.5));
      this.doors();
      this.#stalls(dt);
      this.#things(people, u);
    }
    for (const k in this.pools)
      this.pools[k].forEach((m, i) => (m.o.visible = on && i <= (this.used[k] ?? -1)));
    void s;
    void set;
  }
  #stalls(dt) {
    const S = this.life.street,
      { s } = S;
    for (const i in this.stalls)
      if (this.stalls[i].h !== s.stalls[i]?.h) {
        const m = this.stalls[i];
        m.o.scale.y -= dt; // the cloth comes down first
        if (m.o.scale.y > 0.05) continue;
        this.drop(m);
        delete this.stalls[i];
      }
    for (const i in s.stalls)
      if (!this.stalls[i]) {
        const [r, a, side] = s.stalls[i].at,
          b = new Mason(0.4),
          { h } = s.stalls[i];
        rough(b, hash(+i, 1, 977), q => stall(q, s.stalls[i].ware), 0.028);
        const [x, y, z] = this.here(r, a),
          m = (this.stalls[i] = this.mesh(b, { x, y, z }, true));
        m.o.rotation.y = out(a) + (side > 0 ? 0 : Math.PI) + Math.PI;
        m.o.rotation.y += Math.PI;
        m.h = h;
        m.solids = b.solids;
        m.o.scale.y = s.u - s.stalls[i].u < 0.002 ? 0.06 : 1; // seen being put up, or there already
      } else if (this.stalls[i].h === s.stalls[i].h)
        this.stalls[i].o.scale.y = Math.min(1, this.stalls[i].o.scale.y + dt * 0.5);
  }
  #things(people, u) {
    const { life } = this,
      S = life.street,
      { s } = S,
      b = S.baker;
    if (b) {
      const n = LOAF.filter(k => s.shop.loaves >= k).length + (s.shop.loaves > 0 ? 1 : 0),
        [wx, wz, yaw] = this.wall(S.home[b.home]),
        by = (x, z) => [
          this.at.x + wx + x * Math.cos(yaw) + z * Math.sin(yaw),
          this.at.y,
          this.at.z + wz - x * Math.sin(yaw) + z * Math.cos(yaw),
        ]; // before the wall
      if (s.shop.open && n)
        this.one('loaves' + n, b => { for (let i = 0; i < n * 5; i++) loaf(b, -0.9 + (i % 7) * 0.3, 0.89 + 0.12 * Math.floor(i / 14), (Math.floor(i / 7) % 2) * 0.24 - 0.12, 0.15 * (hash(i, 1, 976) - 0.5)); }, ...by(1.9, -1.25), yaw); // prettier-ignore
      for (let i = 0; i < Math.min(7, s.shop.sacks); i++) {
        const [x, y, z] = by(-1.6 - (Math.floor(i / 2) % 2) * 0.5, -0.5 - (i % 2) * 0.45);
        this.one('sack', b => sack(b), x, y + (i > 3 ? 0.42 : 0), z, i);
      }
      if (u > 0.02 && u < 0.2) {
        const l = this.lamps[2],
          f = S.front(b, 0, 1.9);
        Object.assign(l, [X(...f), 1.4, Z(...f), 0.7 + 0.05 * Math.sin(u * 9000), 0.6]);
      }
    }
    S.houses.filter(h => h.home === null).forEach(h => this.one('bed', b => { b.block(0, 0, 0, 1.5, 0.12, 0.75, { mat: STRAW, ...no }).block(0.1, 0.1, 0, 1.2, 0.07, 0.7, rag(8, { yaw: 0.1 })); basket(put(b, 1.05, 0, 0.1)); }, ...this.here(...S.nook(h)), out(S.nook(h)[1]) + 1.57)); // prettier-ignore
    let lamp = 0;
    for (const { o, more, load, tray, tall = 1 } of people) {
      if (!more && !load) continue;
      const f = [-Math.sin(o.yaw), -Math.cos(o.yaw)],
        q = [Math.cos(o.yaw), -Math.sin(o.yaw)],
        at = (ahead, right, up) => [
          o.x + f[0] * ahead + q[0] * right,
          o.y + up * tall,
          o.z + f[1] * ahead + q[1] * right,
        ];
      if (load === 'grain' || (load && load !== 'wood')) this.one('carried', b => { b.block(0, -0.1, 0, 0.36, 0.17, 0.8, { mat: STRAW, ...no, tx: 1.08, tz: 1.06 }).block(0, 0.07, 0, 0.38, 0.16, 0.84, { mat: STRAW, ...no, tx: 0.55, tz: 0.82 }); }, ...at(-0.06, 0.23, 1.42), o.yaw); // prettier-ignore
      else if (load) this.one('billets', b => { for (let i = 0; i < 7; i++) b.block((i % 3) * 0.12 - 0.12, 0.1 * Math.floor(i / 3) - 0.05, 0.05 * (i % 2), 0.1, 0.1, 0.95, w); }, ...at(-0.06, 0.23, 1.44), o.yaw); // prettier-ignore
      if (tray) {
        const n = Math.min(3, Math.ceil(tray.n / 8));
        this.one('tray' + n, b => { b.block(0, 0, 0, 0.8, 0.05, 0.5, w).block(0, 0.05, -0.24, 0.8, 0.05, 0.03, w).block(0, 0.05, 0.24, 0.8, 0.05, 0.03, w); for (let i = 0; i < n * 3; i++) loaf(b, -0.27 + 0.27 * (i % 3), 0.06 + 0.1 * Math.floor(i / 6), (Math.floor(i / 3) % 2) * 0.2 - 0.1, 0.2 * i); }, ...at(0.42, 0, 1.0), o.yaw); // prettier-ignore
      }
      if (more?.barrow) this.one('barrow', b => { b.block(0, 0.42, 0, 0.62, 0.32, 0.85, { ...w, tx: 1.25, tz: 1.2 }).block(0, 0.7, 0, 0.6, 0.14, 0.8, { mat: EARTH, ...no, tx: 0.5, tz: 0.6 }); wheel(put(b, 0, 0, -0.72), 0.26, 0); for (const x of [-0.33, 0.33]) { stick(b, [x, 0.42, -0.75], [x, 0.72, 0.95], 0.028); stick(b, [x, 0.45, 0.3], [x, 0, 0.4], 0.028); } }, ...(o.go ? at(1.0, 0, 0) : at(0.3, 1.1, 0)), o.yaw); // prettier-ignore
      if (more?.bucket && !tray) this.one('bucket', b => bucket(b), ...at(0.3, 0.25, 0.5), o.yaw);
      if (more?.light && lamp < 2) {
        const [x, y, z] = at(0.5, -0.36, 1.35);
        this.one('lantern', b => { b.block(0, 0, 0, 0.17, 0.24, 0.17, { mat: GLOW, ...no }).block(0, 0.24, 0, 0.23, 0.05, 0.23, { mat: IRON, ...no }).block(0, -0.04, 0, 0.23, 0.04, 0.23, { mat: IRON, ...no }); stick(b, [0, 0.55, 0], [0.02, 0.3, 0], 0.008, { mat: IRON, ...no }); stick(b, [0, 0.55, 0], [0, 0.3, 0.75], 0.016); }, x, y, z, o.yaw); // prettier-ignore
        Object.assign(this.lamps[lamp++], [x - this.at.x, y + 0.12 - this.at.y, z - this.at.z, 0.6, 0.7]);
      }
    }
    void OLD;
  }
}
