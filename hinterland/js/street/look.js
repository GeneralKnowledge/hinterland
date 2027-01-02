// What of the street (rules.js) can be seen besides its people: the gutter and what lies in it, the baker's board with as many loaves as there are, stalls,
// sacks on shoulders, trays, the lantern of the watch, and what hangs at a door to say whose it is. Only what is near is drawn, and things are built when they are first needed.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { WOOD, IRON, STRAW, EARTH, OLD, GLOW } from 'base/homes.js';
import { put, stick, sack, bucket, rag, stool } from 'base/goods.js';
import { washtub } from 'base/housework.js';
import { waterV } from 'base/glsl-green.js';
import { FRAG } from 'base/glsl.js';
import { rough, heap as earth } from 'base/handmade.js';
import { herbs, awning, pot, cloth, hanging, cheese, shoe, fish } from 'base/awning.js';
import { THINGS } from 'base/held.js';
import { hash } from 'base/random.js';
import { cask, woven } from 'base/stores.js';

const no = { solid: false },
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
  // how far it has stood at its worst: dark and a little green next to it, then lighter, with the rims where it dried
  float far=w+.34+.50*a.z+.22*b.x,stain=1.-smoothstep(far*.45,far,q+(e.y-.5)*.12),rim=smoothstep(.09,.0,abs(q-far*.80+(b.w-.5)*.16))*.55;
  soil=mix(mix(vec3(.056,.047,.032),vec3(.034,.040,.018),smoothstep(.45,.65,b.z)*smoothstep(far,w,q)),soil,mud);
  float bits=smoothstep(.66,.74,e.x*.6+b.y*.45)*uFoul;mire=mix(mire,vec3(.16,.13,.07),bits);
  vec3 c=mix(soil,mire,wet)*(uAmbUp*.9+uLightCol*s*max(uLight.y,.05));
  float fr=.03+.6*pow(1.-max(dot(n,V),.02),5.);vec3 r=reflect(-V,n);r.y=abs(r.y);
  c+=wet*(1.-bits)*(skyAt(normalize(r))*fr*.8+uLightCol*s*pow(sat(dot(r,uLight)),220.)*1.1);
  gl_FragColor=vec4(film(air(c,vP)),max(max(wet*.96,mud*(.45+.4*uFoul)),max(stain*.62,rim*.5)*(.75+.5*e.x)));
}`;

const foul = (stage, uFoul) =>
  stage.mat(waterV, foulF, { uFoul }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); // prettier-ignore

const loaf = (b, x, y, z, yaw) => {
  b.block(x, y, z, 0.27, 0.07, 0.17, { mat: 10, ...no, yaw, tx: 1.05, tz: 1.08, seed: 0.3 });
  b.block(x, y + 0.07, z, 0.28, 0.055, 0.18, { mat: 10, ...no, yaw, tx: 0.62, tz: 0.55, seed: 0.5 });
};
const WARES = {
  weaver(b) {
    for (let i = 0; i < 7; i++) cloth(put(b, -1 + i * 0.33, 0.86, ((i % 2) - 0.5) * 0.2, 0.1 * (i % 3)), hash(i, 5, 971), [3, 7, 0, 2, 5, 12, 4][i], { long: 0.6, rolled: i % 3 === 1 }); // prettier-ignore
    for (let i = 0; i < 3; i++)
      hanging(put(b, -0.7 + i * 0.7, 2.3, 0.9), 0.1 + 0.3 * i, [4, 0, 3][i], 0.52, 0.95);
    stick(b, [-1.25, 2.3, 0.9], [1.25, 2.3, 0.9], 0.016);
  },
  cobbler(b) {
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) shoe(put(b, -1.05 + i * 0.3 + s * 0.06, 0.86, (i % 2) * 0.35 - 0.2, 0.08 * s + 0.2 * (hash(i, 6, 971) - 0.5)), 0.1 * i, s, rag([11, 8, 11, 13][i % 4])); // prettier-ignore
  },
  potter(b) {
    // the tall ones behind, where nobody knocks against them; the largest stand on the ground, in straw
    for (let i = 0; i < 6; i++) pot(put(b, -1.07 + i * 0.42 + 0.06 * hash(i, 1, 971), 0.86, 0.24), hash(i, 3, 971), { form: ['jug', 'crock', 'jug', 'cook', 'jug', 'crock'][i], size: 1.05 }); // prettier-ignore
    for (let i = 0; i < 6; i++) pot(put(b, -1.0 + i * 0.4 + 0.08 * hash(i, 2, 971), 0.86, -0.2), hash(i, 4, 971), { form: ['bowls', 'beaker', 'cook', 'bowls', 'beaker', 'pan'][i], size: 0.95 }); // prettier-ignore
    for (const x of [-0.72, 0.5]) pot(put(b, x, 0.86, -0.36), x + 1, { form: 'beaker' });
    for (let i = 0; i < 3; i++) pot(put(b, 1.72 + 0.1 * (i % 2), 0.03, -0.5 + i * 0.5), 0.2 + i * 0.23, { form: i % 2 ? 'jug' : 'crock', size: 1.8 }); // prettier-ignore
    for (let i = 0; i < 14; i++) { const [u, v] = [1.45 + 0.7 * hash(i, 5, 971), -0.75 + 1.5 * hash(i, 6, 971)]; stick(b, [u, 0.02, v], [u + 0.3 * (hash(i, 7, 971) - 0.5), 0.03 + 0.03 * (i % 2), v + 0.3 * (hash(i, 8, 971) - 0.5)], 0.007, { mat: STRAW, ...no }); } // prettier-ignore
  },
  chandler(b) {
    for (let i = 0; i < 16; i++)
      b.round(
        [-1.1 + i * 0.145, 1.28 + 0.02 * (i % 3), 0.1],
        [-1.1 + i * 0.145, 1.6, 0.1],
        0.019,
        0.008,
        { ...rag(5), caps: 1 },
        6,
      );
    stick(b, [-1.25, 1.62, 0.1], [1.25, 1.62, 0.1], 0.015);
    for (let i = 0; i < 5; i++) b.block(-0.8 + i * 0.4, 0.86, -0.2, 0.2, 0.14, 0.2, rag(14, { yaw: i }));
  },
  cooper(b) {
    for (const x of [-0.9, -0.2]) bucket(put(b, x, 0.86, 0));
    cask(put(b, 1.75, 0, -0.1), 0.2, { holds: 'spirit', solid: false });
    cask(put(b, 1.9, 0, 0.65), 0.6, { solid: false });
    cask(put(b, -1.8, 0, 0.3), 0.8, { holds: 'water', solid: false, full: 0 });
    b.block(0.7, 0.86, 0, 0.4, 0.2, 0.4, { ...w, tx: 1.3, tz: 1.3 });
  },
};
Object.assign(WARES, {
  greens(b) {
    woven(put(b, 1.75, 0, 0), 0.7, { form: 'crate', holds: 'pears' });
    woven(put(b, 1.75, 0.24, 0.03, 0.1), 0.4, { form: 'crate', holds: 'apples' });
    woven(put(b, -1.75, 0, 0.1), 0.45, { form: 'back', holds: 'turnips' });
    for (let i = 0; i < 4; i++) {
      const what = ['apples', 'greens', 'plums', 'onions'][i];
      woven(put(b, -0.95 + i * 0.62, 0.86, 0.05), 0.15 + i * 0.22, {
        form: ['flat', 'bushel', 'trug', 'market'][i],
        holds: what,
        size: 0.95,
      });
    }
  },
  cheese(b) {
    for (let i = 0; i < 9; i++) cheese(put(b, -1 + (i % 5) * 0.48 + (i > 4 ? 0.24 : 0), 0.86, i > 4 ? -0.24 : 0.16), hash(i, 7, 971), 0.15 + 0.05 * hash(i, 8, 971)); // prettier-ignore
  },
  fish(b) {
    for (let i = 0; i < 12; i++) fish(put(b, -1.05 + i * 0.19, 0.86, (i % 2) * 0.16 - 0.1, 0.3 * (hash(i, 9, 971) - 0.5)), hash(i, 10, 971), { mat: IRON, ...no }); // prettier-ignore
    cask(put(b, 1.75, 0, 0), 0.3, { holds: 'fish', solid: false });
    woven(put(b, -1.7, 0, 0.1), 0.5, { form: 'creel' });
  },
  eggs(b) {
    for (let i = 0; i < 3; i++) {
      const p = put(b, -0.8 + i * 0.8, 0.86, 0);
      woven(p, 0.2 + i * 0.27, { form: i % 2 ? 'market' : 'flat', holds: 'eggs' });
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
const BOARDED = ['fish', 'cooper', 'eggs']; // whoever has wood, or stands there in the rain as well
// A table on trestles with a cloth over it, that can be gone in five minutes. Its front is towards -z, the seller stands at +z.
function stall(b, trade) {
  for (const x of [-1, 1])
    for (const z of [-0.35, 0.35]) stick(b, [x, 0, z * 1.3], [x * 0.95, 0.82, z * 0.4], 0.035);
  b.block(0, 0.8, 0, 2.5, 0.06, 0.95, w).block(0, 0.35, -0.47, 2.5, 0.48, 0.02, rag(CLOTH[trade]));
  for (const x of [-1.25, 1.25]) {
    stick(b, [x, 0, -0.62], [x, 2.15, -0.62], 0.03);
    stick(b, [x, 0, 0.95], [x, 2.5, 0.95], 0.03);
  }
  awning(b, b, hash(trade.length * 7 + trade.charCodeAt(0), 1, 979), { x0: -1.45, x1: 1.45, z0: -0.9, z1: 1.15, y0: 2.12, y1: 2.5, dyes: [CLOTH[trade], 5], kind: BOARDED.includes(trade) ? 'boards' : 'cloth' }); // prettier-ignore
  WARES[trade](b);
}

// A quilt with two asleep under it, from the chin to past the feet: it lies over them in one piece, down both sides of the bed. Their heads are at +z.
export function cover(b) {
  const red = { ...rag(3), ...no },
    X = [-0.56, -0.53, -0.4, -0.2, -0.07, 0, 0.07, 0.2, 0.4, 0.53, 0.56],
    Z = [-1.02, -0.9, -0.65, -0.35, -0.05, 0.25, 0.48, 0.6],
    along = [0.25, 0.31, 0.42, 0.44, 0.45, 0.42, 0.34, 0.27], // feet, knees, hips, hands, shoulders
    high = (i, j) => (i % 10 === 0 ? -0.24 - 0.03 * (j % 2) : along[j] * [0, 0.45, 0.86, 1, 0.84, 0.74][i < 6 ? i : 10 - i] + 0.008 * ((i * 3 + j * 5) % 4)), // prettier-ignore
    at = (i, j, up) => [X[i], high(i, j) + up, Z[j]];
  for (let j = 0; j < Z.length - 1; j++)
    for (let i = 0; i < X.length - 1; i++) {
      const last = j === Z.length - 2, // the sheet, turned over it
        q = up => [at(i, j, up), at(i + 1, j, up), at(i + 1, j + 1, up), at(i, j + 1, up)];
      b.hex([...q(-0.03), ...q(last ? 0.014 : 0)], last ? { ...rag(5), ...no } : { ...red, seed: 0.3 });
    }
}

export class Look {
  constructor(city, life) {
    Object.assign(this, { city, life });
    this.at = { ...city.at };
    this.uFoul = { value: 0.2 };
    this.used = {};
    this.pools = {};
    this.stalls = {};
    this.lamps = [0, 1, 2].map(() => [0, -99, 0, 0, 0]); // two lanterns, and the oven's mouth or the red lantern, among the lamps of the city
    this.on = true;
    city.stage?.soon?.(new THREE.Mesh(new THREE.BufferGeometry(), foul(city.stage, this.uFoul)));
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
      { along } = set,
      { long, half } = along,
      B = Math.round(long / 16);
    // boards laid across the gutter, and what collects beside it
    for (let i = 0; i < B; i++) {
      const [x, z, dx, dz] = along.at(((i + 0.5 + 0.5 * (hash(i, 1, 972) - 0.5)) / B) * long, 0, true),
        p = put(b, x, this.y(x, z), z, Math.atan2(dz, -dx) + Math.PI / 2);
      for (const x of [-0.2, 0.07])
        p.block(x, 0.06, 0, 0.24, 0.05, 2.3, { ...w, yaw: 0.05 * x, seed: hash(i, 2, 972) });
    }
    // raked out of it to either side, long the way the street runs, with what people throw out still in it
    for (let i = 0; i < 3 * B; i++) {
      const Q = n => hash(i, n, 972),
        [x, z, dx, dz] = along.at(Q(3) * long, (i % 2 ? 1 : -1) * (0.85 + 0.7 * Q(4)), true),
        k = 0.5 + 0.9 * Q(5),
        p = put(heap, x, this.y(x, z), z, -Math.atan2(dz, dx) + 0.5 * (Q(6) - 0.5)),
        long1 = 1.2 + 0.7 * Q(7);
      earth(p, 0, 0, 0, 0.5 * k, 0.2 * k, Q(6), { long: long1, course: 1, n: 18 });
      for (let j = 0; j < 7; j++) {
        const q = n => hash(i * 8 + j, n, 973),
          a = 6.28 * q(1),
          r = k * (0.15 + 0.5 * q(2)),
          [u, v] = [Math.cos(a) * r * long1, Math.sin(a) * r];
        if (j < 4) stick(p, [u, 0.02 + 0.1 * k * (1 - r / k), v], [u + 0.3 * (q(3) - 0.5), 0.05 + 0.13 * k * (1 - r / k), v + 0.3 * (q(4) - 0.5)], 0.006, { mat: STRAW, ...no }); // prettier-ignore
        else p.block(u, -0.02, v, 0.05 + 0.06 * q(5), 0.05 + 0.03 * q(6), 0.05 + 0.05 * q(7), { mat: EARTH, course: 1, ...no, yaw: a, tx: 0.6, tz: 0.6 }); // prettier-ignore
      }
    }
    this.still = this.mesh(b, this.at);
    this.heaps = this.mesh(heap, { ...this.at });
    // the gutter
    const n = Math.round(long / 1.5),
      P = [],
      R = [],
      I = [],
      e = Math.min(1.9, half - 0.3),
      cols = [-e, -0.6, 0, 0.6, e];
    for (let i = 0; i <= n; i++)
      for (const u of cols) {
        const [x, z] = along.at((long * i) / n, u);
        P.push(x, this.y(x, z) + 0.045, z);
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
    const m = new THREE.Mesh(g, foul(city.stage, this.uFoul));
    m.renderOrder = 6;
    this.gutter = { o: m, at: this.at, e: city.stage.put(m, this.at, false) };
  }
  // How high the ground is there, from the level of the city.
  y(x, z) {
    return this.city.up(this.at.x + x, this.at.z + z) - this.at.y;
  }
  // Where the wall is that a door is in, from the middle of the city, and which way it faces: [x, z, yaw, y], its front towards -z.
  wall({ x, z, yaw, h = 0 }) {
    return [x - Math.sin(yaw) * 0.8, z - Math.cos(yaw) * 0.8, yaw + Math.PI, this.y(x, z) + h];
  }
  // At each door, what tells whose it is; new when somebody has moved.
  doors() {
    if (this.signs && --this.wait > 0) return; // once a second is often enough to look
    this.wait = 60;
    const { life } = this,
      S = life.street,
      { set } = life,
      barber = S.set.wounds?.() ? S.barber.who?.home : null,
      sig = set.homes.map(o => {
        const h = S.houses.find(h => h.home === o.i);
        return h ? S.rank(h)[0] + h.trade[0] + (S.owns(h).length > 0) + (h.id === barber) + (S.bawdy.is(h) ? 1 + S.bawdy.open : '') : '-'; // prettier-ignore
      });
    if (this.sig === sig.join()) return;
    this.sig = sig.join();
    if (this.signs) this.drop(this.signs);
    const b = new Mason(0.5);
    for (const o of set.homes) {
      const h = S.houses.find(h => h.home === o.i),
        [x, z, yaw, y] = this.wall(o),
        p = put(b, x, y, z, yaw), // its front towards -z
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
        pot(put(p, -1.0, 0, -0.55), 0.4, { form: 'crock', size: 1.9 }), herbs(put(p, -1.0, 0.48, -0.55), o.i * 0.37, 0.27, 0.3, 12); // prettier-ignore
      } else if (rank === 'tenant')
        p.block(1.7, 0.4, -0.45, 1.3, 0.07, 0.35, w)
          .block(1.2, 0, -0.45, 0.08, 0.4, 0.3, w)
          .block(2.2, 0, -0.45, 0.08, 0.4, 0.3, w);
      else if (q(1) < 0.7) bucket(put(p, -0.95, 0, -0.5), q(2) < 0.4);
      if (h.id === barber) {
        // a pole with the bandages wound round it, as they are hung out to dry, the basin on a hook under it, and a stool that has seen things
        const X = -1.5;
        stick(p, [X, 2.75, 0], [X, 3.2, -1.15], 0.035);
        for (let i = 0; i < 9; i++) {
          const t = 0.18 + i * 0.09;
          p.block(X + 0.004 * (i % 2), 2.75 + 0.45 * t - 0.05, -1.15 * t, 0.1, 0.1, 0.085, rag(i % 2 ? 3 : 5, { pitch: 0.37, roll: 0.3 })); // prettier-ignore
        }
        for (let i = 0; i < 3; i++) p.block(X + (i - 1) * 0.07, 2.42 - 0.12 * q(i + 30), -0.62 - 0.17 * i, 0.055, 0.5 + 0.12 * q(i + 30), 0.012, rag(i === 1 ? 3 : 5, { yaw: q(i + 33) })); // prettier-ignore
        const iron = { mat: IRON, ...no };
        for (let i = 0; i < 8; i++) p.block(X + 0.17 * Math.cos(i * 0.785), 2.36 + 0.17 * Math.sin(i * 0.785), -1.1, 0.14, 0.07, 0.06, { ...iron, roll: i * 0.785 + 1.57 }); // prettier-ignore
        p.block(X, 2.36, -1.07, 0.26, 0.26, 0.02, iron);
        p.block(-1.25, 0.42, -1.45, 0.42, 0.06, 0.4, w);
        for (const [x, z] of [[-1.4, -1.3], [-1.1, -1.3], [-1.4, -1.6], [-1.1, -1.6]]) stick(p, [x, 0, z], [x, 0.42, z], 0.022); // prettier-ignore
        bucket(put(p, -1.85, 0, -1.2), true);
      }
      if (S.bawdy.is(h)) {
        // the red lantern on its arm, two cloths beside the door, and a bench with a cushion for whoever waits for the evening
        const iron = { mat: IRON, ...no },
          X = 1.15,
          Z = -0.85;
        stick(p, [X, 2.85, 0], [X, 2.85, Z - 0.12], 0.024, iron);
        stick(p, [X, 2.5, 0], [X, 2.84, Z * 0.7], 0.014, iron);
        stick(p, [X, 2.85, Z], [X, 2.7, Z], 0.008, iron);
        const lit = S.bawdy.open ? { mat: GLOW, course: 0.4, ...no } : rag(3);
        p.block(X, 2.3, Z, 0.25, 0.34, 0.25, lit).block(X, 2.64, Z, 0.33, 0.04, 0.33, iron).block(X, 2.68, Z, 0.16, 0.05, 0.16, iron).block(X, 2.26, Z, 0.3, 0.04, 0.3, iron); // prettier-ignore
        for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) p.block(X + i * 0.128, 2.3, Z + j * 0.128, 0.02, 0.34, 0.02, iron); // prettier-ignore
        for (const i of [-1, 1]) {
          p.block(i * 0.78, 1.95, -0.1, 0.3, 0.5, 0.07, rag(3)).block(i * 0.84, 0.7, -0.1, 0.17, 1.3, 0.07, rag(3, { seed: 0.3 })); // prettier-ignore
        }
        stick(p, [-1.05, 2.47, -0.12], [1.0, 2.47, -0.12], 0.018, w);
        p.block(-2.0, 0.4, -0.5, 1.1, 0.06, 0.36, w).block(-2.4, 0, -0.5, 0.07, 0.4, 0.3, w).block(-1.6, 0, -0.5, 0.07, 0.4, 0.3, w).block(-2.1, 0.46, -0.5, 0.55, 0.09, 0.34, rag(3, { tx: 0.9 })); // prettier-ignore
      }
      if (h.trade === 'baker') {
        // the board under a small roof, and wood for the oven
        p.block(1.9, 0.82, -1.25, 2.3, 0.07, 0.75, w);
        for (const x of [0.9, 2.9])
          stick(p, [x, 0, -1.25], [x, 0.82, -1.25], 0.05).block?.(0, 0, 0, 0.01, 0.01, 0.01, no);
        awning(p, p, 0.3, {
          x0: 0.6,
          x1: 3.2,
          z0: -1.75,
          z1: 0,
          y0: 2.22,
          y1: 2.6,
          dyes: [0, 5],
          kind: 'cloth',
        });
        for (const x of [0.7, 3.1]) stick(p, [x, 0, -1.65], [x, 2.15, -1.65], 0.035);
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
  here(x, z, up = 0) {
    const { at } = this;
    return [at.x + x, at.y + this.y(x, z) + up, at.z + z];
  }
  // people: [{ m, o, more, load, tall }] whoever of the street is out of doors, with where they are now; near: how far the eye is from the street.
  // abed: where two lie under one cover, if a door stands open behind which somebody does.
  show(people, near, u, dt, abed) {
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
      if (abed) this.one('cover', cover, abed.x, abed.y, abed.z, abed.yaw);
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
        const [u, v, yaw] = s.stalls[i].at,
          b = new Mason(0.4),
          { h } = s.stalls[i];
        rough(b, hash(+i, 1, 977), q => stall(q, s.stalls[i].ware), 0.028);
        const [x, y, z] = this.here(u, v),
          m = (this.stalls[i] = this.mesh(b, { x, y, z }, true));
        m.o.rotation.y = yaw + Math.PI;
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
        [wx, wz, yaw, wy] = this.wall(S.home[b.home]),
        by = (x, z) => [
          this.at.x + wx + x * Math.cos(yaw) + z * Math.sin(yaw),
          this.at.y + wy,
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
        Object.assign(l, [f[0], this.y(...f) + 1.4, f[1], 0.7 + 0.05 * Math.sin(u * 9000), 0.6]);
      }
    }
    if (S.bawdy.open) {
      const [x, z, yaw, y] = this.wall(S.home[S.bawdy.house.home]),
        c = Math.cos(yaw),
        s = Math.sin(yaw);
      Object.assign(this.lamps[2], [x + 1.15 * c - 0.95 * s, y + 2.2, z - 1.15 * s - 0.95 * c, 0.6, 0.55]);
    }
    S.houses.filter(h => h.home === null).forEach(h => this.one('bed', b => { b.block(0, 0, 0, 1.5, 0.12, 0.75, { mat: STRAW, ...no }).block(0.1, 0.1, 0, 1.2, 0.07, 0.7, rag(8, { yaw: 0.1 })); woven(put(b, 1.05, 0, 0.1), 0.3, { form: 'market' }); }, ...this.here(...S.nook(h)), S.nook(h)[0])); // prettier-ignore
    const lit = []; // lanterns that are carried
    for (const { m, o, more, load, tall = 1 } of people) {
      if (!more && !load) continue;
      const f = [-Math.sin(o.yaw), -Math.cos(o.yaw)],
        q = [Math.cos(o.yaw), -Math.sin(o.yaw)],
        at = (ahead, right, up) => [
          o.x + f[0] * ahead + q[0] * right,
          o.y + up * tall,
          o.z + f[1] * ahead + q[1] * right,
        ];
      // what the people hold is drawn with them; this is for whoever plays, and for a barrow that has been set down
      if (load && !m) load === 'wood' ? this.one('billets', THINGS.armful.build, ...at(0.33, 0, 0.98), o.yaw) : this.one('carried', THINGS.sack.build, ...at(0, 0.21, 1.57), o.yaw); // prettier-ignore
      if (more?.barrow && !o.go) this.one('barrow', THINGS.barrow.build, ...at(0.9, 1.0, 0), o.yaw);
      if (more?.night) {
        // the barrow, with a lantern on a stick
        if (!o.go) this.one('barrow', THINGS.barrow.build, ...at(1.35, 0, 0), o.yaw);
        const [x, y, z] = at(1.75, 0.28, 1.3);
        this.one('lantern', b => b.block(0, -0.95, 0, 0.035, 0.95, 0.035, w).block(0, 0, 0, 0.11, 0.17, 0.11, { mat: GLOW, ...no }).block(0, 0.17, 0, 0.15, 0.04, 0.15, { mat: IRON, ...no }).block(0, -0.03, 0, 0.15, 0.03, 0.15, { mat: IRON, ...no }), x, y, z, o.yaw); // prettier-ignore
        lit.push([x, y + 0.1, z, 0.9, 1]);
      }
      if (more?.bucket && !o.go) this.one('bucket', b => bucket(b), ...at(0.3, 0.25, 0.5), o.yaw);
      if (!o.go && o.act !== 'in' && more?.seat) this.one(more.seat, stool, o.x, o.y, o.z, o.yaw);
      if (!o.go && ['washes', 'treads'].includes(more?.task))
        this.one('washtub', washtub, ...at(0.42, 0, 0), o.yaw);
      // the dinner of whoever may not go home for it stands beside them until noon
      if (m && !o.go && !o.hid && more?.task === 'guards' && S.daily.lunch(m.id)) this.one('dinner', THINGS.dinner.build, ...at(-0.25, 0.5, 0.4 / tall), o.yaw + 1); // prettier-ignore
      if (more?.light) lit.push(at(0.64, 0.34, 2.0)); // where the flame of theirs is (base/held.js)
    }
    // the two nearest give light
    const { eye } = life.city,
      off = p => Math.hypot(p[0] - eye.x, p[2] - eye.z);
    lit.sort((a, b) => off(a) - off(b)).slice(0, 2).forEach(([x, y, z, wide = 0.6, much = 0.7], i) => Object.assign(this.lamps[i], [x - this.at.x, y - this.at.y, z - this.at.z, wide, much])); // prettier-ignore
    void OLD;
  }
}
