// The people who live by themselves, and what they do with a day. Fishermen row out at first light, try a second place later in the
// morning and come home in the afternoon to mend their nets. Hunters go off into the woods by a different way every morning, and are back
// before dark to chop wood. Nobody has to be watching: where each of them is follows from the hour alone.
// outskirts.js has their houses and boats; here is only who lives in them.
import { People } from 'base/people.js';
import { GEAR } from 'base/crowd.js';
import { bearing } from 'base/world.js';
import { hash, lerp } from 'base/random.js';
import { sample, water } from './map.js';
import { place, rim } from './millpond.js';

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
  WALK = 1.25,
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
      { day, max: 14 },
    );
    this.people.more = (add, now) => {
      for (const e of edge.lone.values()) this.#show(e, add, now);
      this.g.hunts?.show(add, this.world);
      this.g.drives?.show(add, this.world);
    };
    void world;
  }
  // Who lives there: one, and by the water often two. Somebody else moves in some time after one was killed.
  who(e, i, day) {
    if (e.o.kind === 'heal') return i ? null : this.g.healing.body(); // one of the village, who has a life there: healer.js
    if (e.o.kind === 'mill' && OWN.includes(e.o.of)) return null; // their miller is one of theirs: village.js
    // in the hut of whoever is playing there is only the other one
    const own = this.g.life?.lives(e.o.id, i);
    if (own === null) return null;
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
    if (own) Object.assign(p, own);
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
    return this.edge.stage.clip.h(x, z);
  }

  // ------------------------------------------------------------------ a day, as a list of places: { t: when they set off for it, p: where, act, yaw, sit, gear, in: indoors }
  #plan(e, i, date) {
    const key = date + ',' + i;
    if (e.plans?.[i]?.key === key) return e.plans[i].l;
    const { o, to } = e,
      h = q => hash(o.k + i * 31, q + 10 * (date % 97), 1533),
      spot = s => to(s[0], s[1]),
      l = [],
      add = (t, p, more = {}) => l.push({ t, p, ...more });
    if (o.kind === 'heal') l.push(...this.g.healing.plan(e, WALK * this.secs));
    else if (o.kind === 'fish') {
      const q = e.end,
        door = spot(q.door),
        end = to(q.x, q.z + 0.7),
        rack = spot(q.rack),
        net = spot(q.net),
        seat = spot(q.seat),
        T = this.edge.hours(e, date),
        low = o.yaw,
        wood = spot(q.wood),
        go = D(door, end) / WALK / this.secs;
      add(-1, door, { in: true });
      if (!i) {
        add(T[0] - go - 0.004, end, { gear: GEAR.basket });
        add(T[0], end, { boat: true });
        add(T[5], end);
        // the basket in the shallows, on the way up from the boat
        let up = T[5] + 0.002;
        for (const t of this.g.traps.round(e, date)) {
          add(t.off, [t.x, t.z], { act: 'fixing-kneeling' });
          up = t.till;
        }
        add(up, rack, { act: 'hammering', yaw: e.yawTo(rack, q.rackAt), gear: GEAR.basket });
        add(T[5] + 0.05, net, { act: 'fixing-kneeling', yaw: e.yawTo(net, q.netAt) });
      } else {
        add(0.035 + 0.02 * h(1), end, { act: 'idle-foldarms', yaw: low });
        add(0.075, net, { act: 'fixing-kneeling', yaw: e.yawTo(net, q.netAt) });
        add(0.19 + 0.03 * h(2), wood, { act: 'chop-wood', gear: GEAR.tool, yaw: low + Math.PI });
        add(0.27, rack, { act: 'interact', yaw: e.yawTo(rack, q.rackAt), gear: GEAR.basket });
        add(0.33, seat, { act: 'sitting-idle', seat: 'bench', yaw: low });
        add(0.4 + 0.02 * h(3), net, { act: 'fixing-kneeling', yaw: e.yawTo(net, q.netAt) });
        add(T[4] - 0.004, end, { act: 'idle-listening', yaw: low });
        add(T[5] + 0.006, rack, { act: 'idle-talking', yaw: e.yawTo(rack, q.rackAt) + 0.8 });
      }
      add(0.655 + 0.01 * i, i ? to(q.seat[0] + 0.7, q.seat[1]) : seat, {
        act: 'sitting-idle',
        seat: 'bench',
        yaw: low,
      });
      add(0.735 + 0.02 * h(4), door, { in: true });
    } else if (o.kind === 'coal') {
      // One sees to the stack all day and half the night; they saw together, and rake out what has gone cold.
      const q = e.stack,
        door = spot(q.door),
        seat = spot(q.seat),
        saw = to(q.saw[0] + 0.5 * i, q.saw[1] - 2.9 * i),
        rake = to(q.rake[0], q.rake[1]),
        look = (t, n) => {
          const p = spot(q.round[(n + date) % 4]);
          add(t, p, { act: n % 2 ? 'fixing-kneeling' : 'idle-foldarms', yaw: e.yawTo(p, q.stackAt) });
        };
      add(-1, door, { in: true });
      add(0.02 + 0.03 * i + 0.01 * h(1), seat, { act: 'sitting-idle', yaw: e.yawTo(seat, q.fireAt) });
      if (!i) look(0.07, 0);
      else add(0.08, rake, { act: 'shovel-dig', gear: GEAR.tool, yaw: e.yawTo(rake, q.rakeAt) });
      add(0.14 + 0.004 * i, saw, { act: 'hammering', yaw: e.yawTo(saw, q.sawAt) });
      if (!i) look(0.26, 1);
      else add(0.27, seat, { act: 'sitting-idle', yaw: e.yawTo(seat, q.fireAt) });
      add(0.32 + 0.004 * i, saw, { act: 'hammering', yaw: e.yawTo(saw, q.sawAt) });
      if (!i) add(0.43, rake, { act: 'shovel-dig', gear: GEAR.tool, yaw: e.yawTo(rake, q.rakeAt) });
      look(0.5 + 0.03 * i, 2 + i);
      add(0.58 + 0.01 * i, i ? to(q.seat[0], q.seat[1] + 1) : seat, {
        act: 'sitting-idle',
        yaw: e.yawTo(seat, q.fireAt),
      });
      if (i) add(0.7, door, { in: true });
      else {
        look(0.7, 3); // somebody is always up
        look(0.8, 0);
        look(0.9, 1);
      }
    } else if (o.kind === 'mill') {
      const q = e.stack,
        door = spot(q.door),
        sacks = spot(q.sacks),
        pole = spot(q.pole),
        seat = spot(q.seat),
        up = to(0, q.deep + 0.6);
      add(-1, door, { in: true });
      add(0.02 + 0.02 * h(1), pole, { act: 'interact', yaw: e.yawTo(pole, [-1, q.pole[1] + 0.1]) });
      add(0.06, sacks, { act: 'fixing-kneeling', yaw: e.yawTo(sacks, [1.5, q.deep + 2.5]) });
      add(0.09, door, { in: true, gear: GEAR.pack });
      add(0.2 + 0.03 * h(2), sacks, { act: 'idle-foldarms', yaw: e.yawTo(door, up) + 3.1 });
      add(0.27, seat, { act: 'sitting-idle', yaw: e.yawTo(seat, [-6, q.seat[1] + 6]) });
      add(0.33, door, { in: true });
      add(0.45 + 0.03 * h(3), sacks, { act: 'fixing-kneeling', yaw: e.yawTo(sacks, [1.5, q.deep + 2.5]) });
      add(0.52, pole, { act: 'idle-listening', yaw: e.yawTo(pole, [-1, q.pole[1] + 0.1]) });
      add(0.6, door, { in: true });
    } else if (o.kind === 'wheel') {
      // One opens the gate in the morning and shuts it at dusk, and looks at it in between; the other sees to the sacks, and to the eels.
      const q = e.stack,
        door = spot(q.door),
        gate = spot(q.gate),
        sacks = spot(q.sacks),
        seat = spot(q.seat),
        [T0, T1] = this.#gate(e, date),
        lift = e.yawTo(gate, [q.gate[0], q.gate[1] + 4]),
        pile = e.yawTo(sacks, [q.sacks[0], -q.deep]),
        bank = place(o, 9, rim(o, 9)),
        over = place(o, 9, 0),
        look = Math.atan2(bank[0] - over[0], bank[1] - over[1]),
        go = D(door, gate) / WALK / this.secs;
      add(-1, door, { in: true });
      if (!i) {
        add(T0 - go, gate, { act: 'interact', yaw: lift });
        add(T0 + 0.012, door, { in: true });
        add(0.17 + 0.02 * h(1), sacks, { act: 'idle-foldarms', yaw: o.yaw });
        add(0.23, door, { in: true });
        add(0.33 + 0.02 * h(2), gate, { act: 'idle-listening', yaw: lift });
        add(0.37, seat, { act: 'sitting-idle', yaw: o.yaw });
        add(0.43, door, { in: true });
        add(T1 - go, gate, { act: 'interact', yaw: lift });
        add(T1 + 0.012, door, { in: true });
      } else {
        add(0.05 + 0.02 * h(3), sacks, { act: 'fixing-kneeling', yaw: pile });
        add(0.1, door, { in: true, gear: GEAR.pack });
        add(0.15, sacks, { act: 'fixing-kneeling', yaw: pile });
        add(0.21, bank, { act: 'kneel', yaw: look, gear: GEAR.basket });
        add(0.27, door, { in: true, gear: GEAR.basket });
        add(0.38, seat, { act: 'sitting-idle', yaw: o.yaw });
        add(0.42, sacks, { act: 'idle-foldarms', yaw: pile });
        add(0.47, door, { in: true, gear: GEAR.pack });
        add(0.58 + 0.02 * h(4), bank, { act: 'sitting-idle', yaw: look });
        add(0.7, door, { in: true });
      }
    } else {
      const q = e.stack,
        door = spot(q.door),
        yard = to(q.door[0], q.door[1] - 4.5),
        chop = spot(q.chop),
        hide = spot(q.hide),
        seat = spot(q.seat);
      add(-1, door, { in: true });
      let t = 0.012 + 0.02 * h(1);
      add(t, yard, { act: 'idle-subtle', gear: GEAR.spear });
      t += 0.008;
      // first to the snares, every morning, and then home with what was in them
      const line = this.g.traps.round(e, date);
      for (const s of line) add(s.off, [s.x + 0.5, s.z], { act: 'fixing-kneeling', gear: GEAR.spear });
      if (line.length) {
        const s = line.at(-1);
        add((t = s.till), yard, { act: 'idle-subtle', gear: GEAR.pack });
        t += D([s.x, s.z], yard) / WALK / this.secs + 0.004;
      }
      const round = h(2) < 0.12 ? null : this.#round(e, date, yard);
      if (round) {
        let was = yard;
        for (const [n, p] of round.entries()) {
          const k = h(20 + n);
          add(t, p, {
            gear: GEAR.spear,
            act: k < 0.3 ? 'kneel' : k < 0.5 ? 'idle-listening' : undefined,
            yaw: k < 0.5 ? k * 60 : undefined,
          });
          t += D(was, p) / WALK / this.secs + (k < 0.5 ? 0.007 + 0.012 * k : 0);
          was = p;
        }
        add(t, yard, { gear: GEAR.pack });
        t += D(was, yard) / WALK / this.secs;
      } else {
        add(0.05, seat, { act: 'sitting-idle', seat: 'bench', yaw: o.yaw });
        t = 0.3;
      }
      add((t += 0.004), hide, { act: 'hammering', yaw: e.yawTo(hide, q.hideAt), gear: GEAR.tool });
      if (t < 0.5) {
        add(0.5, seat, { act: 'sitting-idle', seat: 'bench', yaw: o.yaw });
        t = 0.53;
      }
      add((t += 0.05), chop, { act: 'chop-wood', gear: GEAR.tool, yaw: e.yawTo(chop, q.chopAt) });
      add(Math.max(0.68, t + 0.04), seat, { act: 'sitting-idle', seat: 'bench', yaw: o.yaw });
      add(0.75 + 0.02 * h(3), door, { in: true });
    }
    (e.plans ??= [])[i] = { key, l };
    return l;
  }
  // When a watermill's gate is lifted, and when it is shut, that day.
  #gate(e, date) {
    return [0.03 + 0.02 * hash(e.o.k, date % 97, 1535), 0.64 + 0.03 * hash(e.o.k, 40 + (date % 97), 1535)];
  }
  // Whether the wheel turns: not at night, and not when there is nobody left to lift the gate.
  grinds(e, day) {
    const date = Math.floor(day),
      [a, b] = this.#gate(e, date);
    return day - date > a + 0.004 && day - date < b + 0.004 && !!this.who(e, 0, day);
  }
  // A way round through the woods that ends where it began, over dry ground that is not too steep.
  #round(e, date, home) {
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
  // Where a list of places puts somebody at that time of day.
  #along(e, l, part) {
    let k = l.length - 1;
    while (k > 0 && l[k].t > part) k--;
    const s = l[k],
      w = l[k - 1] ?? s,
      far = D(w.p, s.p),
      u = far < 0.1 ? 1 : Math.min(1, ((part - s.t) * this.secs * WALK) / far);
    if (s.boat) return { boat: true };
    if (u >= 1)
      return s.in
        ? null
        : {
            x: s.p[0],
            z: s.p[1],
            yaw: s.yaw ?? Math.atan2(w.p[0] - s.p[0], w.p[1] - s.p[1]),
            act: s.act,
            seat: s.seat,
            gear: s.gear === GEAR.basket && !s.holds ? GEAR.none : (s.gear ?? GEAR.none),
          };
    let x = lerp(w.p[0], s.p[0], u),
      z = lerp(w.p[1], s.p[1], u);
    const [a, b] = e.from(x, z),
      q = e.end ?? e.stack,
      W = q.half + 0.7,
      H = q.deep + 0.7;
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
    return { x, z, yaw: Math.atan2(w.p[0] - s.p[0], w.p[1] - s.p[1]), gear: s.gear ?? GEAR.none };
  }
  #show(e, add, day) {
    e.home = false;
    for (let i = 0; i < (this.pair(e) ? 2 : 1); i++) {
      const p = this.who(e, i, day);
      if (!p || p === this.g.hunts?.on?.p || p === this.g.drives?.party?.p) continue;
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
  }
  #struck(p, hurt) {
    p.health -= hurt;
    this.world.wrong('alone', -0.3);
    bearing.of?.wicked(p.health < 0.05 ? 0.2 : 0.05);
    if (p.health > 0.05) return false;
    const day = this.g.date(),
      { st } = this.g;
    p.dead = day;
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
    const gone = this.g.ledger.deeds({ kind: 'killed alone', to: p.seat }, 1)[0];
    if (this.world.s.you.alone < -0.2) return 'Go away. Please.';
    const own = this.g.life?.says(p, n);
    if (own) return own;
    const caught = this.g.traps.says(p, n);
    if (caught) return caught;
    if (gone && n === 0) return 'It stood empty when I came. There was still a cup on the table.';
    const l = SAY[p.job];
    return l[(n + Math.floor(hash(p.id, 7, 1532) * l.length)) % l.length];
  }
}
