// The lads: Dag and Fenn, two friends who came to the south shore of the lake with an axe, a kettle and no plan. What is there follows from how
// many days they have been there: the first nights under branches, then a cabin that goes up a few logs a day, a landing stage, a small garden,
// baskets for the fish, and after two weeks the first beer. What they do follows from the hour. Nothing is saved: it all comes from the date.
//   lads.at(i): { head, hand, x, y, z, yaw } of either, for a camera; lads.direct: what a film wants of them instead of the day's own plan
import * as THREE from 'base/vendor/three.module.min.js';
import { Doer, DOES } from 'base/doer.js';
import { Mason } from 'base/blocks.js';
import { Flame } from 'base/flame.js';
import { Puffs } from 'base/water.js';
import { Rings, Splash } from 'base/splash.js';
import * as H from 'base/homestead.js';
import { seatOn } from 'base/seat.js';
import { put, stacked, chips } from 'base/goods.js';
import { CARVED } from 'base/whittle.js';
import { TOUCH } from 'base/stage.js';
import { hash, smooth, lerp } from 'base/random.js';
import { sample } from './map.js';
import { loneNear } from './lone.js';

const { floor, min, max, sin, cos, PI, hypot, atan2 } = Math,
  clamp = v => max(0, min(1, v)),
  SEEN = TOUCH ? 170 : 260,
  WALK = 1.35,
  CAME = 2; // days before the traveller
export const NAMES = ['Dag', 'Fenn'];
const LOOKS = [
  {
    tunic: [0.17, 0.25, 0.31],
    skin: [0.34, 0.205, 0.135],
    hair: [0.23, 0.12, 0.045],
    beard: 'short',
    head: 'straw',
  },
  { tunic: [0.4, 0.25, 0.13], hair: [0.05, 0.032, 0.022], beard: 'full', body: 'leather', head: 'bare' },
];
// Where everything is, from the fireside: x to the right, z away from the water. The water begins at about z = -6.6.
export const PLACE = {
  fire: [0, -1.9],
  trunk: [0, 0.45],
  cabin: [9.6, 5.2, 0.42],
  garden: [-9.4, 5.4, -0.12],
  shelter: [-4.5, 4.3, -0.25],
  brew: [3.9, 3.0, 0.5],
  chop: [5.6, -1.3, 0.3],
  pile: [15.4, 0.4, 0.3],
  logs: [15.5, 9.5, 1.35],
  rack: [-4.1, -1.6, 0.5],
  dock: [-5.2, 0],
  basket: [1.75, 0.3],
};
// How far they have got after so many days (parts of a day count).
export const after = age => ({
  shelter: age < 13.2 ? 1 : 0,
  cabin: age < 1 ? 0 : clamp((age - 1) / 12) || 0.01,
  dock: clamp((age - 2) / 2),
  dug: clamp((age - 4) / 1.5),
  grown: clamp((age - 5.5) / 16),
  brew: age < 9 ? null : age < 9.7 ? 'mash' : age < 14 ? 'wait' : 'ready',
  rack: age < 1.5 ? 0 : 4 + ((floor(age) * 5) % 9),
  pile: clamp(age / 9),
  baskets: age < 3 ? 0 : 1,
});

// What they say when somebody walks up, by what they are at; Dag first.
const SAY = {
  cabin: [
    ['“It leans a little. So does he, and he has stood up for years.”', '“Twelve days, Fenn says. He said that twelve days ago.”'],
    ['“Hold that end. No? Then stand there and look impressed.”', '“Every log is the last heavy one. Dag promised.”'],
  ],
  fish: [
    ['“Shh. He is thinking about it.”', '“The big one lives under the landing stage. I call him Fenn.”'],
    ['“I count them. He lets them go when he thinks I am not looking.”', '“A basket holds twelve. We have never needed to know that.”'],
  ],
  fire: [
    ['“Sit. There is room, if Fenn moves his feet.”', '“We came for a week.”', '“Some nights the sky does a thing. You will know it when it does.”'],
    ['“It is a horse. It is nearly a horse.”', '“He tells it better every time. It was a small bear.”', '“Quiet here, was it not? Then he learned to whistle.”', '“The beer? Two weeks, and he has asked every day.”'],
  ],
  any: [
    ['“Morning. Or whatever it is.”', '“The water is not cold once you have stopped feeling it.”', '“The cabbages are doing well. Do not tell them.”'],
    ['“If you see an axe, it is mine. If it is blunt, it is his.”', '“You can stay for supper. It is fish.”', '“We were going to be farmers. Then we saw a farm.”'],
  ],
}; // prettier-ignore

// Where a hunter stops and looks, on a round that sets out towards `a`.
const round = a =>
  [
    [34, 0],
    [62, 0.35],
    [74, 0.8],
    [40, 1],
  ].map(([r, b]) => [sin(a + b) * r, cos(a + b) * r]);
export class Lads {
  constructor(g, edge, day) {
    Object.assign(this, { g, edge, secs: day, built: {}, lit: [], direct: null, plans: [] });
    this.o = loneNear(90, 2340, 5).find(o => o.kind === 'lads');
  }
  // Drawn and thought of only once somebody has come near: nobody else pays for them.
  #wake() {
    const { edge } = this,
      { stage } = edge;
    this.two = LOOKS.map((look, id) => new Doer(stage, { mat: edge.homes.mat, look, id }));
    this.flame = new Flame(stage, [0.85, 1.05]);
    this.rings = new Rings(stage);
    this.splash = [0, 1].map(() => new Splash(stage));
    this.smoke = new Puffs(stage, 16, 9);
    this.smoke.list = this.puffs = Array.from({ length: 16 }, (_, i) => ({ i, x: 0, y: -999, z: 0, w: 1, h: 1, thick: 0, climb: 0, seed: hash(i, 3, 1941) })); // prettier-ignore
    const thin = (r, mat) => {
      const b = new Mason(0.3);
      b.block(0, 0, 0, r, 1, r, { mat, solid: false });
      const m = new THREE.Mesh(b.geometry(), edge.homes.mat);
      Object.assign(m, { frustumCulled: false, visible: false, renderOrder: 1 });
      return m;
    };
    this.line = thin(0.0045, 6);
    this.lineAt = { x: 0, y: 0, z: 0 };
    stage.put(this.line, this.lineAt);
    const c = new Mason(0.3);
    H.drum(c, [0, -0.04, 0], [0, 0.03, 0], 0.03, { mat: 13, solid: false, thin: 0.6 });
    this.halves = [0, 1].map(i => {
      const b = new Mason(0.3),
        at = { x: 0, y: 0, z: 0 };
      H.half(b);
      const m = new THREE.Mesh(b.geometry(), edge.homes.mat);
      Object.assign(m, { visible: false, renderOrder: 1 });
      m.rotation.order = 'YXZ';
      stage.put(m, at);
      return { m, at, s: i ? -1 : 1 };
    });
    this.cork = new THREE.Mesh(c.geometry(), edge.homes.mat);
    Object.assign(this.cork, { visible: false, renderOrder: 1 });
    this.corkAt = { x: 0, y: 0, z: 0 };
    stage.put(this.cork, this.corkAt);
  }
  // What somebody who has walked up to them can do: [{ d, label, act }], as craft.js wants it.
  hands(st) {
    const l = [];
    if (!this.on || !this.two || this.direct) return l;
    const { g } = this,
      [fx, fz] = this.to(PLACE.fire),
      fire = hypot(st.x - fx, st.z - fz),
      sits = this.two.filter(d => d.one.mesh.visible && DOES[d.doing]?.seat).length;
    if (fire < 3.4 && sits === 2 && this.has.brew === 'ready')
      l.push({
        d: 0.8,
        label: 'Have a beer with them',
        act: () => {
          g.craft.drink();
          this.toast = g.stage.U.uTime.value;
        },
      });
    if (fire < 3.4 && st.bag.wood > 0)
      l.push({
        d: 1.2,
        label: 'Put wood on their fire',
        act: () => {
          st.bag.wood--;
          g.one.play('pick-up', {});
          this.toast = g.stage.U.uTime.value;
          g.hint('“There is somebody who knows how to visit.”', 5);
        },
      });
    this.two.forEach((d, i) => {
      const far = hypot(st.x - d.at.x, st.z - d.at.z);
      if (!d.one.mesh.visible || far > 2.6) return;
      l.push({
        d: far * 0.5,
        label: `Talk to ${NAMES[i]}`,
        act: () => {
          const at = d.doing,
            about = ['hammer', 'saw', 'shoulder'].includes(at) ? 'cabin' : at === 'fish' || at === 'weave' ? 'fish' : DOES[at]?.seat ? 'fire' : 'any',
            say = SAY[about][i];
          this.said = (this.said ?? floor(g.st.T * 7)) + 1;
          g.hint(`${NAMES[i]}: ${say[this.said % say.length]}`, 6);
        },
      }); // prettier-ignore
    });
    return l;
  }
  // From the fireside to the world, and back.
  to([x, z]) {
    const { o } = this,
      c = cos(o.yaw),
      s = sin(o.yaw);
    return [o.x + x * c + z * s, o.z - x * s + z * c];
  }
  up(x, z) {
    return sample(...this.to([x, z]));
  }
  // The day they came: a little before the traveller did, so that there is something to watch.
  get age() {
    return this.direct?.age ?? this.g.st.T + CAME;
  }
  at(i) {
    const d = this.two?.[i],
      J = d?.one.J;
    return (
      J && { ...d.at, yaw: d.one.yaw, head: J.head, hand: J.arms[1][3], left: J.arms[0][3], doing: d.doing }
    );
  }

  // ------------------------------------------------------------------ what stands there
  #thing(name, sig, [x, z, yaw = 0], make) {
    const { built, edge, o } = this,
      id = 'lads ' + name;
    if (built[name] === sig) return;
    built[name] = sig;
    if (sig === null) return void edge.homes.drop(id);
    const [X, Z] = this.to([x, z]),
      b = new Mason(0.37),
      Y = o.yaw + yaw,
      c = cos(Y),
      s = sin(Y),
      y = sample(X, Z);
    make(b, (p, q) => sample(X + p * c + q * s, Z - p * s + q * c) - y, y);
    edge.homes.thing(id, { x: X, y, z: Z, yaw: Y }, b, { reach: 12 });
  }
  #build() {
    const s = { ...after(this.age), ...this.direct?.has },
      P = PLACE,
      n = (v, k) => Math.round(v * k) / k,
      { o } = this;
    this.has = s;
    this.#thing('fire', 1, P.fire, b => H.hearth(b));
    this.#thing('trunk', 1, P.trunk, b => H.trunk(b, 2.9));
    this.#thing('shelter', s.shelter ? 1 : null, P.shelter, (b, g) => H.shelter(b, g));
    this.#thing('cabin', s.cabin > 0 ? n(s.cabin, 90) : null, P.cabin, (b, g) =>
      H.logCabin(b, n(s.cabin, 90), g),
    );
    this.#thing('garden', s.dug > 0 ? `${n(s.dug, 32)} ${n(s.grown, 24)}` : null, P.garden, (b, g) =>
      H.garden(b, n(s.dug, 32), n(s.grown, 24), g),
    );
    this.#thing('dock', s.dock > 0 ? n(s.dock, 40) : null, P.dock, (b, g, y) => {
      this.pier = H.jetty(b, n(s.dock, 40), { g, shore: o.shore, level: o.level - y });
      this.pier.y += y;
    });
    this.#thing('brew', s.brew, P.brew, b => H.brewing(b, s.brew));
    this.#thing('rack', s.rack || null, P.rack, b => H.rackOfFish(b, s.rack));
    this.#thing('perch', s.dock < 1 && this.age > 1 ? 1 : null, [-3, -6], b => H.stump(b)); // to fish from, until there is a landing stage
    this.#thing('chop', 1, P.chop, b => {
      H.stump(b);
      chips(b, 16, 0.9);
    });
    this.#thing('pile', s.pile > 0 ? n(s.pile, 6) : null, P.pile, b =>
      stacked(b, 2.4, 0.25 + 0.95 * n(s.pile, 6)),
    );
    // what Fenn has whittled so far stands on the ends of the trunk
    const carved = min(4, floor((this.age - 1) / 4));
    this.#thing('carved', carved > 0 ? carved : null, P.trunk, b => {
      for (let i = 0; i < carved; i++) CARVED[['bird', 'bear', 'horse', 'cup'][i]](put(b, (i % 2 ? 1 : -1) * (1.12 + 0.1 * i), 0.4, 0.05 * i, 0.7 * i + 0.4)); // prettier-ignore
    });
    const left = floor((s.cabin < 0.62 ? 1 - s.cabin / 0.62 : 0) * 12 + 0.99); // logs that are waiting to be put up
    this.#thing('logs', s.cabin > 0 && left ? left : null, P.logs, b => {
      for (let i = 0, y = 0, r = 5; i < left; r--, y += 0.25)
        for (let j = 0; j < r && i < left; j++, i++) H.drum(b, [-2.6 + 0.3 * hash(i, 1, 1942), 0.13 + y, (j - (r - 1) / 2) * 0.3], [2.6 + 0.3 * hash(i, 2, 1942), 0.13 + y, (j - (r - 1) / 2) * 0.3], 0.145); // prettier-ignore
    });
    this.#thing('basket', s.baskets ? 1 : null, P.basket, b => H.fishes(b, 5));
    const w = this.direct?.weave ?? this.weaving ?? null;
    this.#thing('weaving', w === null ? null : `${n(w.k, 18)} ${w.at}`, w?.at ?? [0, 0], b => H.wicker(put(b, 0, 0.47, 0), n(w.k, 18), 0.17, 0.24)); // prettier-ignore
  }

  // ------------------------------------------------------------------ a day of theirs: { t: when they set off for it, p: where, do, yaw, go: how they walk there, in: under a roof }
  #plan(i, date) {
    const old = this.plans[i];
    if (old?.date === date) return old.l;
    const age = date,
      s = after(age + 0.4),
      P = PLACE,
      l = [],
      h = q => hash(age % 211, i * 7 + q, 1943),
      add = (t, p, act, more = {}) => l.push({ t, p, do: act, ...more }),
      side = i ? 1 : -1,
      seat = [side * 0.5, P.trunk[1] - 0.17],
      sit = (t, act, more) => add(t, seat, act, { yaw: 0, seat: 'trunk', ...more }),
      bed = s.shelter ? [P.shelter[0] + side * 0.5, P.shelter[1] + 0.6] : this.#door(),
      end = [P.dock[0] + side * 0.42, -14.4],
      wet = age % 3 !== 1,
      out = s.shelter ? { do: 'sleep', yaw: P.shelter[2] } : { in: true };
    l.push({ t: -1, p: bed, ...out });
    const cab = (x, z) => {
      const [X, Z, a] = P.cabin;
      return [X + x * cos(a) + z * sin(a), Z - x * sin(a) + z * cos(a)];
    };
    if (!i) {
      add(0.015, [-2.2, -6.9], 'scoop', { yaw: 0 });
      add(0.035, [1.1, -2.2], 'pour', { yaw: 1.4, go: 'bring' });
      sit(0.042, 'eat');
      if (s.cabin < 1 && age > 0)
        for (let k = 0; k < 5; k++) {
          // to and fro with a log on the shoulder
          add(0.075 + k * 0.026, [P.logs[0] - 1.6, P.logs[1] - 1.2 + 0.3 * k], 'pick', { yaw: -1.6 });
          add(0.088 + k * 0.026, cab(-1.6 + 0.8 * k, -3.1), 'hammer', {
            yaw: P.cabin[2] + PI,
            go: 'shoulder',
          });
        }
      else add(0.08, [P.chop[0] - 0.5, P.chop[1] + 0.75], 'split', { yaw: -0.59 });
      sit(0.215, 'eat');
      if (s.dock >= 1 || age > 1) add(0.27, s.dock >= 1 ? end : [-3, -6], 'fish', { yaw: 0, seat: s.dock >= 1 ? 'pier' : 'stump', pier: s.dock >= 1 }); // prettier-ignore
      add(0.4, [P.chop[0] - 0.5, P.chop[1] + 0.75], 'split', { yaw: -0.59 });
    } else {
      add(0.02, [1.3, -2.6], 'tie', { yaw: 1.1 });
      sit(0.036, 'roast');
      if (age >= 4 && age < 6) add(0.075, [P.garden[0] + 1.4, P.garden[1] + 0.5], 'dig', { yaw: 1.2 });
      else if (s.dug >= 1) add(0.075, [P.garden[0] - 0.1, P.garden[1] + 0.3], 'water', { yaw: 0.7 });
      add(s.dug > 0 ? 0.12 : 0.075, s.cabin < 1 ? cab(1.2, -3.0) : [-1.2, -6.7], s.cabin < 1 ? 'saw' : 'sip', { yaw: s.cabin < 1 ? P.cabin[2] + PI : 0 }); // prettier-ignore
      sit(0.222, 'eat');
      if (age % 4 === 3) {
        // off into the woods with the bow, and back before the evening
        const a = this.#dry(6.283 * h(1), seat, [-9.2, 9]);
        let t = 0.26;
        for (const p of round(a)) {
          add(t, p, 'look', { go: 'bow' });
          t += 0.035;
        } // prettier-ignore
      } else if (s.brew === 'mash') add(0.27, [P.brew[0] - 0.55, P.brew[1] - 0.45], 'stir', { yaw: 3.9 });
      else sit(0.27, 'weave', { weave: true });
    }
    if (wet && s.dock >= 1) {
      add(0.448 + 0.004 * i, [P.dock[0], -14.6], 'swim', { yaw: 0, pier: true, swim: true });
      add(0.5, [-1.6 + side, -7.6], 'look', { yaw: PI, wade: true });
    }
    add(0.512, i ? [-9.2, 9] : [P.pile[0] - 0.4, P.pile[1] - 0.9], i ? 'pick' : 'pick', { yaw: i ? 2 : 3 });
    sit(0.53 + 0.006 * i, 'evening', { go: 'carry' });
    add(0.8 + 0.006 * i, bed, 'sleep', out);
    this.plans[i] = { date, l };
    return l;
  }
  // The way to walk a round, from a and back to b, that keeps out of the lake: the wished one, or the next after it.
  #dry(way, a, b) {
    const { g } = this;
    for (let k = 0; k < 24; k++, way += 0.262) {
      const l = [a, ...round(way), b],
        legs = l.slice(1).every((q, i) => {
          for (let u = 0; u <= 1; u += 0.05) {
            const [x, z] = this.to([l[i][0] + (q[0] - l[i][0]) * u, l[i][1] + (q[1] - l[i][1]) * u]);
            if (g.water(x, z) - g.sample(x, z) > 0.2) return false;
          }
          return true;
        });
      if (legs) return way;
    }
    return way;
  }
  #door() {
    const [X, Z, a] = PLACE.cabin,
      x = H.CABIN.door,
      z = -H.CABIN.D / 2 - 0.7;
    return [X + x * cos(a) + z * sin(a), Z - x * sin(a) + z * cos(a)];
  }
  // By the fire: they talk, eat, drink, laugh, and look at the water. Seconds of the evening decide, the same for both.
  evening(i, sec, beer) {
    const n = floor(sec / 9),
      t = sec - n * 9,
      q = hash(n, 1, 1944),
      talks = hash(n, 2, 1944) < 0.5 ? 0 : 1;
    if (beer && q < 0.16) return { do: 'cheers', time: t, side: i ? -1 : 1, laugh: 0.6 };
    if (q < 0.42)
      return { do: talks === i ? 'chat' : 'laugh', laugh: smooth(2.5, 4.5, t) * (1 - smooth(7.5, 9, t)) };
    if (q < 0.6) return { do: beer ? 'drink' : 'eat' };
    if (q < 0.8) return { do: talks === i ? 'chat' : beer ? 'drink' : 'sit' };
    return { do: i ? 'whittle' : 'sit' }; // Fenn cannot leave a piece of wood alone
  }
  where(i, day) {
    const date = floor(day),
      part = day - date,
      l = this.#plan(i, date);
    let k = l.length - 1;
    while (k > 0 && l[k].t > part) k--;
    const s = l[k],
      w = l[k - 1] ?? s,
      far = hypot(w.p[0] - s.p[0], w.p[1] - s.p[1]),
      gone = (part - s.t) * this.secs,
      u = far < 0.05 ? 1 : min(1, (gone * WALK) / far),
      sec = gone - far / WALK,
      way = atan2(w.p[0] - s.p[0], w.p[1] - s.p[1]);
    if (u < 1) {
      let [x, z] = [lerp(w.p[0], s.p[0], u), lerp(w.p[1], s.p[1], u)];
      // round the fire, the trunk and the garden, not through them
      for (const [cx, cz, r] of [[...PLACE.fire, 1.25], [0, 0.45, 1.6], [PLACE.garden[0], PLACE.garden[1], 3.1]]) {
        const d = hypot(x - cx, z - cz),
          e = 0.35 * r;
        const ends = min(hypot(x - s.p[0], z - s.p[1]), hypot(x - w.p[0], z - w.p[1]));
        if (d < r + e && d > 0.01) {
          const push = min(max(0, r - d) , ends * 0.7);
          x += ((x - cx) / d) * push;
          z += ((z - cz) / d) * push;
        }
      } // prettier-ignore
      return { x, z, yaw: way, do: s.go ?? 'stand', pier: s.pier || w.pier };
    }
    if (s.in) return null;
    if (s.swim) return this.#swim(i, sec, s.p);
    const q = { x: s.p[0], z: s.p[1], yaw: s.yaw ?? way, do: s.do, seat: s.seat, pier: s.pier };
    if (s.do === 'evening')
      Object.assign(q, this.evening(i, (part - 0.53) * this.secs, this.has?.brew === 'ready'));
    if (s.weave) q.weave = clamp(sec / 420);
    if (s.do === 'hammer' || s.do === 'pick') q.time = sec;
    return q;
  }
  leap(i, sec) {
    return this.#swim(i, sec, [PLACE.dock[0], -14.6]);
  }
  // Off the end of the landing stage, knees up, and then about in the lake. sec: since the run began.
  #swim(i, sec, p) {
    const J = 1.05,
      side = i ? 1 : -1,
      top = this.pier?.y ?? this.o.level + 0.45,
      { level } = this.o;
    if (sec < J) {
      const u = sec / J;
      return { x: p[0] + side * 0.4 * u, z: p[1] - 2.6 * u, y: lerp(top, level - 1.1, u) + 3.9 * u * (1 - u), yaw: 0, do: 'leap', leap: 1 }; // prettier-ignore
    }
    const t = sec - J,
      a = side * (t * 0.085 + 0.2),
      R = 4.5 + 3 * smooth(0, 14, t),
      at = b => [
        p[0] + side * 0.4 + sin(b) * R * 1.5,
        p[1] - 2.6 - R * 0.5 + cos(b) * R * 0.5 - 2.5 * smooth(0, 10, t),
      ],
      [x, z] = at(a),
      [x1, z1] = at(a + side * 0.02),
      rest = hash(floor(t / 11), i, 1945) < 0.3 || t < 1.6;
    if (t < 0.5 || rest)
      return { x, z, y: level - 0.35 * bell(t), yaw: atan2(x - x1, z - z1), do: 'tread', laugh: 0.8 };
    return { x, z, y: level, yaw: atan2(x - x1, z - z1), do: 'swim' };
  }

  // ------------------------------------------------------------------ every frame
  update(dt, day) {
    const { o, edge } = this,
      { eye } = edge,
      { stage } = edge,
      d = hypot(eye.x - o.x, eye.z - o.z),
      near = d < SEEN + 60;
    this.lit = [];
    if (!near) {
      if (this.on) {
        for (const k in this.built) edge.homes.drop('lads ' + k);
        this.built = {};
        this.two.forEach(t => t.hide());
        this.flame.out();
        for (const p of this.puffs) p.thick = 0;
        this.line.visible = this.cork.visible = false;
        for (const h of this.halves) h.m.visible = false;
      }
      this.on = false;
      return;
    }
    if (!this.two) this.#wake();
    this.on = true;
    const film = this.direct,
      at = this.age,
      wind = [0.4, 0.15],
      U = stage.U,
      t = U.uTime.value,
      under = (x, z) => this.#under(x, z);
    this.#build();
    this.weaving = null;
    let line = null,
      home = 0;
    this.two.forEach((one, i) => {
      const q = film?.act ? film.act(i, this) : this.where(i, at);
      if (!q) {
        one.hide();
        home++;
        return;
      }
      if (t - (this.toast ?? -99) < 5 && q.do in DOES && DOES[q.do].seat && q.do !== 'fish')
        Object.assign(q, { do: i ? 'laugh' : 'cheers', time: t - this.toast, side: 1, laugh: 0.8 });
      const [x, z] = this.to([q.x, q.z]),
        y = q.y ?? (['swim', 'tread'].includes(q.do) ? o.level : under(x, z));
      const was = one.doing;
      one.update(
        dt,
        { ...q, x, y, z, yaw: q.yaw + o.yaw, seat: this.#seat(q, q.yaw + o.yaw) },
        { under, wind, time: q.time },
      );
      if (q.weave !== undefined) this.weaving = { k: q.weave, at: [q.x, q.z - 0.4] };
      if (q.do === 'fish' || q.do === 'haul') line = { one, q };
      this.#water(one, i, q, was, dt);
      if (y < o.level - 0.1 && !q.y && dt && hash(floor(t * 3), i, 1946) < 0.4)
        this.rings.add(x, o.level, z, 0.9, 0.5);
    });
    this.#line(line, t, dt);
    this.#billet(this.two.find(d => d.doing === 'split' && d.one.mesh.visible));
    this.rings.update(dt);
    for (const p of this.splash) p.update(dt);
    // the fire: kept in by day, built up in the evening
    const part = at - floor(at),
      [fx, fz] = this.to(PLACE.fire),
      fy = this.up(...PLACE.fire),
      big =
        film?.fire ??
        (part > 0.5 && part < 0.84 ? 1 : part < 0.06 || (part > 0.2 && part < 0.25) ? 0.7 : 0.25);
    if (big > 0.02) {
      const s = 0.45 + 0.55 * big;
      this.flame.u.uSize.value.set(0.85 * s, 1.05 * s);
      this.flame.burn(fx, fy + 0.72 * s - 0.05, fz, dt, 1, big);
      this.lit.push({ x: fx, y: fy, z: fz });
    } else this.flame.out();
    if (home && part > 0.6 && part < 0.93) {
      const [X, Z, a] = PLACE.cabin,
        [wx, wz] = this.to([
          X + H.CABIN.pane * cos(a) - 2.6 * sin(a),
          Z - H.CABIN.pane * sin(a) - 2.6 * cos(a),
        ]);
      this.lit.push({ x: wx, y: this.up(X, Z) + 1.0, z: wz });
    }
    this.#smoke(t, [fx, fy, fz], big, home);
  }
  // What somebody sits on: the middle of the log, or the edge of the landing stage, just beside where they were put.
  #seat({ x, z, seat, yaw }, dir) {
    const { trunk, dock } = PLACE,
      { pier } = this,
      at = (u, v, y) => (([X, Z]) => ({ x: X, y, z: Z, yaw: dir }))(this.to([u, v]));
    if (seat === 'trunk') return seatOn('trunk', at(x, trunk[1], this.up(x, trunk[1])));
    if (seat === 'pier' && pier)
      return { ...seatOn([0, 0.2], at(x, dock[1] + pier.end + 0.09, pier.y)), floor: undefined };
    return seat;
  }
  #under(x, z) {
    const { pier: p, o } = this,
      [u, v] = [x - o.x - PLACE.dock[0], z - o.z];
    if (p && this.built.dock && Math.abs(u) < 0.8 && v < p.z0 + 0.5 && v > p.end - 0.2)
      return p.y - smooth(0, 0.6, v - p.z0) * 0.25;
    return this.edge.stage.clip.h(x, z);
  }
  // Rings where a body meets the water, and a great deal of it where one drops in.
  #water(one, i, q, was, dt) {
    const { rings, o } = this;
    if (!dt) return;
    if (was === 'leap' && q.do !== 'leap') {
      this.splash[i].at(one.at.x, o.level, one.at.z, 1.1);
      for (const r of [4.6, 3, 1.8]) rings.add(one.at.x, o.level, one.at.z, r, 0.55, 1.4 + r * 0.6);
    }
    if (q.do !== 'swim' && q.do !== 'tread') return;
    this.wake ??= [0, 0];
    if ((this.wake[i] -= dt) > 0) return;
    this.wake[i] = q.do === 'swim' ? 0.32 : 0.7;
    const f = q.do === 'swim' ? 0.45 : 0,
      y = one.one.yaw;
    rings.add(one.at.x - sin(y) * f, o.level, one.at.z - cos(y) * f, q.do === 'swim' ? 1.1 : 1.6, 0.55, 2);
  }
  // A billet stands on the stump, and falls in two when the axe comes down.
  #billet(one) {
    const [x, z] = this.to(PLACE.chop),
      y = this.up(...PLACE.chop) + 0.45,
      k = one?.work.t ?? 0.3, // how far through the stroke: the axe lands at 0.7 (uses.js), and is out of the way of the next billet by 0.12
      c = (k - 0.7) * 2.05,
      u = max(0, c),
      yaw = one ? one.one.yaw : 0.4;
    for (const { m, at, s } of this.halves) {
      m.visible = k > 0.12;
      const d = s * (0.002 + u * 1.1),
        fall = u * 5 * s;
      Object.assign(at, { x: x + cos(yaw) * d, y: y + 0.6 * u - 4.9 * u * u * 0.8, z: z - sin(yaw) * d });
      m.rotation.set(0, yaw + (s < 0 ? PI : 0), -Math.abs(fall));
    }
  }
  // The line from the rod to a cork that bobs.
  #line(l, t, dt) {
    const { line, cork, o } = this;
    line.visible = cork.visible = !!l;
    if (!l) return;
    const { one } = l,
      tip = one.has?.name === 'rod' ? one.has.end : [one.at.x, one.at.y + 1, one.at.z],
      g = one.at,
      y = one.one.yaw,
      bite = l.q.do === 'haul' ? 1 : 0,
      to = [g.x - sin(y) * 6.2 + 0.25 * sin(t * 0.31), o.level + 0.012 * sin(t * 2.3) - 0.09 * bite * Math.abs(sin(t * 7)), g.z - cos(y) * 6.2 + 0.2 * sin(t * 0.23)],
      v = new THREE.Vector3(tip[0] - to[0], tip[1] - to[1], tip[2] - to[2]),
      L = v.length(); // prettier-ignore
    Object.assign(this.lineAt, { x: to[0], y: to[1], z: to[2] });
    Object.assign(this.corkAt, { x: to[0], y: to[1], z: to[2] });
    line.scale.set(1, L, 1);
    line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    if (dt && (this.bob = (this.bob ?? 0) - dt) < 0) {
      this.bob = bite ? 0.35 : 2.4;
      this.rings.add(to[0], o.level, to[2], bite ? 1.4 : 0.8, bite ? 0.9 : 0.4, 2.6);
    }
  }
  #smoke(t, [fx, fy, fz], big, home) {
    const [X, Z, a] = PLACE.cabin,
      done = this.has.cabin >= 1,
      cx = H.CABIN.L / 2 + 0.52,
      [sx, sz] = this.to([X + cx * cos(a), Z - cx * sin(a)]),
      sy = this.up(X, Z) + 4.3;
    for (const p of this.puffs) {
      const roof = p.i >= 9;
      if (roof && !done) {
        p.thick = 0;
        continue;
      }
      const n = roof ? 7 : 9,
        u = (t * (roof ? 0.045 : 0.075) + (p.i % n) / n) % 1;
      p.x = (roof ? sx : fx) + (roof ? 7 : 2.6) * u * u + 0.25 * sin(p.i * 2 + u * 5);
      p.z = (roof ? sz : fz) + (roof ? 3 : 1) * u * u;
      p.y = (roof ? sy : fy + 0.9) + u * (roof ? 9 : 5.5);
      p.w = (roof ? 0.35 : 0.16) + u * (roof ? 2.4 : 1.1);
      p.h = (roof ? 0.45 : 0.25) + u * (roof ? 2 : 1.2);
      p.thick = (roof ? (home ? 0.5 : 0.2) : 0.16 + 0.1 * big) * smooth(0, 0.12, u) * (1 - u);
    }
  }
}
const bell = t => max(0, 1 - t / 0.5);
