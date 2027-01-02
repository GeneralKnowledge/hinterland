// What the people of a homestead do with a day, and where that is. The whole place is worked out at once, one thing after another in the order in
// which it would happen, because their work hangs together: corn has to be cut before it can be bound, threshed before it can be ground, and wood is
// at the oven before the dough is. Whoever wants the well while somebody is at it waits beside them and talks. All of it follows from who they are,
// the season, what stands in their gardens and what is in store, so nobody has to be watched, and whoever comes by at the same hour finds the same.
// They eat together: something before the work, about sunrise; bread, cheese and ale before noon, which is carried out to whoever is in the fields; and
// pottage from the pot when the work is done, at their own table or, on a fine evening, on the benches round the fire (after
// historylearning.com/medieval-england/food-drink-in-medieval-england). Somebody of the house stays by the hearth for it.
//   what somebody does: { t: when they set off, l: the way there, act: there, carry: in their hands on the way, yaw, seat, in: indoors, way: to market,
//                         room: indoors, what they are at: 'cook', 'table', 'hearth' or nothing, beast, hens: what is asked of the animals (stock.js) }
// Where things are and how one gets there is spots.js.
import { GEAR } from 'base/crowd.js';
import { hash, lerp } from 'base/random.js';
import { stage, WALK } from 'base/daily.js';
import { task, stacks } from 'base/fieldwork.js';
import { place as within, BLUNT } from 'base/strips.js';
import { BEDS, turn } from '../steading.js';
import { spots, way, facing } from './spots.js';
import { season } from './life.js';
import * as stock from './stock.js';
import { morning, chore, washes } from './chores.js';
import { sees } from './sees.js';

const BREAKFAST = 0.062,
  NOON = 0.295,
  DUSK = 0.64,
  D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  long = l => l.reduce((v, q, i) => v + (i ? D(q, l[i - 1]) : 0), 0),
  { max, min, floor, sin, cos } = Math;
export function along(l, m) {
  for (let i = 1; i < l.length; i++) {
    const d = D(l[i], l[i - 1]);
    if (m <= d && d > 0) {
      const u = m / d;
      return { x: lerp(l[i - 1][0], l[i][0], u), z: lerp(l[i - 1][1], l[i][1], u), yaw: Math.atan2(l[i - 1][0] - l[i][0], l[i - 1][1] - l[i][1]) }; // prettier-ignore
    }
    m -= d;
  }
  return { x: l.at(-1)[0], z: l.at(-1)[1], yaw: 0, there: true };
}

// The two oxen, m along the way of whoever ploughs behind them; at the end of it they stand.
const ox = (l, m) => {
  const e = along(l, min(m, long(l) - 0.01));
  return [-0.51, 0.51].map(w => ({ x: e.x + w * cos(e.yaw), z: e.z - w * sin(e.yaw), yaw: e.yaw }));
};
// Everybody's day in one place. A day of each of them is a function* that stops after everything it does, so that whoever is earliest goes next.
class Place {
  constructor(days, o, date) {
    Object.assign(this, { days, o, date, at: spots(o), secs: days.secs, farms: days.farms });
    this.rings = new Map(); // how many sit before the gate of each field at noon
    this.sitting = Array(12).fill(0); // from when on each seat on the green is free
    this.busy = {}; // until when somebody is at the well, the oven, ...
    this.crew = {}; // how many have come to each field
    this.rows = {}; // how far each strip has been worked
    const { farms } = this,
      { homes } = farms.s.at[o.id],
      grain = farms.trade?.()?.s.nodes[o.id]?.stock?.food ?? 1;
    this.f = season(date);
    this.winter = this.f > 0.75 || this.f < 0.02;
    this.straw = grain > 0 ? stacks(date) : 0; // unthreshed corn, as far as there is any
    this.thrown = 0; // threshed and lying on the floor
    this.grain = 0; // in sacks beside it
    this.all = new Map();
    const who = homes.flatMap(h => {
      const p = o.plots[h.i],
        folk = h.folk.filter(q => q.id !== h.mine?.who), // whoever plays has a day of their own
        grown = folk.filter(q => farms.age(q) >= 12 && farms.age(q) <= 62);
      return folk
        .filter(q => farms.age(q) >= 3)
        .map(q => ({
          who: q,
          h,
          p,
          home: this.at.plots[h.i],
          age: farms.age(q),
          k: grown.indexOf(q),
          grown: grown.length,
        }));
    });
    const l = who.map(P => {
      const s = {
        ...P,
        t: 0,
        l: [{ t: -1, l: [P.home.door.slice(0, 2)], in: true, long: 0, speed: WALK }],
        r: q => hash(P.who.id, q + 40 * (date % 97), 1651),
      };
      s.at = s.home.door.slice(0, 2);
      this.all.set(P.who.id, s);
      return s;
    });
    // by the hearth, on a day when they are there, is whoever is too old for the fields, or else one of the grown
    this.cook = new Map();
    this.milker = new Map();
    this.afield = new Map(); // which field each house is in today
    for (const h of homes) {
      const all = l.filter(s => s.h === h),
        grown = all.filter(s => s.k >= 0);
      const stay = grown.filter(s => !this.#sells(s)),
        free = stay.filter(s => !washes(o, date, this.winter) || s.k !== min(1, grown.length - 1)); // somebody has the washing
      this.cook.set(h, all.find(s => s.age > 62 && s.age < 76) ?? free[1] ?? free[0] ?? stay[0]);
      this.milker.set(h, stay.at(-1));
    }
    // a fine evening on the green, for as many houses as there is room for on the benches
    this.out = new Set();
    let room = this.f > 0.12 && this.f < 0.62 && hash(o.k, date, 1653) < 0.7 ? 12 : 0;
    for (let i = 0; i < homes.length; i++) {
      const h = homes[(date + i) % homes.length],
        n = l.filter(s => s.h === h).length;
      if (h.built < 1 || n > room) continue;
      room -= n;
      this.out.add(h);
    }
    for (const s of l) s.go = this.#day(s);
    let left = l;
    for (let n = 0; left.length && n < 6000; n++) {
      const s = left.reduce((a, b) => (b.t < a.t ? b : a));
      if (s.go.next().done) left = left.filter(q => q !== s);
    }
  }
  // Goes somewhere and does something there for so long. use: the name of something only one at a time can be at. still: they stay on their bench.
  // Why somebody does what they do next (base/ordinary.js), until something else is said: every stretch of it has it with it.
  for(s, task, why, more) {
    s.for = { task, why, ...more };
  }
  to(s, p, stay = 0, { use, by, fast, still, ...more } = {}) {
    more = { ...s.for, ...more };
    if (s.bench !== undefined && !still) {
      this.sitting[s.bench] = s.t;
      s.bench = undefined;
    }
    const go = (q, o) => {
      const l = o.l ?? way(this.o, s.at, q),
        e = { t: s.t, l, long: long(l), speed: o.speed ?? WALK * (fast ? 1.9 : 1), ...o };
      delete e.l0;
      e.l = l;
      s.l.push(e);
      s.t += e.long / e.speed / this.secs;
      s.at = l.at(-1).slice(0, 2);
    };
    const yaw = more.yaw ?? p[2];
    if (use && this.busy[use] > s.t + long(way(this.o, s.at, p)) / WALK / this.secs + 0.0005) {
      // beside whoever is there, a little back, and in the way of nobody
      const n = (this.busy[use + '#'] = (this.busy[use + '#'] ?? 0) + 1),
        a = (yaw ?? 0) + (n % 2 ? 1.1 : -1.1),
        q = [p[0] + sin(a) * 1.7, p[1] + cos(a) * 1.7];
      go(q, { act: n % 2 ? 'idle-talking' : 'idle-listening', carry: more.carry, yaw: facing(q, p) });
      s.t = max(s.t, this.busy[use]);
      this.busy[use + '#']--;
      // of a way that was given only the last steps are left, from where they waited
      if (more.l) {
        const n = more.l.findLastIndex(q => D(q, p) > 4);
        more.l = [s.at, ...more.l.slice(max(1, n + 1))];
      }
    }
    go(p, { ...more, yaw });
    if (use) this.busy[use] = s.t + stay;
    s.t += stay;
  }
  // Whether anybody of a house is about today who could open the door.
  lively(h) {
    return [...this.all.values()].some(s => s.h === h && s.k >= 0 && !this.#sells(s));
  }
  // ---- things that several of them do
  *water(s) {
    this.for(s, 'waters', 'empty');
    const { well } = this.at;
    this.to(s, well, 0.011, { act: 'draw', carry: 'yoke', use: 'well' });
    yield;
    this.to(s, s.home.wash, 0.005, { act: 'pick-up', carry: 'yoke' });
    yield;
  }
  *logs(s, to = s.home.wash) {
    this.for(s, 'wood', 'fire');
    if (this.busy.wood > s.t + 0.03) {
      // somebody has been splitting for a good while, and there is enough for two
      const [x, z, a] = this.at.wood;
      this.to(s, [x + sin(a + 1.3) * 1.5, z + cos(a + 1.3) * 1.5, a - 1.8], 0.004, { act: 'pick-up' });
    } else this.to(s, this.at.wood, 0.028 + 0.02 * s.r(401), { act: 'split', use: 'wood' });
    yield;
    this.to(s, to, 0.004, { act: 'pick-up', carry: 'armful' });
    yield;
  }
  *feed(s) {
    this.for(s, 'feeds', 'hungry');
    this.to(s, s.home.pen, 0.013, { act: 'scatter', carry: 'basket' });
    yield;
  }
  *sticks(s) {
    this.for(s, 'wood', 'fire');
    // to the edge of the wood, where nobody has a house, a field or a wall
    const { sticks } = this.at,
      w = sticks[floor(s.r(410) * sticks.length)],
      a = w && facing([this.o.x, this.o.z], w);
    if (!w) return yield* this.logs(s);
    for (let i = 0; i < 3; i++) {
      const b = s.r(420 + i) * 6.283;
      this.to(s, [w[0] + 3 * sin(b), w[1] + 3 * cos(b)], 0.006, {
        act: 'pick-up',
        carry: i ? 'armful' : undefined,
        yaw: b,
      });
      yield;
    }
    this.to(s, w, 0.006, { act: 'bundle', carry: 'armful', yaw: a });
    yield;
    this.to(s, s.home.wash, 0.004, { act: 'pick-up', carry: 'faggot' });
    yield;
  }
  // The oven is lit with somebody's own wood, and an hour later their loaves go in: four houses take turns.
  *bread(s) {
    this.for(s, 'bakes', 'turn');
    const { oven } = this.at;
    this.to(s, this.at.wood, 0.004, { act: 'pick-up', use: 'wood' });
    yield;
    this.to(s, oven, 0.014, { act: 'pick-up', carry: 'armful', use: 'oven' });
    yield;
    this.to(s, s.home.quern, 0.02, { act: 'grind', task: 'grinds', why: 'flour' });
    yield;
    this.to(s, s.home.door, 0.012, { in: true });
    yield;
    this.to(s, oven, 0.045, { act: 'bake', carry: 'tray', use: 'oven' });
    yield;
    this.to(s, s.home.door, 0.006, { carry: 'tray', in: true });
    yield;
  }
  // What is on the floor is beaten, thrown up in the wind, filled in sacks, carried home and ground, whichever of these is next.
  *corn(s) {
    const { floor, middle, rick } = this.at,
      about = (k, r) => {
        const a = floor[2] + k * 2.09,
          p = [middle[0] + sin(a) * r, middle[1] + cos(a) * r];
        return [...p, facing(p, middle)];
      };
    this.for(s, 'threshes', 'corn');
    if (this.grain > 0) {
      this.grain--;
      this.to(s, about(2, 2.3), 0.005, { act: 'pick-up' });
      yield;
      this.to(s, s.home.wash, 0.004, { act: 'pick-up', carry: 'sack' });
      yield;
      this.to(s, s.home.quern, 0.04, { act: 'grind', task: 'grinds', why: 'flour' });
      yield;
    } else if (this.thrown >= 3) {
      this.thrown -= 3;
      this.to(s, about(2, 1.9), 0.026, { act: 'winnow', use: 'fan' });
      this.grain++;
      yield;
    } else {
      const k = (this.beat = (this.beat ?? 0) + 1) % 2;
      const { barn } = stock.own(this, s);
      if (k && (rick || barn)) {
        this.to(s, barn ?? rick, 0.006, { act: 'pitch', use: barn ? undefined : 'rick' });
        yield;
        this.to(s, about(k, 1.8), 0.003, { act: 'pick-up', carry: 'sheaf' });
        yield;
      }
      this.to(s, about(k, 1.45), 0.04, { act: 'thresh', use: 'flail' + k });
      this.thrown++;
      yield;
    }
  }
  *garden(s) {
    this.for(s, 'garden', 'beds');
    const { h, p } = s,
      beds = h.beds.slice(0, h.few ?? (this.o.estate ? 3 : 9)),
      k = floor(s.r(430 + s.l.length) * beds.length),
      b = beds[k],
      B = BEDS[k],
      e = k % 3 === 2 ? 1 : -1;
    if (!b) return;
    for (let i = 0; i < 2; i++) {
      const q = [...turn(p, B.x + (B.w / 2 + 0.3) * e, B.z - 1 + 2 * i), p.yaw + (e * Math.PI) / 2];
      this.to(s, q, 0.014, { act: !b.c ? 'hoe' : b.g >= 1 ? 'pick-up' : b.g < 0.15 ? 'plants' : i ? 'fixing-kneeling' : 'farm-watering', carry: b.c && b.g >= 1 ? 'basket' : b.c && !i ? 'water' : undefined }); // prettier-ignore
      yield;
    }
    if (b.c && b.g >= 1) {
      this.to(s, s.home.wash, 0.004, { act: 'pick-up', carry: 'basket' });
      yield;
    }
  }
  // Whatever the season wants in the fields. true if there was something.
  *field(s) {
    const { o, date, at } = this,
      { fields } = o,
      n = fields.length && (o.estate ? floor(3 * s.r(440 + (s.l.length >> 3))) : s.h.i) % fields.length,
      F = fields[n],
      job = F && task(o, F, date, hash(o.k + n, date % 97, 1652)); // all of them at the same
    if (!job) return false;
    this.for(
      s,
      'fields',
      job.work === 'plough' || job.work === 'sow' || job.work === 'reap' ? job.work : 'season',
    );
    const mine = stock.own(this, s),
      { shed } = mine,
      barn = at.barn ?? mine.barn;
    if (shed && !s.tools) {
      // what they work with hangs there
      s.tools = true;
      this.to(s, shed, 0.004, { act: 'pick-up' });
      yield;
    }
    // never over its edge, which is not square and has blunt corners
    const place = (u, z) => {
        const a = min(F.w - 0.6, Math.abs(u)) * Math.sign(u),
          far = min(F.d, F.d + F.w - Math.abs(a) - BLUNT) - 0.8,
          q = within(F, a, max(-far, min(far, z)));
        return [o.x + F.x + q[0], o.z + F.z + q[1]];
      },
      key = n + '/' + job.n,
      no = (s.no ??= {})[key] ?? (s.no[key] = this.crew[key] = (this.crew[key] ?? 0) + 1),
      lanes = max(1, floor((job.wide - 0.8) / 1.5)),
      // the oxen have one side of the strip, and those who break the clods behind them the other
      u = job.u + (job.work === 'plough' ? job.wide * (no === 1 ? -0.4 : 0.22 + 0.09 * (no % 3)) : (((no * 2) % lanes) - (lanes - 1) / 2) * 1.5), // prettier-ignore
      row = this.rows[key + '/' + (no % lanes)] ?? 0,
      ahead = F.yaw + Math.PI, // towards the far end, +z of the field
      z = -F.d + 1.2 + (row % (2 * F.d - 2.4)),
      on = by => (this.rows[key + '/' + (no % lanes)] = row + by);
    if (job.work === 'reap' && no % 3) {
      this.to(s, [...place(u, z), ahead], 0.02, { act: 'reap' });
      on(1.7);
      (this.cut ??= {})[n] = [...place(u, z - 1.2), ahead]; // by field: nobody binds in one what lies in another
      this.sheaves = (this.sheaves ?? 0) + 1;
    } else if (job.work === 'reap') {
      // behind the reapers: bound, and set up in the rows where it dries
      const q = this.cut?.[n] ?? [...place(u, z), ahead];
      this.to(s, q, 0.012, { act: 'bind' });
      yield;
      const r = [
        ...place(job.u + (s.r(450 + s.l.length) - 0.5) * (job.wide - 2), (s.r(451 + s.l.length) - 0.5) * F.d),
        ahead,
      ];
      this.to(s, r, 0.006, { act: 'pick-up', carry: 'sheaf' });
    } else if (job.work === 'glean' && job.days < 9 && (barn || at.rick)) {
      // what has dried comes in, sheaf by sheaf
      this.to(s, [...place(u, z), ahead], 0.004, { act: 'pick-up' });
      on(2.6);
      yield;
      this.to(s, barn ?? at.rick, 0.008, {
        act: no % 2 ? 'pitch' : 'pick-up',
        carry: 'sheaf',
        use: barn || no % 2 ? undefined : 'rick',
      });
    } else if (job.work === 'sow' && no < 4) {
      // up one side and down the other, and back to the edge for more seed
      const a = place(u, -F.d + 1),
        b = place(u, F.d - 1),
        c = place(u + 0.7, F.d - 1),
        d = place(u + 0.7, -F.d + 1);
      this.to(s, a, 0.004, { act: 'pick-up', carry: 'sack' });
      yield;
      this.to(s, d, 0.003, { l: [a, b, c, d], carry: 'sow', act: 'sow', speed: 0.8, yaw: ahead });
      on(2);
    } else if (job.work === 'plough' && no === 1 && s.t < 0.5) {
      // begun later, it would last until after supper
      const a = place(u, -F.d + 1),
        l = [a];
      // furrow beside furrow, and at each end a wide turn inside the wall, since two oxen cannot go about on the spot
      for (let i = 0; i < 4; i++) {
        const e = i % 2 ? -1 : 1,
          v = u + i * 0.35;
        for (const [side, out] of [
          [0, -1],
          [-1.3, 0.9],
          [-1.5, 2.4],
          [0, 3.4],
          [1.7, 2.4],
          [1.6, 0.9],
          [0.35, -1],
        ])
          // prettier-ignore
          if (i < 3 || !side) l.push(place(v + side, e * (F.d - 4.2 + (i < 3 || out < 0 ? out : -1))));
      }
      // the oxen are fetched from the pen, and brought back there before the noon meal
      this.to(s, s.home.pen, 0.003, { act: 'straps' });
      this.to(s, a, 0, { team: true });
      this.to(s, l.at(-1), 0.012, {
        l,
        carry: 'plough',
        speed: 0.7,
        act: 'idle-subtle',
        team: true,
        yaw: ahead,
      });
      yield;
      this.to(s, s.home.pen, 0.004, { team: true, act: 'straps' });
    } else if (job.work === 'glean') {
      this.to(s, [...place(u, z), ahead + s.r(460 + s.l.length) - 0.5], 0.012, { act: 'pick-up', carry: s.l.length % 3 ? 'armful' : undefined }); // prettier-ignore
      on(2.2);
    } else {
      // clods broken after the plough, or thistles out of the corn
      const stones = job.work === 'weed' && no % 3 === 0; // picked out of the corn and carried to the edge
      this.to(s, [...place(u, z), ahead], stones ? 0.008 : 0.022, {
        act: stones ? 'pick-up' : 'hoe',
        carry: stones && row ? 'basket' : undefined,
      });
      on(1.5);
    }
    s.out = F;
    this.afield.set(s.h, F);
    yield;
    return true;
  }
  // Indoors, at their own table or before the hearth. room: as in plan.
  home(s, room, stay, carry) {
    this.to(s, s.home.door, stay, { in: true, room, carry });
  }
  *breakfast(s) {
    this.for(s, 'breakfast', 'hungry');
    const until = BREAKFAST + 0.006 * hash(this.o.k + s.h.i, this.date, 1654) + 0.024;
    this.home(s, 'table', 0.01);
    s.t = max(s.t, until);
    yield;
  }
  // Wood for the fire, and then the pot.
  *kitchen(s, until) {
    this.for(s, 'cooks', 'supper');
    if (s.t < until - 0.035) {
      this.to(s, this.at.wood, 0.003, { act: 'pick-up' });
      yield;
    }
    this.home(s, 'cook', 0.004, s.t < until - 0.035 ? 'armful' : undefined);
    s.t = max(s.t, until);
    yield;
  }
  // Bread, cheese and ale in a basket, to the field where the others of the house are: a child does it, where there is one, and otherwise whoever cooked.
  *dinner(s) {
    this.for(s, 'dinner', 'field');
    const F = this.afield.get(s.h),
      { fed } = this;
    if (!F || fed?.has(s.h) || s.t > NOON + 0.03) return;
    (this.fed ??= new Set()).add(s.h);
    const g = this.at.fields[this.o.fields.indexOf(F)];
    s.out = F;
    s.sits = this.#ring(g);
    this.to(s, s.sits, 0.006, { act: 'kneel', carry: 'dinner' });
    yield;
  }
  // A place among those who sit before the gate of a field.
  #ring(g) {
    const n = this.rings.get(g) ?? 0,
      far = floor(n / 5),
      r = 1.3 + 0.75 * far,
      b = n * 1.257 + 0.6 * far + g[2],
      q = [g[0] + r * sin(b), g[1] + r * cos(b)];
    this.rings.set(g, n + 1);
    return [...q, facing(q, g)];
  }
  // When the work is done: indoors, or on the green with the bowl on their knees.
  *supper(s) {
    this.for(s, 'supper', 'hungry');
    s.t = max(s.t, DUSK - 0.014 + 0.006 * hash(this.o.k + s.h.i, this.date, 1655) + 0.004 * s.r(303));
    if (this.out.has(s.h)) {
      const cook = this.cook.get(s.h) === s;
      if (cook) this.home(s, 'cook', 0.004);
      else if (s.r(304) < 0.4) this.home(s, 'hearth', 0.002);
      this.bench(s, s.r(305) < 0.8 ? 'sup' : 'bread', cook ? 'tray' : undefined, 'table');
      s.t = max(s.t + 0.006, min(s.t + 0.022, 0.892)); // whoever comes home late eats up quickly
    } else this.home(s, 'table', 0.032);
    yield;
  }
  // The middle of the day: where they are, on the ground at the edge of the field, or on the green.
  *noon(s) {
    this.for(s, 'lunch', 'hungry');
    s.t = max(s.t, NOON - 0.01 * s.r(500));
    const g = s.out && this.at.fields[this.o.fields.indexOf(s.out)];
    if (g) {
      this.to(s, s.sits ?? this.#ring(g), 0, { act: 'munch' });
    } else if (this.winter) this.home(s, 'table', 0.01);
    else this.bench(s, 'bread', undefined, 'table');
    s.t = max(s.t + 0.014, NOON + 0.03 + 0.008 * s.r(502)); // some come late
    yield;
    // and a rest after it
    this.for(s, 'rests', 'done');
    if (g || s.bench !== undefined)
      this.to(s, [...s.at, s.l.at(-1).yaw], 0, { ...(g ? { act: 'sit-ground-idle' } : { act: s.r(503) < 0.5 ? 'drink' : 'sitting-talking', seat: 'bench', still: true }), l: [s.at, s.at] }); // prettier-ignore
    else this.home(s, 'hearth', 0);
    s.t = max(s.t + 0.005, NOON + 0.055 + 0.01 * s.r(501));
    s.out = null;
    yield;
  }
  // A seat on the green, or, when all are taken, before the hearth. at: what they are at if it comes to that.
  bench(s, act = 'sitting-idle', carry, at = 'hearth') {
    const n = (this.sat = (this.sat ?? 0) + 1),
      l = this.sitting.map((_, i) => (n * 5 + this.o.k + i * 5) % 12),
      i = l.find(i => this.sitting[i] <= s.t);
    if (i === undefined) return this.home(s, at, 0.01);
    this.to(s, this.at.seats[i], 0.01, { act, seat: 'bench', carry });
    this.sitting[i] = 9;
    s.bench = i;
  }
  #sells({ h, who }) {
    return this.farms.sells(h, this.date) && this.days.seller(h) === who && this.o.way.length > 2;
  }
  // ---- whole days
  *#day(s) {
    const { farms, o } = this,
      { h, age } = s;
    const bad = this.days.sick?.(s.who);
    if (bad?.needs && (bad.lame || bad.fever > 0.6 || age < 12)) return yield* this.abed(s);
    if (h.built < 1) yield* this.build(s);
    else if (bad?.needs && s.who.coin !== 0 && this.o.way.length > 2) yield* this.barber(s);
    else if (age < 12) yield* this.child(s);
    else if (this.#sells(s)) yield* this.market(s);
    else if (age > 62) yield* this.old(s);
    else yield* this.grown(s);
    if (h.built >= 1) yield* this.supper(s);
    this.for(s, 'rests', 'done');
    // the evening on the green, for as long as it is warm
    if (s.t < 0.695 && this.f < 0.8) {
      s.t = max(s.t, DUSK + 0.02 + 0.01 * s.r(300));
      this.bench(s, ['sitting-idle', 'sitting-talking', 'whittle', 'sitting-idle'][floor(4 * s.r(301))]);
      yield;
      s.t = max(s.t, 0.72 + 0.03 * s.r(302));
    }
    if (s.t < 0.76) this.home(s, s.t < 0.7 ? 'hearth' : undefined, 0.06);
    this.home(s, undefined, 0);
  }
  *grown(s) {
    const { at, date } = this,
      { k, h } = s,
      bakes = at.oven && (date + h.i) % 4 === 0 && k === min(1, s.grown - 1);
    s.t = 0.012 + 0.025 * s.r(1);
    const lone = s.grown === 1,
      cook = this.cook.get(h) === s,
      milks = this.milker.get(h) === s,
      feeds = lone || k === (this.cook.get(h)?.k === 1 ? 0 : 1);
    const water = k === 0 || lone;
    // whoever milks as well fetches it when they have eaten, and the pot is filled from what is left of yesterday's
    if (water && !milks) yield* this.water(s);
    if (milks) yield* stock.milking(this, s);
    if (cook) yield* this.kitchen(s, BREAKFAST);
    else if (k === 2 && s.t < BREAKFAST - 0.03) yield* this.logs(s);
    yield* this.breakfast(s);
    if (water && milks) yield* this.water(s);
    if (feeds) {
      yield* this.feed(s);
      yield* stock.hens(this, s);
    }
    yield* stock.morning(this, s);
    yield* morning(this, s);
    if (bakes && !s.washed) yield* this.bread(s);
    // the threshing floor and the garden, for whoever the fields do not need: all of them in winter, one in four otherwise
    const near = !this.winter && s.r(2) < (this.o.estate ? 0.12 : 0.28),
      // whether there is a place at the threshing floor before long
      beating = t => (this.busy['flail' + (((this.beat ?? 0) + 1) % 2)] ?? 0) < t + 0.03,
      work = function* () {
        if (yield* sees(this, s)) return;
        if (!this.winter && !near && (yield* this.field(s))) return;
        const v = s.r(10 + s.l.length);
        if (this.straw > 0 && at.floor && beating(s.t) && v < (this.winter ? 0.62 : 0.4))
          return yield* this.corn(s);
        if (!this.winter && v < 0.75) return yield* this.garden(s);
        if (v < 0.8 && s.t < 0.48) return yield* this.sticks(s);
        if (yield* chore(this, s)) return;
        this.to(s, s.home.yard, 0.016, { act: 'sweep', task: 'sweeps', why: 'street' });
        yield;
      }.bind(this);
    while (s.t < (cook ? NOON - 0.07 : NOON - 0.02)) yield* work();
    if (cook && s.t < NOON + 0.03) {
      yield* this.kitchen(s, NOON - 0.045);
      yield* this.dinner(s);
    }
    yield* this.noon(s);
    while (s.t < (milks ? 0.53 : 0.56)) yield* work();
    yield* stock.evening(this, s);
    if (milks) yield* stock.milking(this, s);
    if (s.t > 0.68) return; // late as it is
    if (k === 0) yield* this.water(s);
    else if (k === 1) yield* this.feed(s);
    else if (k > 1 && s.t < 0.6) yield* this.logs(s);
    if (cook) return yield* this.kitchen(s, DUSK - 0.014);
    // whatever they came home with is put away, and the yard is seen to
    while (s.t < DUSK - 0.02) {
      if (yield* chore(this, s)) continue;
      if (s.r(20 + s.l.length) < 0.5)
        this.to(s, s.home.quern, 0.02, { act: 'grind', task: 'grinds', why: 'flour' });
      else this.to(s, s.home.yard, 0.014, { act: 'sweep', task: 'sweeps', why: 'street' });
      yield;
    }
  }
  *old(s) {
    const cook = this.cook.get(s.h) === s;
    s.t = 0.015 + 0.02 * s.r(1);
    if (cook) yield* this.kitchen(s, BREAKFAST);
    yield* this.breakfast(s);
    if (s.r(2) < 0.5) yield* stock.hens(this, s);
    else yield* this.feed(s);
    while (s.t < (cook ? 0.585 : 0.6)) {
      if (cook && s.t > NOON - 0.08 && !s.served) {
        s.served = true;
        yield* this.kitchen(s, NOON - 0.045);
        yield* this.dinner(s);
      }
      const v = s.r(30 + s.l.length);
      if (s.t > NOON - 0.02 && !s.ate) {
        s.ate = true;
        yield* this.noon(s);
      } else if (v < 0.5 && ((yield* stock.idle(this, s)) || (yield* chore(this, s)))) continue;
      else if (v < 0.35) this.to(s, s.home.quern, 0.035, { act: 'grind', task: 'grinds', why: 'flour' });
      else if (v < 0.5) this.to(s, s.home.yard, 0.016, { act: 'sweep', task: 'sweeps', why: 'street' });
      else if (v < 0.65 && !this.winter) yield* this.garden(s);
      else (this.for(s, 'rests', 'old'), this.bench(s, v < 0.85 ? 'whittle' : 'sitting-idle'), (s.t += 0.03)); // prettier-ignore
      yield;
    }
    if (cook) return yield* this.kitchen(s, DUSK - 0.014);
    yield* stock.shut(this, s);
  }
  // Children feed the hens, play about the green, look on where somebody works, pick up sticks, and take the dinner out to the field.
  *child(s) {
    this.for(s, 'plays', 'child');
    const { o, at } = this;
    s.t = 0.03 + 0.03 * s.r(1);
    yield* this.breakfast(s);
    if (s.age > 4) yield* stock.hens(this, s);
    while (s.t < 0.62) {
      const v = s.r(40 + s.l.length),
        a = s.r(41 + s.l.length) * 6.283,
        run = s.r(42 + s.l.length) < 0.6;
      if (!s.ate && s.t > NOON - 0.055) {
        s.ate = true;
        if (s.age > 6 && this.afield.has(s.h) && !this.fed?.has(s.h)) {
          this.home(s, 'hearth', 0.004);
          yield;
          yield* this.dinner(s);
        }
        yield* this.noon(s);
        continue;
      } else if (v < 0.16 && s.age > 5) {
        this.to(s, [at.wood[0] + sin(a), at.wood[1] + 1 + cos(a) * 0.6, a], 0.004, {
          act: 'pick-up',
          fast: run,
        });
        yield;
        this.to(s, s.home.wash, 0.004, { act: 'pick-up', carry: 'armful' });
      } else if (v < 0.3 && at.middle && this.straw) {
        const q = [at.middle[0] + 3.4 * sin(a), at.middle[1] + 3.4 * cos(a)];
        this.to(s, [...q, facing(q, at.middle)], 0.02, { act: 'idle-listening', fast: run });
      } else {
        const d = 3.6 + 4 * s.r(43 + s.l.length),
          q = [o.x + sin(a) * d, o.z + cos(a) * d];
        this.to(s, [...q, a], 0.006 + 0.012 * v, { act: ['idle-subtle', 'kneel', 'pick-up', 'sit-ground-idle'][floor(4 * s.r(44 + s.l.length))], fast: run }); // prettier-ignore
      }
      yield;
    }
  }
  *build(s) {
    this.for(s, 'builds', 'roof');
    const { p } = s;
    s.t = 0.03 + 0.02 * s.r(1);
    for (let i = 0; s.t < 0.62; i++) {
      const side = floor(4 * s.r(50 + i)),
        u = (s.r(80 + i) - 0.5) * 0.8,
        q = [[u * p.w, -p.d / 2 - 0.9], [p.w / 2 + 0.9, u * p.d], [u * p.w, p.d / 2 + 0.9], [-p.w / 2 - 0.9, u * p.d]][side], // prettier-ignore
        w = turn(p, ...q);
      if (i % 3 === 0 && s.age > 11) {
        this.to(s, [...turn(p, -p.w / 2 - 2, -1.6), p.yaw + Math.PI], 0.005, { act: 'pick-up' });
        yield;
      }
      this.to(s, [...w, facing(w, [p.x, p.z])], 0.04 + 0.02 * s.r(110 + i), s.age < 12 ? { act: 'idle-listening' } : { act: i % 3 === 1 ? 'saw' : 'hammering', carry: i % 3 ? undefined : 'armful' }); // prettier-ignore
      yield;
    }
  }
  // They stay where they are, and somebody goes to see how they do.
  *abed(s) {
    this.for(s, 'abed', 'ill');
    s.t = 0.2;
    this.to(s, s.home.door, 0.3, { in: true });
    yield;
  }
  // The way to market, with nothing in one's hands: to somebody who knows about wounds (js/surgeons.js), and home again by the evening.
  *barber(s) {
    this.for(s, 'barber', 'wound');
    const { o } = this,
      end = o.way.at(-1),
      T = long(o.way) / WALK / this.secs;
    s.t = 0.04 + 0.03 * s.r(2);
    this.to(s, end, 0, { l: [...way(o, s.at, o.way[0]), ...o.way.slice(1)], act: 'idle-foldarms', in: true }); // prettier-ignore
    yield;
    s.t = max(s.t + 0.03, min(0.36, 0.68 - T));
    this.to(s, s.home.door, 0.02, { l: [end, ...[...o.way].reverse(), s.home.door], in: true });
    yield;
  }
  *market(s) {
    this.for(s, 'market', 'sells');
    const { o } = this,
      end = o.way.at(-1),
      a = s.r(1) * 6.283,
      stand = [end[0] + 2.5 * cos(a), end[1] + 2.5 * sin(a)],
      T = long(o.way) / WALK / this.secs;
    s.t = 0.03 + 0.02 * s.r(2);
    const go = way(o, s.at, o.way[0]);
    this.to(s, stand, 0, {
      l: [...go, ...o.way.slice(1), stand],
      way: 1,
      act: 'idle-talking',
      carry: 'hamper',
      yaw: s.r(3) * 6.283,
    });
    yield;
    // who has far to go does not stay long, to be home before dark
    s.t = max(s.t + max(0.02, min(0.06, 0.8 - s.t - T)), min(0.44, 0.7 - T));
    this.to(s, [o.x + 1.5, o.z + 7], T > 0.3 ? 0.008 : 0.03, { l: [stand, ...[...o.way].reverse(), [o.x + 1.5, o.z + 7]], way: -1, carry: 'basket', act: 'idle-talking', yaw: s.r(4) * 6.283 }); // prettier-ignore
    yield;
    this.to(s, s.home.door, 0.01, { carry: 'basket', in: true });
    yield;
    if (s.t < 0.6) this.to(s, s.home.yard, 0.02, { act: 'idle-foldarms' });
    yield;
  }
}

export class Days {
  // farms: life.js; secs: how long a day lasts; seed: of the sky (base/climate.js).
  constructor(farms, secs, seed = 0) {
    Object.assign(this, { farms, secs, seed, kept: new Map() });
  }
  clear() {
    this.kept.clear();
  }
  // Who of a house walks to market when it is its day: a grown one, and mostly the same.
  seller(h) {
    const l = h.folk.filter(p => this.farms.age(p) > 15 && this.farms.age(p) < 66 && p.id !== h.mine?.who);
    return l.length > 1 ? l[1] : l[0];
  }
  // A place is worked out again when somebody has come or gone, or a house is finished.
  place(o, date) {
    const { homes } = this.farms.s.at[o.id],
      sig = homes
        .map(h => h.i + (h.built >= 1 ? 'b' : 'n') + h.folk.map(q => q.id) + (h.mine?.who ?? ''))
        .join(),
      old = this.kept.get(o.id);
    if (old && old.date === date && old.sig === sig) return old.all;
    const { all, house } = new Place(this, o, date);
    all.house = house; // see chores.js
    this.kept.set(o.id, { date, sig, all });
    if (this.kept.size > 24) this.kept.delete(this.kept.keys().next().value);
    return all;
  }
  plan(o, h, who, date) {
    return this.place(o, date).get(who.id)?.l ?? [];
  }
  // Where somebody is now, or null when they are indoors.
  where(o, h, who, day) {
    if (this.farms.held?.(o)) return null;
    const date = floor(day),
      part = day - date,
      l = this.plan(o, h, who, date);
    if (!l.length) return null;
    const { k, s, m, there } = stage(l, part, this.secs);
    if (k < 1) return null;
    if (!there) {
      const q = along(s.l, m),
        side = s.way ? 0.9 : 0;
      return { x: q.x + side * cos(q.yaw), z: q.z - side * sin(q.yaw), yaw: q.yaw, act: s.carry, gear: GEAR.none, going: true, task: s.task, why: s.why, of: s.of, it: s.it, market: s.way, team: s.team && ox(s.l, m + 4.1), beast: s.long - m < 40 && s.beast }; // prettier-ignore
    }
    if (s.in) return null;
    const [x, z] = s.l.at(-1);
    return {
      x,
      z,
      yaw: s.yaw ?? 0,
      act: s.act ?? s.carry,
      seat: s.seat,
      gear: GEAR.none,
      market: s.way && 2,
      beast: s.beast,
      hens: s.hens,
      task: s.task,
      why: s.why,
      of: s.of,
      it: s.it,
    };
  }
  // The same for whoever is at home: { act: 'cook', 'table', 'hearth', 'sleep', or 'leave' just before they go out, since: when they came in }, or null.
  inside(o, h, who, day) {
    const date = floor(day),
      part = day - date,
      l = this.plan(o, h, who, date);
    if (!l.length) return null;
    const { k, s, there, since: ago } = stage(l, part, this.secs);
    if (!s.in || !there) return null;
    const next = l[k + 1],
      since = part - ago / this.secs;
    if (next && !next.in && (next.t - part) * this.secs < 4) return { act: 'leave', since };
    return { act: s.room ?? (part > 0.05 && part < 0.7 ? 'hearth' : 'sleep'), since };
  }
}
