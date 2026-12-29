// Towns as one sees them from the air: houses, walls, and what their rulers built. Larger than they are, or nobody would see them.
import * as THREE from 'base/vendor/three.module.min.js';
import { hash } from '../../history/sums.js';
// colours are meant as they are written, on a picture that is not lit
THREE.ColorManagement.enabled = false;
const { min, max, sqrt, cos, sin, PI, round } = Math;

// Simple shapes put together into one, each with its colour, lit from the north-west like the picture of the land.
function build(parts) {
  const at = [],
    col = [],
    L = new THREE.Vector3(-0.55, 0.75, -0.45).normalize(),
    N = new THREE.Vector3(),
    c = new THREE.Color();
  for (const [g0, x, y, z, colour] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.computeVertexNormals();
    const p = g.attributes.position,
      m = g.attributes.normal;
    c.set(colour);
    for (let i = 0; i < p.count; i++) {
      N.fromBufferAttribute(m, i);
      const l = 0.62 + 0.45 * max(0, N.dot(L)) + 0.12 * max(0, N.y);
      at.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
      col.push(c.r * l, c.g * l, c.b * l);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cone = (r, h, n = 4) => new THREE.ConeGeometry(r, h, n),
  dome = r => new THREE.SphereGeometry(r, 12, 7, 0, 2 * PI, 0, PI / 2),
  tube = (r, h, n = 10, s = r) => new THREE.CylinderGeometry(s, r, h, n);
function gable(w, h, d) {
  const g = new THREE.BufferGeometry(),
    a = w / 2,
    b = d / 2,
    v = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [0, h, -b], [0, h, b]], // prettier-ignore
    f = [0, 4, 1, 3, 2, 5, 0, 3, 5, 0, 5, 4, 1, 4, 5, 1, 5, 2];
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap(i => v[i]), 3));
  return g;
}
const GOLD = '#f2c33c',
  WHITE = '#f7f1e2',
  STONE = '#d8cbb0',
  SHAPES = {
    walls: build([[box(0.09, 0.06, 0.12), 0, 0.02, 0, '#efe3c8']]),
    roofs: build([[gable(0.11, 0.055, 0.14), 0, 0.05, 0, '#ffffff']]),
    rampart: build([[box(1, 1, 1), 0, 0.5, 0, '#ffffff']]),
    // a palace: wings round a hall, gold on every roof
    court: build([[box(1, 0.22, 0.75), 0, 0.11, 0, WHITE], [box(0.5, 0.4, 0.4), 0, 0.2, 0, WHITE], [dome(0.24), 0, 0.4, 0, GOLD], [cone(0.03, 0.3, 6), 0, 0.72, 0, GOLD], ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [[tube(0.1, 0.42), a * 0.45, 0.21, b * 0.32, WHITE], [dome(0.12), a * 0.45, 0.42, b * 0.32, GOLD]]), [box(0.9, 0.05, 0.1), 0, 0.24, 0.3, GOLD]]), // prettier-ignore
    // a temple: steps, a hall and a spire that is seen from far away
    temple: build([[box(0.9, 0.1, 0.9), 0, 0.05, 0, STONE], [box(0.7, 0.1, 0.7), 0, 0.15, 0, WHITE], [box(0.34, 0.36, 0.56), 0, 0.36, 0.02, WHITE], [gable(0.4, 0.2, 0.6), 0, 0.54, 0.02, '#a5402c'], [box(0.18, 0.75, 0.18), 0, 0.57, -0.24, WHITE], [cone(0.15, 0.55), 0, 1.22, -0.24, '#a5402c'], [cone(0.025, 0.2, 5), 0, 1.58, -0.24, GOLD]]), // prettier-ignore
    // a house of learning: a round tower with a blue dome, and a long library
    school: build([[box(1, 0.2, 0.3), 0, 0.1, 0.2, '#e6d3b3'], [gable(0.36, 0.12, 1).rotateY(PI / 2), 0, 0.2, 0.2, '#3f6f8f'], [tube(0.22, 0.6, 12, 0.18), 0.1, 0.3, -0.15, '#e6d3b3'], [dome(0.23), 0.1, 0.6, -0.15, '#2f7fb8'], [box(0.03, 0.05, 0.3), 0.16, 0.78, -0.05, '#caa24a'], [tube(0.09, 0.42, 8), -0.4, 0.21, -0.1, '#e6d3b3'], [dome(0.1), -0.4, 0.42, -0.1, '#2f7fb8']]), // prettier-ignore
  };
export const GLORY = ['court', 'temple', 'school'];

export class Towns {
  constructor(island) {
    this.island = island;
    this.group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const make = (k, n) => {
      const m = new THREE.InstancedMesh(SHAPES[k], mat, n);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      m.count = 0;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.walls = make('walls', 14000);
    this.roofs = make('roofs', 14000);
    this.rampart = make('rampart', 6000);
    for (const k of GLORY) this[k] = make(k, 400);
    this.sites = new Map();
  }
  // Where the houses of a place stand, the middle first: winding outwards, on dry ground only.
  #site(id, i) {
    let s = this.sites.get(id);
    if (s) return s;
    const { island } = this,
      [X, Z] = island.spot(i);
    s = { x: X, z: Z, at: [], far: [] };
    for (let k = 0; k < 700 && s.at.length < 330 * 4; k++) {
      const a = k * 2.399963 + id,
        r = 0.085 * sqrt(k) + 0.02 * ((hash(id, k) % 100) / 100 - 0.5),
        x = X + r * cos(a),
        z = Z + r * sin(a),
        c = island.cell(x, z);
      if (c < 0 || !island.isle.dry[c]) continue;
      s.at.push(x, island.floor(x, z), z, ((hash(k, id) % 628) / 100) * 0.25 + a + PI / 2);
      s.far.push(r);
    }
    this.sites.set(id, s);
    return s;
  }
  show(f, places, colours, of) {
    const M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      P = new THREE.Vector3(),
      S = new THREE.Vector3(),
      Y = new THREE.Vector3(0, 1, 0);
    let n = 0,
      w = 0;
    const g = { court: 0, temple: 0, school: 0 },
      C = this.roofs.instanceColor.array,
      R = this.rampart.instanceColor.array;
    this.now = [];
    this.tall = new Map(); // how high it reaches, for the name above it
    for (let k = 0; k < f.id.length; k++) {
      const id = f.id[k],
        p = places[id],
        s = this.#site(id, p.at),
        pop = f.pop[k],
        many = min(s.at.length / 4, 330, round(0.42 * pop ** 0.66)),
        c = colours[of[id]] ?? [168, 98, 62],
        // what was built stands in the middle, and houses keep clear of it
        big = GLORY.map(q => max(0, (f[q][k] - 58) / 115)).map(v => (v ? 0.22 + 0.75 * v ** 1.4 : 0)),
        room = big.reduce((a, b) => a + b * b, 0) ** 0.5 * 0.42;
      const from = s.far.findIndex(r => r > room),
        to = min(s.far.length, from + many);
      for (let q = max(0, from); q < to && n < 14000; q++, n++) {
        const o = q * 4,
          z = 0.85 + 0.4 * ((hash(q, id, 3) % 100) / 100);
        M.compose(P.set(s.at[o], s.at[o + 1], s.at[o + 2]), Q.setFromAxisAngle(Y, s.at[o + 3]), S.set(z, z * (1 + 0.5 * (pop > 2500) * (q < many / 2)), z));
        this.walls.setMatrixAt(n, M);
        this.roofs.setMatrixAt(n, M);
        const l = 0.75 + 0.35 * ((hash(id, q, 5) % 100) / 100);
        C[n * 3] = (l * (c[0] * 0.75 + 45)) / 255;
        C[n * 3 + 1] = (l * (c[1] * 0.75 + 25)) / 255;
        C[n * 3 + 2] = (l * (c[2] * 0.75 + 15)) / 255;
      }
      const edge = (s.far[to - 1] ?? 0.1) + 0.09;
      this.now.push({ id, k, x: s.x, z: s.z, y: s.at[1] ?? 0, r: edge });
      if (f.wall[k]) {
        const m = max(10, round(edge * 17)),
          v = f.wall[k],
          tall = [0, 0.03, 0.065, 0.1][v];
        for (let q = 0; q < m && w < 5990; q++) {
          const a = (q / m) * 2 * PI,
            x = s.x + edge * cos(a),
            z = s.z + edge * sin(a),
            i = this.island.cell(x, z);
          if (i < 0 || !this.island.isle.dry[i]) continue;
          const tower = v > 1 && q % 3 === 0;
          M.compose(P.set(x, this.island.floor(x, z) - 0.02, z), Q.setFromAxisAngle(Y, -a), S.set(tower ? 0.07 : 0.03, 0.02 + tall * (tower ? 1.7 : 1), tower ? 0.07 : (2 * PI * edge) / m));
          this.rampart.setMatrixAt(w, M);
          R.set(v === 1 ? [0.5, 0.38, 0.24] : [0.78, 0.74, 0.66], w * 3);
          w++;
        }
      }
      this.tall.set(id, max(big[0] * 0.9, big[1] * 1.7, big[2] * 0.95));
      GLORY.forEach((q, e) => {
        if (!big[e] || g[q] >= 400) return;
        const alone = big.filter(Boolean).length === 1,
          a = (e * 2 * PI) / 3 + 0.5,
          d = alone ? 0 : 0.36 * room * 1.6,
          x = s.x + d * cos(a),
          z = s.z + d * sin(a);
        M.compose(P.set(x, max(0, this.island.floor(x, z)) - 0.01, z), Q.setFromAxisAngle(Y, 0.4), S.setScalar(big[e]));
        this[q].setMatrixAt(g[q]++, M);
      });
    }
    this.walls.count = this.roofs.count = n;
    this.rampart.count = w;
    for (const k of GLORY) this[k].count = g[k];
    for (const m of [this.walls, this.roofs, this.rampart, ...GLORY.map(k => this[k])]) {
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
  }
}
