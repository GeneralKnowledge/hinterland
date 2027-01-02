// Snares, box traps, fish traps and weirs in the world, whoever they belong to, and what is whittled by the fire. The rules are in base/traps.js, how it
// all looks in base/whittle.js. The traveller's own are in the ledger with everything else they have built (`made`, by: 'you'). Those of hunters and
// fishermen are kept nowhere: where they are follows from the hut, what is in them from the hours since somebody last came to look, which is part of
// their day (loners.js). Only what the traveller takes out of one is written down, and whoever it belongs to finds it empty and says so.
//   st.kit                what the traveller carries of it: { snare: 2, creel: 1, bird: 1 ... }
//   st.book.game          how many rabbits and fish are left where some were taken, { key: { day, rabbits | fish } }, until they are as many as before;
//                         and which traps of other people's were emptied, { 'r' + id: day }
import { TRAPS, MOST, settle, reset, breed, half, count } from 'base/traps.js';
import { CARVED, carving, creel } from 'base/whittle.js';
import { put } from 'base/goods.js';
import { Carve } from 'base/carve.js';
import { Leaf } from 'base/leaf.js';
import { WORKS } from 'base/works.js';
import { bearing } from 'base/world.js';
import { hash, smooth, lerp } from 'base/random.js';
import { mere, fen, brook } from 'weald/js/shire.js';
import { downstream, middle } from './downstream.js';
import { KINDS, BASKET, feeds, named, count as heads } from './life/fish.js';
import { LAKE } from './lands.js';
import { skep } from 'base/beetools.js';
import { sample, water, out } from './map.js';

const CELL = 150,
  WALK = 1.25, // as loners.js has them walk
  STOOP = 0.004, // how long somebody kneels at a trap, in days
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  cap = s => s[0].toUpperCase() + s.slice(1),
  any = (l, k) => l[Math.floor(Math.abs(k)) % l.length];
// What can be made with a knife: how much wood, how many come of it, how long it takes.
export const MAKES = {
  snare: { name: 'two snares', one: 'a snare', many: 'snares', wood: 1, n: 2, long: 6, says: 'Bent hazel, a cord, a peg with a notch in it. It has to go where rabbits already walk: along the edge of the wood.' },
  box: { name: 'a box trap', one: 'a box trap', many: 'box traps', wood: 2, n: 1, long: 9, says: 'Split boards and a gate that drops. No fox gets at what is in it.' },
  creel: { name: 'a fish trap', one: 'a fish trap', many: 'fish traps', wood: 2, n: 1, long: 9, says: 'A bottle of woven willow. Fish find the way in. It wants water to the knee or the waist.' },
  rod: { name: 'a fishing rod', one: 'a fishing rod', many: 'fishing rods', wood: 1, n: 1, long: 7, says: 'A long hazel stick, a line of twisted flax, a hook. Any water with fish in it will do.' },
  skep: { name: 'an empty hive', one: 'an empty hive', many: 'empty hives', wood: 2, n: 1, long: 12, says: 'Rope of dry grass, coiled up and sewn round with split bramble. For a swarm, in late spring.' },
  net: { name: 'a net on a stick', one: 'a net on a stick', many: 'nets on sticks', wood: 2, n: 1, long: 9, says: 'A hazel hoop, and an old shirt that was past wearing. For what flies, and for what bites.' },
  spoon: { name: 'a spoon', one: 'a spoon', many: 'spoons', wood: 1, n: 1, long: 7, says: 'Everybody can make a spoon. Not everybody can make a second one like it.' },
  cup: { name: 'a cup', one: 'a cup', many: 'cups', wood: 1, n: 1, long: 8, says: 'With a handle, more or less.' },
  bird: { name: 'a small bird', one: 'a wooden bird', many: 'wooden birds', wood: 1, n: 1, long: 9, says: 'It sits well in the hand.' },
  horse: { name: 'a small horse', one: 'a wooden horse', many: 'wooden horses', wood: 1, n: 1, long: 9, says: 'The legs are the hard part.' },
  bear: { name: 'a small bear', one: 'a wooden bear', many: 'wooden bears', wood: 1, n: 1, long: 9, says: 'Fatter than it needs to be.' },
}; // prettier-ignore
const DONE = {
    snare: 'Two of them. The rest is patience.',
    box: 'It drops when you breathe on it. Good.',
    creel: 'You can get a hand in. You cannot get it out again. That is how it should be.',
    rod: 'It bends without breaking. Now for some water.',
    skep: 'It looks like a loaf. Bees are not particular.',
    net: 'You swing it once at nothing, to see. Now creep: what is small hears feet.',
    spoon: 'A little thick at the neck, but it is a spoon.',
    cup: 'It leaks for a day, and then the wood swells.',
    bird: 'You cannot say which bird. It looks back at you all the same.',
    horse: 'One leg is shorter. It looks as if it were about to go.',
    bear: 'A bear. It could also be a dog that has eaten well.',
  },
  GONE = {
    sprung: 'Something heavier has been through here and knocked it over.',
    robbed: 'There is fur on the ground, and nothing in the noose. A fox was here before you.',
    spoilt: 'You left it too long. What was in it is no use to anybody.',
  },
  FISHED = {
    sprung: 'The current has turned it over.',
    robbed: 'Scales on the bank, and a hole somebody has bitten. An otter has been here.',
    spoilt: 'You left it too long. What was in it has got out, or worse.',
  };

export class Traps {
  constructor(g) {
    Object.assign(this, { g, at: null, lines: new Map(), seen: null, wait: 0 });
    const { roads } = g,
      also = roads.works.also;
    roads.works.also = at => [...also(at), ...this.#theirs(at)];
    this.carve = new Carve(g.stage, g.one, g.edge.homes.mat);
    this.page = new Leaf({ title: 'A knife and some wood', onShut: () => g.shell.play(), lines: () => this.#page() });
  } // prettier-ignore
  get kit() {
    return this.g.st.kit;
  }
  get book() {
    return (this.g.st.book.game ??= {});
  }

  // ------------------------------------------------------------------ what lives there
  // The burrows nearest to a place, { key, near: 0..1 }, or null. Where the land has burrows of its own that can be seen, those count.
  warren(x, z) {
    const { habitats, smalls } = this.g;
    if (habitats) {
      let best = null;
      const holes = habitats.near('burrow', x, z, 70);
      for (const h of holes) {
        const near = 1 - smooth(14, 70, Math.hypot(h.x - x, h.z - z)),
          id = h.warren ?? h.id;
        if (near > (best?.near ?? 0)) best = { key: 'w' + id, id, near };
      }
      // whoever looks after the rabbits that can be seen there counts them too
      if (best && typeof smalls?.warrens === 'function')
        best.n = smalls.warrens(x, z, 110).find(w => w.id === best.id)?.n;
      if (best?.near > 0.3) return best;
    }
    // elsewhere there are a few single ones, under roots and brambles, that nobody sees
    let best = null;
    const i = Math.floor(x / CELL),
      j = Math.floor(z / CELL);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++) {
        const h = this.#burrow(a, b);
        if (!h) continue;
        const near = 0.65 * (1 - smooth(18, 75, Math.hypot(h.x - x, h.z - z)));
        if (near > (best?.near ?? 0)) best = { key: `n${a},${b}`, near };
      }
    return best;
  }
  // Dry grass where the wood thins out.
  #burrow(i, j) {
    const known = (this.burrows ??= new Map()),
      key = i + ',' + j;
    if (known.has(key)) return known.get(key);
    if (known.size > 900) known.clear();
    let h = null;
    for (let k = 0; k < 7 && !h; k++) {
      const x = (i + 0.1 + 0.8 * hash(i, j, 1730 + k)) * CELL,
        z = (j + 0.1 + 0.8 * hash(j, i, 1730 + k)) * CELL,
        y = sample(x, z);
      if (out.hue > 0.12 && out.hue < 0.93 && out.rock < 0.2 && y > water(x, z) + 0.6 && Math.abs(sample(x + 6, z) - y) + Math.abs(sample(x, z + 6) - y) < 3.4) h = { x, z }; // prettier-ignore
    }
    known.set(key, h);
    return h;
  }
  // The water at a place: { key, big: how much of a lake it is, level }, or null where it is dry.
  pool(x, z) {
    const level = water(x, z);
    if (!(level > sample(x, z) + 0.05)) return null;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 45) return { key: 'lake', big: 1, level };
    const { m, e } = mere(x, z);
    if (m && e < m.r + 8) return { key: 'm' + m.id, id: m.id, big: 1, level };
    const f = fen(x, z);
    if (f.f && f.e < f.f.r + 4) return { key: 'f' + f.f.id, big: 0.5, level };
    return { key: `b${Math.floor(x / 400)},${Math.floor(z / 400)}`, big: 0.35, level, runs: true };
  }
  rabbits(key) {
    const o = this.book[key];
    return o ? breed(o.rabbits, this.g.date() - o.day) : MOST;
  }
  // How many of each kind are left in a pool, as shares of what could live there: { n, take(kind) }.
  stock(p) {
    const { n, own } = this.#fish(p),
      day = this.g.date();
    return {
      n,
      take: k => {
        if (own) own[k] = Math.max(0, own[k] - 1);
        n[k] = Math.max(0, n[k] - 1 / (KINDS[k].most * p.big));
        if (!own) this.book[p.key] = { day, fish: { ...n } };
      },
    };
  }
  #fish(p) {
    const { life } = this.g,
      own = life.now?.kind === 'fisher' && life.now.hut.lake.id === (p.id ?? p.key) ? life.now.s.lake : null,
      o = this.book[p.key],
      days = this.g.date() - (o?.day ?? 0);
    return {
      own,
      n: Object.fromEntries(
        Object.keys(KINDS).map(k => [
          k,
          own ? own[k] / KINDS[k].most : o ? breed(o.fish[k], days * 2, 1) : 1,
        ]),
      ),
    };
  }
  // What base/traps.js wants to know about the place where a trap stands. free: only looking, nothing is taken away for good.
  #game(t, free) {
    const day = this.g.date();
    if (TRAPS[t.kind].game === 'rabbit') {
      const w = this.warren(t.x, t.z);
      if (!w) return { rabbits: 0 };
      if (w.n !== undefined) {
        const o = { rabbits: Math.min(1, w.n / 6) * w.near };
        if (!free) o.take = () => this.g.smalls.caught(w.id);
        return o;
      }
      const o = { rabbits: (w.near * this.rabbits(w.key)) / MOST };
      if (!free)
        o.take = () => {
          this.book[w.key] = { day, rabbits: Math.max(0, this.rabbits(w.key) - 1) };
          o.rabbits = (w.near * this.rabbits(w.key)) / MOST;
        };
      return o;
    }
    const p = this.pool(t.x, t.z);
    if (!p) return { fish: {} };
    const { n, take } = this.stock(p);
    return { fish: n, ...(!free && { take }) };
  }

  // ------------------------------------------------------------------ those of hunters and fishermen
  // Where the traps of a hut are: [{ x, z, kind, leg: metres to walk there from the one before }]. Three on the way of a hunter, one basket for a fisherman.
  line(e) {
    const { o } = e;
    let l = this.lines.get(o.id);
    if (l) return l;
    if (this.lines.size > 60) this.lines.clear();
    l = [];
    if (o.kind === 'fish') {
      const from = e.to(e.end.x, e.end.z + 0.7);
      for (const u of [-4.2, 4.2, -5.6, 5.6, -7, 7]) {
        for (let k = 0; k < 40 && !l.length; k++) {
          const [x, z] = e.to(e.end.x + u, 3 - o.shore - k * 0.3),
            deep = water(x, z) - sample(x, z);
          if (deep > 0.4 && deep < 0.95) l.push({ x, z, kind: 'creel', y: water(x, z), yaw: o.yaw + 1.4, leg: Math.hypot(x - from[0], z - from[1]) }); // prettier-ignore
        }
        if (l.length) break;
      }
    } else if (o.kind === 'hunt') {
      const home = e.to(e.stack.door[0], e.stack.door[1] - 4.5);
      let was = home;
      const a0 = 6.283 * hash(o.k, 1, 1741),
        turn = hash(o.k, 2, 1741) < 0.5 ? 1 : -1;
      for (let q = 0; q < 60 && l.length < 3; q++) {
        const a = a0 + turn * (l.length * 0.75 + 0.35 * hash(o.k, q, 1742)) + (q > 30 ? 2.6 : 0),
          r = 34 + 62 * hash(o.k, q, 1743),
          x = o.x + Math.cos(a) * r,
          z = o.z + Math.sin(a) * r;
        if ((this.warren(x, z)?.near ?? 0) < (q > 45 ? 0.2 : 0.4) || !this.#way(was, [x, z])) continue;
        if (this.g.grove.around(x, z, 0.9).length || l.some(t => Math.hypot(t.x - x, t.z - z) < 12)) continue;
        if (l.length < 2 || this.#way([x, z], home))
          l.push({ x, z, kind: l.length === 1 && hash(o.k, 3, 1741) < 0.5 ? 'box' : 'snare', yaw: Math.atan2(was[0] - x, was[1] - z), leg: Math.hypot(x - was[0], z - was[1]) }); // prettier-ignore
        if (l.length) was = [l.at(-1).x, l.at(-1).z];
      }
      if (l.length && !this.#way(was, home)) l.pop();
    }
    l.forEach((t, k) => (t.id = `${o.id}/${k}`));
    this.lines.set(o.id, l);
    return l;
  }
  // Can one walk there in a straight line without getting wet?
  #way(a, b) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let y = sample(...a);
    for (let u = 4; u <= L; u += 4) {
      const x = lerp(a[0], b[0], u / L),
        z = lerp(a[1], b[1], u / L),
        h = sample(x, z);
      if (water(x, z) > h - 0.1 || Math.abs(h - y) > 2.6) return false;
      y = h;
    }
    return true;
  }
  // When, as a share of the day, the one who lives there sets out for the traps and comes to each of them.
  round(e, date) {
    const l = this.line(e),
      { secs } = this.g.edge.loners;
    let t =
      e.o.kind === 'fish'
        ? this.g.edge.hours(e, date)[5] + 0.001
        : 0.02 + 0.02 * hash(e.o.k, 1 + 10 * (date % 97), 1533);
    return l.map(q => {
      const off = t,
        at = t + q.leg / WALK / secs;
      t = at + STOOP;
      return { ...q, off, at, till: t };
    });
  }
  // The hut where the player lives sets its own.
  #minds(e) {
    return ['hunt', 'fish'].includes(e.o.kind) && this.g.life.lives(e.o.id, 0) === undefined;
  }
  // How a trap of theirs stands at a moment: as base/traps.js has it. k: which one.
  stands(e, k, day) {
    const date = Math.floor(day),
      at = d => d + this.round(e, d)[k].at,
      t = this.line(e)[k],
      { loners } = this.g.edge;
    // whoever has died does not come; and nobody moves in for a while
    let last = at(date) <= day ? date : date - 1;
    if (!loners.who(e, 0, day)) {
      const dead = this.g.ledger.deeds({ kind: 'killed alone', to: e.o.id + '/0' }, 1)[0];
      last = Math.min(last, (dead?.day ?? date) - 1);
    }
    const from = at(last),
      taken = this.book['r' + t.id];
    if (taken !== undefined && taken >= from) return { ...t, stage: t.kind === 'creel' ? 'set' : 'sprung', got: {}, bare: true }; // prettier-ignore
    return settle({ kind: t.kind, x: t.x, z: t.z, from }, day, this.#game(t, true));
  }
  // What was in them when they were last looked at: { got, robbed: how many had been emptied by the traveller }
  haul(e, day) {
    const date = Math.floor(day),
      got = {};
    let robbed = 0;
    this.line(e).forEach((t, k) => {
      const r = this.round(e, date)[k].at,
        last = date + r <= day ? date + r : date - 1 + this.round(e, date - 1)[k].at,
        before = Math.floor(last) - 1 + this.round(e, Math.floor(last) - 1)[k].at,
        taken = this.book['r' + t.id];
      if (taken !== undefined && taken >= before && taken < last) return robbed++;
      const o = settle({ kind: t.kind, x: t.x, z: t.z, from: before }, last, this.#game(t, true));
      for (const q in o.got) got[q] = (got[q] ?? 0) + o.got[q];
    });
    return { got, robbed };
  }
  #theirs(at) {
    const day = this.g.date(),
      l = [];
    for (const e of this.g.edge.lone.values()) {
      if (!this.#minds(e) || D(e.o, at) > 380) continue;
      this.line(e).forEach((t, k) => {
        const s = this.stands(e, k, day);
        l.push({ id: 't' + t.id, kind: t.kind, x: t.x, z: t.z, y: t.y, yaw: t.yaw, done: 1, stage: s.stage, got: s.got, bare: s.bare, of: e }); // prettier-ignore
      });
    }
    return l;
  }
  // What a hunter or a fisherman has to say about it, or nothing. n: how often one has asked.
  says(p, n) {
    if (!p.seat || n % 3) return null;
    const e = this.g.edge.lone.get(p.seat.split('/')[0]);
    if (!e || !this.#minds(e)) return null;
    const day = this.g.date(),
      { got, robbed } = this.haul(e, day),
      k = Math.floor(day) + p.id;
    if (robbed)
      return e.o.kind === 'fish'
        ? 'Somebody has lifted my basket. The knot was tied by a hand that does not know the knot.'
        : any(['Somebody has been at my snares. A fox does not put the peg back.', 'There were boots by my snare this morning. About your size.'], k); // prettier-ignore
    if (n) return null;
    const c = count(got);
    if (e.o.kind === 'fish') {
      if (this.line(e).length) return c ? `${cap(named(got))} in the basket, and I had only gone to look at it.` : null; // prettier-ignore
      return null;
    }
    if (!this.line(e).length) return null;
    return c > 1
      ? `${cap(['', 'one', 'two', 'three'][c])} in the snares this morning. I shall have to hang some.`
      : c
        ? any(['One in the snares. That is supper.', 'One rabbit. The other noose had fur in it. Foxes are up earlier than I am.'], k)
        : any(['Nothing in the snares. They have found another way round.', 'Empty, all of them. That is most mornings.'], k); // prettier-ignore
  }

  // ------------------------------------------------------------------ what one can do
  hands(st) {
    const l = [],
      { g, kit } = this,
      day = g.date();
    if (this.carve.on) return l;
    for (const o of g.roads.works.near) {
      const d = D(o, st);
      if (d > 8) continue;
      if (o.kind === 'carving' && d < 1.9) l.push({ d: 1.4 + d * 0.3, label: `Pick up the ${o.what}`, act: () => this.#pickUp(o) }); // prettier-ignore
      const K = TRAPS[o.kind];
      if (!K || o.done < 1 || d > (o.kind === 'weir' ? (o.long ?? 5) * 0.5 + 2 : K.game === 'fish' ? 4 : 2.6))
        continue;
      if (o.of) this.#others(o, d, l);
      else l.push({ d: 0.8 + 0.3 * d, ...this.#mine(o, K, day) });
    }
    if (l.length) return l;
    const f = g.facing(),
      ahead = r => [st.x - Math.sin(f) * r, st.z - Math.cos(f) * r];
    if (kit.snare || kit.box) {
      const kind = kit.snare ? 'snare' : 'box';
      if ((this.warren(st.x, st.z)?.near ?? 0) > 0.35 && !this.#why(kind, ...ahead(1.1)))
        l.push({ d: 2.25, label: `Set ${TRAPS[kind].name}`, act: () => this.set(kind, ...ahead(1.1), f) });
    }
    if (kit.creel) {
      const p = this.#deep(ahead);
      if (p && !this.#why('creel', ...p))
        l.push({ d: 2.2, label: 'Set the fish trap', act: () => this.set('creel', ...p, f) });
    }
    return l;
  }
  // Water of the right depth, a few steps ahead.
  #deep(ahead) {
    for (let r = 0.8; r < 3.6; r += 0.4) {
      const p = ahead(r),
        deep = water(...p) - sample(...p);
      if (deep > 0.3 && deep < 1.3) return p;
    }
    return null;
  }
  #why(kind, x, z) {
    if (this.g.roads.works.near.some(o => TRAPS[o.kind] && Math.hypot(o.x - x, o.z - z) < 5)) return 'There is one here already.'; // prettier-ignore
    if (TRAPS[kind].game === 'fish') return null;
    if (water(x, z) > sample(x, z) - 0.1) return 'There is water here.';
    if (this.g.solid(x, z, 0.4)) return 'Something is in the way.';
    return null;
  }
  set(kind, x, z, yaw) {
    const { g, kit } = this,
      day = g.date(),
      wet = TRAPS[kind].game === 'fish';
    kit[kind]--;
    const o = g.ledger.make({ kind, x, z, yaw, by: 'you', done: 1, day: Math.floor(day), ...(wet && { y: water(x, z) }) }); // prettier-ignore
    reset(o, day);
    this.#drawn();
    this.#stoop();
    if (wet) g.sound.slap(0.25);
    const w = wet ? null : this.warren(x, z).near;
    g.hint(
      wet
        ? 'It goes under until only its back shows. Give it a night.'
        : w > 0.7
          ? 'The grass is trodden flat here, a hand wide. This is a good place. Go away, and come back in the morning.'
          : 'A few droppings, not many. It might do. Come back in the morning.',
      6,
    );
    return o;
  }
  #drawn() {
    this.g.ledger.touch();
    this.g.roads.works.wait = 0;
  }
  #mine(o, K, day) {
    const { g } = this,
      fish = K.game === 'fish',
      name = K.name.replace(/^a /, 'the ');
    if (['sprung', 'robbed', 'spoilt'].includes(o.stage))
      return {
        label: `Set ${name} again`,
        act: () => {
          g.hint((fish ? FISHED : GONE)[o.stage], 6);
          this.#stoop();
          reset(o, day);
          this.#drawn();
        },
      };
    if (o.stage === 'caught' && !fish)
      return {
        label: 'Take the rabbit',
        act: () => {
          this.#rabbit();
          g.hint(any(['A rabbit. Enough for two, or for one who has walked all day.', 'A rabbit, and a fat one. Wolves can smell it on you.'], o.x), 5); // prettier-ignore
          reset(o, day);
          this.#drawn();
        },
      };
    // from outside nobody can tell whether there is anything in it
    if (fish && this.lifted !== o.id)
      return {
        label: `Lift ${name}`,
        act: () => {
          this.#stoop();
          g.sound.slap(0.35);
          if (!count(o.got)) {
            this.lifted = o.kind === 'creel' ? o.id : null;
            return g.hint('Water, and a snail. It wants another night.', 4);
          }
          const { got } = o;
          this.#keep(got);
          reset(o, day);
          this.#drawn();
        },
      };
    if (o.kind === 'weir') return { label: 'Look into the weir', act: () => g.hint('Nothing yet.', 3) };
    return {
      label: `Take ${name} with you`,
      act: () => {
        this.#stoop();
        this.lifted = null;
        g.ledger.raze(o.id);
        this.kit[o.kind] = (this.kit[o.kind] ?? 0) + 1;
        this.#drawn();
      },
    };
  }
  #stoop() {
    this.g.one.play('pick-up', {});
  }
  #rabbit() {
    this.#stoop();
    this.g.st.bag.food += 2;
  }
  // Fish go into a fisherman's basket, to be sold; everybody else carries them until there is a fire (js/angling.js).
  #keep(got) {
    const { g } = this,
      { now } = g.life;
    if (now?.kind === 'fisher') {
      const rest = {};
      for (const k in got)
        for (let i = 0; i < got[k]; i++)
          if (heads(now.s.fish) < BASKET) now.s.fish[k] = (now.s.fish[k] ?? 0) + 1;
          else rest[k] = (rest[k] ?? 0) + 1;
      g.st.bag.food += feeds(rest);
    } else g.angling.keep(got);
    g.hint(`${cap(named(got))}. They were alive until now.`, 5);
  }
  // Somebody else's. Taking what is in it is stealing, and there may be somebody looking.
  #others(o, d, l) {
    const { g } = this,
      e = o.of,
      fish = o.kind === 'creel';
    if (o.bare || (!fish && o.stage !== 'caught')) return;
    l.push({
      d: 0.9 + 0.3 * d,
      label: fish ? "Lift somebody's fish trap" : "Take the rabbit from somebody's snare",
      act: () => {
        const day = g.date(),
          who = g.edge.loners.who(e, 0, day);
        this.#stoop();
        this.book['r' + o.id.slice(1)] = day;
        if (fish) {
          g.sound.slap(0.35);
          if (!count(o.got)) {
            this.#drawn();
            return g.hint('Empty. Somebody else will be as disappointed as you are.', 5);
          }
          this.#keep(o.got);
        } else this.#rabbit();
        this.#drawn();
        g.ledger.note('robbed a trap', Math.floor(day), o.x, o.z, { by: 'you', to: e.o.id + '/0', name: who?.name, what: fish ? 'fish' : 'a rabbit', w: 0 }); // prettier-ignore
        const { loners } = g.edge,
          near = who && loners.people.list?.some(q => !q.dead && q.p.seat?.startsWith(e.o.id + '/') && D(q, g.st) < 38); // prettier-ignore
        if (near) {
          loners.world.wrong('alone', -0.22);
          bearing.of?.wicked(0.03);
          g.hint(`${who.name} has seen you do it.`, 5);
        } else if (!fish) g.hint('A rabbit, and somebody will come to look for it in the morning.', 5);
      },
    });
  }

  // ------------------------------------------------------------------ a weir: a plan of pegs, then wood, like everything one builds
  // As craft.js has its plans: { kind, name, wood, why, act }
  plan() {
    const { g } = this,
      { st } = g,
      f = g.facing(),
      x = st.x - Math.sin(f) * 2.5,
      z = st.z - Math.cos(f) * 2.5,
      K = WORKS.weir,
      o = this.#across(x, z);
    return {
      kind: 'weir',
      name: K.name,
      wood: K.wood,
      why: typeof o === 'string' ? o : null,
      act: () => {
        const day = g.date(),
          w = g.ledger.make({ kind: 'weir', ...o, by: 'you', done: 0, day: Math.floor(day) });
        reset(w, day);
        this.#drawn();
        g.hint('Two rows of stakes, wide where the water comes from, narrow where it goes. Fish follow a fence.', 6); // prettier-ignore
        return w;
      },
    };
  }
  #across(x, z) {
    const b = middle(x, z);
    if (!(brook(x, z).d < 7) || b.w < 0.8 || !this.pool(b.x, b.z)?.runs) return 'It has to stand in a brook.';
    if (b.fall > 0.3) return 'The water comes down too hard here. Just above the fall is better.';
    const at = { x: b.x, z: b.z };
    if (this.#why('weir', at.x, at.z)) return 'There is one here already.';
    const yaw = downstream(at.x, at.z);
    const y = water(at.x, at.z),
      deep = y - sample(at.x, at.z);
    if (deep > 1.5) return 'It is too deep here.';
    if (deep < 0.12) return 'There is hardly any water here.';
    let wide = 0;
    for (const e of [-1, 1])
      for (let r = 0.4; r < 6; r += 0.2) {
        const X = at.x + Math.cos(yaw) * r * e,
          Z = at.z - Math.sin(yaw) * r * e;
        if (sample(X, Z) > y || r > 5.8) {
          wide += r;
          break;
        }
      }
    if (wide > 9.5) return 'It is too wide here.';
    return { ...at, y, yaw, long: Math.max(2, wide) };
  }

  // ------------------------------------------------------------------ the knife
  // Is there a fire to sit by?
  byFire(st = this.g.st) {
    return this.g.craft.fire(st.x, st.z) < 6;
  }
  open() {
    this.g.shell.aside(this.page);
  }
  #page() {
    const { g, kit } = this,
      { wood } = g.st.bag,
      have = this.loads(),
      play = f => () => {
        g.shell.play();
        f();
      },
      l = [{ text: `You have ${wood} wood${have.length ? `, and ${have.join(', ')}` : ''}.`, small: this.byFire() ? 'There is light enough to see your fingers by.' : g.craft.dark() > 0.5 ? 'It is too dark to work. A fire would do.' : 'Sit down somewhere. It takes no longer than a pipe.' }]; // prettier-ignore
    const set = Object.keys(CARVED).filter(k => kit[k]);
    if (set.length) l.push({ head: 'What you have made' });
    for (const k of set) {
      l.push({ act: [`Put down the ${k}`, play(() => this.#putDown(k))] });
      const to = this.#somebody();
      if (to) l.push({ act: [`Give the ${k} to ${to.name}`, play(() => this.#give(k, to))] });
    }
    for (const [head, of] of [
      ['For catching something', ['snare', 'box', 'rod', 'net', 'creel', 'skep']],
      ['For no particular reason', Object.keys(CARVED)],
    ]) {
      l.push({ head });
      for (const k of of) {
        const M = MAKES[k];
        if (wood < M.wood) l.push({ text: `${cap(M.name)}, ${M.wood} wood.`, small: M.says });
        else l.push({ act: [`Make ${M.name}, ${M.wood} wood`, play(() => this.make(k))] }, { text: '', small: M.says }); // prettier-ignore
      }
    }
    return l;
  }
  make(what) {
    const { g, kit } = this,
      { st } = g,
      M = MAKES[what];
    if (this.carve.on || st.bag.wood < M.wood) return;
    if (g.craft.dark() > 0.5 && !this.byFire()) return g.hint('It is too dark to work. A fire would do.', 4);
    if (g.life.aboard) return g.hint('Not in a boat.', 3);
    const arm = st.sword,
      draw =
        what in CARVED
          ? (b, k) => carving(b, what, k)
          : what === 'skep'
            ? (b, k) => skep(b, 0, -0.05, -0.12, 0.35 + 0.65 * k)
            : what === 'creel'
              ? (b, k) => creel(put(b, 0, 0.1, -0.1), Math.max(0.1, k), { L: 0.7, R: 0.14 })
              : (b, k) => (k > 0.7 ? CATCH(b) : carving(b, 'spoon', Math.min(0.6, k)));
    st.sword = 0;
    this.back = () => {
      if (!st.sword && st.arms.includes(arm)) st.sword = arm;
      this.back = null;
    };
    this.carve.start(draw, M.long, () => {
      st.bag.wood -= M.wood;
      kit[what] = (kit[what] ?? 0) + M.n;
      g.hint(DONE[what], 5);
    });
  }
  #putDown(k) {
    const { g, kit } = this,
      { st } = g,
      f = g.facing(),
      x = st.x - Math.sin(f) * 0.75,
      z = st.z - Math.cos(f) * 0.75;
    kit[k]--;
    g.ledger.make({ kind: 'carving', what: k, x, z, yaw: f + Math.PI, y: this.#top(x, z), by: 'you', done: 1, day: Math.floor(g.date()) }); // prettier-ignore
    this.#stoop();
    this.#drawn();
  }
  // On a table, a stump or a bench, if there is one in front of them, and otherwise on the ground.
  #top(x, z) {
    const { g } = this,
      h = g.ground.h(x, z);
    return Math.max(h, g.body.under(x, z, g.st.y + 0.75, g.ground, g.walls(x, z, 1)));
  }
  #pickUp(o) {
    this.#stoop();
    this.g.ledger.raze(o.id);
    this.kit[o.what] = (this.kit[o.what] ?? 0) + 1;
    this.#drawn();
  }
  // Who stands or sits near enough to be given something: those who live alone, and the two by the lake.
  #somebody() {
    const { g } = this,
      { st } = g,
      { lads, loners } = g.edge;
    for (const i of [0, 1]) {
      const p = lads.two?.[i];
      if (lads.on && p?.one.mesh.visible && D(p.at, st) < 3.4) return { name: ['Dag', 'Fenn'][i], lad: i };
    }
    const o = loners.people.list?.find(q => !q.dead && q.p.seat && D(q, st) < 3.4);
    return o ? { name: o.p.name, p: o.p } : null;
  }
  #give(k, to) {
    const { g } = this,
      { world } = g.edge.loners;
    this.kit[k]--;
    if (to.p) world.s.you.alone = Math.min(1, world.s.you.alone + 0.15);
    g.ledger.note('gave', Math.floor(g.date()), g.st.x, g.st.z, { by: 'you', to: to.p?.seat ?? 'lads', name: to.name, what: MAKES[k].one, w: 1 }); // prettier-ignore
    g.hint(`${to.name}: ${any(['“You made this? With a knife?” It is turned over twice, and kept.', '“That goes on the shelf. There was nothing on the shelf.”', '“Nobody has given me a thing since the winter before last.”'], g.date() * 5)}`, 6); // prettier-ignore
  }
  loads() {
    const { hive } = this.kit,
      bees = hive > 0 ? [hive === 1 ? 'a hive with bees in it' : `${hive} hives with bees in them`] : [];
    const own = Object.keys(MAKES).filter(k => this.kit[k] > 0);
    return [...bees, ...own.map(k => (this.kit[k] === 1 ? MAKES[k].one : `${this.kit[k]} ${MAKES[k].many}`))];
  }

  // ------------------------------------------------------------------ every frame, before the figure moves
  update(dt, { playing }) {
    const { g, carve } = this,
      now = half(g.date());
    if (carve.on) {
      const { body } = g,
        was = carve.cuts;
      carve.update(dt, Math.hypot(body.vx, body.vz) > 0.4 || !playing);
      if (carve.cuts && !was) g.sound.swish();
    }
    if (!carve.on) this.back?.();
    if (now === this.seen) return;
    this.seen = now;
    // dusk or first light: something may have happened to what one has set, wherever it is
    for (const o of Object.values(g.ledger.s.made))
      if (TRAPS[o.kind] && o.done >= 1) settle(o, g.date(), this.#game(o));
    this.lifted = null;
    this.#forget();
    this.#drawn();
  }
  // Where there are as many again as there were, nothing needs to be remembered; nor who emptied a snare last month.
  #forget() {
    const { book } = this,
      day = this.g.date();
    for (const k in book)
      if (typeof book[k] === 'number' ? day - book[k] > 4 : book[k].fish ? day - book[k].day > 70 : this.rabbits(k) > MOST - 0.4) delete book[k]; // prettier-ignore
  }
  // Another game: nothing of the last one.
  clear() {
    this.carve.stop();
    this.seen = null;
    this.lines.clear();
  }
}
// A snare while it is being made: a bundle of peg, bar and cord.
const CATCH = b => {
  for (const [x, r] of [[-0.012, 0.008], [0.01, 0.01], [0.0, 0.007]]) put(b, x, 0.02 + r, 0).block(0, 0, 0, r * 2, r * 2, 0.26, { mat: 2, solid: false }); // prettier-ignore
};
