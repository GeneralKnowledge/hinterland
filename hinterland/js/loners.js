// The people who live by themselves, and what they do with a day. Fishermen row out at first light, try a second place later in the
// morning and come home in the afternoon to mend their nets. Hunters go off into the woods by a different way every morning, and are back
// before dark to chop wood. Nobody has to be watching: where each of them is follows from the hour alone.
// outskirts.js has their houses and boats; here is only who lives in them.
import { stage, WALK } from 'base/daily.js';
import { says } from 'base/ordinary.js';
import { season } from 'base/season.js';
import { lonely } from './lonereasons.js';
import { deck } from './bridges.js';
import { People } from 'base/people.js';
import { Minds, book } from './minds.js';
import { GateLife } from './gatefolk.js';
import { TOUCH } from 'base/stage.js';
import { AtHome } from 'base/athome.js';
import { GEAR } from 'base/crowd.js';
import { YEAR, bearing } from 'base/world.js';
import { hash, lerp } from 'base/random.js';
import { sample, water } from './map.js';
import { stroll } from 'base/winding.js';
import { plan, within } from './offland.js';
import { on, joins, said, aside, HOST } from './meetings.js';

// [luck, most] for stroll(): the first way with a bend in it that does not lead through more water than the straight one does.
function dryWay(a, b, k) {
  const wet = l => {
    let n = 0;
    for (let u = 0.1; u < 0.95; u += 0.1) {
      const p = stroll(...a, ...b, u, ...l);
      if (water(p.x, p.z) > sample(p.x, p.z) - 0.1) n++;
    }
    return n;
  };
  const most = wet([0, 0]);
  for (let i = 0; i < 4; i++) if (wet([k + i, 4]) <= most) return [k + i, 4];
  return [0, 0];
}
const NAMES = [
  [
    'Ald',
    'Bren',
    'Cor',
    'Dag',
    'Edda',
    'Fenn',
    'Gar',
    'Hild',
    'Isk',
    'Jor',
    'Kett',
    'Lorn',
    'Mard',
    'Nev',
    'Orr',
    'Pell',
    'Rusk',
    'Sig',
    'Tor',
    'Wen',
  ],
  ['a', 'an', 'ek', 'en', 'eth', 'ic', 'ild', 'in', 'is', 'o', 'ow', 'ra', 'ric', 'wen'],
];
const TAG = 922,
  EMPTY = 45,
  OWN = ['-1,1:2', '-1,1:3'],
  JOBS = {
    fish: ['fisher', 'mate'],
    coal: ['burner', 'sawyer'],
    mill: ['miller'],
    wheel: ['waterman', 'helper'],
    hunt: ['hunter'],
  },
  pick = (l, a, b) => l[Math.floor(hash(a, b, 1531) * l.length)],
  D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const SAY = {
  fisher: [
    'They bite before the sun is on the water. After that you are only sitting in a boat.',
    'My father had this boat. Most of it.',
    'It is deeper out there than you think. I ran out of rope once.',
    'You get used to the quiet. Then you go to town and cannot hear yourself.',
    'Mind the third board. And the one after it.',
    'Something took a net last spring, a whole net. I do not fish that end now.',
    'If it is fish you want, come back when I have some.',
    'Rain is good. Fish do not mind it, and nobody comes.',
  ],
  mate: [
    'Out there since before light. I can see the boat from here, so I do not worry.',
    'I mend, and the fish tear. That is the arrangement.',
    'Everything we own smells of it. You stop noticing.',
    'We had a road once. The lake moved, or the road did.',
  ],
  hunter: [
    'You walk like a cart. Everything within a mile knows you are here.',
    'I go a different way every day. They learn, if you do not.',
    'There was one with a white face, up by the old stones. I left it alone.',
    'Nobody comes here. That is what it is for.',
    'Two days without seeing anything, and then three at once. That is how it goes.',
    'Wolves keep to their side, mostly.',
    'If you see smoke, that is me. If you do not, that is me as well.',
    'Take a stick for the fire if you are cold. Not the split ones.',
  ],
  burner: [
    'White smoke is only water. When it goes thin and blue I have about as long as it takes to say so.',
    'Four days and nights, this one. If it breaks through, I have made ash.',
    'You see the stool has one leg. If I fall asleep, I fall off. That is what it is for.',
    'The smith wants it by the cartload and thinks it grows on trees. It does, but not black.',
    'People say we are thieves, out here. Mostly we are tired.',
    'It gets in your skin. My mother could tell which wood I had been burning.',
    'Mind the edge. It looks like earth and it is an oven.',
  ],
  sawyer: [
    'One of us stands up there in the sun. The other one gets the dust. We take turns, he says.',
    'Follow the line, and do not talk. That is the whole trade.',
    'Rods from that corner make hurdles. Cut it to the ground and it comes back straighter.',
    'I sleep when the smoke is white. When it is blue nobody sleeps.',
  ],
  miller: [
    'It is not the wind I wait for. It is people, with their sacks, all on the same day.',
    'I take one measure in sixteen. Everybody thinks it is more. It is one in sixteen.',
    'You put your back to that pole and walk, and the whole house comes round with you.',
    'Do not stand in front of them. They are slower than they look, until they are not.',
    'No wind yesterday. Too much the day before. It has been a mill like that all year.',
    'When the stones run dry you can smell it. Then you run as well.',
  ],
  waterman: [
    'Lift the one gate and it turns. Lift the other and it stops. My whole life is those two boards.',
    'The one with sails waits for wind. I had wind once. I shut the door on it.',
    'I dig the pond out every few years. You would not believe how much of a hill comes down a brook.',
    'They bring it in sacks and take it home in sacks, and in between they think I have eaten it.',
    'In a dry summer I grind for an hour, and then we both wait, the pond and I.',
    'There are eels by the boards. I did not tell you that.',
    'You stop hearing it. You wake up when it stops.',
  ],
  helper: [
    'My arms are flour to here. It does not come off, it only goes to dough.',
    'Do not lean on the rail. It is there to look at.',
    'Something is always leaking. If nothing is leaking, the pond is empty.',
    'I count the sacks out loud, so that they hear me counting.',
    'We shut the gate at dusk. Then you can hear the frogs.',
  ],
};
export class Loners {
  // edge: the Outskirts whose houses they live in; ledger remembers whoever the traveller has killed.
  constructor(g, edge, day) {
    Object.assign(this, { g, edge, secs: day, folk: new Map(), floor: null });
    const def = { name: 'people who keep to themselves', wants: {}, arms: 0, dye: 0, sign: 3 },
      you = { alone: 0 };
    const world = (this.world = {
      tag: TAG,
      s: {
        people: {},
        folks: { alone: { leader: null, regard: {} } },
        parties: [],
        log: [],
        marks: [],
        places: {},
        roads: {},
        you,
        hour: 0,
      },
      set: { folks: { alone: def } },
      at: () => [],
      abroad: () => true,
      kin: () => 'human',
      age: p => -p.born,
      def: () => def,
      leader: () => null,
      fighters: () => [],
      own: () => you.alone,
      you: () => you.alone,
      wrong: (f, by) => {
        you.alone = Math.max(-1, you.alone + by);
      },
      strike: (p, hurt) => (p.of ? this.g.healing.struck(p, hurt) : this.#struck(p, hurt)),
      talk: (o, n) => this.#say(o, n),
    });
    this.people = new People(
      edge.stage,
      edge.homes,
      { up: (x, z) => this.floor ?? this.#under(x, z), clear: () => true },
      { day, max: TOUCH ? 24 : 36 },
    );
    this.minds = new Minds(this.people, this.world, p => (p.of ? null : book(p)), () => g.roads.trade?.lives); // prettier-ignore
    this.gatefolk = new GateLife(g, edge, this.people, day); // those before the gates of a city are drawn with them, for it is never both at once
    this.home = new AtHome();
    this.people.more = (add, now) => {
      for (const e of edge.lone.values()) this.#show(e, add, now);
      this.gatefolk.show(add, now);
      this.#within(add, now);
      this.g.hunts?.show(add, this.world);
      this.g.evening?.show(add, this.world);
      this.g.drives?.show(add, this.world);
      this.g.sea?.harbour.people(add, this.world, now); // those who live by the tide
    };
    void world;
  }
  // Who lives there: one, and by the water often two. Somebody else moves in some time after one was killed.
  who(e, i, day) {
    if (e.o.kind === 'crag') return null; // stands empty for now
    if (e.o.kind === 'heal') return i ? null : this.g.healing.body(); // one of the village, who has a life there: healer.js
    if (e.o.kind === 'mill' && OWN.includes(e.o.of)) return null; // their miller is one of theirs: village.js
    // in the hut of whoever is playing there is only the other one
    const own = this.g.life?.lives(e.o.id, i);
    if (own === null) return null;
    // or whoever has it from somebody who was played and has left it: { name, born, left: the day }, without a name nobody yet
    const heir = !own && this.g.st.book.huts?.[`${e.o.id}/${i}`];
    if (heir && !heir.name && day - heir.left < EMPTY) return null;
    const dead = this.g.ledger.deeds({ kind: 'killed alone', to: e.o.id + '/' + i }, 9),
      last = dead[0];
    if (last && day - last.day < EMPTY) return null;
    const n = dead.length,
      id = (e.o.k % 9973) * 20 + (n % 10) * 2 + i;
    let p = this.world.s.people[id];
    if (!p)
      p = this.world.s.people[id] = {
        id,
        name: pick(NAMES[0], id, 1) + pick(NAMES[1], id, 2),
        folk: 'alone',
        job: JOBS[e.o.kind][i],
        home: null,
        health: 1,
        bold: 0.7 * hash(id, 3, 1532),
        born: -24 - 42 * hash(id, 4, 1532),
        grudge: {},
        parents: [],
        dye: pick([0, 6, 9, 10, 11, 12, 2, 14], id, 5),
        seat: e.o.id + '/' + i,
      };
    p.spot ??= [Math.round(e.o.x), Math.round(e.o.z)];
    if (own) Object.assign(p, own);
    else if (heir?.name && !n) Object.assign(p, { name: heir.name, born: heir.born - day / YEAR });
    return p;
  }
  pair(e) {
    return (
      e.o.kind === 'coal' ||
      e.o.kind === 'wheel' ||
      !!this.g.life?.lives(e.o.id, 1) ||
      (e.o.kind === 'fish' && hash(e.o.k, 6, 1532) < 0.6)
    );
  }
  // What is underfoot: the boards of a landing stage, or of the step before the door.
  #under(x, z) {
    for (const e of this.edge.lone.values()) {
      const { o } = e;
      if (o.kind !== 'fish' || Math.abs(o.x - x) > 32 || Math.abs(o.z - z) > 32) continue;
      const [u, v] = e.from(x, z),
        q = e.end;
      if (Math.abs(u - q.x) < 0.75 && v > q.z - 0.3 && v < q.top + 1.4)
        return o.y + q.y - Math.max(0, v - q.top) * 0.27;
      if (Math.abs(u) < q.half + 0.1 && v > q.deck[0] && v < q.deck[1]) return o.y + 0.32;
    }
    return deck(x, z, this.edge.stage.clip.h(x, z));
  }

  // ------------------------------------------------------------------ a day, as a list of places: { t: when they set off for it, p: where, act, yaw, sit, gear, in: indoors }
  #plan(e, i, date) {
    const key = date + ',' + i;
    if (e.plans?.[i]?.key === key) return e.plans[i].l;
    let l = e.o.kind === 'heal' ? this.g.healing.plan(e, WALK * this.secs) : plan(this, e, i, date);
    if (i === HOST[e.o.kind]) {
      // somebody may come by that day
      const m = on(e.o, date),
        o = m && !this.#gone(m.who) && joins(e, m, l, WALK * this.secs);
      e.met = o ? { ...m, ...o } : null;
      if (o) l = o.l;
    }
    (e.plans ??= [])[i] = { key, l };
    return l;
  }
  #gone(id) {
    return !!this.g.ledger.deeds({ kind: 'killed alone', to: 'guest/' + id }, 1)[0];
  }
  // Whoever comes to that house on that day, and when: meetings.js. Null if nobody does.
  meeting(e, date) {
    const i = HOST[e.o.kind];
    if (i === undefined || !this.who(e, i, date + 0.5)) return null;
    this.#plan(e, i, date);
    return e.met;
  }
  stands(e, m, part) {
    return this.#along(e, m.guest, part);
  }
  caller(m) {
    const { people } = this.world.s,
      { who: id } = m;
    return (people[id] ??= {
      id,
      name: pick(NAMES[0], id, 1) + pick(NAMES[1], id, 2),
      folk: 'alone',
      job: m.s[1],
      home: null,
      health: 1,
      bold: 0.2,
      born: -34 - 36 * hash(id, 4, 1532),
      grudge: {},
      parents: [],
      dye: pick([0, 6, 9, 10, 11, 12, 2, 14], id, 5),
      hood: +(hash(id, 6, 1532) < 0.5),
      seat: 'guest/' + id,
    });
  }
  // The two of a meeting that is going on beside the traveller, and which of them p is.
  #talking(p) {
    const day = this.g.date(),
      date = Math.floor(day),
      part = day - date;
    for (const e of this.edge.lone.values()) {
      const m = this.meeting(e, date);
      if (!m || part < m.from || part > m.till) continue;
      const v = this.caller(m),
        h = this.who(e, HOST[e.o.kind], day);
      if (v.dead || !h || (p && p !== v && (p !== h || part < m.at[0] || part > m.at[1]))) continue;
      if (p || D([this.g.st.x, this.g.st.z], m.p) < 13) return { m, v, h, part };
    }
    return null;
  }
  // When a watermill's gate is lifted, and when it is shut, that day.
  gate(e, date) {
    return [0.03 + 0.02 * hash(e.o.k, date % 97, 1535), 0.64 + 0.03 * hash(e.o.k, 40 + (date % 97), 1535)];
  }
  // Whether the wheel turns: not at night, and not when there is nobody left to lift the gate.
  grinds(e, day) {
    const date = Math.floor(day),
      [a, b] = this.gate(e, date);
    return day - date > a + 0.004 && day - date < b + 0.004 && !!this.who(e, 0, day);
  }
  // A way round through the woods that ends where it began, over dry ground that is not too steep.
  round(e, date, home) {
    for (let k = 0; k < 14; k++) {
      const a = hash(e.o.k, (date % 991) + k * 7, 1534) * 6.283,
        R = (62 + 45 * hash(date % 991, e.o.k + k, 1534)) * (k > 7 ? 0.55 : 1),
        n = 13,
        cx = home[0] + Math.cos(a) * R,
        cz = home[1] + Math.sin(a) * R,
        l = [];
      for (let i = 1; i < n; i++) {
        const b = a + Math.PI + (((k % 2 ? 1 : -1) * i) / n) * 6.283,
          r = R * (1 + 0.16 * Math.sin(i * 2.3 + e.o.k));
        l.push([cx + Math.cos(b) * r, cz + Math.sin(b) * r]);
      }
      const all = [home, ...l, home];
      if (
        all.every((p, i) => {
          if (!i) return true;
          const w = all[i - 1];
          let y = sample(...w);
          for (let u = 0.2; u <= 1.001; u += 0.2) {
            const x = lerp(w[0], p[0], u),
              z = lerp(w[1], p[1], u),
              v = sample(x, z);
            if (Math.abs(v - y) > D(w, p) * 0.2 * 0.6 || water(x, z) > v - 0.1) return false;
            y = v;
          }
          // a brook can lie between two of these steps: up to the knee they wade
          for (let u = 0.05; u < 1; u += 0.05) {
            const x = lerp(w[0], p[0], u),
              z = lerp(w[1], p[1], u);
            if (water(x, z) > sample(x, z) + 0.5) return false;
          }
          return true;
        })
      )
        return l;
    }
    return null;
  }
  // Where one of them is now, or null when they are indoors.
  where(e, i, day) {
    const date = Math.floor(day),
      part = day - date;
    return this.#along(e, this.#plan(e, i, date), part);
  }
  // The same for whoever is indoors: { at, secs } for base/athome.js, or null.
  inside(e, i, day) {
    const date = Math.floor(day),
      part = day - date,
      l = this.#plan(e, i, date);
    const { k, s, there, since } = stage(l, part, this.secs);
    if (!s.in || !there) return null;
    return { at: within(l, k, part, part - since / this.secs, this.secs), secs: since };
  }
  // Behind the door that is open.
  #within(add, day) {
    const now = this.g.indoors?.now,
      dt = Math.max(0, (day - (this.saw ?? day)) * this.secs),
      e = now && [...this.edge.lone.values()].find(e => `lone ${e.o.id}` === now.h.id);
    this.saw = day;
    if (!e) return;
    const l = [0, 1].slice(0, this.pair(e) ? 2 : 1).flatMap(i => {
      const p = this.who(e, i, day),
        at = p && this.inside(e, i, day);
      return at ? [{ id: p.id, p, ...at }] : [];
    });
    for (const { id, ...at } of this.home.update(now, dt, l)) add(this.world, l.find(o => o.id === id).p, { ...at, exact: true, gear: GEAR.none, doing: 'home' }); // prettier-ignore
  }
  // Where a list of places puts somebody at that time of day.
  #along(e, l, part) {
    const { k, s, w, u, there } = stage(l, part, this.secs);
    if (s.boat) return { boat: true };
    if (there)
      return s.in
        ? null
        : {
            x: s.p[0],
            z: s.p[1],
            yaw: s.yaw ?? Math.atan2(w.p[0] - s.p[0], w.p[1] - s.p[1]),
            act: s.act ?? s.carry,
            seat: s.seat,
            gear: s.gear === GEAR.basket && !s.holds ? GEAR.none : (s.gear ?? GEAR.none),
          };
    s.luck ??= dryWay(w.p, s.p, e.o.k + k);
    const go = stroll(...w.p, ...s.p, u, ...s.luck);
    let { x, z } = go;
    const [a, b] = e.from(x, z),
      q = e.end ?? e.stack,
      W = q.half + 0.7,
      H = (b > 0 ? (q.back ?? q.deep) : q.deep) + 0.7;
    if (Math.abs(a) < W && Math.abs(b) < H && !(b < 0 && Math.abs(a - q.door[0]) < 0.9))
      [x, z] =
        H - Math.abs(b) < W - Math.abs(a) ? e.to(a, Math.sign(b || 1) * H) : e.to(Math.sign(a || 1) * W, b); // round the house, not through it
    for (const { d } of this.g.grove.around(x, z, 1.4)) {
      const c = Math.hypot(x - d.x, z - d.z),
        r = 1.25;
      if (c < r) {
        x = d.x + ((x - d.x) / (c || 1)) * r;
        z = d.z + ((z - d.z) / (c || 1)) * r;
      }
    }
    return {
      x,
      z,
      yaw: Math.atan2(-go.dx, -go.dz),
      act: s.carry,
      gear: s.gear ?? GEAR.none,
    };
  }
  #show(e, add, day) {
    e.home = false;
    for (let i = 0; i < (this.pair(e) ? 2 : 1); i++) {
      const p = this.who(e, i, day);
      if (!p || p === this.g.hunts?.on?.p || p === this.g.drives?.party?.p || p === this.g.evening?.on?.p)
        continue;
      const o = this.where(e, i, day);
      if (!o || !o.boat) e.home = true;
      if (!o) continue;
      if (o.boat) {
        const b = e.boat;
        if (!b) continue;
        const c = Math.cos(b.yaw),
          s = Math.sin(b.yaw);
        this.floor = b.y - 0.05;
        this.people.fray.delete(TAG * 1e5 + p.id);
        add(this.world, p, {
          x: b.x + 0.25 * s,
          z: b.z + 0.25 * c,
          yaw: b.yaw + Math.PI,
          act: 'sitting-idle',
          seat: { x: b.x + 0.25 * s, y: b.y + 0.405, z: b.z + 0.25 * c, lip: 0.12, floor: b.y + 0.02 }, // on the middle thwart
          rides: true,
          gear: GEAR.none,
          doing: 'fishing',
        });
        this.floor = null;
      } else add(this.world, p, { ...o, doing: p.job });
    }
    const date = Math.floor(day),
      m = this.meeting(e, date);
    if (m && day - date > m.from && day - date < m.till) {
      const p = this.caller(m);
      if (!p.dead) add(this.world, p, { ...this.stands(e, m, day - date), doing: 'caller' });
    }
    const v = e.o.kind === 'heal' && this.g.healing.guests(day % 1);
    if (v) add(this.world, v.p, { ...this.#along(e, v.l, day % 1), doing: 'guest' });
  }
  // Whether the boat goes out that day: not when the one who rows it is dead.
  rows(e, day) {
    return !!this.who(e, 0, day);
  }
  update(dt, day, st, playing) {
    this.world.s.hour = day * 24;
    this.people.update(dt, day, st, playing);
    if (playing) (this.minds.shy(dt), this.gatefolk.minds.shy(dt));
    if (!playing || this.g.watch?.on || (this.wait = (this.wait ?? 0) - dt) > 0) return;
    this.wait = 0.4;
    const o = this.#talking(),
      s = o && said(o.m, o.part, o.h.name, o.v.name),
      key = s && `${o.v.id} ${o.m.day} ${s.n}`;
    if (!s || key === this.heard) return;
    this.heard = key;
    this.g.hint(`${o[s.by].name}: “${s.text}”`, 6);
  }
  // Somebody of here has died of something, and nobody did it (surgeons.js).
  dies(seat, how) {
    const p = Object.values(this.world.s.people).findLast(p => p.seat === seat && !p.dead);
    if (!p?.spot) return;
    p.dead = this.g.date();
    this.g.ledger.note('killed alone', Math.floor(p.dead), ...p.spot, { to: seat, name: p.name, how, w: 2 });
  }
  #struck(p, hurt) {
    p.health -= hurt;
    this.world.wrong('alone', -0.3);
    bearing.of?.wicked(p.health < 0.05 ? 0.2 : 0.05);
    this.minds.struck(p, hurt, p.health <= 0.05, 'home');
    if (p.health > 0.05) return false;
    const day = this.g.date(),
      { st } = this.g;
    p.dead = day;
    if (p.sea) return (this.g.sea.harbour.port?.slain(p.seat), true);
    this.g.ledger.note('killed alone', Math.floor(day), st.x, st.z, {
      by: 'you',
      to: p.seat,
      name: p.name,
      w: 3,
    });
    return true;
  }
  #say({ p }, n) {
    if (p.of) return this.g.village.line(p.of, n);
    const guest = this.g.evening?.says(p, n);
    if (guest) return guest;
    if (p.sea)
      return (
        this.minds.says(p, n) ??
        (this.world.s.you.alone < -0.2 ? 'Go away. Please.' : this.g.sea.harbour.says(p, n))
      );
    const o = this.#talking(p);
    return this.minds.talk(
      p,
      n,
      () => (o ? aside(o.m, p === o.v, n, o.h.name, o.v.name) : this.g.life?.says(p, n)),
      () => this.#own(p, n),
    );
  }
  // What they are about just now and why (lonereasons.js), or null: behind their door, or not at home here.
  why(p) {
    const [, id, i] = /^(.*)\/([01])$/.exec(p.seat ?? '') ?? [],
      e = id && id !== 'guest' && [...this.edge.lone.values()].find(e => String(e.o.id) === id),
      day = this.g.date(),
      date = Math.floor(day);
    if (!e || this.who(e, +i, day) !== p) return null;
    const { s } = stage(this.#plan(e, +i, date), day - date, this.secs),
      mate = this.pair(e) && this.who(e, 1 - i, day);
    return lonely(s, { kind: e.o.kind, i: +i, of: mate?.name, cold: season(day).cold > 0.5 });
  }
  #own(p, n) {
    if (this.world.s.you.alone < -0.2) return 'Go away. Please.';
    const gone = this.g.ledger.deeds({ kind: 'killed alone', to: p.seat }, 1)[0];
    const caught = this.g.traps.says(p, n);
    if (caught) return caught;
    const lost = this.g.roads.trade?.lives.lost('alone:' + p.seat).find(l => /cogs|millstone/.test(l.how));
    if (lost && n < 2) return n ? 'Tie your sleeves. I say it to everybody who carries a sack in here. Nobody said it to me.' : `It took the ${lost.what === 'arm' ? 'hand' : 'foot'} and went on turning. We had flour that evening. Nobody would eat it.`; // prettier-ignore
    if (gone && n === 0 && hash(p.id, 8, 1532) < 0.5)
      return 'It stood empty when I came. There was still a cup on the table.';
    const why = n ? null : says(this.why(p));
    if (why) return why;
    const l = SAY[p.job];
    return l[(n + Math.floor(hash(p.id, 7, 1532) * l.length)) % l.length];
  }
}
