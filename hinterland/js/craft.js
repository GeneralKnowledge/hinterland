// What the traveller can do with their hands: cut trees, gather meat, light a fire against the dark, and build a little. And what other
// people then make of it: somebody moves into an empty cabin, a farm feeds a town, a bridge is used, a side that takes the country takes the house.
// None of it is needed. Everything is in the ledger (base/ledger.js), so it is still there, or still gone, whenever one comes back.
import { Felling } from 'base/felling.js';
import { WORKS, roomOf, woodOf } from 'base/works.js';
import { fault, area, gables, middle, inside, wallAt } from 'base/plan.js';
import { ground, wood, doorFits, hearthFor, inner } from 'base/shaped.js';
import { Sip } from 'base/doer.js';
import { within } from 'base/blocks.js';
import { age, mending, stage, OPEN, LEAKS } from 'base/ruin.js';
import { begin, finish, ages } from 'base/mended.js';
import { hash, smooth } from 'base/random.js';
import { bearing, YEAR } from 'base/world.js';
import { GEAR } from 'base/crowd.js';
import { nerve } from './nerve.js';
import { FORDS } from './roads.js';
import { bank, spansNear } from './bridges.js';
import { shares, CITIES, VERDURE } from './lands.js';
import { cities } from './cities.js';

const MASH = 0.6,
  RIPE = 5, // days until grain in hot water can be stirred no more, and until it is beer
  MUGS = 8;
// What a night on bare boards is worth, beside one in a bed.
const FLOOR = 0.7;
// Whatever has a roof and a floor one can sleep on.
const CABINS = ['cabin', 'shaped'],
  // What somebody has done by hand takes time, too: this much of a day for one armful of wood.
  SPELL = 0.022,
  ARMFULS = 12;
// What one sees on coming back, by how far it has gone (base/ruin.js). Told once each time it gets worse.
const WEAR = [
  null,
  'Moss on the roof, and a corner that has sunk a little. Some wood and an hour would see to it.',
  'There is a hole in the roof, and it has rained in. Left like this it will not stand much longer.',
  'Most of the roof is down, and the walls will be next. It can still be mended.',
  'It has fallen in. The foot is still good, and it is still yours: it could be raised again.',
];
const any = (l, k) => l[Math.floor(hash(k, 7, 981) * l.length)];
export class Craft {
  constructor(g) {
    const { beasts } = g.woods;
    Object.assign(this, { g, beasts, hint: g.hint, dayOf: -1, gathered: new Set() });
    const { grove, ledger, stage } = g;
    // Nothing grows back through a floor.
    grove.stands = (x, z) => {
      const s = ledger.stands(x, z, g.date());
      return s < 1 && this.#under(x, z) ? 0 : s;
    };
    // The old forest takes a lifetime to come back, its edges a few years, the valley with all its water the least.
    this.felling = new Felling(stage, grove, () => ledger, {
      sound: g.sound,
      spare: t => this.#post(t),
      ground: (x, z) => g.sample(x, z),
      years: (x, z, t) => {
        const w = shares(x, z),
          deep = g.sample(x, z) && Math.max(0, g.out.hue);
        return (
          Math.round(
            (w[VERDURE] > 0.5 ? 3 : 4 + 5 * deep) *
              (0.7 + 0.6 * hash(Math.floor(x / 300), Math.floor(z / 300), 982)) *
              Math.max(0.7, t.s) *
              10,
          ) / 10
        );
      },
    });
    const { roads } = g,
      also = roads.works.also;
    roads.works.also = at => [
      ...also(at),
      ...this.felling
        .stumps(at.x, at.z, 70, g.date())
        .filter(s => !this.#under(s.x, s.z))
        .slice(0, 40)
        .map(s => ({
          id: `s${s.x.toFixed(0)},${s.z.toFixed(0)}`,
          kind: 'stump',
          x: s.x,
          z: s.z,
          yaw: s.x % 6,
          r: s.r ?? 0.42,
          tall: s.r && 0.66,
          done: 1,
        })),
      ...this.#fords(at),
      ...spansNear(at.x, at.z, 260),
    ];
    roads.onShow = (add, day) => {
      this.#dwellers(add, day);
      this.more?.(add, day);
    };
    beasts.hunt = {
      brave: pack =>
        nerve(Math.floor((g.date() % YEAR) / (YEAR / 4)), g.st.bag.food > 0, pack, g.hound?.guard),
      fire: (x, z) => this.fire(x, z),
      off: () => !!g.st.out || g.lift() > 0 || g.busy() || g.wild.spared(),
      smell: () => g.st.bag.food > 0,
      bite: (b, n) => g.fight.bitten(b, n * (g.st.sword === 2 ? 0.8 : 1)),
    };
    g.woods.wild.hunt = g.vale.wild.hunt = beasts.hunt;
    g.smalls.hunt = g.rovers.hunt = beasts.hunt;
    beasts.onRush = () => g.sound.whoosh?.();
  }
  // Is this ground under one of the cabins, and is that tree the corner of one?
  #under(x, z) {
    return this.book
      .made(x, z, 16)
      .some(o =>
        o.plan
          ? inside(o.plan.pts, x - o.x, z - o.z)
          : o.kind === 'cabin' && Math.hypot(o.x - x, o.z - z) < 2.4,
      );
  }
  #post(t) {
    return this.book
      .made(t.x, t.z, 16, 'shaped')
      .some(o =>
        o.plan.pts.some((p, i) => o.plan.trees[i] && Math.hypot(o.x + p[0] - t.x, o.z + p[1] - t.z) < 0.1),
      );
  }
  get day() {
    return this.g.date();
  }
  get book() {
    return this.g.ledger;
  }
  get trade() {
    return this.g.roads.trade;
  }
  begin() {
    this.dayOf = Math.floor(this.day);
    const { trade, book } = this;
    trade.bridged = (f, p) => {
      const o = Object.values(book.s.made).find(o => o.kind === 'bridge' && o.ford === f.id && o.done >= 1);
      if (o) {
        o.used = (o.used ?? 0) + 1;
        o.last = p.from;
      }
      return !!o;
    };
    // a bridge that was built before the roads went where they do now
    for (const o of Object.values(book.s.made)) {
      const f = o.kind === 'bridge' && FORDS.find(f => f.id === o.ford);
      if (f && Math.hypot(o.x - f.x, o.z - f.z) > 12) Object.assign(o, this.bank(f));
    }
    trade.onTaken = (n, by) => this.#wrecked(n, by);
  }
  // How far away the nearest fire is, anybody's.
  fire(x, z) {
    const { roads } = this.g;
    let d = 1e9;
    for (const o of [
      ...this.book.made(x, z, 80, 'fire').filter(o => o.lit !== false),
      ...(roads.fires ?? []),
      ...this.g.edge.lads.lit,
      ...this.g.folk().flatMap(p => p.people.camps ?? []),
    ])
      d = Math.min(d, Math.hypot(o.x - x, o.z - z));
    return d;
  }
  dark() {
    return smooth(0.02, -0.12, this.g.stage.sky.sun.y);
  }

  // ---- trees
  chop(yaw, hands, more) {
    if (this.g.st.sword !== 2) return;
    const r = this.felling.hit(this.g.st, yaw, this.day, more);
    if (!r) return;
    if (r.wood) {
      this.g.st.bag.wood += r.wood;
      this.hint(`It comes down. ${r.wood} of wood, and a stump that will be here for years.`, 5);
      this.g.roads.works.wait = 0;
    }
  }

  // ---- what is within reach: [{ d, label, act }]
  hands(st, yaw) {
    const l = [],
      { bag } = st,
      { roads, one } = this.g,
      at = o => Math.hypot(o.x - st.x, o.z - st.z),
      me = 'you';
    for (const b of [
      ...this.beasts.dead,
      ...this.g.woods.wild.dead,
      ...this.g.vale.wild.dead,
      ...this.g.smalls.dead,
      ...(this.g.edge.watering?.herd.dead ?? []),
      ...(this.g.rovers?.dead ?? []),
      ...(this.g.ibex?.dead ?? []),
      ...(this.g.marmots?.dead ?? []),
    ])
      if (b.meat && at(b) < 2.6)
        l.push({
          d: at(b) * 0.5,
          label: this.g.skins?.has(b) ? 'Take the meat and the hide' : 'Take the meat',
          act: () => {
            bag.food += b.meat;
            one.play('pick-up', {});
            const hide = this.g.skins?.take(b);
            this.g.life?.now?.took?.(b, !!hide);
            this.hint(`${b.meat} of meat. ${hide ?? 'Wolves can smell it on you.'}`, 5);
            b.meat = 0;
            b.gone = Math.max(b.gone, 840);
          },
        });
    for (const o of roads.works.near) {
      const k = WORKS[o.kind],
        d = at(o),
        made = this.book.s.made[o.id];
      if (d > roomOf(o) + 3) continue;
      if (o.done < 1 && k.wood && (made || o.ford)) {
        const left = Math.ceil((1 - o.done) * woodOf(o) - 0.01);
        l.push({
          d: 0.9,
          label: bag.wood
            ? `Work on ${k.name.replace(/^a /, 'the ')}: ${left} wood to go`
            : `${k.name.replace(/^a /, 'The ')} needs ${left} more wood`,
          act: () => this.#work(o, k),
        });
      } else if (
        made &&
        CABINS.includes(o.kind) &&
        o.owner === me &&
        !o.has?.some(p => p.kind === 'bed') && // then it is the bed one sleeps in (ownroom.js)
        !o.lives.length &&
        !((o.worn ?? 0) > OPEN) &&
        (o.plan ? inside(o.plan.pts, st.x - o.x, st.z - o.z) : d < 3.2)
      )
        l.push({
          d: 0.6,
          label:
            this.dark() > 0.4 || this.day % 1 > 0.5
              ? 'Sleep on the floor until morning'
              : 'Rest here a while',
          act: () => this.g.sleep(this.dark() > 0.4 || this.day % 1 > 0.5, undefined, FLOOR),
        });
      else if (made && o.owner === me && o.store >= 1 && d < 9)
        l.push({
          d: 1,
          label: `Take your share: ${Math.floor(o.store)} of food`,
          act: () => {
            bag.food += Math.floor(o.store);
            o.store = 0;
          },
        });
      const fix = made && o.done >= 1 && CABINS.includes(o.kind) && mending(o.worn ?? 0, woodOf(o));
      if (fix)
        l.push({
          d: 0.8,
          label: `${o.worn >= 1 ? 'Raise it again' : o.worn > LEAKS ? 'Mend the roof' : 'Mend it'}: ${fix} wood`,
          act: () => this.#mend(o, fix),
        });
      const e = made && roads.works.hearths.get('work' + o.id);
      if (e && Math.hypot(e.x - st.x, e.z - st.z) < 1.9 && Math.abs(e.y - st.y) < 1.5)
        l.push({
          d: 0.45,
          label: o.warm
            ? 'Put more wood on'
            : bag.wood
              ? 'Light the hearth: 1 wood'
              : 'The hearth is cold, and there is no wood',
          act: () => {
            if (!bag.wood) return this.hint('Trees are wood. The axe is for more than fighting.', 5);
            bag.wood--;
            o.warm = Math.max(this.day, o.warm ?? 0) + 0.4;
            one.play('kneel', {});
            this.g.sound.whoosh?.();
            this.book.touch();
            roads.works.wait = 0;
            this.hint('It draws. From outside one can see that somebody is at home.', 5);
          },
        });
      if (o.kind === 'tent' && o.owner === me && d < 3)
        l.push({
          d: 0.8,
          label: this.#late() ? 'Sleep until morning' : 'Pack up the tent',
          act: () => (this.#late() ? this.#turnIn(o) : this.#unpitch(o)),
        });
      if (made && o.kind === 'brew' && o.done >= 1 && d < 2.6) l.push(this.#brew(o));
      if (made && o.guest && d < 9) {
        l.push({
          d: 0.7,
          label: `Let ${o.guest} stay`,
          act: () => {
            o.guest = null;
            o.owner = 'them';
            bearing.of?.wicked(-0.06);
            this.near(o, n => bearing.of?.add(this.trade.s.nodes[n.id].side, 0.05));
            this.hint('“Then it is ours. I will not forget whose it was.”', 6);
            this.note('given', o, { by: me, name: o.lives[0] });
          },
        });
      }
    }
    l.push(...roads.works.doors.hands(st).map(h => ({ ...h, d: h.d * 0.4 })));
    l.push(...this.g.edge.lads.hands(st));
    if (st.sword === 2 || st.axe) {
      const t = this.felling.before(st, yaw, 1.3);
      if (t) {
        this.felling.readies(t);
        l.push({
          d: 2.1,
          label: 'Chop',
          act: () => {
            st.sword = 2;
            this.g.fight.strike(t);
          },
          stay: true,
        });
      }
    }
    return l;
  }
  #late() {
    return this.dark() > 0.4 || this.day % 1 > 0.5;
  }
  #turnIn(o) {
    const warm = this.fire(o.x, o.z) < 14;
    this.g.sleep(
      true,
      warm
        ? 'Morning. The ashes are still warm.'
        : 'Morning. Something walked round the tent in the night, and went away.',
    );
  }
  #unpitch(o) {
    this.book.raze(o.id);
    this.book.touch();
    this.g.roads.works.wait = 0;
    this.g.st.tent = 1;
    this.g.one.play('pick-up', {});
    this.hint('Rolled up and tied on. The grass will have stood up again by tomorrow.', 5);
  }
  // Grain and water, five days of leaving it alone, and then something to share.
  #brew(o) {
    const { bag } = this.g.st,
      age = o.malt === undefined ? null : this.day - o.malt,
      days = Math.ceil(RIPE - age),
      d = 0.7;
    if (age === null)
      return {
        d,
        label: bag.food >= 2 ? 'Brew: 2 of food' : 'Brewing takes 2 of food',
        act: () => {
          if (bag.food < 2) return this.hint('Grain, water and patience. The grain is what is missing.', 5);
          bag.food -= 2;
          Object.assign(o, { malt: this.day, mugs: MUGS, stage: 'mash' });
          this.book.touch();
          this.g.one.play('hammering', { arms: true });
          this.hint('It smells of bread. Five days, and nobody is to lift the lid.', 6);
        },
      };
    if (age < RIPE)
      return {
        d,
        label: `It wants ${days === 1 ? 'one more day' : `${days} more days`}`,
        act: () => this.hint(any(['It mutters to itself in there.', 'Not yet. It knows when.', 'Lifting the lid does not help.'], this.day * 9), 4), // prettier-ignore
      };
    return {
      d,
      label: `Drink, ${o.mugs} left`,
      act: () => {
        this.drink();
        if (--o.mugs <= 0) for (const k of ['malt', 'mugs', 'stage']) delete o[k];
        this.book.touch();
      },
    };
  }
  drink() {
    const { g } = this;
    (this.sip ??= new Sip(g.stage, g.one, g.edge.homes.mat)).start();
    g.st.hp = Math.min(1, g.st.hp + 0.25);
    g.wants.eats(0.08);
    this.hint(any(['Cloudy, and rather good.', 'It tastes of the barrel, and of having waited.', 'That goes down to the feet.'], this.day * 31), 4); // prettier-ignore
  }
  near(o, f) {
    const n = this.trade.nearNode(o);
    if (n && Math.hypot(n.x - o.x, n.z - o.z) < 900) f(n);
  }
  note(kind, o, more) {
    return this.book.note(kind, Math.floor(this.day), o.x, o.z, more);
  }
  // As much of it as there is wood in hand, an armful at a time. What was done stays to be seen (base/mended.js).
  #mend(o, all) {
    const { st, one, sound, roads } = this.g;
    if (!st.bag.wood) return this.hint(`It wants ${all} wood. A tree would do.`, 5);
    const n = Math.min(st.bag.wood, all, Math.max(2, Math.ceil(woodOf(o) / ARMFULS)));
    st.bag.wood -= n;
    const had = o.rests?.at(-1);
    if (o.worn > 0.2) begin(o, this.day);
    if (o.rests?.at(-1) !== had)
      this.hint(
        'One end is past saving. You leave its stones where they lie, and build on what still stands.',
        7,
      );
    o.worn = +(o.worn * (1 - n / all)).toFixed(4);
    if (!mending(o.worn, 1)) o.worn = 0;
    if (!this.g.friends) st.T += SPELL * Math.sqrt(n);
    one.play('hammering', { arms: true });
    sound.thud(0.8);
    o.seen = this.day;
    o.told = stage(o.worn);
    if (!o.worn) {
      for (const k of ['burnt', 'eyed', 'warned', 'told']) delete o[k];
      this.note('mended', o, { by: 'you', what: o.kind });
      const old = o.past?.findLast(l => l.open);
      finish(o, this.day);
      this.hint(
        !(old?.worn > LEAKS)
          ? 'Sound again.'
          : old.burnt
            ? 'Sound again. The black logs stay in the wall, between the new ones.'
            : old.worn > 0.9
              ? 'It stands again, and not as it was. One can see what is old and what is not.'
              : 'Sound again. One can see each place where you mended it.',
        6,
      );
    }
    this.book.touch();
    roads.works.wait = 0;
  }
  #work(o, k) {
    const { st, one, sound, roads } = this.g;
    if (!st.bag.wood) return this.hint('Trees are wood. The axe is for more than fighting.', 5);
    let m =
      this.book.s.made[o.id] ?? (o.ford && Object.values(this.book.s.made).find(q => q.ford === o.ford));
    if (m?.done >= 1) return;
    if (!m && o.ford)
      m = this.book.make({
        kind: 'bridge',
        x: o.x,
        z: o.z,
        yaw: o.yaw,
        by: null,
        owner: 'road',
        day: this.day,
        done: o.done,
        long: o.long,
        top: o.top,
        y: o.y,
        ford: o.ford,
      });
    // An armful at a time, so that a large house is no more pressing of buttons than a small one; it is more wood, and more of the day.
    const all = woodOf(m),
      n = Math.min(
        st.bag.wood,
        m.plan ? Math.ceil(all / ARMFULS) : 1,
        Math.max(1, Math.round((1 - m.done) * all)),
      );
    st.bag.wood -= n;
    m.done = Math.min(1, m.done + n / all);
    if (m.done > 0.99) m.done = 1;
    if (m.plan && !this.g.friends) st.T += SPELL * Math.sqrt(n);
    one.play('hammering', { arms: true });
    sound.thud(0.8);
    this.book.touch();
    roads.works.wait = 0;
    if (m.done < 1) return;
    m.by ??= 'you';
    m.day = this.day;
    m.seen = this.day;
    if (m.owner === 'you' && CABINS.includes(m.kind)) m.has = []; // and bare inside, until they set something down
    this.note('built', m, { by: 'you', what: m.kind, w: 2 });
    if (m.kind === 'bridge') {
      for (const s of this.trade.sides) bearing.of?.add(s, 0.08);
      return this.hint('Dry feet. The next cart will not have to be carried through.', 6);
    }
    if (m.owner && m.owner !== 'you') {
      bearing.of?.add(m.owner, 0.08);
      this.near(m, n => {
        this.trade.s.nodes[n.id].folk += 2;
      });
      return this.hint('Somebody is already carrying a bed towards it.', 6);
    }
    this.hint(
      CABINS.includes(m.kind)
        ? 'It is yours, for as long as you come back to it.'
        : m.kind === 'farm'
          ? 'It wants people. They tend to find such places.'
          : m.kind === 'shrine'
            ? 'It stands. What it stands for is yours to say.'
            : 'Done.',
      6,
    );
  }

  // ---- building something new. Returns what can be chosen here: [{ name, wood, why (it can't be, if so), act }]
  plans() {
    const { st } = this.g,
      l = [],
      f = this.g.facing();
    for (const kind of ['fire', 'cabin', 'privy', 'brew', 'paddock', 'shrine', 'farm', 'house']) {
      const k = WORKS[kind],
        r = k.room + 2.4,
        x = st.x - Math.sin(f) * r,
        z = st.z - Math.cos(f) * r;
      l.push({
        kind,
        name: k.name,
        wood: k.wood,
        why: this.#fits(kind, k, x, z),
        act: () => this.#plan(kind, x, z, f),
      });
    }
    if (st.tent) {
      const k = WORKS.tent,
        x = st.x - Math.sin(f) * 3,
        z = st.z - Math.cos(f) * 3;
      l.push({
        kind: 'tent',
        name: k.name,
        wood: 0,
        why: this.#fits('tent', k, x, z),
        act: () => this.pitch(x, z, f + Math.PI),
      });
    }
    return l;
  }
  // The tent goes up with its opening towards yaw.
  pitch(x, z, yaw) {
    const { st, one, sound } = this.g,
      o = this.book.make({ kind: 'tent', x, z, yaw, by: 'you', owner: 'you', done: 1, day: this.day });
    st.tent = 0;
    this.book.touch();
    this.g.roads.works.wait = 0;
    one.play('hammering', { arms: true });
    sound.thud?.(0.4);
    this.hint(
      this.fire(x, z) < 14
        ? 'Two poles, one rope, and a fire outside. That will do.'
        : 'Two poles and one rope. A fire would make it a home.',
      5,
    );
    return o;
  }
  #fits(kind, k, x, z) {
    const { sample, water, grove } = this.g,
      y = sample(x, z),
      R = kind === 'fire' ? 0.8 : k.room;
    let lo = y,
      hi = y;
    for (let i = 0; i < 8; i++) {
      const h = sample(x + Math.cos(i * 0.785) * R * 0.8, z + Math.sin(i * 0.785) * R * 0.8);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
      if (water(x + Math.cos(i * 0.785) * R, z + Math.sin(i * 0.785) * R) > h) return 'There is water here.';
    }
    if (hi - lo > (kind === 'fire' ? 0.7 : kind === 'farm' ? 2.6 : kind === 'tent' ? 0.8 : 1.5))
      return 'The ground is too steep.';
    const trees = grove.around(x, z, R * 0.85).length;
    if (kind !== 'fire' && trees)
      return trees === 1 ? 'A tree is in the way.' : `${trees} trees are in the way.`;
    return this.#free(x, z, R, kind);
  }
  // Whoever or whatever else has a say in it.
  #free(x, z, R, kind) {
    const { roads } = this.g;
    if (CITIES.some(c => Math.hypot(c.x - x, c.z - z) < 345 && cities[c.id].outside(x - c.x, z - c.z) < 40))
      return 'Nobody builds in the city without being born there.';
    if (
      roads.works.near.some(
        o =>
          !['stump', 'grain', 'wreck', 'fire'].includes(o.kind) &&
          Math.hypot(o.x - x, o.z - z) < R + roomOf(o),
      )
    )
      return 'Something stands here already.';
    if (kind === 'fire') return null;
    // A whole village counts as one thing, for whatever needs much room. A shrine may stand between the houses.
    if (kind === 'shrine' ? this.#walled(x, z, R) : this.g.solid(x, z, R))
      return 'Something stands here already.';
    if (roads.trade.nearest(x, z).d < R + 3) return 'That is the road.';
    const town = this.town(x, z);
    if (kind === 'house' && !town) return 'A house wants neighbours. Try beside a town.';
    if (town && roads.opinion(town.side) < -0.15) return `${town.name} will not have you build here.`;
    return null;
  }
  // The same for an outline somebody has drawn (base/sketch.js): { why } when it can't be, and otherwise { line, wood }.
  judge(plan) {
    const { pts, trees, door } = plan,
      { sample, water, grove, roads } = this.g;
    if (pts.length < 3) return { why: pts.length ? 'Tap where the next corner goes.' : '', line: 'Draw the walls with one finger, all the way round, or tap out the corners. Beside a tree, the tree becomes the corner post.' }; // prettier-ignore
    const wrong = { crossed: 'The walls cross each other.', narrow: 'A corner is too narrow to build.', short: 'One wall is too short.', few: 'That is no shape yet.' }[fault(pts)]; // prettier-ignore
    if (wrong) return { why: wrong };
    const A = area(pts);
    if (A < 5) return { why: 'Too small to turn round in.' };
    if (A > 170) return { why: 'No roof of logs reaches that far.' };
    if (!pts.some((_, i) => doorFits(plan, i, 0) !== null))
      return { why: 'No wall is long enough for a door.' };
    if (doorFits(plan, door.i, door.t) === null && door.put)
      return { why: 'That wall is too short for a door.' };
    const g = ground(pts, sample),
      [x, z] = middle(pts),
      r = Math.max(...pts.map(p => Math.hypot(p[0] - x, p[1] - z)));
    if (g.hi - g.lo > 2.4)
      return {
        why: `The ground falls ${(g.hi - g.lo).toFixed(1)} m from one side to the other. That is too much.`,
      };
    for (const p of [...pts, [x, z]])
      if (water(p[0], p[1]) > sample(p[0], p[1]) - 0.05) return { why: 'There is water here.' };
    const inWay = grove.around(x, z, r + 2).filter(({ d }) => {
      const t = grove.at(d.x, d.z),
        thick = t ? this.felling.thick(t) : 0.4;
      return (
        !pts.some((p, i) => trees[i] && Math.hypot(p[0] - d.x, p[1] - d.z) < 0.1) &&
        (inside(pts, d.x, d.z) || wallAt(pts, d.x, d.z).d < thick + 0.2)
      );
    }).length;
    if (inWay)
      return {
        why: `${inWay === 1 ? 'A tree is' : `${inWay} trees are`} in the way. Pull a corner to it, go round it, or fell it first.`,
      };
    const near = (o, R) => inside(pts, o.x, o.z) || wallAt(pts, o.x, o.z).d < R;
    if (roads.works.near.some(o => !['stump', 'grain', 'spilt', 'lost'].includes(o.kind) && (o.kind !== 'fire' || o.lit !== false) && near(o, o.plan ? 1 : roomOf(o)))) return { why: 'Something stands here already.' }; // prettier-ignore
    if (this.#built(pts, x, z, r)) return { why: 'Something stands here already.' };
    const no = this.#free(x, z, 0, 'shaped');
    if (no) return { why: no };
    if (pts.some((a, i) => { const b = pts[(i + 1) % pts.length]; return [0, 0.5].some(k => roads.trade.nearest(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k).d < 3.2); })) return { why: 'That is the road.' }; // prettier-ignore
    const q = this.#fancy({ ...plan, hearth: plan.hearth === 'yes' ? hearthFor(plan) : null }, x, z),
      rooms = (q.inner?.length ?? 0) + 1,
      n = wood(q),
      { bag } = this.g.st,
      hours = Math.round(this.#spells(n) * 24),
      posts = trees.filter(Boolean).length,
      slope = g.hi - g.lo;
    return {
      wood: n,
      line: `${A.toFixed(0)} square metres${rooms > 1 ? `, ${rooms} rooms` : ''}: ${n} wood and about ${hours} hours of work. You have ${bag.wood}.${posts ? ` ${posts === 1 ? 'One corner is a living tree' : `${posts} corners are living trees`}.` : ''}${slope > 0.7 ? ` The ground falls ${slope.toFixed(1)} m, so the low side gets a taller foot.` : ''}${plan.ends === 'gable' && !gables(pts).length ? ' This shape has no ends for gables, so its roof slopes all round.' : ''}${plan.inside === 'several' && rooms < 2 ? ' Too small for a wall inside, so it stays one room.' : ''}`,
    };
  }
  // Inner walls and carving, if that was wanted.
  #fancy(q, x, z) {
    if (q.make === 'fine') q.fine = 1;
    if (q.inside === 'several') {
      const l = inner(q, Math.abs(Math.round(x * 3) + Math.round(z * 7)));
      if (l.length) q.inner = l;
    }
    return q;
  }
  #spells(n) {
    const a = Math.ceil(n / ARMFULS);
    return Math.ceil(n / a) * SPELL * Math.sqrt(a);
  }
  // For the sheet: is this spot road, or does something stand there?
  taken(x, z) {
    const { lands, here, roads } = this.g;
    return (
      roads.trade.nearest(x, z).d < 3.2 ||
      lands.some(
        p =>
          here(p) &&
          p
            .around(x, z, 0)
            .some(
              e =>
                e.solids &&
                !e.tree &&
                [0.5, 1.3].some(y => within(e.solids, e.d, x, this.g.sample(x, z) + y, z)),
            ),
      )
    );
  }
  // Does a thing that was there before reach into the outline? Asked of what one would really bump into.
  #built(pts, x, z, r) {
    const { lands, here, roads } = this.g;
    return lands.some(
      p =>
        here(p) &&
        p !== roads &&
        p.around(x, z, r + 1).some(e =>
          (e.solids ?? []).some(s => {
            const c = Math.cos(e.d.yaw ?? 0),
              n = Math.sin(e.d.yaw ?? 0),
              m = [0, 0.5, 1].flatMap(a => [0, 0.5, 1].map(b => [s.lo[0] + (s.hi[0] - s.lo[0]) * a, s.lo[2] + (s.hi[2] - s.lo[2]) * b])).map(([a, b]) => [e.d.x + a * c + b * n, e.d.z - a * n + b * c]); // prettier-ignore
            if (s.hi[0] - s.lo[0] > 60) return false;
            return m.some(q => inside(pts, ...q) || wallAt(pts, ...q).d < 0.6);
          }),
        ),
    );
  }
  // Four pegs or eleven, and string between them.
  peg(plan) {
    const told = this.judge(plan);
    if (told.why || !told.wood) return null;
    const [mx, mz] = middle(plan.pts),
      x = +mx.toFixed(2),
      z = +mz.toFixed(2),
      pts = plan.pts.map(p => [+(p[0] - x).toFixed(3), +(p[1] - z).toFixed(3)]),
      trees = plan.trees.map(t => +t.toFixed(3)),
      q = {
        pts,
        trees,
        floor: plan.floor ?? 'boards',
        roof: plan.roof ?? 'straw',
        ends: plan.ends ?? 'slope',
      };
    // the door: in the wall it was drawn in, or the nearest that has room for one
    let { i, t } = plan.door;
    if (doorFits(q, i, t) === null)
      ({ i, t } = pts
        .map((a, i) => {
          const b = pts[(i + 1) % pts.length],
            L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          return { i, t: L / 2, L };
        })
        .filter(w => doorFits(q, w.i, w.t) !== null)
        .sort((a, b) => b.L - a.L)[0]);
    q.door = { i, t: +doorFits(q, i, t).toFixed(3) };
    if (plan.hearth === 'yes') q.hearth = hearthFor(q);
    const { inner: walls, fine } = this.#fancy({ ...q, inside: plan.inside, make: plan.make }, x, z);
    if (walls) q.inner = walls;
    if (fine) q.fine = fine;
    const town = this.town(x, z),
      o = this.book.make({
        kind: 'shaped',
        x,
        z,
        yaw: 0,
        by: 'you',
        owner: 'you',
        in: town?.id,
        done: 0,
        day: this.day,
        seen: this.day,
        plan: q,
        wood: told.wood,
        r: +Math.max(...pts.map(p => Math.hypot(...p))).toFixed(2),
      });
    this.book.touch();
    this.g.roads.works.wait = 0;
    const n = pts.length - trees.filter(Boolean).length,
      count =
        ['', 'One peg', 'Two pegs', 'Three pegs', 'Four pegs', 'Five pegs', 'Six pegs'][n] ?? `${n} pegs`;
    this.hint(
      `${n ? `${count} and some string.` : 'String from tree to tree.'} ${town ? `${town.name} has nothing against it.` : 'Nobody owns this ground, so it is yours.'}`,
      6,
    );
    return o;
  }
  #walled(x, z, R) {
    const { sample, solidAt } = this.g;
    for (const r of [0, R / 2, R])
      for (let i = 0; i < 8; i++) {
        const u = x + Math.cos(i * 0.785) * r,
          w = z + Math.sin(i * 0.785) * r;
        if (solidAt(u, sample(u, w) + 0.5, w)) return true;
      }
    return false;
  }
  town(x, z) {
    const { trade } = this,
      n = trade?.nearNode({ x, z }, q => q.kind === 'town');
    return n && Math.hypot(n.x - x, n.z - z) < n.r + 60
      ? { id: n.id, name: n.name, side: trade.s.nodes[n.id].side }
      : null;
  }
  #plan(kind, x, z, yaw) {
    const { st, one, sound } = this.g,
      town = this.town(x, z);
    if (kind === 'fire') {
      if (st.bag.wood < 1) return this.hint('There is nothing to burn. A tree would do.', 5);
      st.bag.wood--;
      one.play('kneel', {});
      this.book.make({ kind: 'fire', x, z, yaw, by: 'you', done: 1, day: this.day });
      sound.whoosh?.();
      this.g.roads.works.wait = 0;
      return this.hint(
        this.dark() > 0.4 ? 'Stay close to it. Nothing out there likes it.' : 'It will burn for half a day.',
        5,
      );
    }
    const o = this.book.make({
      kind,
      x,
      z,
      yaw: yaw + Math.PI,
      by: 'you',
      owner: town && kind === 'house' ? town.side : 'you',
      in: town?.id,
      done: 0,
      day: this.day,
      seen: this.day,
    });
    this.book.touch();
    this.g.roads.works.wait = 0;
    this.hint(
      town
        ? kind === 'house'
          ? `Four pegs and some string. ${town.name} says whoever needs it most will have it.`
          : `Four pegs and some string. ${town.name} has nothing against it.`
        : 'Four pegs and some string. Nobody owns this ground, so it is yours.',
      6,
    );
    return o;
  }

  // ---- fords, and towns that have been fought over
  #fords(at) {
    return FORDS.filter(
      f =>
        Math.hypot(f.x - at.x, f.z - at.z) < 420 &&
        !Object.values(this.book.s.made).some(o => o.ford === f.id),
    ).map(f => {
      const o = this.bank(f);
      return { id: 'ford' + f.id, kind: 'bridge', ford: f.id, done: 0.32, ...o };
    });
  }
  bank(f) {
    return (f.bank ??= bank(f));
  }
  #wrecked(n, by) {
    if (n.kind !== 'town') return;
    // What stands alone round about does not get off either.
    for (const o of this.book.made(n.x, n.z, n.r + 450))
      if (o.done >= 1 && CABINS.includes(o.kind) && hash(Math.round(o.x), Math.round(this.day), 992) < 0.4 && Math.hypot(o.x - this.g.st.x, o.z - this.g.st.z) > 200) this.#burn(o, Math.floor(this.day), by); // prettier-ignore
    for (let i = 0, k = 0; i < 40 && k < 2; i++) {
      const a = hash(i, Math.round(n.x + this.day), 983) * 6.283,
        r = n.r * 0.55 + 45 * hash(i, 3, 984),
        x = n.x + Math.cos(a) * r,
        z = n.z + Math.sin(a) * r;
      if (this.#clearFor(x, z)) {
        k++;
        this.book.make({
          kind: 'house',
          x,
          z,
          yaw: a,
          by: null,
          owner: by,
          in: n.id,
          done: 0.45,
          harm: 1,
          day: this.day,
        });
      }
    }
  }
  #clearFor(x, z) {
    const { sample, water } = this.g,
      y = sample(x, z);
    if (water(x, z) > y - 0.3 || this.trade.nearest(x, z).d < 9) return false;
    for (let i = 0; i < 6; i++)
      if (Math.abs(sample(x + Math.cos(i) * 5, z + Math.sin(i) * 5) - y) > 1.1) return false;
    return !Object.values(this.book.s.made).some(o => Math.hypot(o.x - x, o.z - z) < 14);
  }

  // More days than are gone through one by one: their weather all at once.
  #ages(days) {
    if (days > 0)
      for (const o of Object.values(this.book.s.made))
        if (o.done >= 1 && CABINS.includes(o.kind)) this.#wear(o, days, { lived: o.lives.length > 0 });
  }
  // ---- one day after another, wherever the traveller is
  #dawn(day) {
    const { book, trade, g } = this,
      { st } = g;
    for (const o of Object.values(book.s.made)) {
      if (o.done >= 1 && Math.hypot(o.x - st.x, o.z - st.z) < 60) o.seen = day;
      const r = hash(day, o.id.charCodeAt(1) * 31 + o.id.length + Math.round(o.x), 985),
        gone = day - (o.seen ?? o.day),
        node = trade.nearNode(o),
        N = trade.s.nodes[node.id],
        close = Math.hypot(node.x - o.x, node.z - o.z),
        who = () => trade.name('settlers');
      if (o.harm && o.done < 1) {
        if (N.hunger < 0.3) o.done = Math.min(1, o.done + 0.012);
        if (o.done >= 1) o.harm = 0;
        continue;
      }
      if (o.done < 1) continue;
      if (CABINS.includes(o.kind)) {
        // a cabin with a bed and a chest in it is somebody's: nobody takes it for left before a month is over
        if (
          !o.lives.length &&
          gone > (o.has?.length ? 30 : 10) &&
          r < (close < 600 ? 0.02 : 0.004) &&
          (o.worn ?? 0) < OPEN
        ) {
          o.lives = [who()];
          o.guest = o.owner === 'you' ? o.lives[0] : null;
          this.note('moved in', o, { name: o.lives[0], to: o.owner });
        } else if (o.lives.length && o.guest === null && r > 0.9985) {
          this.note('left', o, { name: o.lives[0] });
          o.lives = [];
        }
        this.#weather(o, day, gone, r);
        g.ownroom.dawn(o, day, gone);
        g.cabinet?.dawn(o, day);
        if (o.lives.length && o.owner === 'them') o.gift = Math.min(3, (o.gift ?? 0) + 0.04);
      }
      if (o.kind === 'farm') {
        if (!o.lives.length && day - o.day > 5 && r < 0.12) {
          o.lives = [who(), who()];
          o.guest = null;
          this.note('settled land', o, { name: o.lives.join(' and '), to: o.owner });
        }
        if (o.lives.length) {
          if (close < 1600) N.stock.food += 0.35;
          if (o.owner === 'you') o.store = Math.min(12, (o.store ?? 0) + 0.2);
        }
      }
      if (
        ['cabin', 'shaped', 'farm'].includes(o.kind) &&
        close < 700 &&
        o.owner === 'you' &&
        g.roads.opinion(N.side) < -0.3 &&
        r > 0.97
      ) {
        o.owner = N.side;
        o.guest = null;
        this.note('claimed', o, { by: N.side, to: 'you', what: o.kind, w: 2 });
      }
    }
  }
  // Whoever lives in it mends it as well, bit by bit, and that is seen just like what the traveller does.
  #wear(o, days, how) {
    if (how.lived && o.worn > 0.2) begin(o, this.day);
    o.worn = +age(o.worn ?? 0, days, how).toFixed(4);
    if (how.lived && o.worn <= 0.12) {
      finish(o, this.day);
      delete o.burnt;
    }
    ages(o, this.day);
  }
  // Rain, snow and the odd gale; and robbers, who look first, so that there is something to be seen before anything burns.
  #weather(o, day, gone, r) {
    const { st, roads } = this.g,
      blow = hash(day, 5, 991), // the same gale for everybody
      lived = o.lives.length > 0;
    this.#wear(o, 1, {
      lived,
      kept: gone < 8,
      season: Math.floor((day % YEAR) / (YEAR / 4)),
      storm: blow > 0.985 ? (blow - 0.985) / 0.015 : 0,
      turf: o.plan?.roof === 'grass',
    });
    if (o.owner !== 'you' || lived || Math.hypot(o.x - st.x, o.z - st.z) < 200) return;
    const G = roads.trade.s.gangs.find(
      G => !G.held && G.men.length && Math.hypot(G.x - o.x, G.z - o.z) < 700,
    );
    if (!G || day - (o.raided ?? -99) < YEAR) return void delete o.eyed;
    if (o.eyed === undefined) {
      if (r > 0.96) o.eyed = day;
    } else if (day - o.eyed > 4 && r > 0.9) this.#burn(o, day, G.boss, G);
  }
  // Never to the ground: it stands open and black until somebody mends it.
  #burn(o, day, by, G) {
    o.worn = Math.max(o.worn ?? 0, 0.78);
    o.burnt = 0.6;
    o.raided = day;
    delete o.eyed;
    delete o.warm;
    const e = this.note('burnt', o, { by, to: o.owner, what: o.kind, w: 2 });
    if (G) this.g.ownroom.robbed(o, G, day, e.id);
    this.book.touch();
  }
  // On coming near something of one's own.
  #seen(st) {
    for (const o of this.g.roads.works.near) {
      const d = Math.hypot(o.x - st.x, o.z - st.z);
      if (d > 26) break;
      if (o.owner !== 'you' || o.done < 1 || !CABINS.includes(o.kind) || o.lives.length) continue;
      const n = stage(o.worn ?? 0);
      if (o.burnt && o.toldOf !== o.raided) {
        o.toldOf = o.raided;
        o.told = n;
        return this.hint(
          'Somebody has been here and set fire to it. The walls stand, black, and it could be mended.',
          7,
        );
      }
      if (o.eyed !== undefined && o.warned !== o.eyed) {
        o.warned = o.eyed;
        return this.hint(
          'Footprints round the door that are not yours, and a mark cut into the post. Somebody has had a look at it.',
          7,
        );
      }
      if (n > (o.told ?? 0)) {
        o.told = n;
        return this.hint(WEAR[n], 7);
      }
    }
  }
  // Whoever lives in what was built.
  #dwellers(add, day) {
    const { roads } = this.g,
      { world, trade } = roads,
      part = day % 1;
    for (const o of roads.works.near) {
      if (!o.lives?.length || Math.hypot(o.x - this.g.st.x, o.z - this.g.st.z) > 160) continue;
      const side = trade.s.nodes[trade.nearNode(o).id].side,
        c = Math.cos(o.yaw),
        s = Math.sin(o.yaw);
      o.lives.forEach((name, i) => {
        const id = 2e5 + Number(o.id.slice(1)) * 4 + i,
          p = (world.s.people[id] ??= {
            id,
            name,
            folk: side,
            job: 'farmer',
            home: null,
            health: 1,
            bold: 0.4,
            born: -30,
            grudge: {},
            parents: [],
            keeps: o.id,
          });
        if (p.dead) return;
        const out = part > 0.02 && part < 0.66,
          u = o.kind === 'farm' ? 3 + 4 * hash(Math.floor(day * 20), i, 986) : i * 1.5 - 1.8,
          v = o.kind === 'farm' ? -5 + 9 * hash(i, Math.floor(day * 20), 987) : -(o.plan ? o.r + 1 : 3.6);
        if (!out && o.kind === 'farm') return;
        add(world, p, {
          x: o.x + u * c + v * s,
          z: o.z - u * s + v * c,
          yaw: o.yaw + 0.4 * i,
          act: out ? (o.kind === 'farm' ? 'farm-harvest' : 'chop-wood') : undefined,
          sit: out ? 0 : 1,
          gear: out && o.kind !== 'farm' ? GEAR.tool : GEAR.none,
          doing: 'farm',
        });
      });
    }
  }
  says(o, n) {
    const m = this.book.s.made[o.p.keeps];
    if (!m) return null;
    if (m.guest && m.ate > 1 && n % 3 === 2)
      return 'What was in the chest... I have had some of it. I will make it up to you. I said that to the chest as well.';
    if (m.guest)
      return n % 2
        ? 'Say the word and I will go. I would rather not.'
        : 'I thought nobody was coming back for it. Is it yours?';
    if (m.owner === 'them')
      return any(
        [
          'You are always welcome here. You know that.',
          'The roof held all winter.',
          'I put another shelf up.',
        ],
        n + o.p.id,
      );
    if (m.kind === 'farm')
      return any(
        [
          'Half of it goes to town. Some of it is yours, it is by the door.',
          'Good ground. Whoever chose it knew something.',
          'Mind the rows.',
        ],
        n + o.p.id,
      );
    return 'It keeps the rain out.';
  }

  // ---- every frame
  update(dt, { day, playing }) {
    // The pack is put down for as long as there is work in somebody's field.
    const { st, errands, life } = this.g,
      bare = errands?.kinds.hire.t || life?.now?.bare;
    st.pack = bare || life?.now?.light ? 0 : st.tent ? 1 : 2;
    st.slung = bare ? 0 : 1;
    this.felling.update(dt, day);
    const now = Math.floor(day);
    if (this.trade && now > this.dayOf) {
      const from = Math.max(this.dayOf + 1, now - 400);
      this.#ages(from - this.dayOf - 1);
      for (let d = from; d <= now; d++) this.#dawn(d);
      this.dayOf = now;
    }
    this.sip?.update(dt);
    for (const o of this.g.roads.works.near)
      if (o.malt !== undefined)
        o.stage = day - o.malt < MASH ? 'mash' : day - o.malt < RIPE ? 'wait' : 'ready';
    if (!playing) return;
    if ((this.look = (this.look ?? 0) - dt) < 0) {
      this.look = 1;
      this.#seen(this.g.st);
    }
    const { beasts } = this;
    if (beasts.closing && !this.warned) {
      this.warned = true;
      this.hint(
        this.g.st.bag.wood
          ? 'Something is pacing you, and it is not afraid. Light a fire.'
          : 'Something is pacing you, and it is not afraid. A fire would keep it off. Trees are wood.',
        7,
      );
    }
    if (!beasts.pack) this.warned = false;
  }
}
