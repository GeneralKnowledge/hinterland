// Blows for the one who is playing: a sword or bare hands, being hurt, being knocked out and waking up later. There is no dying and no
// starting again: whoever falls wakes where they fell, or near it, some hours later and poorer. What it does to the world is the world's business (world.js).
import * as THREE from 'base/vendor/three.module.min.js';
import { Flame } from './flame.js';
import { shake } from './pad.js';
import { Burst } from './burst.js';
const TIME = 0.55,
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);
// What can be in the hand, by st.sword: how far it reaches, how hard it hits and by how much that varies.
const HANDS = [
  { reach: 1.8, hit: 0.14, more: 0 },
  { reach: 2.6, hit: 0.42, more: 0.2 },
  { reach: 2.7, hit: 0.6, more: 0.25 },
];
// 1 a sword: hilt at the origin, point along +y. 2 an axe, its edge towards +x, red hot.
function blade(kind = 1) {
  const P = [],
    C = [],
    tri = (a, b, c, k) => {
      P.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) C.push(...k);
    },
    bar = (x, y0, y1, z, k, t = 1) => {
      const q = [
        [-x, y0, -z],
        [x, y0, -z],
        [x, y0, z],
        [-x, y0, z],
        [-x * t, y1, -z * t],
        [x * t, y1, -z * t],
        [x * t, y1, z * t],
        [-x * t, y1, z * t],
      ];
      for (const [a, b, c, d] of [
        [0, 1, 5, 4],
        [2, 3, 7, 6],
        [1, 2, 6, 5],
        [3, 0, 4, 7],
        [4, 5, 6, 7],
        [3, 2, 1, 0],
      ]) {
        tri(q[a], q[b], q[c], k);
        tri(q[a], q[c], q[d], k);
      }
    };
  if (kind === 2) {
    const wood = [0.13, 0.075, 0.04],
      iron = [0.085, 0.082, 0.085],
      hot = [2.2, 0.4, 0.1],
      T = 0.026;
    bar(0.019, -0.34, 0.7, 0.022, wood, 0.85);
    bar(0.026, -0.37, -0.33, 0.028, iron);
    bar(0.03, 0.47, 0.67, 0.034, iron);
    for (const y of [-0.06, 0.0, 0.06]) bar(0.0235, y - 0.018, y + 0.018, 0.0265, [0.09, 0.045, 0.03]);
    const E = [
        [0.215, 0.38],
        [0.262, 0.46],
        [0.275, 0.55],
        [0.262, 0.64],
        [0.2, 0.735],
      ],
      I = [
        [0.02, 0.5],
        [0.02, 0.53],
        [0.02, 0.57],
        [0.02, 0.61],
        [0.02, 0.645],
      ],
      M = E.map((e, i) => [e[0] * 0.8 + I[i][0] * 0.2, e[1] * 0.8 + I[i][1] * 0.2]);
    const face = (a, b, c, ka, kb, kc) => {
      P.push(...a, ...b, ...c);
      C.push(...ka, ...kb, ...kc);
    };
    for (const s of [1, -1])
      for (let i = 0; i < 4; i++) {
        const p = (q, t) => [q[0], q[1], s * t],
          a = p(I[i], T),
          b = p(I[i + 1], T),
          c = p(M[i], T * 0.45),
          d = p(M[i + 1], T * 0.45),
          e = p(E[i], 0),
          f = p(E[i + 1], 0);
        face(a, c, d, iron, iron, iron);
        face(a, d, b, iron, iron, iron);
        face(c, e, f, iron, hot, hot);
        face(c, f, d, iron, hot, iron);
      }
    tri([-0.02, 0.5, T], [-0.02, 0.64, T], [-0.17, 0.57, 0], iron);
    tri([-0.02, 0.5, -T], [-0.02, 0.64, -T], [-0.17, 0.57, 0], iron);
    tri([-0.02, 0.64, T], [-0.02, 0.64, -T], [-0.17, 0.57, 0], iron);
    tri([-0.02, 0.5, T], [-0.02, 0.5, -T], [-0.17, 0.57, 0], iron); // a spike behind
  } else {
    bar(0.018, -0.12, 0.05, 0.018, [0.1, 0.06, 0.04]);
    bar(0.1, 0.05, 0.075, 0.018, [0.16, 0.13, 0.09]);
    bar(0.026, 0.075, 0.8, 0.006, [0.34, 0.34, 0.33]);
    bar(0.026, 0.8, 0.93, 0.006, [0.34, 0.34, 0.33], 0.05);
    bar(0.03, -0.16, -0.12, 0.03, [0.16, 0.13, 0.09]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  return g;
}
const V = `attribute vec3 aCol;varying vec3 vP,vN,vC;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vC=aCol;gl_Position=projectionMatrix*viewMatrix*w;}`;
export class Fight {
  // What follows what when one keeps on striking, by what is in the hand: which movement, how long it takes, when it lands, and how much harder it is. Only with stage.moves.
  static CHAINS = [
    [
      ['punch-cross', 0.5, 0.2, 1],
      ['melee-hook', 0.5, 0.22, 1.2],
      ['kick-front', 0.75, 0.33, 1.7],
    ],
    [
      ['sword-regular-a', 0.5, 0.2, 1],
      ['sword-regular-b', 0.55, 0.22, 1],
      ['sword-regular-c', 0.95, 0.42, 1.7],
    ],
    [
      ['sword-regular-a', 0.6, 0.25, 1],
      ['sword-regular-b', 0.65, 0.27, 1],
      ['two-handed-overhead-slam', 1, 0.45, 1.6],
    ],
  ];
  // people: People. st: where the player is; keeps hp (0 to 1), sword (0 none, 1 a sword, 2 a flaming axe), helmet, plates. one: Traveller. onOut(): goes dark; the game moves time on and calls wake().
  constructor(stage, people, st, one, { frag, sound, hint, onOut }) {
    Object.assign(this, {
      stage,
      people,
      st,
      one,
      sound,
      hint,
      onOut,
      t: 9,
      time: TIME,
      lands: TIME * 0.5,
      more: 1,
      hit: true,
      sore: 0,
    });
    st.hp ??= 1;
    st.sword ??= 0;
    st.wear ??= 0;
    this.mesh = new THREE.Mesh(
      blade(),
      stage.mat(
        V,
        `${frag}
varying vec3 vP,vN,vC;void main(){vec3 n=normalize(vN),V=-normalize(vP);if(dot(n,V)<0.)n=-n;float hot=sat((vC.x-.5)*.7);vec3 k=min(vC,vec3(.4));float shine=smoothstep(.02,.0,vC.x-vC.z*1.35)*mix(.45,1.,smoothstep(.1,.3,vC.x));float sh=softSand(vP.xz,vP.y+uCam.y);vec3 c=k*uLightCol*sh*sat(dot(n,uLight))*.33+k*mix(uAmbSide,uAmbUp,n.y*.5+.5)*.4+uLightCol*sh*pow(sat(dot(n,normalize(uLight+V))),40.)*.3*shine+skyAt(reflect(-V,n))*.10*shine;gl_FragColor=vec4(film(air(c,vP))+hot*hot*vec3(1.,.42,.10),1.);}`,
        {},
        { side: THREE.DoubleSide },
      ),
    );
    this.arms = [null, this.mesh.geometry, blade(2)];
    this.flame = new Flame(stage);
    stage.carried.push(this.mesh, this.flame.mesh);
    this.burst = people.marks ? new Burst(stage) : null;
    this.red = document.createElement('div');
    this.red.id = 'hurt';
    document.getElementById('view').after(this.red);
    this.at = { x: 0, y: 0, z: 0 };
    this.mesh.visible = false;
    stage.put(this.mesh, this.at);
    people.onBlow = (o, n) => this.#hurt(o, n);
    people.onClash = (x, z) => this.#ring(x, z, 0.5);
    this.y = new THREE.Vector3(0, 1, 0);
    this.v = new THREE.Vector3();
  }
  #ring(x, z, k) {
    const { eye } = this.stage,
      dx = x - eye.x,
      dz = z - eye.z,
      d = Math.hypot(dx, dz);
    this.sound.clang?.(k / (1 + (d / 14) ** 2), Math.sin(Math.atan2(dx, -dz) + eye.yaw) * 0.7);
  }
  // Whom a blow is meant for: whoever is nearest to where the player looks or walks, and rather somebody who means harm. Those who do not are only
  // meant when they are looked straight at. Needs people.marks().
  #meant() {
    const { st, one } = this,
      reach = HANDS[st.sword].reach;
    let best = null,
      least = 1e9;
    for (const m of this.people.marks?.(st, reach + 1.7) ?? []) {
      const d = Math.hypot(m.x - st.x, m.z - st.z),
        to = Math.atan2(st.x - m.x, st.z - m.z),
        a = Math.min(Math.abs(wrap(to - st.yaw)), st.first ? 9 : Math.abs(wrap(to - one.yaw)));
      if (m.foe ? d > reach + 1.6 || (a > 1.25 && d > 2.2) : d > reach + 0.5 || a > 0.6) continue;
      const k = d + a * 1.3 + (m.foe ? 0 : 3) + (m.low ? 3 : 0);
      if (k < least) {
        least = k;
        best = m;
      }
    }
    return best;
  }
  // at: { x, z }, something that is to be struck and is not a person, such as a tree. Otherwise the blow finds who it is meant for.
  strike(at) {
    if (this.st.out) return;
    if (this.t < this.time) {
      this.again = this.t > 0.12 && { at }; // pressed too soon: it follows as soon as this one is over
      return;
    }
    this.again = null;
    this.mark = at ? null : this.#meant();
    this.spot = at ?? this.mark;
    // at nobody: where the walker is going, or, standing still, where they look
    this.way = this.one.yaw;
    if (!this.spot && !this.st.first && this.people.marks && !(this.one.go > 0.3)) this.way = this.st.yaw;
    if (this.stage.moves) {
      const c = Fight.CHAINS[this.st.sword];
      this.link = this.t < this.time + 0.6 ? ((this.link ?? -1) + 1) % c.length : 0;
      const [name, time, lands, more] = c[this.link];
      this.time = time;
      this.lands = lands;
      this.more = more;
      this.one.play(name, { lands });
    }
    this.t = 0;
    this.hit = false;
    this.sound.swish?.();
    if (this.st.sword === 2) this.sound.whoosh?.();
  }
  #hurt(o, n) {
    const { st } = this;
    if (st.out || this.gone) return;
    if (Math.hypot(o.x - st.x, o.z - st.z) > 2.5) return;
    st.hp -= n * (st.wear & 32 ? 0.5 : 1) * (st.wear & 16 ? 0.75 : 1) * ((st.wear && st.coat?.soft) || 1);
    this.sore = 1;
    shake(0.7, 160);
    if (this.t > this.time) this.one.play('hit-chest', { arms: true });
    this.#ring(st.x, st.z, st.wear ? 0.9 : 0.4);
    if (st.hp <= 0) {
      st.hp = 0;
      st.out = true;
      this.onOut(o);
    }
  }
  // Hurt by something that is not a person: b { x, z }.
  bitten(b, n) {
    this.#hurt(b, n);
  }
  wake(hp = 0.45) {
    this.st.out = false;
    this.st.hp = hp;
    this.sore = 0;
    this.people.fray.clear();
  }
  // reach: with a sword one hits from further off, and harder.
  update(dt) {
    const { st, one, mesh } = this;
    this.t += dt;
    one.swing = this.t < this.time ? this.t / this.time : 0;
    one.held = st.sword === 2;
    one.wary = this.people.hunted > 0;
    one.armed = !!st.sword;
    this.feel(dt, this.people.hunted);
    this.#face();
    this.burst?.update(dt);
    if (!this.hit && this.t > this.lands) {
      this.hit = true;
      const { spot, mark } = this,
        yaw = spot ? Math.atan2(st.x - spot.x, st.z - spot.z) : st.first ? st.yaw : this.way,
        r = this.people.struck(
          st,
          yaw,
          HANDS[st.sword].reach,
          (st.blade?.hit ?? 1) * (HANDS[st.sword].hit + HANDS[st.sword].more * Math.random()) * this.more,
          mark,
        );
      if (r) {
        one.caught = 0.07;
        shake(0.45);
        const hard = r.who && (r.who.wear || r.who.world.kin(r.who.p) === 'machine');
        if (r.who) {
          this.#ring(st.x, st.z, hard ? 1 : st.sword ? 0.2 : 0);
          if (!hard) this.sound.thud?.(0.45);
        }
        const o = r.who ?? r.beast;
        if (o) {
          const d = Math.hypot(o.x - st.x, o.z - st.z) || 1,
            dx = (o.x - st.x) / d,
            dz = (o.z - st.z) / d;
          this.burst?.at(o.x - dx * 0.25, st.y + (r.who ? 1.25 : 0.7), o.z - dz * 0.25, dx, dz, !!hard);
        }
        if (r.dead) this.onKill?.(r);
      } else this.onAir?.(yaw, HANDS[st.sword], this.more);
    }
    if (this.again && this.t >= this.time) this.strike(this.again.at);
    this.carry(dt);
  }
  // While a blow is on its way the body turns to whoever it is meant for and steps up to them; between blows it keeps facing whoever means harm. gait.js does the turning.
  #face() {
    const { st, one, people } = this,
      reach = HANDS[st.sword].reach;
    one.aim = one.minds = null;
    if (!people.marks || st.out) return;
    if (this.t < this.time) {
      if (this.mark && !this.hit) {
        const m = people.marks(st, reach + 4).find(m => m.id === this.mark.id && m.of === this.mark.of);
        if (m) this.mark = this.spot = m;
      }
      const s = this.spot,
        d = s ? Math.hypot(s.x - st.x, s.z - st.z) : 0,
        left = this.lands - this.t,
        gap = d - Math.max(1.25, reach - 1);
      if (this.t < this.lands + 0.12)
        one.aim = {
          yaw: s ? Math.atan2(st.x - s.x, st.z - s.z) : this.way,
          go: this.mark && left > 0 && gap > 0.1 ? Math.min(7, gap / Math.max(0.06, left)) : 0,
        };
    } else if (people.hunted) {
      let near = 5;
      for (const m of people.marks(st, near)) {
        const d = Math.hypot(m.x - st.x, m.z - st.z);
        if (!m.foe || d > near) continue;
        near = d;
        one.minds = Math.atan2(st.x - m.x, st.z - m.z);
      }
    }
  }
  // Getting over it, sooner when nobody is after you.
  feel(dt, hunted) {
    const { st } = this;
    this.sore = Math.max(0, this.sore - dt * 0.7);
    if (!st.out) st.hp = Math.min(1, st.hp + dt * (hunted ? 0.004 : 0.022));
    const red = Math.min(0.95, this.sore * 0.5 + Math.max(0, 0.75 - st.hp) * 0.9);
    if (Math.abs(red - (this.was ?? 0)) > 0.02) this.red.style.opacity = this.was = red;
  }
  // Where nobody can be struck, such as a room: the arm still swings, and nothing comes of it.
  idle(dt) {
    this.t += dt;
    this.hit = true;
    this.one.aim = this.one.minds = null;
    if (this.again && this.t >= this.time) this.strike(this.again.at);
    this.carry(dt);
  }
  // Puts what is carried into the hand. By itself for places where nobody fights, such as a room.
  carry(dt) {
    const { st, one, mesh, flame, at, v } = this,
      arm = one.J?.arms?.[1],
      seen = !!(st.sword && arm && one.mesh.visible);
    mesh.visible = seen;
    if (st.sword && this.arms[st.sword] !== mesh.geometry) {
      mesh.geometry = this.arms[st.sword];
      mesh.scale.setScalar(st.sword === 2 ? 1.18 : 1);
    }
    if (st.sword !== 2 || !arm) flame.out();
    if (!seen) {
      if (st.sword === 2 && st.first && arm) {
        const s = Math.sin(st.yaw),
          c = Math.cos(st.yaw);
        flame.hidden = true;
        flame.burn(st.x - s * 0.5 + c * 0.35, st.y + 1.35, st.z - c * 0.5 - s * 0.35, dt);
      } else flame.out();
      return;
    }
    const [, , h, , fa] = arm,
      { F, R } = one.J,
      k = this.t < this.time ? 1 : 0,
      H = one.J.hand;
    Object.assign(at, { x: h[0] + fa[0] * 0.05, y: h[1] + fa[1] * 0.05, z: h[2] + fa[2] * 0.05 });
    if (st.sword !== 2 && H?.w > 0) {
      const w = 1 - H.w;
      v.set(
        H.along[0] * H.w + F[0] * w,
        H.along[1] * H.w - 0.35 * w,
        H.along[2] * H.w + F[2] * w,
      ).normalize();
      mesh.quaternion.setFromUnitVectors(this.y, v);
      return;
    }
    if (st.sword !== 2) {
      v.set(
        fa[0] * 0.6 * k + F[0] * (1 - 0.4 * k),
        fa[1] * k * 0.6 - 0.35 * (1 - k) + 0.25 * k,
        fa[2] * 0.6 * k + F[2] * (1 - 0.4 * k),
      ).normalize();
      mesh.quaternion.setFromUnitVectors(this.y, v);
      return;
    }
    // the axe is held up and out to the side, like a torch, with its edge turned outwards, and comes down edge first
    const up = (this.up =
        (this.up ?? 1) + ((k ? 0 : 1) - (this.up ?? 1)) * (1 - Math.exp(-dt * (k ? 30 : 9)))),
      w = 1 - up,
      g = H?.w > 0 ? H.along : fa;
    v.set(
      g[0] * w + (F[0] * 0.42 + R[0] * 0.34) * up,
      g[1] * w + 0.86 * up + (H ? 0 : 0.25 * w),
      g[2] * w + (F[2] * 0.42 + R[2] * 0.34) * up,
    ).normalize();
    const X = (this.X ??= new THREE.Vector3()),
      Z = (this.Z ??= new THREE.Vector3()),
      M = (this.M ??= new THREE.Matrix4());
    if (H?.w > 0) X.set(...H.edge);
    else X.crossVectors(v, Z.set(R[0], R[1], R[2])).normalize();
    Z.set(R[0], R[1], R[2]);
    X.multiplyScalar(1 - 0.85 * up).addScaledVector(Z, 0.85 * up);
    X.addScaledVector(v, -X.dot(v)).normalize();
    Z.crossVectors(X, v);
    M.makeBasis(X, v, Z);
    mesh.quaternion.setFromRotationMatrix(M);
    flame.hidden = false;
    flame.burn(
      at.x + v.x * 0.72 + X.x * 0.12,
      at.y + v.y * 0.72 + X.y * 0.12,
      at.z + v.z * 0.72 + X.z * 0.12,
      dt,
      1,
      1 + w * 0.8,
    );
  }
}
