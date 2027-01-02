// People who have gone to live in the wild, as someone finds them: round their fire at night, hunting on hands and feet, asleep under branches by day. What
// sort of people they are is not written here. base/bands.js lets it happen, or whoever else hands over a card of the same shape (g.village.wild), and
// everything seen and heard follows from its `ways`: what skins they wear, what they are painted with, whether they dance, stamp or keep still, under
// which moon, whether they call, and whether they have come to run like the animal they keep to.
// Whoever is playing can be taken in. Then they run on all fours as well, bite and leap instead of striking, have a pack that comes when they howl,
// and can use no tool, weapon or door of anybody's until they stand up again.
import { Minds } from './minds.js';
import { GEAR, SKINS, WEAR, WILD, guise, Crowd } from 'base/crowd.js';
import { JAWS, CLAWS, CLAW } from 'base/arms.js';
import { hunt, follow } from 'base/pack.js';
import { gathers, site, BEASTS } from 'base/bands.js';
import { heavens } from 'base/moon.js';
import { dens, siteOf, DRUMS, AT } from 'base/camp.js';
import { style, clad, dressed, attired, parts } from 'base/camps.js';
import { WENT } from 'base/folkways.js';
import { sites as steads } from './steading.js';
import { HABIT, RING, plan, at as during, yardAt, living } from 'base/campday.js';
import { TIERS } from 'base/trade.js';
import { bearing, YEAR } from 'base/world.js';
import { about, hash, lerp } from 'base/random.js';
import { DAY } from './peoples.js';
import { Prowling } from './prowling.js';
import { Reckoning } from './reckoning.js';
import { sample, water, treads } from './map.js';
import { rite, voices, ROUND, CALL, BPM, R } from './gathering.js';

const TAG = 923,
  SEEN = 255,
  SLOT = 0.05, // how long somebody keeps at one thing, in days
  DUSK = 0.655,
  LATE = 0.93, // from when to when they gather
  DYES = [8, 10, 11, 9],
  any = (l, a, b = 0) => l[Math.floor(hash(a, b, 1541) * l.length) % l.length],
  num = i => (typeof i === 'number' ? i : 5e4 + (parseInt(String(i).replace(/\D/g, ''), 10) || 0)),
  part = d => d - Math.floor(d),
  flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// What one may do with somebody who does the same thing every day (base/daymarks.js): what it is called, how it looks, and what it is like with one of them, or with several
const HABITS = {
  counts: ['Cut a notch', 'hammering', 'The knife is held out to you, handle first. You cut one. It is looked at for a long time, and then counted with the others.', 'They let you cut today’s. Then all of it is counted again from the beginning, aloud, by everybody.'],
  talks: ['Say something to it', 'cheer-two-arms', 'You say good day to it. Both of you wait. After a while you are told what it said, and it was not rude.', 'You say something to it. They all listen for the answer, and one of them laughs at it.'],
  walks: ['Walk the ring', 'cheer-two-arms', 'You go once round, one behind the other. Your feet find the place where the ground is worn.', 'You go round with them, one behind another. Nobody can say what happens if one does not.'],
  silent: ['Sit down and say nothing', 'pick-up', 'You say nothing for as long as you can. It is longer than you thought. You get a nod for it.', 'Nobody has said a word. When you get up, you know rather more about them than before.'],
  piles: ['Put a stone on it', 'pick-up', 'You look for a flat one. It is taken off again, turned round, and put back. Now it is right.', 'You put yours on top. Whoever began the first of these is dead, they say, and it is not finished.'],
  digs: ['Dig for a while', 'hammering', 'You ask what is down there. The digging stops for a moment, as if nobody had thought of that, and goes on.', 'You take your turn in the hole. They are looking for something, or getting away from something. They do not agree which.'],
  sweeps: ['Pick up the leaves', 'pick-up', 'You pick up nine leaves. The tenth comes down while you are holding them.', 'You pick up leaves with them until the ground is bare. The wind is not spoken of.'],
  sings: ['Sing along', 'cheer-two-arms', 'It has four lines. After the ninth time you know them, and after the twentieth you will not be rid of them again.', 'They sing it together, and leave a place in it where one voice is missing.'],
  waits: ['Wait with them', 'pick-up', 'You look down the path together. Nobody comes. That was only today, you are told.', 'They look down the path, all of them. Most of them never knew who it is.'],
}; // prettier-ignore

export class Wild {
  constructor(g) {
    Object.assign(this, {
      g,
      met: new Map(),
      pack: [],
      heard: new Map(),
      wait: 0,
      joined: {},
      angry: new Map(),
      days: new Map(),
      trod: new Map(),
      helped: {},
    });
    const you = f => this.of(f)?.own ?? 0,
      world = (this.world = {
        tag: TAG,
        s: {
          people: {},
          folks: {},
          parties: [],
          log: [],
          marks: [],
          places: {},
          roads: {},
          you: {},
          hour: 0,
        },
        set: { folks: {} },
        at: () => [],
        abroad: () => true,
        kin: () => 'human',
        age: p => -p.born,
        def: f => ((this.defs ??= new Map()).get(f) ?? this.defs.set(f, { name: 'people of the wild', wants: {}, arms: 0, dye: 8, sign: 3, unarmed: true, get pack() { return (this.of()?.ways.fours ?? 0) > 0.3; }, of: () => this.of(f) }).get(f)), // prettier-ignore
        leader: () => null,
        fighters: () => [],
        own: you,
        you,
        wrong: () => {},
        strike: (p, hurt) => this.#struck(p, hurt),
        talk: (o, n) => this.#say(o, n),
      });
    void world;
    this.reckoning = new Reckoning(g, this); // what they do to somebody, in front of all of them
    this.prowling = new Prowling(g, this); // the one who goes out alone at night
  }
  get bands() {
    const b = this.g.roads.trade?.bands;
    if (b && b !== this.had) {
      this.had = b;
      // nobody packs up while somebody is looking
      b.held = o => this.g.roads.watching && flat(o, this.g.st) < SEEN + 60;
      this.pack = [];
      const { tales } = this.g.roads.trade;
      if (tales) tales.seenAs = () => this.prowling.seenAs(this.g.st);
    }
    return b;
  }
  // All there are, whoever thought of them.
  cards() {
    // those of Birchholt and Ashcote who leave over what they believe look for a glade as well
    const faith = this.g.village?.L?.faith;
    if (faith && !faith.site)
      faith.site = (from, group) =>
        site({ near: from, from: 300, to: 1500, seed: Math.floor(97 * hash(num(group.id ?? 0), 1, 1553)), glades: this.g.roads.trade.set.glades ?? [], taken: this.bands?.list }); // prettier-ignore
    return [
      ...(this.bands?.list ?? []).map(b => this.#way(b)),
      ...(this.g.village?.wild?.() ?? []),
      ...(this.film ? [this.film] : []),
    ];
  }
  // Those who went to live by the water (b.wet, base/bands.js) come to live as it lets them: which of the ways of base/camps.js that is follows from what
  // they turn to, what drove them out and how near the water is, and once they have one they keep it. shore: where the open water begins, seen from
  // the fire and turned with the camp. The other ways of camps.js still wait: nothing in the land tells yet of an old battlefield or standing stones.
  #way(b) {
    // those who are marked (ways.ate) live behind stakes from then on, whatever they were before, and show what they are (grim)
    if (b.ways.ate && !b.wet && !b.grim) {
      b.style = style({ to: b.ways.sign, why: 'marked' });
      b.grim = true;
    }
    b.gentle = b.ways.gives >= 3 && !b.ways.ate; // those who give things away: flowers on everything (camps.js)
    // what weighs on all of them is what their camp is made of (folkways.js `mind`), unless they have a beast to turn to
    const mind = b.folk?.mind;
    if (mind && !b.wet && !b.grim && !b.gentle && !BEASTS.includes(b.ways.sign) && b.style?.about !== mind.first.about)
      b.style = { ...parts(mind), about: mind.first.about }; // prettier-ignore
    if (!b.wet || b.style !== undefined) return b;
    b.style = style({ to: b.ways.sign, why: 'hunger' }, { water: 0 });
    const [cx, cz] = b.wet,
      d = Math.hypot(cx - b.x, cz - b.z) || 1,
      [ux, uz] = [(cx - b.x) / d, (cz - b.z) / d],
      yaw = this.yaw(b),
      [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    for (let r = 4; r < d; r += 1.5) {
      const [X, Z] = [b.x + ux * r, b.z + uz * r];
      if (water(X, Z) < sample(X, Z) + 0.05) continue;
      const [dx, dz] = [ux * r, uz * r];
      b.shore = { x: +(dx * c - dz * s).toFixed(1), z: +(dx * s + dz * c).toFixed(1), y: +(water(X, Z) - sample(b.x, b.z)).toFixed(2), out: +Math.atan2(ux * c - uz * s, ux * s + uz * c).toFixed(2) }; // prettier-ignore
      break;
    }
    return b;
  }
  of(id) {
    return this.cards().find(b => b.id === id);
  }
  // Seconds since these people's evening began to count, the same for everybody: a film says it itself.
  #secs(b, day) {
    return b.film ? b.film.secs : (day % 64) * DAY;
  }
  gathering(b, day) {
    if (b.film) return true;
    const p = part(day);
    return p > DUSK && p < LATE && gathers(b.ways, this.bands ? this.bands.sky(day) : day);
  }
  // The yaw that looks at the moon, or at where it would be.
  #moon(day) {
    const { moon } = heavens(this.bands ? this.bands.sky(day) : day);
    return Math.atan2(-moon[0], -moon[2]);
  }
  yaw(b) {
    return b.yaw ?? hash(Math.round(b.x), Math.round(b.z), 1543) * 6.283;
  }

  // ---------------------------------------------------------------- where each of them is
  // From the fire and turned with the camp, to a place in the world.
  #out(b, x, z) {
    const yaw = this.yaw(b),
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    return [b.x + x * c + z * s, b.z - x * s + z * c];
  }
  // Where their shelters stand.
  beds(b) {
    return dens(b.men.length, siteOf(b)).map(([x, z]) => this.#out(b, x, z));
  }
  // What the ground is like round a camp, for campday.js: looked at once, for as long as they stay.
  #land(b) {
    if (b.film) return {};
    const k = [b.id, Math.round(b.x), Math.round(b.z)].join();
    if (this.lands?.k !== k) {
      const dry = (x, z) => {
          const [X, Z] = this.#out(b, x, z);
          return sample(X, Z) > water(X, Z) + 0.25;
        },
        land = { dry, high: (x, z) => sample(...this.#out(b, x, z)), water: null };
      for (let r = 26; r < 190 && !land.water; r += 6)
        for (let i = 0; i < 40 && !land.water; i++) {
          const a = i * 0.157;
          if (dry(Math.sin(a) * r, Math.cos(a) * r)) continue;
          let q = r;
          while (q > r - 7 && !dry(Math.sin(a) * q, Math.cos(a) * q)) q -= 0.4;
          land.water = [Math.sin(a) * q, Math.cos(a) * q];
        }
      this.lands = { k, land };
    }
    return this.lands.land;
  }
  #danced(b, day) {
    return gathers(b.ways, (this.bands ? this.bands.sky(day) : day) - 1);
  }
  // Their working day, made once when it is first asked for, so that nobody is somewhere else all of a sudden when one of them is gone.
  plan(b, day) {
    const D = Math.floor(day),
      had = this.days.get(b.id);
    if (had?.day === D && had.x === b.x) return had.P;
    const P = plan(b, D, {
      wake: this.#danced(b, D) ? 0.15 : 0.05,
      gathers: gathers(b.ways, this.bands ? this.bands.sky(D) : D),
      land: this.#land(b),
      drills: !!b.folk && !b.film && !!this.bands?.of(b.id) && !!this.bands.folkways.seen(b).fights,
      habit: b.folk && !b.film && this.bands?.of(b.id) ? this.bands.folkways.seen(b).days : null,
    });
    if (this.days.size > 12) this.days.clear();
    this.days.set(b.id, { day: D, x: b.x, P });
    return P;
  }
  // What one of them is at during one stretch of the evening or the night: [x, z, more], from the fire and turned with it. By day the plan says it.
  #spot(b, i, k, day) {
    const p = part(k * SLOT + SLOT / 2),
      n = b.men.length,
      [a, r] = about(n, siteOf(b))[i];
    if (b.home && !b.film) return null;
    if (this.#light(b, k, day)) {
      const o = during(this.plan(b, day), num(b.men[i].i), part(day));
      return o && [o.x, o.z, o];
    }
    if (p > DUSK - 0.02 && p < 0.82)
      return [Math.sin(a) * 3.1 * r, Math.cos(a) * 3.1 * r, { act: 'sit-ground-idle', sit: 1, yaw: a }];
    // whoever sits up all night does it with their back to the fire (folkways.js ASKS.days)
    if (i < 5 && !b.film && b.folk?.says.days?.is === 'sits' && b.folk.says.days.sure > 0.3)
      return [
        Math.sin(a) * 3.1 * r,
        Math.cos(a) * 3.1 * r,
        { act: 'sit-ground-idle', sit: 1, yaw: a + Math.PI },
      ];
    const l = dens(n, siteOf(b)),
      [x, z, y] = l[i % l.length],
      s = i < l.length ? -0.5 : 0.5;
    return [
      x + Math.cos(y) * s,
      z - Math.sin(y) * s,
      { act: 'sleeping', yaw: y + Math.PI / 2, asleep: true },
    ];
  }
  #light(b, k, day) {
    const p = part(k * SLOT + SLOT / 2);
    return p < DUSK - 0.02 && p > (this.#danced(b, day) ? 0.16 : 0.05);
  }
  // One of those who are kept there against their will (folkways.js): at whatever they are kept for by day, and by night where they are tied up. By day they
  // go to and fro between the two ends of it.
  keptAt(b, i, day) {
    const m = b.folk.kept[i],
      p = part(day),
      yaw = this.yaw(b),
      a = 2.55 + 0.16 * (i % 4),
      by = [Math.sin(a) * 16 + 0.6, Math.cos(a) * 16];
    let o;
    if (p > DUSK + 0.08 || p < 0.03) o = { x: by[0], z: by[1], yaw: 0.3 * i, act: 'sleeping' };
    else {
      const [from, to, act, end] = {
          dig: [[18, -6 - 1.4 * i], [16, -9 - 1.4 * i], 'shovel-dig', 'shovel-dig'],
          'fetch wood and water': [[AT.pile[0], AT.pile[1] + 1.2], [22 + i, 9], 'pick-up', 'pick-up'],
          'work the ground': [[-18, 5 + 1.5 * i], [-22, 5 + 1.5 * i], 'shovel-dig', 'one-hand-dig'],
          'cook, and eat first': [[1.9, 2.2 + 0.7 * i], [AT.pile[0], AT.pile[1] + 1], 'kneel', 'pick-up'],
          'make things for them': [[-9, -9 - i], [-9, -9 - i], 'hammering', 'hammering'],
          'carry the one who decides': [[4, -5], [-5, -4], 'idle-listening', 'idle-listening'],
          'tell them stories': [[0.6 + i, 4.2], [0.6 + i, 4.2], 'greeting', 'greeting'],
          'sit at the high end and be served': [[0, -6.1], [0, -6.1], 'sit-ground-idle', 'sit-ground-idle'],
          'stand guard over them': [[20, 14 + 3 * i], [24, -4 - 3 * i], 'idle-listening', 'idle-listening'],
          'fetch the stones': [[18, -6], [12, -12], 'pick-up', 'pick-up'],
        }[m.does] ?? [[12, -3], [9, -9], 'pick-up', 'pick-up'],
        long = Math.hypot(to[0] - from[0], to[1] - from[1]),
        walk = long / 1.1,
        stay = 25,
        s = (day * DAY + 17 * num(m.i)) % (2 * (walk + stay)),
        [A, B, u, does] = s < stay ? [from, from, 1, act] : s < stay + walk ? [from, to, (s - stay) / walk, null] : s < 2 * stay + walk ? [to, to, 1, end] : [to, from, (s - 2 * stay - walk) / walk, null];
      o = { x: lerp(A[0], B[0], u), z: lerp(A[1], B[1], u), ...(does ? { act: does, yaw: 0.8 * i, ...(does === 'sit-ground-idle' && { sit: 1 }) } : { yaw: Math.atan2(A[0] - B[0], A[1] - B[1]) }) };
    }
    const [x, z] = this.#out(b, o.x, o.z);
    return { ...o, x, z, yaw: o.yaw + yaw };
  } // prettier-ignore
  // One of the young: with the others by day, by the fire but out of the way in the evening, and early in bed.
  child(b, i, day) {
    const p = part(day),
      yaw = this.yaw(b);
    let o;
    if (p < DUSK) o = during(this.plan(b, day), num(b.young[i].i), p);
    else {
      const l = dens(b.men.length, siteOf(b)),
        [x, z, y] = l[(i + 1) % l.length],
        a = 0.55 + i * 0.5,
        A = [Math.sin(a) * 7.6, Math.cos(a) * 7.6],
        k = Math.min(1, Math.max(0, ((p - 0.79 - 0.01 * i) * DAY * 1.2) / Math.hypot(x - A[0], z - A[1])));
      o =
        k >= 1
          ? { x, z, act: 'sleeping', yaw: y + Math.PI / 2 }
          : { x: lerp(A[0], x, k), z: lerp(A[1], z, k), ...(k > 0 ? { yaw: Math.atan2(A[0] - x, A[1] - z) } : { yaw: a, act: this.gathering(b, day) ? 'clapping' : 'sit-ground-idle', sit: 1 }) }; // prettier-ignore
    }
    if (!o) return null;
    const [x, z] = this.#out(b, o.x, o.z);
    return { ...o, x, z, yaw: o.yaw + yaw };
  }
  where(b, i, day, moon) {
    if (b.film?.act) return b.film.act(i, b.film.secs);
    if (b.men[i].out || (!b.film && this.prowling.abroad(b, i))) return null;
    const n = b.men.length,
      id = num(b.men[i].i),
      drummers = this.drummers(b),
      yaw = this.yaw(b),
      gather = this.gathering(b, day),
      off = b.film ? 0 : 0.012 * hash(id, 1, 1546),
      k = Math.floor((day + off) / SLOT),
      t0 = k * SLOT - off,
      at = (k, d) => {
        const p = part(k * SLOT + SLOT / 2);
        if (
          b.film ||
          (gather &&
            p > DUSK - 0.02 &&
            p < LATE + 0.02 &&
            this.gathering(b, Math.max(d, Math.floor(d) + DUSK + 0.01)))
        ) {
          // prettier-ignore
          const s = this.#secs(b, d);
          if (i < drummers) {
            const [x, z] = DRUMS[i];
            return [
              x,
              z,
              { act: 'drumming', yaw: 0, gear: GEAR.drum, beats: (s * (b.film?.bpm ?? BPM)) / 60 },
            ];
          }
          const o = rite(b.ways, i - drummers, n - drummers, s, { moon: moon - yaw, bpm: b.film?.bpm });
          return [o.x, o.z, o];
        }
        return this.#spot(b, i, k, d);
      },
      B = at(k, day);
    if (!B) return null;
    if (!b.film && this.#light(b, k, day)) {
      const [x, z] = this.#out(b, B[0], B[1]),
        o = B[2];
      return { ...o, x, z, yaw: (o.yaw ?? 0) + yaw, tree: Math.hypot(B[0], B[1]) > 19 };
    }
    const A = b.film ? B : (at(k - 1, t0) ?? B),
      far = Math.hypot(B[0] - A[0], B[1] - A[1]),
      v = B[2].fours ? 3.4 : 1.3,
      u = far < 0.6 ? 1 : Math.min(1, ((day - t0) * DAY * v) / far);
    const x = lerp(A[0], B[0], u),
      z = lerp(A[1], B[1], u),
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      going = u < 1,
      { x: _x, z: _z, ...more } = B[2];
    return {
      busy: gather && !!B[2].beats,
      ...(going ? { fours: B[2].fours } : more),
      x: b.x + x * c + z * s,
      z: b.z - x * s + z * c,
      yaw: (going ? Math.atan2(A[0] - B[0], A[1] - B[1]) : (more.yaw ?? 0)) + yaw,
    };
  }
  // ---------------------------------------------------------------- how they look
  #person(b, m) {
    const id = num(m.i),
      { people } = this.world.s;
    let p = people[id];
    if (!p || p.name !== m.n)
      p = people[id] = {
        id,
        name: m.n,
        job: 'wild',
        home: null,
        bold: 0.3 + 0.7 * hash(id, 2, 1547),
        born: -(m.age ?? 19 + 34 * hash(id, 3, 1547)),
        grudge: {},
        parents: [],
        dye: b.ways.dye ?? DYES[id % 4],
      };
    p.folk = b.id;
    p.m = m;
    p.health = Math.max(0, m.hp === undefined ? 1 : m.hp / TIERS[m.tier ?? 1].hp);
    return p;
  }
  // For prowling.js: somebody of a band, and what they look like, wherever they are.
  person(b, m) {
    return this.#person(b, m);
  }
  looks(b, m) {
    const p = this.#person(b, m),
      { able: _, ...d } = this.dress(b.ways, p.id, m.since, this.day, false, m.made),
      worn = d.worn | (m.pelt ? SKINS[m.pelt] : 0) | (m.scar ? WEAR.scar : 0);
    return { ...d, worn, ...this.#clothes(b, p.id, false, worn) };
  }
  // new: somebody who only just came still looks like where they came from.
  dress(ways, id, since = -99, day = 0, first = false, made = undefined) {
    const has = (k, q) => hash(id, q, 1548) < (ways[k] ?? 0),
      raw = day - since > 12 || made !== undefined,
      { wear, ...body } = raw ? guise(id, { sign: ways.sign, skins: ways.skins ?? 0, first }) : { wear: 0 };
    return {
      ...body,
      worn: wear,
      hood: !raw ? 0 : ways.ink && has('paint', 2) ? WILD[ways.ink] : WILD.none,
      able: has('fours', 3), // whether this one goes on all fours
    };
  }
  // What they have on besides skins: what goes with their camp, and over it how they think one should look.
  #clothes(b, id, first, worn) {
    if (b.film) return null;
    const { style: s, folk } = b;
    // a hundred years of keeping order, and of practice: armour that was theirs who went out there first, mended and mended
    if (b.old && !b.wet && folk && folk.admire.order + folk.admire.force > 0.2)
      return attired(clad('fallen', id, { first }), { wear: 'sworn', band: num(b.id) }, id, { first });
    const d = s?.homes !== undefined ? dressed(s, id, { first }) : s || b.gentle ? clad(s || 'flowers', id, { first, grim: b.grim }) : null, // prettier-ignore
      wear = !folk || folk.wear === 'plain' || b.gentle || b.grim || (!d && worn) ? null : folk.wear,
      S =
        (folk?.badge || folk?.known) && !b.gentle && this.bands?.of(b.id)
          ? this.bands.folkways.seen(b)
          : null;
    if (!wear && !S) return d;
    // what they have on beside their skins stays, and the badge goes over it
    return attired(d ?? (worn ? { worn } : clad('stakes', id, { first })), { wear, band: num(b.id), badge: S?.badge, fights: S?.fights, known: S?.known }, id, { first }); // prettier-ignore
  }
  // For the roads: one of a band, wherever they are.
  clothes(band, i) {
    const b = this.bands?.of(band);
    return b && (this.#clothes(b, num(i), false, 0) ?? { ...this.dress(b.ways, num(i)), able: undefined });
  }
  #beats(o) {
    // a dance keeps time: so many beats to one time through it
    if (o.beats === undefined || !o.act || !this.g.stage.moves?.has(o.act)) return o;
    const long = this.g.stage.moves.long(o.act),
      n = Math.max(2, 2 * Math.round((long * BPM) / 120));
    return { ...o, at: ((o.beats % n) / n) * long };
  }
  // Called while the roads are peopled (wayfarers.js): bodies, and the fire they are round.
  show(add, day) {
    const { roads, stage } = this.g,
      { eye } = stage;
    this.day = day;
    this.world.s.hour = day * 24;
    const moon = this.#moon(day);
    for (const b of this.cards()) {
      const far = Math.hypot(b.x - eye.x, b.z - eye.z);
      if (far > SEEN + 270) continue; // whoever hunts or scouts goes that far from the fire
      const gather = this.gathering(b, day),
        big = this.big(b);
      if (far < SEEN + 60 && b.ways.fire !== false && !b.holds && (!b.home || gather))
        roads.fires.push({ x: b.x, y: roads.up(b.x, b.z) + (gather ? 0.5 * big : 0), z: b.z, wide: gather ? 1.4 + 1.3 * big : 1.2, hot: gather ? 1.2 : 0.8 }); // prettier-ignore
      b.men.forEach((m, i) => {
        if (this.pack.some(o => o.m === m)) return;
        const as = this.where(b, i, day, moon),
          o = this.reckoning.where(b, i, day, as) ?? as;
        if (!o || Math.hypot(o.x - eye.x, o.z - eye.z) > 260) return;
        if (o.tree) this.#between(o);
        if (o.watch) this.#watches(b, o);
        const p = this.#person(b, m),
          { able, ...d } = this.dress(b.ways, p.id, m.since, day, i === this.first(b), m.made),
          worn = d.worn | (m.pelt ? SKINS[m.pelt] : 0) | (m.scar ? WEAR.scar : 0);
        add(this.world, p, this.#beats({ gear: GEAR.none, claw: b.claw?.i === m.i, ...d, worn, ...this.#clothes(b, p.id, i === this.first(b), worn), ...b.film?.look?.(i), ...o, fours: !!o.fours && (!!b.film || able) && b.ways.fours > 0.3, doing: 'wild' })); // prettier-ignore
      });
      if (b.home || b.film) continue;
      if (!b.holds)
        (b.folk?.kept ?? []).forEach((m, i) => {
          const o = this.keptAt(b, i, day);
          if (Math.hypot(o.x - eye.x, o.z - eye.z) > 260) return;
          const p = this.#person(b, m);
          p.kept = m;
          add(this.world, p, { gear: GEAR.none, ...attired(clad('stakes', p.id), { ...b.folk, kept: true }, p.id), ...o, doing: 'wild' }); // prettier-ignore
        });
      const other = this.bands?.of(b.id) && this.reckoning.other(b, day);
      if (other) add(this.world, this.#person(b, other.m), { gear: GEAR.none, ...clad('stakes', num(other.m.i)), ...other.o, doing: 'wild' }); // prettier-ignore
      // the young are sent into the wood before anything of that kind
      (b.young ?? []).forEach((m, i) => {
        const o = m.out || this.reckoning.hides(b, day) ? null : this.child(b, i, day);
        if (!o) return;
        const p = this.#person(b, m);
        p.born = -(m.age + (day - m.since) / YEAR);
        const {
          wear: _w,
          build: _b,
          ...d
        } = guise(p.id, { sign: b.ways.sign, skins: 0.4 * (b.ways.skins ?? 0) });
        add(this.world, p, { gear: GEAR.none, ...d, ...o, fours: !!o.fours, doing: 'wild' });
      });
    }
    this.prowling.show(add);
    for (const o of this.pack) {
      const p = this.#person(o.b, o.m),
        { able: _, ...d } = this.dress(o.b.ways, p.id);
      add(this.world, p, { ...d, x: o.x, z: o.z, yaw: o.yaw, fours: true, wind: o.wind, gear: GEAR.none, exact: true, doing: 'pack', net: { pack: true } }); // prettier-ignore
    }
  }
  // Where they go every day the ground shows it: to the water, up to whoever keeps watch, and out to where they set off to hunt.
  #tread(day) {
    const { eye } = this.g.stage;
    for (const [id, o] of this.trod) {
      const b = this.bands.of(id),
        gone = !b || Math.round(b.x) !== o.x;
      if (!gone && flat(b, eye) < 380) continue;
      for (const k of o.ids) treads.lay(k, null, gone ? 0.7 : 0, day);
      this.trod.delete(id);
    }
    for (const b of this.bands.list) {
      if (this.trod.has(b.id) || flat(b, eye) > 320) continue;
      const { water: w } = this.#land(b),
        { post, meet } = this.plan(b, day),
        x = Math.round(b.x),
        ids = [];
      for (const [k, to, share] of [
        ['water', w, 0.85],
        ['watch', post, 0.6],
        ['out', meet, 0.7],
      ]) {
        if (!to) continue;
        const long = Math.hypot(...to),
          l = [],
          n = Math.ceil(long / 6);
        for (let i = 0; i <= n; i++) {
          const q = 12 + ((long - 12) * i) / n,
            off = 1.4 * Math.sin((i / n) * Math.PI) * (hash(x, i, 1554) - 0.5) * 2;
          l.push(this.#out(b, (to[0] / long) * q + (to[1] / long) * off, (to[1] / long) * q - (to[0] / long) * off)); // prettier-ignore
        }
        const id = `wild ${b.id} ${x} ${k}`;
        treads.lay(id, l, share, day);
        ids.push(id);
      }
      // and round the fire, and to where they work
      const ring = (r, from, to) => Array.from({ length: 13 }, (_, i) => this.#out(b, Math.sin(from + ((to - from) * i) / 12) * r, Math.cos(from + ((to - from) * i) / 12) * r)); // prettier-ignore
      for (const [k, l] of [
        ['fire', ring(3.3, 0, 6.283)],
        ['round', ring(4.7, 0, 6.283)],
        ...dens(b.men.length, siteOf(b)).map(([X, Z], i) => ['den ' + i, [0.4, 0.62, 0.84].map(q => this.#out(b, X * q, Z * q))]), // prettier-ignore
        ['yard', ring(13.1, -0.75, 0.5)],
        [
          'work',
          [AT.frames[1], AT.kill, AT.beam, AT.skins, AT.pile].map(q => this.#out(b, q[0], q[1] - 0.9)),
        ],
        [
          'in',
          [
            [0, 13.1],
            [0.4, 8.4],
            [0, 3.3],
          ].map(q => this.#out(b, ...q)),
        ],
      ]) {
        const id = `wild ${b.id} ${x} ${k}`;
        treads.lay(id, l, 0.9, day);
        ids.push(id);
      }
      this.trod.set(b.id, { x, ids });
      return;
    }
  }
  // Round the trees that stand in the way.
  #between(o) {
    for (const { d } of this.g.grove.around(o.x, o.z, 1.2)) {
      const c = Math.hypot(o.x - d.x, o.z - d.z) || 1;
      if (c < 0.9) {
        o.x = d.x + ((o.x - d.x) / c) * 0.9;
        o.z = d.z + ((o.z - d.z) / c) * 0.9;
      }
    }
  }
  // Whoever keeps watch looks at whoever comes.
  #watches(b, o) {
    const { st } = this.g,
      d = Math.hypot(o.x - st.x, o.z - st.z);
    if (d < 45 && !b.in) o.yaw = Math.atan2(o.x - st.x, o.z - st.z);
    if (d < 34 && !b.in && this.met.get('watch' + b.id) !== Math.floor(this.day)) {
      this.met.set('watch' + b.id, Math.floor(this.day));
      this.alarm = { x: o.x, z: o.z, call: b.ways.call > 0.15, b };
    }
  }
  drummers({ ways, men }) {
    return ways.drums > 0.3 && men.length > 4 ? (men.length > 8 ? 2 : 1) : 0;
  }
  // Who leads: whoever has been there longest and does not drum.
  first(b) {
    return this.drummers(b);
  }
  big(b) {
    return b.ways.night && b.ways.fire !== false ? Math.min(1, 0.35 + b.men.length / 14) : 0;
  }
  // The camps themselves, for base/works.js.
  standing(at) {
    const day = this.day ?? this.g.date();
    return [...this.#rings(at), ...this.#camps(at, day)];
  }
  // Stakes round a farm that marked people took (base/bands.js `rings`): as wide as the farm, the way in towards its lane. Open while they are there by
  // day; once they are gone it stands and falls in over a year.
  #rings(at) {
    const day = this.day ?? this.g.date();
    return (this.bands?.s.rings ?? [])
      .filter(g => flat(g, at) < 700)
      .map(g => {
        const f = steads.find(o => o.node === g.id || o.id === g.id),
          R = Math.round(Math.max(30, ...(f?.plots ?? []).map(p => Math.hypot(p.x - f.x, p.z - f.z))) + 11), // round the houses, not the fields
          lane = f?.way?.find(([x, z]) => Math.hypot(x - f.x, z - f.z) > 12),
          left = g.left ? Math.min(1, Math.round(((day - g.left) / 96) * 5) / 5 + 0.2) : 0,
          held = !g.left,
          shut = held && part(day) > 0.5;
        return { id: 'ring' + g.id + g.since, kind: 'ring', x: f?.x ?? g.x, z: f?.z ?? g.z, yaw: 0, done: 1, R, gate: lane ? +Math.atan2(lane[0] - f.x, lane[1] - f.z).toFixed(2) : 0, shut, left, grim: true, sig: [R, +shut, left].join('.') };
      }); // prettier-ignore
  }
  #camps(at, day) {
    return this.cards()
      .filter(b => !b.home && !b.holds && flat(b, at) < 420) // whoever holds a farm sleeps in its beds
      .flatMap(b => {
        const big = Math.round(this.big(b) * 4) / 4,
          sign = b.ways.sign ?? null,
          drums = b.ways.drums > 0.3;
        const camp = { id: 'wild' + b.id, kind: 'wild', x: b.x, z: b.z, yaw: this.yaw(b), done: 1, sign, big, drums, style: b.style, grim: b.grim, gentle: b.gentle, shore: b.shore, many: b.men.length, ...(b.folk && !b.film && { customs: this.bands.folkways.seen(b) }), sig: [b.style?.about ?? b.style, +!!b.grim + 2 * +!!b.gentle, sign, big, drums, dens(b.men.length, siteOf(b)).length, Math.round(b.x), b.folk && !b.film ? Object.values(this.bands.folkways.seen(b)).join('/') : ''].join('.') }; // prettier-ignore
        if (b.film) return [camp];
        const y = yardAt(this.plan(b, day), b, part(day));
        return [camp, { id: 'yard' + b.id, kind: 'yard', x: b.x, z: b.z, yaw: this.yaw(b), done: 1, ...y, sig: [y.kill, y.beam, y.wood, y.skins, y.racks.map(r => (r === undefined ? '-' : +(r > 0.34))).join(''), Math.round(b.x)].join('.') }]; // prettier-ignore
      });
  }

  // ---------------------------------------------------------------- what is heard, also from far beyond where they are seen
  #sound(dt, day) {
    const { nature, st } = this.g;
    if (!nature?.ready) return;
    for (const b of this.cards()) {
      const d = flat(b, st);
      if (d < 260 && !b.film && !b.home) this.#lesson(b, day);
      if (d > 1100 || !this.gathering(b, day)) {
        this.heard.delete(b.id);
        continue;
      }
      const s = this.#secs(b, day),
        was = this.heard.get(b.id) ?? s;
      this.heard.set(b.id, s);
      if (s <= was || s - was > 2) continue;
      const y = this.g.roads.up(b.x, b.z) + 1.5,
        t = s % ROUND,
        t0 = was % ROUND,
        turn = Math.floor(s / ROUND),
        n = b.men.length;
      // Not every time: a wood in which somebody howls twice a minute is no longer a quiet one.
      if (b.film || hash(turn, num(b.men[0]?.i ?? 1), 1549) < 0.55)
        for (const [i, at] of voices(b.ways, n))
          if (t0 < at && t >= at)
            nature.strike('howl', { x: b.x + Math.sin(i) * R, y, z: b.z + Math.cos(i) * R, loud: i ? 0.7 : 1 }, 0.6 + 0.18 * hash(i, num(b.men[0].i), 1550)); // prettier-ignore
      if (b.ways.drums > 0.3 && d < 260 && n > 4 && t < CALL) {
        const q = 30 / (b.film?.bpm ?? BPM), // half beats: low, nothing, low, high ...
          k = Math.floor(s / q);
        if (k !== Math.floor(was / q)) {
          const l = [1, 0, 0.45, 0.6, 1, 0.45, 0.6, 0][((k % 8) + 8) % 8];
          if (l)
            nature.strike(
              'drum',
              { x: b.x, y: y - 1, z: b.z, loud: l * b.ways.drums },
              l === 1 ? 0.36 : 0.47,
            );
        }
      }
    }
  }

  // The young learn to call, and one of the old shows them.
  #lesson(b, day) {
    const u = part(day),
      was = this.taught ?? u;
    this.taught = u;
    if (u <= was || u - was > 0.002) return;
    for (const c of this.plan(b, day).howls ?? [])
      if (was < c.u && u >= c.u) {
        const [x, z] = this.#out(b, -4.4, 7.4);
        this.g.nature.strike('howl', { x, y: this.g.roads.up(x, z) + (c.small ? 0.9 : 1.5), z, loud: c.small ? 0.35 : 0.5 }, c.small ? 1.15 : 0.7); // prettier-ignore
      }
  }
  // The deer of a hunt, for as long as somebody is there to see it: it feeds, it runs, it lies there until they lift it.
  #quarry(dt, day) {
    const { woods, stage } = this.g,
      { beasts } = woods,
      u = part(day),
      { eye } = stage;
    let on = null;
    for (const b of this.bands.list) {
      if (Math.hypot(b.x - eye.x, b.z - eye.z) > SEEN + 230) continue;
      const K = this.plan(b, day).kill;
      if (K && u > K.u - 0.03 && u < K.up + 0.004) on = { b, K };
    }
    const q = this.deer;
    if (q && (!on || on.b.id !== q.id)) {
      beasts.let(q.o);
      this.deer = null;
    }
    if (!on) return;
    const { K, b } = on,
      [x, z] = this.#out(b, K.x, K.z),
      a = K.yaw,
      left = (K.u - u) * DAY,
      RUN = 2.6;
    if (!this.deer) {
      const back = left > RUN ? 13 : 0;
      this.deer = { id: b.id, o: beasts.lead(x + Math.sin(a) * back, z + Math.cos(a) * back, a) };
      if (left <= 0) beasts.fell(this.deer.o);
      return;
    }
    const { o } = this.deer;
    if (o.fall) return;
    if (left <= 0) return beasts.fell(o);
    if (left > RUN) beasts.drive(o, dt, 0, a, left > 5 ? 1 : 0);
    else {
      const d = Math.hypot(o.x - x, o.z - z);
      beasts.drive(o, dt, Math.min(9, d / Math.max(0.2, left) + 1.2), Math.atan2(o.x - x, o.z - z), 0);
    }
  }

  // ---------------------------------------------------------------- meeting them
  update(dt, { day, playing }) {
    const { g } = this,
      { st, roads } = g;
    if (!this.bands) return;
    this.#sound(dt, day);
    this.#self(dt);
    this.#hunt(dt, playing);
    this.prowling.update(dt, playing);
    this.reckoning.update(dt, day, playing);
    this.#quarry(dt, day);
    if (this.alarm) this.#alarmed();
    if (!playing || st.out || g.flight.on || g.inside()) return;
    if ((this.wait -= dt) > 0) return;
    this.#tread(day);
    this.#along(day);
    const past = 0.25 - this.wait;
    this.wait = 0.25;
    this.#flee();
    const b = this.cards()
      .filter(b => !b.film)
      .sort((p, q) => flat(p, st) - flat(q, st))[0];
    this.near = b && flat(b, st) < 60 ? b : null;
    if (!this.near) return;
    const d = flat(b, st),
      here = roads.people.list.filter(o => o.world === this.world && o.p.folk === b.id && !o.dead),
      awake = here.filter(o => o.act !== 'sleeping'),
      own = b.own ?? 0,
      night = part(day) > 0.64,
      name = roads.trade.s.names?.[b.id] ?? b.name;
    if (here.length && d < 42 && !this.met.has(b.id)) {
      this.met.set(b.id, day);
      b.met ??= Math.floor(day);
      g.hint(this.#sight(b, name), 7);
    }
    if (here.some(o => roads.people.fray.get(o.id)?.foe === 'you')) return;
    const mine = st.savage?.id === b.id,
      v = Math.hypot(g.body.vx, g.body.vz),
      cold = (b.ways.guests ?? 0) < -0.3 && own < 0.2 && !b.in;
    if (mine || !awake.length) return;
    // An enemy is hunted, by night from further off. Anybody else is growled at first, for running in or for coming close when nobody is wanted.
    if (own < -0.45 && d < (night && b.ways.fours > 0.3 ? 58 : 20))
      return this.#rise(b, here, 'They remember you.');
    const bad = (d < 15 && v > 3.3 && own < 0.5) || (cold && d < 9);
    this.strain = Math.max(0, (this.strain ?? 0) + (bad ? past : -0.5 * past));
    if (this.strain > 0.2 && !this.warned) {
      this.warned = true;
      const o = awake.sort((p, q) => p.d - q.d)[0];
      this.growls = { id: o.id, t: 1.6 };
      g.nature?.strike('roar', { x: o.x, y: o.y + 1.4, z: o.z, loud: 0.8 });
      g.hint(cold ? 'One of them growls at you. Nobody is wanted here.' : 'They stop what they are doing. One of them growls. Go slowly.', 5); // prettier-ignore
    } else if (!this.strain) this.warned = false;
    if (this.strain > (cold ? 5 : 2.6)) {
      b.own = Math.min(own, -0.2);
      this.#rise(b, here, b.ways.fours > 0.3 ? 'They drop to their hands and spread out round you.' : 'They have had enough of you.'); // prettier-ignore
    }
  }
  // The one on watch has seen somebody.
  #alarmed() {
    const { x, z, call, b } = this.alarm,
      { nature, hint, roads } = this.g;
    this.alarm = null;
    if ((b.own ?? 0) > 0.5) return;
    if (call) nature?.strike('howl', { x, y: roads.up(x, z) + 1.4, z, loud: 0.6 }, 1.0);
    hint(call ? 'Somebody up there has seen you. One short call, and the camp knows.' : 'Somebody is standing between the trees, looking at you.', 5); // prettier-ignore
  }
  #sight(b, name) {
    const { ways } = b,
      A = { wolf: 'wolves', stag: 'stags', bear: 'bears', raven: 'ravens' }[ways.sign],
      l = [];
    if (A && ways.skins > 0.3) l.push(`in the skins of ${A}`);
    if (ways.ink && ways.paint > 0.35) l.push(`painted with ${{ ash: 'ash', clay: 'clay', red: 'something red', blue: 'something blue' }[ways.ink]}`); // prettier-ignore
    if (b.style === 'reeds') l.unshift('in houses of tied reeds');
    if (b.gentle) l.unshift('with flowers strung from pole to pole');
    const F = b.folk,
      S = this.bands?.of(b.id) ? this.bands.folkways.seen(b) : {};
    if (!A && F) {
      const w = { bloody: 'with old blood on their sleeves, and in no hurry to wash it off', fine: 'dressed far too well for the wood', alike: 'all in the same clothes', bare: 'with hardly anything on', masked: 'with their faces hidden' }[F.wear]; // prettier-ignore
      if (w) l.push(w);
    }
    if (S.kept)
      l.push(`and with them ${['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][S.kept] ?? 'many'} who ${S.kept === 1 ? 'is' : 'are'} not there because they want to be${F.worn && F.worn !== 'nothing' && F.worn !== 'a shaved head' ? `, with ${{ iron: 'iron round the neck', 'a rope': 'a rope round the neck', paint: 'a painted face', 'red ochre': 'a red face', 'blue clay': 'a blue face' }[F.worn] ?? `a collar of ${F.worn}`}` : ''}`); // prettier-ignore
    else if (S.dead === 'trees') l.push('and up in the trees lie their dead');
    else if (S.lead === 'thing' && S.of)
      l.push(`round something on a tall pole, which has to do with ${S.of}`);
    const T = { collar: 'half an iron collar round every neck, cut open', colours: 'strips of the banners of two armies tied round them', pot: 'pots of embers smoking on their backs', bones: 'ribs laced together over the breast', mask: 'boards before their faces, with a slit to look through', charm: `the same thing on a string round every neck${F?.badge?.of ? `, which has to do with ${F.badge.of}` : ''}` }[S.badge]; // prettier-ignore
    if (T && l.length < 3) l.unshift(`with ${T}`); // before those they keep: these do not wear it
    const Y = { play: 'boards put up in a clearing for them to stand on, with painted faces along the back', bury: 'two biers waiting and four spades in the earth', heal: 'a row of beds under one cloth, for whoever nobody else will have', judge: 'one high seat and two low ones before it', guard: 'a platform on legs that looks towards the village', build: 'half a roof standing in the grass, on no house', foretell: 'a string on sticks round a bowl of black water' }[S.known]; // prettier-ignore
    if (Y && l.length < 3) l.push(`beside them ${Y}`);
    const what = `${b.men?.length === 1 ? 'Somebody living alone' : 'People living'} ${b.wet ? 'at the edge of the water' : 'in the wood'}${l.length ? ', ' + l.join(' and ').replaceAll(' and and ', ', and ') : ''}.`;
    return name && !/^the (runaways|hermit) from/.test(name)
      ? `${what} ${b.men?.length === 1 ? 'This' : 'These'} must be ${name}.`
      : what;
  }
  #rise(b, here, words) {
    const { people } = this.g.roads;
    this.strain = 0;
    this.warned = false;
    this.g.hint(words, 5);
    for (const o of here.slice(0, 5)) people.rouse(o, o.world.age(o.p) < 60 ? 'fight' : 'flee');
  }
  // For reckoning.js: all of them against whoever plays; and what is known of whoever plays, for what they did there.
  rise(b, words) {
    this.#rise(b, this.g.roads.people.list.filter(o => o.world === this.world && o.p.folk === b.id && !o.dead && !o.p.kept), words); // prettier-ignore
  }
  wicked(n) {
    bearing.of?.wicked(n);
  }
  #struck(p, hurt) {
    const b = this.of(p.folk),
      { m } = p,
      here = this.g.roads.people.list.find(o => o.p === p && o.world === this.world),
      claw = b?.claw?.i === m.i ? b.claw : null;
    if (!b) return false;
    const dead = this.bands.of(b.id)
      ? this.bands.hit(b, m, hurt, here)
      : ((m.hp = (m.hp ?? 0.95) - hurt), m.hp <= 0.05);
    this.minds.struck(p, hurt, dead, 'the camp');
    p.health = Math.max(0, m.hp / TIERS[m.tier ?? 1].hp);
    bearing.of?.wicked(dead ? 0.12 : 0.03);
    if (this.g.st.savage?.id === b.id)
      this.leave('You have struck one of your own. They want nothing more to do with you.');
    if (dead) p.dead = this.g.date();
    if (dead && claw) this.prowling.killed(b, m, here ?? b, claw);
    return dead;
  }
  // Knocked down by them. They are hungry; coin is nothing to them.
  beaten(o) {
    if (o?.world !== this.world) return null;
    const { bag } = this.g.st,
      b = this.of(o.p.folk),
      n = bag.food;
    bag.food = 0;
    if (b?.food !== undefined) b.food += n;
    if (b) b.own = Math.max(b.own ?? 0, -0.3); // for them it is over
    return n
      ? 'The food is gone. Everything else you had is still there.'
      : 'There are marks of teeth on your sleeve.';
  }

  // ---------------------------------------------------------------- what can be done there: [{ d, label, act }]
  hands(st) {
    const l = [],
      { g, near: b } = this,
      day = g.date(),
      { savage } = st;
    if (savage)
      for (const o of g.woods.beasts.dead ?? [])
        if (o.meat && flat(o, st) < 2.6) l.push({ d: 0.1, label: 'Eat', act: () => this.#eat(o) });
    this.#carrying(st, l);
    this.prowling.hands(st, l);
    if (!b || !b.men.length || g.crowd.hunted || (b.own ?? 0) < -0.45) return l;
    const d = flat(b, st),
      by = g.roads.people.list.some(o => o.world === this.world && !o.dead && Math.hypot(o.x - st.x, o.z - st.z) < 3.2), // prettier-ignore
      real = !!this.bands.of(b.id);
    if (real) {
      l.push(...(this.troubles?.hands(b, st) ?? []));
      this.reckoning.hands(b, st, l);
      this.#work(b, st, day, l);
    }
    // one of those who are kept there: whoever does it by day is seen
    const o = real && b.folk?.kept.length ? g.roads.people.list.find(o => o.world === this.world && !o.dead && o.p.kept && o.p.folk === b.id && flat(o, st) < 2.2) : null; // prettier-ignore
    if (o && !savage)
      l.push({
        d: 0.2,
        label: `Untie ${o.p.name}`,
        act: () => {
          const m = o.p.kept,
            seen = !(part(day) > 0.72 || part(day) < 0.03) || hash(Math.floor(day * 200), m.i, 1552) < 0.2;
          this.bands.folkways.frees(b, m, 'you');
          delete o.p.kept;
          b.own = Math.min(b.own ?? 0, seen ? -0.6 : -0.1);
          bearing.of?.kind?.(0.1);
          if (seen)
            this.#rise(b, g.roads.people.list.filter(o => o.world === this.world && o.p.folk === b.id && !o.dead && !o.p.kept), `“Run,” says ${m.n}, and does. Then somebody shouts.`); // prettier-ignore
          else
            g.hint(
              `${m.n} looks at you, and at the sleepers, and is gone between the trees without a word.`,
              6,
            );
        },
      });
    if (by && real && st.bag.food > 0 && !savage) {
      const n = Math.min(4, st.bag.food);
      l.push({
        d: 0.8,
        label: `Give them food (${n})`,
        act: () => {
          st.bag.food -= n;
          this.bands.fed(b, n);
          g.hint(any(['They take it without a word, and share it out to the last crumb.', 'One of them smells it first. Then it is gone.', 'Somebody touches your sleeve, very lightly.'], Math.floor(day * 50)), 5); // prettier-ignore
        },
      });
    }
    if (d < 9.5 && this.gathering(b, day) && !savage) {
      const { ways } = b,
        k = `${b.id},${Math.floor(day)}`,
        done = this.joined[k] ?? 0,
        calls = ways.call > 0.15;
      if (done < 2)
        l.push({
          d: 0.9,
          label: calls ? 'Howl with them' : ({ still: 'Be still with them', kneel: 'Kneel with them', spar: 'Step into the ring', leap: 'Jump the embers' }[ways.rite] ?? 'Dance with them'), // prettier-ignore
          act: () => {
            if (calls) this.howl();
            else g.one.play({ still: 'kneel', kneel: 'kneel', spar: 'punch-cross', leap: 'jump-air' }[ways.rite] ?? 'dance-simple', {}); // prettier-ignore
            this.joined[k] = done + 1;
            b.own = Math.min(1, (b.own ?? 0) + 0.2);
            if (!done) return g.hint(calls ? 'It comes out thin. Two of them turn round. Then somebody answers.' : { spar: 'Somebody half your size puts you on your back, and helps you up. Now they know your name.', leap: 'It is over before it is hot. On the other side somebody slaps out the hem of your coat, and laughs.' }[ways.rite] ?? 'They look at you, and make a little room.', 5); // prettier-ignore
            // whoever has been sent away from where people live is halfway to being one of them
            const wanted = (ways.guests ?? 0) + b.own + (g.law.sent ? 0.25 : 0) > -0.1;
            if (wanted && real && !b.in) {
              this.bands.takeIn(b);
              g.hint(this.can(b) ? 'They make room for you as if you had always been there. You could stay, and be as they are.' : 'They make room for you as if you had always been there. You will be welcome at this fire.', 8); // prettier-ignore
            } else if (!wanted)
              g.hint('They let you. That is all, for tonight. They look thin; food might help.', 5);
          },
        });
    }
    if (d < 9.5 && b.in && !savage && this.can(b))
      l.push({ d: 1, label: 'Become one of them', act: () => this.join(b) });
    return l;
  }
  // ---- taking part in what they do
  // A deer one has killed oneself is worth more to them than any coin.
  #carrying(st, l) {
    const { g } = this,
      friend = this.bands?.list
        .filter(b => ((b.own ?? 0) > 0.05 || b.in || st.savage?.id === b.id) && flat(b, st) < 900)
        .sort((p, q) => flat(p, st) - flat(q, st))[0];
    if (this.load) {
      const b = this.bands.of(this.load.id);
      if (!b) this.load = null;
      else if (flat(b, st) < 16)
        l.push({
          d: 0.05,
          label: 'Lay the deer down',
          act: () => {
            this.bands.brought(b, 'deer', this.load.meat * 2);
            this.load = null;
            g.one.play('pick-up', {});
            g.hint(any(['Nobody says anything. Then two of them have it by the legs, and the knives are out.', 'They look at the deer, and at you, and at the deer. Somebody makes room by the fire.', 'One of the children touches its ear. “That one is ours,” somebody tells it. “It was brought.”'], Math.floor(this.day)), 7); // prettier-ignore
          },
        });
      return;
    }
    if (!friend) return;
    for (const o of g.woods.beasts.dead ?? [])
      if (o.meat && o.kind === 'deer' && flat(o, st) < 2.6)
        l.push({
          d: 0.12,
          label: 'Take it to the camp',
          act: () => {
            this.load = { id: friend.id, meat: o.meat };
            o.meat = 0;
            o.gone = Math.max(o.gone, 899);
            g.one.play('pick-up', {});
            g.hint(`It is heavy, and still warm. ${friend.name[0].toUpperCase()}${friend.name.slice(1)} are ${Math.round(flat(friend, st) / 50) * 50} metres away.`, 7); // prettier-ignore
          },
        });
  }
  // Once a day for each: k is what was done.
  #once(b, k, by, words) {
    this.helped[`${b.id} ${k}`] = Math.floor(this.day);
    b.own = Math.min(1, (b.own ?? 0) + by);
    this.g.hint(words, 7);
  }
  #work(b, st, day, l) {
    const { g } = this,
      u = part(day),
      { savage } = st;
    if (b.film || u > DUSK) return;
    const P = this.plan(b, day),
      y = yardAt(P, b, u),
      near = (x, z, r) => Math.hypot(...[0, 1].map(i => this.#out(b, x, z)[i] - [st.x, st.z][i])) < r,
      done = k => this.helped[`${b.id} ${k}`] === Math.floor(day),
      n = Math.min(4, st.bag.wood, 9 - Math.round(b.wood ?? 0));
    if (!savage && n > 0 && near(AT.pile[0], AT.pile[1], 3))
      l.push({
        d: 0.6,
        label: `Put wood on their pile (${n})`,
        act: () => {
          st.bag.wood -= n;
          this.bands.brought(b, 'wood', n);
          g.one.play('pick-up', {});
          g.hint('You lay it with the rest. Somebody straightens it afterwards, when they think you are not looking.', 6); // prettier-ignore
        },
      });
    const at = AT.frames.findIndex((f, i) => y.racks[i] !== undefined && near(f[0], f[1], 2));
    if (!savage && at >= 0 && !done('hide'))
      l.push({
        d: 0.5,
        label: 'Work the hide',
        act: () => {
          g.one.play('hammering', { arms: true });
          if (b.racks[at]) b.racks[at].since--;
          this.#once(b, 'hide', 0.06, 'You rub fat into it with the flat of a stone until your arms are lead. It will be done a day sooner.'); // prettier-ignore
        },
      });
    if (!savage && P.drill && u > P.drill[0] && u < P.drill[1] && near(...RING, 4) && !done('drill'))
      l.push({
        d: 0.4,
        label: 'Practise with them',
        act: () => {
          g.one.play('punch-jab', { arms: true });
          this.#once(b, 'drill', 0.08, b.folk.admire.force > 0.5 ? 'Nobody is sorry for you, and nobody laughs. “Again,” they say. After the ninth time you stay on your feet.' : 'They show you where to put your feet. It is mostly feet.'); // prettier-ignore
        },
      });
    const H = P.habit && u > P.habit[0] && u < P.habit[1] && HABITS[P.habit[2]];
    if (H && near(...(P.habit[2] === 'walks' ? [Math.sin(2.45) * 9.6, Math.cos(2.45) * 9.6] : HABIT), 4) && !done('habit'))
      l.push({ d: 0.4, label: H[0], act: () => (g.one.play(H[1], { arms: true }), this.#once(b, 'habit', 0.1, H[b.men.length > 1 ? 3 : 2])) }); // prettier-ignore
    if (near(P.post[0], P.post[1], 4) && !done('watch'))
      l.push({
        d: 0.5,
        label: 'Keep watch for a while',
        act: () =>
          g.shell.blink(() => {
            st.T += 0.03;
            for (const p of g.folk()) p.advance?.();
            g.jumped();
            this.#once(b, 'watch', 0.06, this.#seen(b));
          }),
      });
  }
  // What there is to be seen from where they keep watch: something that is so.
  #seen(b) {
    const { st, woods, roads } = this.g,
      side = o => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round((Math.atan2(o.x - st.x, st.z - o.z) / 6.2832) * 8 + 8) % 8], // prettier-ignore
      close = (l, r) => l.filter(o => flat(o, st) < r).sort((p, q) => flat(p, st) - flat(q, st))[0],
      gang = close(roads.trade.s.gangs ?? [], 900),
      herd = close([...woods.beasts.herds.values()].map(h => h.list[0]).filter(Boolean), 420),
      other = close(this.bands.list.filter(o => o !== b), 1600); // prettier-ignore
    if (gang) return `Nothing moves for a long time. Then a thread of smoke, to the ${side(gang)}: somebody who lives off the road has a fire there. The camp will want to know.`; // prettier-ignore
    if (herd)
      return `You sit so still that the wood forgets you. To the ${side(herd)}, not far, there are deer.`;
    if (other) return `When the wind turns you smell another fire, a long way to the ${side(other)}. You are not the only ones out here.`; // prettier-ignore
    return 'You sit so still that a wren lands on your boot. Nobody comes. That is what a good watch is like.';
  }
  // Whoever runs with those who hunt, from the camp to the kill, has hunted with them.
  #along(day) {
    const { st, hint } = this.g,
      u = part(day);
    for (const b of this.bands.list) {
      if (flat(b, st) > 330 || (b.own ?? 0) < 0.1) continue;
      const P = this.plan(b, day),
        done = k => this.helped[`${b.id} ${k}`] === Math.floor(day),
        close = (p, r) => p && Math.hypot(this.#out(b, ...p)[0] - st.x, this.#out(b, ...p)[1] - st.z) < r;
      if (!P.meet || living(b.ways) !== 'hunt') continue;
      if (u > P.set - 0.02 && u < P.set && close(P.meet, 30) && !done('call')) {
        this.helped[`${b.id} call`] = Math.floor(day);
        hint(this.can(b) ? 'They are going hunting. One of them looks back at you. You could run with them.' : 'They are going hunting. One of them nods at the wood, and at you. You could go with them.', 7); // prettier-ignore
      }
      if (P.kill && u > P.kill.u && u < P.kill.up + 0.01 && close([P.kill.x, P.kill.z], 32) && !done('hunt'))
        this.#once(b, 'hunt', 0.15, 'It was over before you had your breath back. Somebody wipes a thumb across your forehead. It is warm.'); // prettier-ignore
    }
  }
  // Somebody without a place anywhere comes to live with the nearest who will have them: { i, n, why, from, since }. The band, or null.
  takesIn(m, at = this.g.st, far = 2600) {
    return (
      this.bands?.list
        .filter(b => (b.ways.guests ?? 0) > -0.3 && flat(b, at) < far)
        .sort((p, q) => flat(p, at) - flat(q, at))
        .find(b => this.bands.joins(b, m)) ?? null
    );
  }
  can(b) {
    return (b.ways.fours ?? 0) > 0.3;
  }

  // ---------------------------------------------------------------- being one of them
  join(b) {
    const { st, hint } = this.g;
    st.savage = { id: b.id, since: this.g.date(), ways: structuredClone(b.ways) };
    st.sword = 0;
    this.g.sound.whoosh?.();
    hint('You leave everything you carried under a root, and go down on your hands. Run. Strike leaps. Howl, and they come. Tools are nothing to you now; “What you have” is the way back.', 12); // prettier-ignore
  }
  leave(words = 'You stand up. Your hands hurt. What you left under the root is still there.') {
    const { st } = this.g,
      b = this.bands?.of(st.savage?.id);
    if (b) this.bands.leaves(b);
    st.savage = null;
    this.pack = [];
    st.sword = st.arms[0] ?? 0;
    this.g.hint(words, 7);
  }
  // Wolves leave alone whoever is of their kind, or smells of it.
  spared() {
    const { savage } = this.g.st;
    return savage?.ways.sign === 'wolf' || (this.bands?.list ?? []).some(b => b.in && b.ways.sign === 'wolf');
  }
  howl() {
    const { st, nature, one } = this.g;
    this.calling = 3.4;
    if (!st.savage) one.play('cheer-two-arms', { arms: true, rate: 0.6 });
    nature?.strike('howl', { x: st.x, y: st.y + 1.6, z: st.z, loud: 0.9 }, 0.72);
  }
  // Those who are near enough come running, from behind, and stay until the morning after.
  call() {
    this.howl();
    const { st, hint } = this.g,
      b = this.bands.of(st.savage.id);
    if (!b) return hint('Nobody answers. They are gone.', 5);
    if (this.pack.length) return hint('They are here.', 2);
    const d = flat(b, st);
    if (d > 2600) return hint('You listen for a long time. Nobody is near enough to have heard.', 5);
    this.coming = { t: Math.min(16, 3 + d / 110), b };
    hint('Far off, somebody answers.', 4);
  }
  #come({ b }) {
    const { st } = this.g,
      hold = this.g.date() + 0.4;
    this.pack = [...b.men]
      .sort((p, q) => (q.hp ?? 1) - (p.hp ?? 1))
      .slice(0, 5)
      .map((m, i) => {
        const a = st.yaw + (i - 2) * 0.32;
        return { m, b, x: st.x + Math.sin(a) * 34, z: st.z + Math.cos(a) * 34, yaw: st.yaw, until: hold };
      });
  }
  // Whom they are after: whoever means harm, whoever was just leapt at, or the deer that was.
  #hunt(dt, playing) {
    const { st, crowd, fight, body } = this.g;
    if (this.coming && (this.coming.t -= dt) < 0) {
      this.#come(this.coming);
      this.coming = null;
    }
    if (!this.pack.length) return;
    this.pack = this.pack.filter(o => o.b.men.includes(o.m) && this.day < o.until && Math.hypot(o.x - st.x, o.z - st.z) < 150); // prettier-ignore
    if (!st.savage || !playing) return;
    if (fight.t < 0.7 && fight.mark && !fight.mark.low)
      this.quarry = { of: fight.mark.of, id: fight.mark.id, t: 0 };
    const marks = crowd.marks(st, 48),
      q = this.quarry,
      due = q && (q.t += dt) < 25 && marks.find(m => m.id === q.id && m.of === q.of && !m.low),
      prey = due || marks.filter(m => m.foe).sort((a, b) => flat(a, st) - flat(b, st))[0];
    if (!prey) this.quarry = null;
    const run = Math.hypot(body.vx, body.vz) > 5 ? 10 : 8.8;
    if (!prey)
      follow(this.pack, { x: st.x, z: st.z, yaw: this.g.one.yaw, vx: body.vx, vz: body.vz }, dt, run);
    else {
      const w = this.last?.id === prey.id && dt > 0 ? [(prey.x - this.last.x) / dt, (prey.z - this.last.z) / dt] : [0, 0]; // prettier-ignore
      this.last = { id: prey.id, x: prey.x, z: prey.z };
      const fast = Math.hypot(...w) < 14 ? 1 : 0;
      for (const o of hunt(this.pack, { x: prey.x, z: prey.z, vx: w[0] * fast, vz: w[1] * fast }, dt, {
        run: prey.prey ? 10.5 : 8.8,
      }))
        // prettier-ignore
        crowd.struck({ x: o.x, z: o.z }, o.yaw, 2.6, 0.16 + 0.1 * Math.random(), prey);
    }
    for (const o of this.pack)
      for (const { d } of this.g.grove.around(o.x, o.z, 1.2)) {
        const c = Math.hypot(o.x - d.x, o.z - d.z) || 1;
        if (c < 0.9) {
          o.x = d.x + ((o.x - d.x) / c) * 0.9;
          o.z = d.z + ((o.z - d.z) / c) * 0.9;
        }
      }
  }
  // A bear is dead, and a pack was in it: one of them will wear it. False if this was nobody's doing but one's own.
  bear() {
    const { st, hint } = this.g,
      b = this.bands?.of(st.savage?.id),
      m = b && this.pack.find(o => !o.m.pelt)?.m;
    if (!m) return false;
    this.bands.bear(b, m, undefined, true);
    hint(`The bear is dead. ${m.n} is already cutting the skin off it.`, 6);
    return true;
  }
  #eat(o) {
    const { st, hint } = this.g,
      b = this.bands.of(st.savage.id);
    if (b) b.food += o.meat;
    st.hp = 1;
    this.g.wants.eats(1);
    o.meat = 0;
    o.gone = Math.max(o.gone, 840);
    hint(
      this.pack.length
        ? 'You eat first. They wait until you look away.'
        : 'It is warm. You do not think about it.',
      5,
    );
  }
  // Nobody stays to talk to somebody who comes at them on hands and feet.
  #flee() {
    const { st, body } = this.g;
    if (!st.savage || Math.hypot(body.vx, body.vz) < 2.5) return;
    for (const { people } of this.g.folk())
      for (const o of people.list)
        if (
          o.d < 11 &&
          o.world !== this.world &&
          !o.dead &&
          !o.fray &&
          o.p.job !== 'guard' &&
          !o.net?.gang &&
          o.world.age(o.p) > 1
        )
          // prettier-ignore
          people.rouse(o, 'flee');
  }
  get on() {
    return !!this.g.st.savage;
  }
  // The body of whoever is playing, for as long as they are one of them: drawn as the others are, in place of the traveller's own.
  #self(dt) {
    const { st, stage, one, body, fight, roads } = this.g,
      { savage } = st;
    this.calling = Math.max(0, (this.calling ?? 0) - dt);
    fight.wild = savage ? (st.arms.includes(CLAW) ? CLAWS : JAWS) : null;
    if (!savage) {
      if (this.skin) this.skin.show([], dt);
      return;
    }
    st.sword = 0;
    const b = this.bands.of(savage.id);
    if (b) savage.ways = { ...b.ways };
    const U = roads.homes.U;
    this.skin ??= new Crowd(stage, { max: 1, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce });
    const seen = one.mesh.visible,
      v = Math.hypot(body.vx, body.vz),
      leaps = fight.t < fight.time,
      { ways } = savage;
    one.mesh.visible = false;
    if (!seen) return this.skin.show([], dt);
    this.skin.show(
      [
        {
          id: 9.2e7,
          p: { health: 1 },
          x: st.x,
          y: st.y,
          z: st.z,
          yaw: one.yaw,
          tall: 1,
          folk: 8,
          tone: 0.42,
          hood: ways.ink ? WILD[ways.ink] : WILD.none,
          wear: SKINS[ways.sign] ?? 0,
          gear: GEAR.none,
          claw: st.arms.includes(CLAW),
          stoop: 0,
          work: 0,
          sit: 0,
          look: 0,
          fours: !(this.calling > 0) && (v > 2.6 || leaps || fight.people.hunted > 0 || this.pack.length > 0),
          call: this.calling > 0.4 ? 1 : 0,
          wind: leaps && !fight.hit ? fight.lands - fight.t : 0,
          stung: fight.sore > 0.8,
          down: st.out,
        },
      ],
      dt,
    );
  }
  // How much faster than on two legs.
  pace(body) {
    body.jog *= 1.55;
    body.walk *= 1.1;
  }

  // ---------------------------------------------------------------- what they say
  #say(o, n) {
    return this.minds.talk(
      o.p,
      n,
      () => this.g.life?.says(o.p, n),
      () => this.#own(o, n),
    );
  }
  // The same people are drawn by the road's Homes, which is there after this one.
  get minds() {
    return (this.mine ??= new Minds(this.g.roads.people, this.world, p => p.m?.i ?? null, () => this.g.roads.trade?.lives)); // prettier-ignore
  }
  #own(o, n) {
    const { p } = o;
    const b = this.of(p.folk),
      { m } = p,
      { ledger } = this.g,
      { trade } = this.g.roads,
      own = b?.own ?? 0;
    if (!b) return '...';
    const told = this.troubles?.says(o, b);
    if (told) return told;
    if (own < -0.4) return any(['Go. While you can.', 'You should not have come back.'], p.id, n);
    if (p.kept) return this.#captive(b, p.kept, p.id, n);
    const { ways } = b,
      place = id => trade.node[id]?.name ?? 'a village',
      from = place(m.from),
      why = ledger.s.deeds.find(e => e.id === ways.because?.sign),
      l = [
        {
          hungry: `I am from ${from}. There was nothing left to eat there. Here there is at least something to look for.`,
          robbed: `They robbed our cart on the road to ${from}, and nobody came. So I stopped waiting for anybody.`,
          empty: `${from} is where I was born. One morning I counted the smoke. Two houses. I walked.`,
          followed: `In ${from} I had a bed and a door. I heard them one night, over the hills. I could not sleep after that.`,
        }[m.why] ??
          (WENT[m.why] && `Out here you find ${WENT[m.why]}. I am one of those. I was from ${from}.`),
      ];
    // how it is done there, and now and then why
    for (const [q, words] of this.bands.of(b.id) ? this.bands.folkways.tells(b).slice(0, 7) : []) {
      const k = b.folk.says[q],
        e = k?.why?.length ? ledger.get(k.why.at(-1)) : null,
        S = words[0].toUpperCase() + words.slice(1);
      l.push(`${S.replace(/\bthey\b/g, 'we').replace(/\bThey\b/g, 'We').replace(/\btheir\b/g, 'our').replace(/\bTheir\b/g, 'Our').replace(/\bthem\b/g, 'us')}.${e?.kind === 'befell' && hash(p.id, n, 1551) < 0.6 ? ` It has been so since ${e.what}.` : ''}`); // prettier-ignore
    }
    const job = this.#job(b, p.id);
    if (job) l.unshift(job);
    if (BEASTS.includes(ways.sign)) {
      const A = { wolf: 'The wolves', stag: 'The stags', bear: 'The bear', raven: 'The ravens' }[ways.sign];
      l.push(
        why?.kind === 'beasts spared'
          ? `${A} came among us one night. They stood as near as you are. They touched nobody.`
          : `We were starving. ${A} left us half of what they had killed. You may say that was chance.`,
      );
      if (ways.skins > 0.3)
        l.push(`We do not kill them for it. We take the skin of one that has died, and it goes on running.`);
      if (ways.fours > 0.3) l.push('It hurts for a month. Then you wonder why anybody stands up.');
    }
    if (ways.night) {
      const day = this.g.date(),
        sky = this.bands.sky(day);
      let k = 0;
      while (k < 9 && !gathers(ways, Math.floor(sky) + k)) k++;
      l.push(`We come together ${{ full: 'when the moon is full', new: 'when there is no moon', every: 'every night' }[ways.night]}. ${ways.night === 'every' ? '' : k === 0 ? 'That is tonight.' : k === 1 ? 'That is tomorrow.' : k < 9 ? `That is in ${k} days.` : ''}`.trim()); // prettier-ignore
    }
    const first = b.first,
      two = m.why === 'wed' && b.men.find(o => o.i === m.with);
    if (two) l.push(`I came out here because of ${two.n}. My mother has not spoken of me since, or of anything else.`); // prettier-ignore
    if (first?.dead) l.push(`${first.n} began with all this. We never asked what for, and now there is nobody to ask.`); // prettier-ignore
    else if (first && first.i !== m.i && b.men.length > 1) l.push(`Ask ${first.n}, who was here before any of us, and knows why it has to be done like that.`); // prettier-ignore
    if (b.men.length === 1)
      l.push('Say something else. Anything. It is a while since I heard how that sounds.');
    if (!/^the (runaways|hermit) from/.test(b.name))
      l.push(`${b.name[0].toUpperCase()}${b.name.slice(1)}. That is what they call us in the villages. We never called ourselves anything.`); // prettier-ignore
    else l.push(b.men.length > 1 ? 'We are not anything. We are some people round a fire.' : 'There is no name for it. I went for a walk, and it has lasted.'); // prettier-ignore
    if (b.in) l.push('Sit. You do not have to say anything.');
    else if (b.food !== undefined && b.food < b.men.length) l.push('We have not eaten since yesterday.');
    const all = l.filter(Boolean);
    const say = all[(n + (p.id % all.length)) % all.length];
    if (b.men.length > 1) return say;
    // whoever is alone says I
    return say.replace(/\b[Ww]e (are|were)\b/g, (_, w) => (w === 'are' ? 'I am' : 'I was')).replace(/\b[Ww]e\b/g, 'I').replace(/\bamong us\b/g, 'to my fire').replace(/\bus\b/g, 'me').replace(/\bour\b/g, 'my').replace(/\bOur\b/g, 'My').replace(/\bourselves\b/g, 'myself'); // prettier-ignore
  }
  // Somebody who is not there because they want to be. They look round before they answer.
  #captive(b, m, id, n) {
    const { trade } = this.g.roads,
      from = trade.node[m.from]?.name,
      days = Math.floor(this.g.date() - m.since),
      l = [
        from && `I am from ${from}. Do not look at me. Look at the fire.`,
        `${days < 2 ? 'Since yesterday' : `${days} days`}. I ${{ dig: 'dig', 'tell them stories': 'tell them stories. When I have none left, I do not know what happens', 'sit at the high end and be served': 'sit up there, and they bring me everything first. Nobody will say why' }[m.does] ?? m.does}.`,
        b.folk.worn && !['nothing', 'a rope', 'a shaved head', 'paint'].includes(b.folk.worn) ? `This? ${b.folk.worn[0].toUpperCase()}${b.folk.worn.slice(1)}. It is worth more than the house I was born in, and I would give it for a head start.` : 'They sleep heavily, towards morning. I am only saying.',
        m.bond > 0.4 ? 'One gets used to them. That is the worst of it.' : 'Somebody must be looking for me. Somebody must.',
      ].filter(Boolean);
    return l[(n + id) % l.length];
  } // prettier-ignore
  // What they say of their work, and of how it went today.
  #job(b, id) {
    if (b.home || b.film) return null;
    const day = this.g.date(),
      u = part(day),
      P = this.plan(b, day),
      job = P.job.get(id),
      back = u > P.home,
      { fours = 0, skins = 0 } = b.ways;
    if (job === 'child') return any(['I can already do it. Listen. No, wait. Listen.', 'I carried three sticks. Big ones.', 'He says I am too loud to hunt. I am not loud!'], id, Math.floor(day)); // prettier-ignore
    if (!job) return null;
    return {
      hunt: !back
        ? null
        : P.catch === 'deer'
          ? 'We had one this morning. It took all of us, and the way home was longer than the way out.'
          : P.catch
            ? 'Hares. It is something. You skin a great many hares before you are full.'
            : 'Nothing today. We lay there until our knees were wet, and then a jay told everybody.',
      gather: back && !P.catch ? 'Somebody has been there before us. Boar, or people.' : 'The wood is full of things to eat. Most of them make you ill once.', // prettier-ignore
      seek: back && !P.catch ? 'We walked all morning and found a shoe.' : 'Everybody leaves something behind. You only have to go and look.', // prettier-ignore
      scout:
        u > 0.36
          ? 'I go all the way round, every morning. If there is somebody, I see them before they see us.'
          : null,
      hides: (b.racks?.length ?? 0) > 0 ? 'Scrape it while it is wet, or you may as well throw it away. Then five days on the frame. Do not hurry it.' : 'I do the hides. When there are any.', // prettier-ignore
      watch: 'Somebody has to look the other way while the others sleep.',
      water: 'Water is heavier in the afternoon. Try it, if you do not believe me.',
      needle: skins > 0.4 ? 'Every one of them comes to me in the end. Nobody here has two sleeves that are alike.' : 'Give me that. No, take it off first. There is a hole in it.', // prettier-ignore
      wood:
        (b.wood ?? 4) < 3 ? 'The pile is low. It is always low.' : 'I fetch wood. We burn it. I fetch wood.',
      young: fours > 0.3 ? 'They learn it faster than we did. They never had to forget how to walk.' : 'They ask me things all day long. Where does the fire sleep, and so on.', // prettier-ignore
    }[job];
  }
  // Lines for “You, and the world”.
  notes() {
    const l = [],
      { savage } = this.g.st;
    if (savage) l.push({ text: `You live with ${this.of(savage.id)?.name ?? 'nobody any more'}, on hands and feet.`, small: 'You cannot use tools, weapons or a market until you stand up again, in “What you have”.' }); // prettier-ignore
    for (const b of this.bands?.list ?? [])
      if (b.met && b.id !== savage?.id)
        l.push({
          text: `${b.name[0].toUpperCase()}${b.name.slice(1)} ${(b.men.length > 1 ? ['have taken you in', 'hunt you', 'are glad to see you', 'watch what you do'] : ['has taken you in', 'would sooner see you dead', 'is glad to see you', 'watches what you do'])[b.in ? 0 : (b.own ?? 0) < -0.45 ? 1 : b.own > 0.3 ? 2 : 3]}.`, // prettier-ignore
          mark: b.own ?? 0,
        });
    return l;
  }
  marks() {
    return (this.bands?.list ?? [])
      .filter(b => b.met)
      .map(b => ({ x: b.x, z: b.z, name: b.name[0].toUpperCase() + b.name.slice(1), mark: 'wonder', note: `${b.men.length} people round a fire`, m: 60, dot: 60 })); // prettier-ignore
  }
  // The band that is most worth seeing, on the next night when it gathers: { x, z, day }, or null.
  best(sign) {
    const show = b =>
      (b.ways.sign === sign ? 2 : 0) +
      b.ways.skins +
      b.ways.call +
      (b.ways.night ? 1 : 0) +
      0.05 * b.men.length;
    const b = [...(this.bands?.list ?? [])].sort((p, q) => show(q) - show(p))[0];
    if (!b) return null;
    let day = Math.floor(this.g.date()) + 0.7;
    if (day < this.g.date()) day++;
    for (let i = 0; i < 9 && !this.gathering(b, day); i++) day++;
    return { b, day };
  }
  // For films: a camp of one's own wherever it is wanted, which does what is said at the second that is said. Nothing of it is part of the world.
  //   const f = wild.direct({ x, z, yaw, n: 10, ways: { sign: 'wolf', skins: 1, paint: 1, ink: 'ash', call: 1, drums: 1, fours: 1, rite: 'ring' }, bpm: 108 });
  //   f.at(12.5): twelve and a half seconds into the night (0 run, 14 dance, 27 howl, 36 again)      f.end()
  // act(i, secs), if given, says what each of them does instead of the rite: a place in the world and whatever else a body of crowd.js takes, or null.
  // look(i): how each of them looks, over what their ways would make of them. style, shore: a camp of base/camps.js.
  direct({
    x,
    z,
    yaw = 0,
    n = 10,
    ways = {},
    bpm = BPM,
    act = null,
    look = null,
    style = null,
    shore = null,
  }) {
    this.film = {
      id: 'film',
      name: 'the Wolfmen',
      x,
      z,
      yaw,
      own: 1,
      in: true,
      style, // one of base/camps.js
      shore,
      film: { secs: 0, bpm, act, look },
      men: Array.from({ length: n }, (_, i) => ({ i: 8e4 + i, n: 'X' + i, tier: 1, hp: 0.95, since: -99 })),
      ways: { sign: 'wolf', skins: 1, paint: 0.8, ink: 'ash', call: 1, drums: 1, fours: 1, night: 'full', rite: 'ring', guests: 0, fire: true, because: {}, ...ways }, // prettier-ignore
    };
    return { at: s => (this.film.film.secs = s), end: () => (this.film = null) };
  }
}
