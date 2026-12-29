// The children of a village. Until they are six or so they play; then something falls to them every day, and what is left of the evening is for games. One
// has the geese (or whatever the house keeps) out on the grass, one keeps crows off what was sown, one walks at the heads of the oxen before a father who
// ploughs, or goes along behind the parent who reaps, weeds or gleans; somebody has a little brother or sister by the hand; the rest fetch wood.
// Their games: base/games.js. What they have in their hands: base/playthings.js.
import { Mason } from 'base/blocks.js';
import { corn } from 'base/season.js';
import { strips, courseOf, seedOf, place } from 'base/strips.js';
import { GAMES } from 'base/games.js';
import { bones } from 'base/playthings.js';
import { pace, track } from 'base/rounds.js';
import { herd } from 'base/herds.js';
import { cry } from 'base/calls.js';
import { hash, smooth } from 'base/random.js';
import { water } from '../map.js';

const SAYS = {
  herd: ['They bite. You have to look as if you did not know that.', 'That one is mine. She does not know it, but she follows me.', 'I had eleven this morning. Do not tell anybody how many there are now.'], // prettier-ignore
  crows: ['They know how far I can throw.', 'I do this until it is green. Then I have to do it until it is yellow.', 'If I stop, they come. If I do not stop, my arm comes off.'], // prettier-ignore
  team: ['The left one is called Butter. The right one does not come when he is called, so he has no name.', 'You must not run. If you run, they think that there is something to run from.', 'I walk in front, so I am the one who gets there first.'], // prettier-ignore
  plough: ['Straight? Straight is for people with small fields.', 'Without the little one they go wherever the grass is.', 'My father ploughed this crooked, and I am not going to argue with him.'], // prettier-ignore
  help: ['I am as fast as the grown people, if you count from when I started.', 'I get the short ones, because I am short.', 'We stop when the sun is on the roof. It takes its time today.'], // prettier-ignore
  mind: ['He eats earth. I have stopped telling him.', 'She can say cow. Everything is a cow.', 'I was going to play. Then there was this one.'], // prettier-ignore
  wood: ['I am carrying more than my brother did. You can tell him that.', 'It is always me. I counted.', 'The big ones are for the bottom. I do not take the big ones.'], // prettier-ignore
  play: ['You are it!', 'You cannot play. You are too tall.', 'We are not allowed to be here, so we have to be quiet about it.', 'I won. We do not know yet at what.', 'It is not over until somebody cries.'], // prettier-ignore
};
// between the meals (meals.js)
const MORNING = [0.07, 0.268],
  NOON = [0.352, 0.505],
  EVENING = [0.515, 0.598],
  SECS = 2100,
  { floor, max, min, hypot, sin, cos, atan2, PI } = Math,
  any = (l, ...k) => l[floor(hash(...k, 2081) * l.length)];

export class Children {
  // secs: how many seconds a day has; road(x, z): how far the nearest road is
  constructor(g, { secs = SECS, road = () => 99 } = {}) {
    Object.assign(this, { g, secs, road });
  }
  // What falls to whom on that date. Worked out once and kept with the village, since the geese, the oxen and the crows ask for it too.
  plan(v, date, free) {
    const kids = free
        .filter(p => v.age(p) >= 1.5 && v.age(p) < 14)
        .sort((a, b) => hash(a.id, date, 2082) - hash(b.id, date, 2082)),
      l = [],
      busy = new Set(),
      note = { date }, // for whatever goes along with them
      r = q => v.luck(date, q, 2083),
      take = f => {
        const p = kids.find(q => !busy.has(q.id) && f(q));
        if (p) busy.add(p.id);
        return p;
      },
      give = (p, [from, to], what) => l.push([p, from, to, what]),
      small = kids.filter(p => v.age(p) < 5);
    (v.outs ??= new Map()).set(date, note);
    for (const k of v.outs.keys()) if (k < date - 2) v.outs.delete(k); // prettier-ignore
    if (!kids.length) return l;
    this.#plough(v, date, free, take, give, note);
    this.#herd(v, date, take, give, note);
    this.#crows(v, date, take, give, note);
    this.#mind(v, date, small, take, give);
    this.#help(v, date, free, take, give);
    if (r(1) < 0.8) this.#wood(v, date, take, give);
    // whoever is left plays all day, and in the evening nearly everybody does
    const rest = kids.filter(p => !busy.has(p.id) && v.age(p) >= 4);
    for (const [k, hours] of [[1, MORNING], [2, NOON]]) if (r(1 + k) < 0.75) this.#play(v, date * 3 + k, rest, hours, give); // prettier-ignore
    this.#play(
      v,
      date * 3,
      kids.filter(p => v.age(p) >= 4),
      EVENING,
      give,
      note,
    );
    return l;
  }
  note(v, date) {
    return v.outs?.get(date);
  }

  // The fields that are in use, as base/people.js has it.
  #fields({ h }) {
    const l = h.fields.filter(f => f.used);
    return l.length ? l : h.fields;
  }
  // ---- places
  // Whether there is room for something r wide round x, z, in the frame of the village.
  #free(v, x, z, r, fields = true) {
    const { h } = v,
      off = (p, m) => hypot(p.x - x, p.z - z) > m + r;
    return (
      h.plots.every(p => off(p, hypot(p.w ?? 6, p.d ?? 5) / 2 + 0.6)) &&
      (h.spots ?? []).every(p => off(p, p.r)) &&
      (!fields || (h.fields ?? []).every(f => Math.abs(x - f.x) > f.w + r || Math.abs(z - f.z) > f.d + r)) && // prettier-ignore
      hypot(x, z) > 6 + r && // the fire, and whoever sits at it
      this.road(h.x + x, h.z + z) > r + 1.2 &&
      !this.#wet(v, x, z, r) &&
      !(this.g.grove?.around(h.x + x, h.z + z, r + 0.5).length > 0)
    );
  }
  #wet(v, x, z, r) {
    const { h } = v,
      at = [0, 1, 2, 3].map(i => v.ground(h.x + x + r * cos(i * 1.57), h.z + z + r * sin(i * 1.57)));
    if (max(...at) - min(...at) > 0.55 * r + 0.4) return true; // too steep is as bad as too wet
    return [0, 1, 2, 3].some(i => {
      const X = h.x + x + r * cos(i * 1.57),
        Z = h.z + z + r * sin(i * 1.57);
      return water(X, Z) > v.ground(X, Z) - 0.1;
    });
  }
  // Somewhere with that much room, between so far and so far from the middle: in the world, or null.
  #room(v, r, from, to, k) {
    const name = `${r} ${from} ${k}`,
      kept = (v.greens ??= new Map());
    if (kept.has(name)) return kept.get(name);
    let at = null;
    for (let i = 0; i < 70 && !at; i++) {
      const a = k * 1.9 + i * 2.399,
        q = from + ((to - from) * i) / 70,
        x = q * cos(a),
        z = q * sin(a);
      if (this.#free(v, x, z, r)) at = [v.h.x + x, v.h.z + z];
    }
    if (kept.size > 60) kept.clear();
    kept.set(name, at);
    return at;
  }

  // ---- work
  // Whoever ploughs, two oxen, and a child at their heads. From behind a house to the field and back at the end; at noon the oxen stand.
  #plough(v, date, free, take, give, note) {
    const { h } = v;
    for (const f of this.#fields(v)) {
      const o = strips(f).find(q => corn(date, courseOf(q.n, seedOf(h, f))).work === 'plough' && q.wide > 3);
      if (!o || f.d < 9) continue;
      const child = take(q => v.age(q) >= 7);
      if (!child) return;
      const grown = q => v.age(q) >= 17 && v.age(q) < 60 && !['guard', 'leader'].includes(q.job),
        who = free.find(q => child.parents?.includes(q.id) && grown(q)) ?? free.find(q => grown(q) && q.job === 'farmer') ?? free.find(grown); // prettier-ignore
      if (!who) return;
      // up one side of what is ploughed and down the other, further out from hour to hour
      const D = f.d - 3.5,
        W = min(o.wide / 2 - 0.5, 1.15 + 0.5 * (date % 3)),
        u = o.u,
        ring = [];
      for (const e of [1, -1]) {
        for (let i = 0; i <= 4; i++) ring.push([e * W, e * D * (i / 2 - 1)]);
        for (let i = 1; i < 8; i++) ring.push([e * W * cos((i / 8) * PI), e * (D + W * sin((i / 8) * PI))]);
      }
      const at = ([a, b]) => {
          const [x, z] = place(f, u + a, b);
          return [h.x + f.x + x, h.z + f.z + z];
        },
        loop = track(ring.map(at), true),
        home = h.plots.slice(0, v.n).sort((a, b) => hypot(a.x - f.x, a.z - f.z) - hypot(b.x - f.x, b.z - f.z))[0], // prettier-ignore
        stall = v.to(home, 0, home.d / 2 + 3.5),
        first = at(ring[0]),
        way = track([stall, first]),
        V = 0.72,
        // the day in seconds of work: [until when, ...]
        [a, b] = MORNING,
        [c, d] = NOON,
        work = (t, secs) => (max(0, min(t, b) - a) + max(0, min(t, d) - c)) * secs,
        metres = (day, secs) => {
          const m = work(day - floor(day), secs) * V,
            all = work(1, secs) * V,
            rounds = max(1, floor((all - 2 * way.long) / loop.long)) * loop.long,
            spare = all - 2 * way.long - rounds;
          return { m: m - spare / 2, rounds };
        },
        // where the walker is, ahead metres before whoever holds the plough
        on = (day, secs, ahead = 0) => {
          const { m, rounds } = metres(day, secs),
            go = m > 0 && m < 2 * way.long + rounds,
            // they come out of the stall, and go into it again, one behind the other
            q = max(0, m) + ahead * max(0, min(1, m / 9, (2 * way.long + rounds - m) / 9));
          if (q < way.long) return { ...way.at(q), go };
          if (q < way.long + rounds) return { ...loop.at(q - way.long), go, deep: m > way.long };
          const back = way.at(2 * way.long + rounds - q);
          return { ...back, yaw: back.yaw + PI, go };
        },
        rest = day => {
          const t = day - floor(day);
          return t > b && t < c;
        },
        hand = (day, secs) => {
          const q = on(day, secs);
          return { x: q.x, z: q.z, yaw: q.yaw, going: q.go && !rest(day), act: q.deep ? 'plough' : 'idle-subtle' }; // prettier-ignore
        },
        head = (day, secs) => {
          const q = on(day, secs, 4.4);
          return { x: q.x + 0.95 * cos(q.yaw), z: q.z - 0.95 * sin(q.yaw), yaw: q.yaw, going: q.go && !rest(day), act: 'switch' }; // prettier-ignore
        };
      for (const [k, hours] of [
        [0, [a, b]],
        [1, [c, d]],
      ]) {
        // prettier-ignore
        give(who, hours, { at: stall, live: hand, says: any(SAYS.plough, date, k) });
        give(child, hours, { at: stall, live: head, says: any(SAYS.team, date, k) });
      }
      note.team = (day, secs) => {
        const t = day - floor(day);
        if (t < a || t > d) return [];
        return [-0.51, 0.51].map((w, i) => {
          const q = on(day, secs, 3.3);
          return { x: q.x + w * cos(q.yaw), z: q.z - w * sin(q.yaw), yaw: q.yaw, rest: rest(day) || !q.go };
        });
      };
      return;
    }
  }
  // Geese if there are any, or else goats or sheep: out to the grass after breakfast and home before supper.
  #herd(v, date, take, give, note) {
    const { h } = v;
    if (h.pen) return;
    const list = this.g.yard?.at?.(h.id) ?? (h.world.set ? herd(h.world, h.id) : []),
      kind = ['goose', 'goat', 'sheep', 'pig'].find(k => list.filter(o => o.kind === k && o.house < v.n).length > 1 || (k === 'goose' && list.some(o => o.kind === k && o.house < v.n))); // prettier-ignore
    if (!kind) return;
    const { house } = list.find(o => o.kind === kind && o.house < v.n),
      child = take(q => v.age(q) >= 5 && v.home(q) === house) ?? take(q => v.age(q) >= 6);
    if (!child) return;
    const door = v.to(h.plots[house], 0, -h.plots[house].d / 2 - 3),
      grass = this.#room(v, 5, 22, 44, 1 + floor(date / 5)) ?? this.#room(v, 3, 18, 46, 2);
    if (!grass) return;
    const way = track([door, grass]),
      V = kind === 'goose' ? 0.45 : 0.6,
      metres = (day, secs) => {
        const t = day - floor(day);
        return min((t - MORNING[0]) * secs, (NOON[1] + 0.01 - t) * secs) * V;
      },
      back = day => day - floor(day) > 0.385,
      flock = (day, secs) => way.at(metres(day, secs)),
      // behind them on the way; and while they feed, on this side of them and then on that
      live = (day, secs) => {
        const m = metres(day, secs),
          q = flock(day, secs),
          home = back(day);
        if (m < way.long + 3) {
          const w = way.at(m),
            e = home ? -1 : 1,
            s = 3;
          return { x: w.x + e * s * sin(w.yaw) + 0.8 * sin(m * 0.7) * cos(w.yaw), z: w.z + e * s * cos(w.yaw) - 0.8 * sin(m * 0.7) * sin(w.yaw), yaw: w.yaw + (home ? PI : 0), going: true, act: 'switch' }; // prettier-ignore
        }
        const s = (m - way.long - 3) / V,
          R = 6.2,
          // in the afternoon they get round behind them, to turn them home
          a0 = q.yaw + PI * smooth(0.385, 0.405, day - floor(day)),
          n = floor(s / 40),
          part = min(1, (s % 40) / 9),
          step = i => a0 + 0.8 * (hash(i, date, 2084) - 0.5) * (i ? 1 : 0),
          b = step(n) + (step(n + 1) - step(n)) * part,
          x = q.x + (3 + (R - 3) * min(1, s / 9)) * sin(b),
          z = q.z + (3 + (R - 3) * min(1, s / 9)) * cos(b),
          t = day - floor(day),
          noon = t > MORNING[1] && t < NOON[0], // they have their bread with them
          act = noon ? 'munch' : ['switch', 'sit-ground-idle', 'idle-subtle', 'sit-ground-idle', 'switch'][n % 5]; // prettier-ignore
        return { x, z, look: q && [q.x, q.z], act, going: part < 1 };
      };
    note.led = { kind, house, at: flock };
    [MORNING, NOON].forEach((hours, k) => give(child, k ? hours : [hours[0], NOON[0]], { at: door, live, says: any(SAYS.herd, date, k) })); // prettier-ignore
  }
  // Up and down what has just been sown, with a clapper; and the crows up, round and down again behind them.
  #crows(v, date, take, give, note) {
    const { h } = v;
    for (const f of this.#fields(v)) {
      const o = strips(f).find(q => {
        const c = corn(date, courseOf(q.n, seedOf(h, f)));
        return c.work === 'sow' || (c.what === 'green' && c.days < 9) || (c.what === 'ripe' && c.days < 5);
      });
      if (!o) continue;
      const child = take(q => v.age(q) >= 5);
      if (!child) return;
      const at = (u, w) => {
          const [x, z] = place(f, u, w);
          return [h.x + f.x + x, h.z + f.z + z];
        },
        D = f.d - 1.5,
        r = q => hash(date, q, seedOf(h, f)),
        side = o.u + o.wide / 2,
        turns = [];
      for (let i = 0; i < 6; i++) {
        const w = D * (i < 4 ? i / 1.5 - 1 : 1 - (i - 3) / 1.5) * (0.8 + 0.2 * r(i)),
          [x, z] = at(side - 0.5 * r(i + 10), w),
          stay = 5 + 9 * r(i + 20);
        turns.push({ x, z, stay, act: ['clapper', 'cheer-two-arms', 'clapper', 'idle-foldarms'][floor(4 * r(i + 30))], look: at(o.u - 3, w), carry: 'clapper', fast: r(i + 40) < 0.4 }); // prettier-ignore
      }
      const live = (day, secs) => pace(turns, (day - floor(day)) * secs, 1e9);
      note.crows = { f, o, at, live };
      [MORNING, NOON].forEach((hours, k) => give(child, hours, { at: [turns[0].x, turns[0].z], live, says: any(SAYS.crows, date, k) })); // prettier-ignore
      return;
    }
  }
  // Behind a mother or father in the field, at the same thing in small.
  #help(v, date, free, take, give) {
    const { h } = v,
      list = this.#fields(v);
    for (let k = 0; k < 2; k++) {
      const f = list[(date + k) % max(1, list.length)],
        job = f && strips(f).map(o => ({ ...o, ...corn(date, courseOf(o.n, seedOf(h, f))) })).filter(o => ['reap', 'weed', 'glean'].includes(o.work))[k]; // prettier-ignore
      if (!job) continue;
      const farmer = q => q.job === 'farmer' || q.job === 'gatherer',
        child = take(q => v.age(q) >= 6 && free.some(p => q.parents?.includes(p.id) && farmer(p) && !p.led));
      if (!child) return;
      const at = (u, w) => {
          const [x, z] = place(f, u, w);
          return [h.x + f.x + x, h.z + f.z + z];
        },
        r = q => hash(date, q, child.id, 2085),
        reap = job.work === 'reap',
        D = f.d - 3,
        u = job.u + (r(1) - 0.5) * max(0, job.wide - 3),
        ACTS = { reap: ['bind', 'pick-up', 'bundle'], weed: ['fixing-kneeling', 'pick-up', 'fixing-kneeling'], glean: ['pick-up', 'fixing-kneeling', 'bundle'] }[job.work]; // prettier-ignore
      [MORNING, NOON].forEach((hours, n) => {
        // along the strip as the hours go; the child a few steps behind, and to the edge with what there is
        const turns = [];
        for (let i = 0; i < 9; i++) {
          const w = -D + ((2 * D) / 8) * i * 0.9,
            [x, z] = at(u + 1.1 * (r(i + 2) - 0.5), w);
          turns.push({ x, z, stay: 12 + 14 * r(i + 12), act: ACTS[i % 3], look: at(u, w + 2) });
          if (i % 3 === 2) {
            const [X, Z] = at(job.u + (job.wide / 2 + 0.4) * (r(9) < 0.5 ? 1 : -1), w);
            turns.push({ x: X, z: Z, stay: 3, act: 'pick-up', carry: reap ? 'armful' : 'basket' });
          }
        }
        const live = (day, secs) => pace(turns, (day - floor(day) - hours[0]) * secs, 1e9, 0.9);
        give(child, hours, { at: [turns[0].x, turns[0].z], live, says: any(SAYS.help, date, n, child.id) });
      });
    }
  }
  // An older one with a smaller one by the hand. They get nowhere.
  #mind(v, date, small, take, give) {
    for (const [k, tot] of small.slice(0, 3).entries()) {
      if (!take(q => q === tot)) continue;
      const kin = q => q.parents?.length && q.parents.some(id => tot.parents?.includes(id)),
        big = take(q => v.age(q) >= 6 && kin(q)) ?? take(q => v.age(q) >= 7);
      if (!big) continue;
      const stops = [];
      for (let i = 0; i < 4; i++) {
        const p = this.#room(v, 1.2, 7 + 3 * i, 26, k * 5 + i + floor(4 * hash(date, k, 2086)));
        if (p) stops.push(p);
      }
      if (stops.length < 2) continue;
      const r = (i, q) => hash(date, i, tot.id + q * 17, 2087),
        turns = stops.map(([x, z], i) => ({ x, z, stay: 16 + 26 * r(i, 1), i })),
        V = 0.62,
        where = (day, secs) => pace(turns, (day - floor(day)) * secs, 1e9, V),
        // side by side; where they stop, face to face
        pair = e => (day, secs) => {
          const q = where(day, secs);
          if (q.going) return { x: q.x + e * 0.24 * cos(q.yaw), z: q.z - e * 0.24 * sin(q.yaw), yaw: q.yaw, going: true }; // prettier-ignore
          const a = 6.28 * r(q.i, 2),
            x = q.x + e * 0.42 * cos(a),
            z = q.z + e * 0.42 * sin(a),
            n = floor(3 * r(q.i, 3));
          return { x, z, look: [q.x - e * 0.4 * cos(a), q.z - e * 0.4 * sin(a)], act: e > 0 ? ['sit-ground-idle', 'clapping', 'pick-up'][n] : ['sit-ground-idle', 'kneel', 'idle-foldarms'][n] }; // prettier-ignore
        },
        [A, B] = [pair(-1), pair(1)];
      [MORNING, NOON].forEach((hours, n) => {
        give(big, hours, { at: stops[0], live: A, says: any(SAYS.mind, date, n, k) });
        give(tot, hours, { at: stops[0], live: B, says: 'Cow.' });
      });
    }
  }
  // From the pile to their own door, an armful at a time.
  #wood(v, date, take, give) {
    const { h } = v,
      child = take(q => v.age(q) >= 6);
    if (!child || !h.pile) return;
    const p = h.plots[v.home(child)],
      side = hash(child.id, 1, 2088) < 0.5 ? -1 : 1,
      wall = v.to(p, side * (p.w / 2 - 0.7), -p.d / 2 - 0.9),
      look = v.to(p, side * (p.w / 2 - 0.7), 0),
      a = atan2(p.x - h.pile.x, p.z - h.pile.z),
      heap = [h.x + h.pile.x + 1.9 * sin(a), h.z + h.pile.z + 1.9 * cos(a)],
      far = hypot(heap[0] - wall[0], heap[1] - wall[1]);
    if (far > 60) return;
    const turns = [
        { x: heap[0], z: heap[1], stay: 5, act: 'pick-up', look: [h.x + h.pile.x, h.z + h.pile.z] },
        { x: wall[0], z: wall[1], stay: 5, act: 'bundle', look, carry: 'armful' },
        { x: wall[0], z: wall[1], stay: 9 * hash(child.id, date, 2088), act: 'idle-foldarms', look },
      ],
      live = (day, secs) => pace(turns, (day - floor(day)) * secs, 1e9, 1.05),
      n = hash(date, child.id, 2089) < 0.5 ? 0 : 1;
    give(child, [MORNING, NOON][n], { at: heap, live, says: any(SAYS.wood, date, child.id) });
  }

  // ---- play
  #play(v, k, kids, hours, give, note) {
    let left = [...kids];
    const r = q => v.luck(k, q, 2090),
      all = Object.keys(GAMES),
      names = [...all].sort((a, b) => r(all.indexOf(a) + 20) - r(all.indexOf(b) + 20));
    for (const name of names) {
      const { play, n, r: R } = GAMES[name];
      if (left.length < n[0]) continue;
      const m = min(left.length, n[1]),
        at = this.#room(v, R, R < 3 ? 6 : 9, 34, 11 + floor(5 * r(name.length)) + names.indexOf(name));
      if (!at) continue;
      const o = { x: at[0], z: at[1], n: m, r: R - 0.5, k: 6 * r(40 + name.length) };
      if (name === 'hide' && !this.#hiding(v, o)) continue;
      const lives = new Map(),
        everybody = (day, secs) => {
          // worked out once for all of them
          if (lives.day !== day) Object.assign(lives, { day, l: play(o, (day - floor(day)) * secs) });
          return lives.l;
        };
      left.slice(0, m).forEach((p, i) => {
        const live = (day, secs) => everybody(day, secs)[i],
          { x, z } = live(k + hours[0], this.secs);
        give(p, hours, { at: [x, z], live, says: any(SAYS.play, k, p.id) });
      });
      if (note && name === 'bones') note.bones = at;
      left = left.slice(m);
      if (left.length < 2) return;
    }
  }
  // Behind which corners there is room for one, and where whoever seeks stands and counts.
  #hiding(v, o) {
    const l = [];
    for (const p of v.h.plots.slice(0, v.n))
      for (const s of [-1, 1]) {
        const at = v.to(p, s * (p.w / 2 + 0.8), p.d / 2 - 0.3),
          d = hypot(at[0] - o.x, at[1] - o.z);
        if (d < 32) l.push({ at, d: d + 9 * hash(floor(at[0]), floor(o.k * 9), 2091) });
      }
    l.sort((a, b) => a.d - b.d);
    o.home = [o.x, o.z];
    o.spots = l.slice(0, o.n - 1).map(q => q.at);
    return o.spots.length === o.n - 1;
  }

  // ---- whatever goes along with them
  things(v, day) {
    const t = day - floor(day),
      at = this.note(v, floor(day))?.bones;
    if (!at || t < EVENING[0] || t > EVENING[1] + 0.01) return [];
    const n = floor(((t - EVENING[0]) * this.secs) / 14);
    return [{ id: 'bones ' + v.h.id, sig: String(n), make: () => {
      const b = new Mason(0.5);
      bones(b, n);
      return { at: { x: at[0], y: v.ground(...at), z: at[1], yaw: 0 }, b, reach: 1 };
    } }]; // prettier-ignore
  }
  // Where somebody has taken an animal at that hour, for the yards (js/keeping.js).
  led(v, o, day) {
    const q = this.note(v, floor(day))?.led,
      t = day - floor(day);
    if (!q || q.kind !== o.kind || q.house !== o.house || t < MORNING[0] || t > NOON[1]) return null;
    const { x, z } = q.at(day, this.secs);
    return [x, z];
  }
  oxen() {
    const day = this.g.date();
    return (this.near ?? []).flatMap(
      v =>
      (this.note(v, floor(day))?.team?.(day, this.secs) ?? []).map((q, i) => ({ id: `ox ${v.h.id} ${i}`, kind: 'ox', y: v.ground(q.x, q.z), ...q })), // prettier-ignore
    );
  }
  // Every moment. The crows are the same few, wherever the traveller is.
  update(near, day, eye) {
    this.near = near;
    this.yoked ??= this.g.yard?.teams.push(() => this.oxen());
    const birds = this.g.woods?.birds,
      t = day - floor(day),
      v = near.find(q => this.note(q, floor(day))?.crows),
      c = t > MORNING[0] && t < NOON[1] && v && this.note(v, floor(day)).crows;
    if (!birds) return;
    if (!this.flock) {
      this.home = { x: 0, z: 1e6, r: 12 };
      this.flock = birds.flock({ n: 7, look: 'dark', size: 0.75, home: this.home, high: 9, shy: 9, speed: 8, spread: 0.6 }); // prettier-ignore
      this.flock.spots = n => this.#pecking(n);
      this.flock.wary = () => (this.boy ? [this.boy] : []);
    }
    this.boy = c ? c.live(day, this.secs) : null;
    if (this.crows !== c) {
      this.crows = c || null;
      const [x, z] = c ? c.at(c.o.u, 0) : [0, 1e6];
      Object.assign(this.home, { x, z });
      Object.assign(this.flock, { mood: 'fly', left: 4 });
      for (const b of this.flock.birds)
        Object.assign(b, { x: x + 9 * sin(b.seed * 40), y: (c ? v.ground(x, z) : 0) + 9 + 3 * b.seed, z: z + 9 * cos(b.seed * 40), spot: null, down: false }); // prettier-ignore
    }
    if (!c || !this.boy) return;
    const { flock } = this;
    if (flock.mood === 'fly' && flock.left > 14) flock.left = 8 + 6 * flock.birds[0].seed; // they do not stay away for long
    const s = floor(day * this.secs * 0.55),
      d = hypot(this.boy.x - eye.x, this.boy.z - eye.z);
    if (this.boy.act === 'clapper' && s !== this.clap && d < 60 && this.g.sound) {
      this.clap = s;
      cry(this.g.sound, 'clapper', 0.5, 1 / (1 + (d / 14) ** 2), 0);
    }
  }
  // At the end of the strip where the child is not.
  #pecking(n) {
    const { crows: c, boy } = this;
    if (!c || !boy) return [];
    const D = c.f.d - 3,
      ends = [-1, 1].map(e => c.at(c.o.u, e * D * 0.8)),
      far = ends.map(e => hypot(e[0] - boy.x, e[1] - boy.z)),
      e = far[0] > far[1] ? -1 : 1;
    return Array.from({ length: n }, (_, i) => {
      const [x, z] = c.at(c.o.u + c.o.wide * 0.8 * (((i * 0.618) % 1) - 0.5), e * (D * 0.75 + 0.3 * D * (((i * 0.38) % 1) - 0.5))); // prettier-ignore
      return { x, y: this.g.sample ? this.g.sample(x, z) + 0.05 : 0, z };
    });
  }
  hands() {
    return [];
  }
}
