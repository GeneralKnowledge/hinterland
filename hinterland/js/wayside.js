// The inns beside the road, far from any town, as one can see and visit them. Where they stand is crossings.js; how they live, who comes by and what a bed
// costs is base/inns.js, whether anybody is near or not; how they look is base/innyard.js. Here each is drawn as it is doing, its people are told where to
// stand, those who really stop there with their carts get a place in the yard, and whoever plays can sleep, eat, throw dice and buy there.
// `Lodge` is one of them: a Places (places.js), so the tables, the dice, the talk and the fights are the same as in a city's tavern.
import { Mason } from 'base/blocks.js';
import { houses, spotsOf, way, yard } from 'base/innyard.js';
import { BEDS } from 'base/inns.js';
import { crooked, boards } from 'base/handmade.js';
import { GEAR } from 'base/crowd.js';
import { ARMS } from 'base/arms.js';
import { REGULARS, OPEN, SHUT } from 'base/tavern.js';
import { bearing } from 'base/world.js';
import { hash } from 'base/random.js';
import { Places } from './places.js';
import { arm } from './wares.js';
import { inns } from './crossings.js';
import { covers, out as placed } from 'base/innplan.js';
import { sample } from './map.js';
import { yarn, bicker } from './yarns.js';

const SEEN = 480,
  FOLK = 170, // from how far one sees who is about
  TAG = 931,
  WALK = 1.25,
  SLOT = 0.06, // of a day: how long somebody keeps to one thing
  HOST = 700,
  SERVER = 701,
  OSTLER = 704,
  GUARD = 690, // and the next
  REGULAR = 705,
  MORNING = 0.03,
  DAGGER = ARMS.findIndex(a => a.name === 'a dagger'),
  DEF = { name: 'people of the road', wants: {}, arms: 0.6, dye: 9, sign: 3 },
  one = (l, k, n) => l[Math.floor(hash(k, n, 1984) * l.length)],
  cap = t => t[0].toUpperCase() + t.slice(1),
  { PI } = Math,
  D = Math.hypot;
const SAY = {
  host: [
    'I have thrown out bigger than you, and before breakfast.',
    'It is an honest house. If you find it is not, you tell me, and nobody else.',
    'Two roads, love. Everybody who wants to be somewhere else comes past my door.',
    'There were four husbands. The house is still here.',
    'The beer is mine, from the first sack to the last drop. If it is bad, that is mine as well.',
    'I take a little off the dice. Somebody has to pay for the stools.',
    'You may sleep in the lean-to for a coin. I would not. But you may.',
  ],
  few: [
    'It has been quiet. You can hear the carts not coming.',
    'I let the girl go. Told her it was only until spring.',
    'When the road moves you can stand at the door and watch your life go by a mile off.',
  ],
  guard: [
    'She says who goes and who stays. I only do the lifting.',
    'Leave your temper with your boots.',
    'I sleep across the strongbox. It is not comfortable.',
    'You are all right. Until she says you are not.',
    'Three of us. It has always been enough.',
  ],
  why: {
    fine: 'She paid my fine in Meridian. I have never found out how much it was, and she has never said.',
    cart: 'I came with a cart, and the cart went on without me. That was the best thing that cart ever did.',
    river: 'She pulled me out of the river by the hair. I have been here since.',
    winter: 'I asked for one night in the barn, in a bad winter. Nobody has asked me to leave yet.',
    army: 'I was in somebody’s army. She feeds better, and she knows my name.',
    born: 'I was born in that barn. Somewhere there on the left.',
  },
  unpaid: 'Paid? No. Not since the leaves came down. What of it?',
  server: [
    'Good room, long room, barn, lean-to. It goes down from there.',
    'They all have a story about the road. It is the same story.',
    'If you want something hot, say so before the carts come in.',
  ],
  ostler: [
    'Water first, then hay, then you. In that order.',
    'I know the donkeys better than the drivers. They change less.',
    'That one bites. The driver, I mean.',
  ],
  sheaf: [
    '“Arrows. A whole sheaf.” She counts your coin twice, and does not look at your quiver.',
    'You cannot see any difference. Behind you one of the guards has a fit of coughing.',
    '“Can one ever have too many?” says she, with a perfectly straight face.',
    'The guard at the door has had to go outside for a moment.',
    '“My best customer,” says she, and you believe she means it.',
  ],
};
const NIGHT = {
  fine: 'Morning. The curtains kept the light out, and somebody has put bread by the bed.',
  bed: 'Morning. Whoever had the other half of the bed has gone, and left it warm.',
  barn: 'Morning. There is straw in your ears, and it smells of beer.',
  shed: 'Morning. It rained in, and something with small feet ran over you, twice.',
};

class Lodge extends Places {
  // at: one of crossings.js
  constructor(side, at) {
    const { g } = side;
    super({
      at,
      g,
      name: at.id,
      kind: { gable: true, look: at.k, dyes: [3, 9, 11, 3] },
      stage: g.edge.stage,
      homes: g.edge.homes,
      folk: [],
      world: side.world,
      get people() {
        return g.roads.people;
      },
      get trade() {
        return g.roads.trade;
      },
      get now() {
        return g.date();
      },
      onNews: (...a) => g.hint(...a),
    });
    this.sand = at.sand; // where it never rains nobody thatches
    this.spots = spotsOf(at.plan, at);
    this.beds = { fine: BEDS.fine.name, bed: BEDS.bed.name, barn: this.of.barn ? BEDS.barn.name : 'the hay in the stable', shed: this.of.barn ? BEDS.shed.name : 'a place under the brewing roof' }; // prettier-ignore
    Object.assign(this, { side, at, drawn: {}, about: new Map(), t: 0 });
    for (const p of this.all) p.d = { ...p.spot, yaw: p.yaw };
  }
  plots() {
    const { at } = this.city;
    return Object.values(houses(at)).map((h, i) => {
      const [x, z] = turned(at, h.x, h.z);
      return {
        ...h,
        k: hash(i, Math.floor(at.k * 1e4), 1985),
        yaw: at.yaw + h.yaw,
        spot: { x, y: at.y + h.y, z },
      };
    });
  }
  get works() {
    const e = this.city.trade?.inns?.get(this.at.id);
    if (e && !e.tavern.names) e.tavern.names = i => this.person(REGULAR + i).name;
    return e?.open ? e : null;
  }
  get title() {
    return this.at.name;
  }
  // Out of the yard's own frame into the world, and back.
  to(x, z) {
    return turned(this.at, x, z);
  }
  back(X, Z) {
    const c = Math.cos(this.at.yaw),
      s = Math.sin(this.at.yaw),
      x = X - this.at.x,
      z = Z - this.at.z;
    return [x * c - z * s, x * s + z * c];
  }
  // Something in a house as hall.js or innyard.js has it, wherever this one's is, and whichever way round.
  part(p, x, z) {
    return this.world(p, x * p.flip, z);
  }
  // Where the straw is that is cheap to sleep in, and the bed under the open roof: a point in the world.
  get straw() {
    const { barn, stable } = this.of;
    return barn ? this.part(barn, -2.6, 0.6) : this.part(stable, 4.9, 0.8);
  }
  get shed() {
    const { barn } = this.of,
      { brewing: B } = this.at.plan;
    return barn ? this.part(barn, -3.4, 5.6) : this.to(...(B ? [B.x, B.z] : this.at.plan.fire));
  }
  // For places.js, whose spots are a place's own: here they become places in the world.
  on(p, x, z) {
    return this.world(p, x, z);
  }
  get dead() {
    return !this.works;
  }
  state(p) {
    const { w, snowed } = this.works,
      h = this.city.now % 1,
      night = h > SHUT || h < MORNING,
      n = w.inn.night,
      foot = night && n ? n.who.length : 0; // whoever came on foot sleeps where it is cheap
    if (w.storm) {
      const n = k => snowed.here.filter(g => g.bed === k).length;
      return p.P.state({ ...w.store, kept: w.kept, brew: w.brew.length, cards: w.storm.cards.length > 1, beds: { bed: n('bed'), barn: Math.min(9, n('barn')) } }); // prettier-ignore
    }
    return p.P.state({
      ...w.store,
      kept: w.kept,
      brew: w.brew.length,
      beds: {
        bed: night ? (w.beds?.bed ?? 0) : 0,
        barn: night ? Math.min(9, (w.beds?.barn ?? 0) + foot) : 0,
      },
    });
  }

  // ---------------------------------------------------------------- what stands there
  // One thing at a time, and only what has changed: { houses, shutters across the doors, the yard }.
  draw() {
    const { edge } = this.side.g,
      e = this.city.trade.inns.get(this.at.id);
    if (!e) return;
    const { w } = e,
      dead = w.shut !== null,
      kept = dead ? 0 : w.kept < 0.4 ? 0.3 : w.kept < 0.7 ? 0.6 : 1,
      make = (name, sig, f) => {
        if (this.drawn[name] === sig) return false;
        this.drawn[name] = sig;
        f(`${this.at.id} ${name}`);
        return true;
      };
    for (const p of this.all) {
      const done = make(p.kind, `${kept} ${dead}`, id => {
        const b = new Mason(p.k),
          { W, D } = p.P;
        crooked(b, { seed: p.k, years: 1.1 - 0.4 * kept, means: 0.2 + 0.4 * kept, W, D, H: 2.7, top: 6 }, q =>
          p.P.shell(q, { gable: !this.sand, k: p.k, kept, cloth: this.sand ? 6 : 3 }),
        );
        if (dead)
          for (const [x, z, wide] of [
            [p.plan.door[1][0], -D / 2 - 0.12, p.kind === 'tavern' || p.kind === 'rooms' ? 1.3 : 3],
          ]) {
            boards(b, x, 0.2, z, wide, 1.9, p.k);
            b.solidOnly([[x - wide / 2, 0, z - 0.1], [x + wide / 2, 0, z - 0.1], [x + wide / 2, 0, z + 0.1], [x - wide / 2, 0, z + 0.1], [x - wide / 2, 2, z - 0.1], [x + wide / 2, 2, z - 0.1], [x + wide / 2, 2, z + 0.1], [x - wide / 2, 2, z + 0.1]]); // prettier-ignore
          }
        const t = edge.homes.thing(id, p.d, b, { reach: Math.hypot(W, D) / 2 + 2 });
        t.rooms = [{ c: p.plan.hall.c, h: p.plan.hall.h }, ...(p.plan.more ?? [])];
      });
      if (done) return;
    }
    const hot = !this.of.barn && w.brew.length > 0;
    make('yard', `${kept} ${dead} ${hot}`, id => {
      const { at } = this,
        b = new Mason(at.k),
        arms = this.side.leaves(at).map(([x, z]) => this.back(at.x + x, at.z + z));
      yard(b, { ...at, g: (x, z) => sample(...this.to(x, z)) - at.y, kept, roads: arms, dead, hot });
      edge.homes.thing(id, { x: at.x, y: at.y, z: at.z, yaw: at.yaw }, b, { reach: at.plan.R + 6 });
    });
  }
  clear() {
    for (const k in this.drawn) this.side.g.edge.homes.drop(`${this.at.id} ${k}`);
    this.drawn = {};
    this.about.clear();
    this.city.folk = [];
    lightOff(this);
  }

  // ---------------------------------------------------------------- who is there
  person(i) {
    const { folk } = this.city,
      e = this.city.trade.inns.get(this.at.id),
      { w } = e,
      { names } = this.city.trade.set,
      guest = i >= REGULAR + REGULARS ? e?.snowed.guest(i - REGULAR) : null, // came in out of the snow
      job = { [HOST]: 'landlord', [SERVER]: 'keeper', [OSTLER]: 'ostler' }[i] ?? (guest ? { driver: 'carter', guard: 'guard', patrol: 'guard' }[guest.kind] : i >= REGULAR ? ['carter', 'pedlar', 'drover', 'hawker'][i % 4] : 'guard'), // prettier-ignore
      k = Math.floor(this.at.k * 1e4),
      name =
        guest ? guest.name : i === HOST ? w.host.name : i < SERVER ? w.guards[i - GUARD].name : one(names[0], i, k) + one(names[1], k + 1, i); // prettier-ignore
    if (folk[i]?.p.name !== name)
      folk[i] = {
        i,
        p: {
          id: i + 1,
          name,
          folk: 'road',
          job,
          home: null,
          health: 1,
          bold: job === 'guard' ? 1 : 0.6,
          grudge: {},
          parents: [],
          born: -(i === HOST ? w.host.age : 24 + 34 * hash(i, k, 1986)),
          rank: { [HOST]: 0.6, [SERVER]: 0.25, [OSTLER]: 0.2 }[i] ?? 0.3,
          ...(i === HOST ? { sex: 1, dye: 3, hood: 0 } : {}),
          of: this,
          at: i,
        },
      };
    return folk[i].p;
  }
  // Where one of them is to be at this hour: { key, place: a house or none, x, z, yaw, act ... } in the world, or null when they are not to be seen.
  goal(i, day) {
    const { w } = this.works,
      h = day % 1,
      k = Math.floor(day / SLOT),
      storm = w.storm,
      late = h > (storm ? 0.93 : SHUT) && h < 1 - MORNING,
      yardly = (q, o = {}) => {
        const [x, z] = this.to(q.x, q.z);
        return {
          key: `${q.x} ${q.z}`,
          x,
          z,
          yaw: this.at.yaw + q.yaw,
          act: q.act,
          high: q.high,
          seat: q.seat,
          ...o,
        };
      },
      inside = (kind, q, o = {}) => {
        const p = this.of[kind],
          [x, z] = this.world(p, q.x, q.z);
        return { key: `${kind} ${q.x} ${q.z}`, place: kind, x, z, yaw: p.yaw + q.yaw, act: q.act, high: q.high, seat: q.seat, ...o }; // prettier-ignore
      };
    if (storm && i >= REGULAR) return this.#stormy(i - REGULAR, inside, k);
    if (i >= GUARD && i < HOST) {
      const n = i - GUARD,
        turn = (n + Math.floor(day)) % 3,
        G = this.spots.guard,
        B = this.of.tavern.plan.spots.brawl;
      // nobody walks round the yard in that; and when it comes to blows two of them are there
      if (storm && n < 2 && storm.row) return inside('tavern', { ...B[n], z: B[n].z + (n ? 1.1 : -1), yaw: n ? 0 : PI, act: 'idle-foldarms' }); // prettier-ignore
      if (storm && turn && !late) return inside('tavern', { ...this.of.tavern.plan.spots.server[turn === 1 ? 1 : 3], act: 'idle-foldarms' }); // prettier-ignore
      if (turn === 0) {
        // the door by day, the end of the counter in the evening, and across the threshold of her room at night
        if (late) return inside('rooms', this.of.rooms.plan.spots.door[2], { key: 'watch', place: null, act: 'sitting-idle', seat: [0.12, 0.1] }); // prettier-ignore
        return h > OPEN
          ? inside('tavern', {
              x: 2.35 * this.of.tavern.flip,
              z: 3.6,
              yaw: 0.5 * this.of.tavern.flip,
              act: 'idle-foldarms',
            })
          : yardly(G.door);
      }
      if (turn === 1) {
        if (late) return null;
        return yardly(h > OPEN ? G.gate : [G.wood, G.grind, G.grind][k % 3]);
      }
      if (h > 0.9 || h < MORNING) return null;
      const q = G.round[k % G.round.length];
      return yardly({ x: q[0], z: q[1], yaw: 6.28 * hash(k, i, 1987), act: 'idle-listening' });
    }
    if (i === HOST) {
      if (w.own) return null; // whoever plays is the host (life/innkeeper.js)
      if (late) return null;
      const { sun, tend } = this.of.tavern.plan.spots;
      // an hour in the sun, among her herbs
      if (sun && !storm && h > 0.08 && h < 0.42 && k % 3 === 1) return inside('tavern', (k >> 2) % 2 ? sun : tend); // prettier-ignore
      if (h < OPEN && k % 4 === 0) return inside('rooms', this.of.rooms.plan.spots.host[k % 2]);
      if (h < OPEN && w.brew.length && k % 4 === 2)
        return this.of.barn
          ? inside('barn', this.of.barn.plan.spots.brewer[(k >> 2) % 2])
          : this.spots.brewer && yardly(this.spots.brewer[(k >> 2) % 2]);
      return inside('tavern', this.of.tavern.plan.spots.keeper[k % 3], { act: h > OPEN && k % 2 ? 'pour' : 'idle-foldarms' }); // prettier-ignore
    }
    if (i === SERVER) {
      if (w.help < 1 || late) return null;
      // she has never carried so much in one evening
      if (storm && h > 0.3) {
        const s = this.of.tavern.plan.spots,
          j = Math.floor(day / 0.012);
        return inside('tavern', j % 5 === 4 && s.fetch ? s.fetch : s.server[(j * 3) % 4], {
          act: 'serves',
        });
      }
      if (h < 0.4 && k % 3 === 0) return yardly(this.spots.well);
      return inside('tavern', this.of.tavern.plan.spots.server[k % 4], { act: k % 2 ? 'serves' : 'idle-listening' }); // prettier-ignore
    }
    if (i === OSTLER) {
      if (w.help < 2 || (h > 0.62 && h < 1 - MORNING)) return null;
      const l = this.of.stable.plan.spots.ostler;
      return inside('stable', l[k % l.length]);
    }
    const q = this.spot({ i, p: this.person(i) }, k, h, day);
    if (!q) return null;
    return { ...q, key: `${q.x} ${q.z}`, place: q.via ? q.place : null };
  }
  // Somebody who is snowed in: at the cards, on a stool, on the floor by the fire, on the stairs; or before the door, where they were put.
  #stormy(n, inside, k) {
    const { snowed } = this.works,
      g = snowed.guest(n);
    if (!g?.in) return null;
    const { spots } = this.of.tavern.plan,
      { row, cards, tale } = snowed.s,
      had = (this.seats ??= new Map()).get(n),
      want = g.out ? 'out' : row && (row.a === n || row.b === n) ? 'row' : g.bed ? { chair: 'chair', floor: 'floor', stairs: 'stairs' }[g.bed] : cards.includes(n) ? 'cards' : 'any'; // prettier-ignore
    if (!want) return (this.seats.delete(n), null); // in a bed, or in the straw
    if (want === 'out') {
      const [x, z] = this.of.tavern.plan.door[0];
      return inside('tavern', { x: x + 0.5, z: z - 0.4, yaw: PI, act: k % 2 ? 'angry' : 'idle-foldarms' }, { place: null, key: 'out' }); // prettier-ignore
    }
    if (want === 'row') {
      const a = row.a === n,
        [p, q] = a ? spots.brawl : [...spots.brawl].reverse();
      return inside('tavern', { ...p, yaw: Math.atan2(p.x - q.x, p.z - q.z), act: row.blows ? 'fighting-idle' : a ? 'angry' : 'reject' }); // prettier-ignore
    }
    const seats = [...spots.hearth, ...spots.sit, ...(cards.length ? [] : spots.dice)],
      pool = {
        cards: [...spots.dice, ...spots.sit],
        chair: [...(had && had.q.seat ? [had.q] : []), ...seats, ...spots.floor],
        floor: spots.floor,
        stairs: spots.steps ?? spots.floor,
        any:
          n % 5 === 0 ? [...spots.bar, ...seats, ...spots.floor] : [...seats, ...spots.bar, ...spots.floor],
      }[want],
      taken = new Set([...this.seats].filter(([i]) => i !== n && snowed.guest(i)).map(([, o]) => o.q));
    let q =
      had?.want === want && !(want === 'any' && spots.dice.includes(had.q) && cards.length) ? had.q : null;
    if (!q || taken.has(q)) q = pool.find(q => !taken.has(q)) ?? spots.floor.find(q => !taken.has(q));
    if (!q) return null;
    this.seats.set(n, { want, q });
    const says = tale?.i === n,
      h = i => hash(n, k, 2140 + i),
      low = spots.floor.includes(q),
      steps = spots.steps?.includes(q),
      act =
        g.bed === 'floor' ? 'sleeping' : steps || low ? (low && !g.bed && n % 3 ? (says ? 'idle-talking' : h(1) < 0.2 ? 'cheer-one-arms' : 'idle-listening') : 'sit-ground-idle') : !q.seat ? (says || h(1) < 0.4 ? 'idle-talking' : 'idle-listening') : g.bed ? 'sitting-idle' : says ? 'sitting-talking' : want === 'cards' ? (h(1) < 0.6 ? 'sitting-idle' : 'sitting-talking') : h(2) < 0.35 && g.drunk > 0.05 ? 'drink' : h(2) < 0.55 ? 'sitting-talking' : 'sitting-idle'; // prettier-ignore
    return inside('tavern', q, { act: this.can(act), key: `${want} ${q.x} ${q.z}`, high: q.seat ? (spots.hearth.includes(q) ? 0.6 : 0.76) : undefined, up: q.y }); // prettier-ignore
  }
  // The way from where somebody is to where they are going: out by one door, round whatever stands between, and in by the other.
  #way(from, to) {
    const doors = kind => {
        const p = this.of[kind];
        return p.plan.door.map(q => this.world(p, ...q));
      },
      l = from.place && from.place !== to.place ? doors(from.place).reverse() : [],
      m = to.place && from.place !== to.place ? doors(to.place) : [];
    m.push([to.x, to.z]);
    if (from.place && from.place === to.place) return m;
    const a = l.at(-1) ?? [from.x, from.z];
    l.push(...way(this.at.plan, this.back(...a), this.back(...m[0])).slice(1, -1).map(q => this.to(...q))); // prettier-ignore
    return [...l, ...m];
  }
  // Everybody, a step further. Whoever has nothing more to do here goes out of the gate, or to where they sleep, and is not seen after that.
  show(add, day) {
    const W = this.works;
    if (!W) return;
    const t = this.side.g.stage.U.uTime.value,
      dt = Math.max(0, t - this.t),
      still = dt > 1.5;
    this.t = t;
    const { about: on } = this,
      l = [HOST, SERVER, OSTLER, ...W.w.guards.map((_, i) => GUARD + i)];
    for (let i = 0; i < REGULARS; i++) l.push(REGULAR + i);
    const { storm } = W.w;
    if (storm) for (const g of storm.all) if (g.i >= REGULARS) l.push(REGULAR + g.i);
    if (!storm) {
      this.seats = null;
      for (const i of on.keys()) if (i >= REGULAR + REGULARS) on.delete(i);
    }
    for (const i of l) {
      const p = this.person(i);
      if (p.dead && day - p.dead > 1) p.dead = 0; // somebody else has come by now
      let e = on.get(i);
      const goal = p.dead ? null : this.goal(i, day);
      if (!e || still) {
        if (!goal) {
          on.delete(i);
          continue;
        }
        on.set(i, (e = { ...goal, goal, way: [] }));
        // somebody who has just got here comes in through the door
        const g = storm && i >= REGULAR ? W.snowed.guest(i - REGULAR) : null;
        if (g && !still && day - g.in < 0.012) {
          const [x, z] = this.to(...this.spots.gate);
          Object.assign(e, { x, z, place: null });
          e.way = this.#way(e, goal);
          e.to = goal.place;
        }
      } else if (goal?.key !== e.goal?.key) {
        const h = day % 1,
          asleep = storm && i >= REGULAR ? W.snowed.guest(i - REGULAR)?.bed : null,
          bed = asleep
            ? asleep === 'barn'
              ? this.of.barn
                ? 'barn'
                : 'stable'
              : 'rooms'
            : h > SHUT - 0.02
              ? i < HOST || i === HOST
                ? 'rooms'
                : this.of.barn
                  ? 'barn'
                  : 'stable'
              : null,
          [gx, gz] = this.to(...this.spots.gate);
        e.way = this.#way(e, goal ?? (bed ? { place: bed, x: this.of[bed].d.x, z: this.of[bed].d.z } : { place: null, x: gx, z: gz })); // prettier-ignore
        if (!goal && bed) e.way.pop();
        e.goal = goal;
        e.to = goal ? goal.place : bed;
      } else if (goal) e.goal = goal;
      let far = WALK * dt;
      const was = [e.x, e.z];
      while (far > 0 && e.way.length) {
        const [x, z] = e.way[0],
          d = D(x - e.x, z - e.z);
        if (d <= far) {
          [e.x, e.z] = e.way.shift();
          far -= d;
          if (!e.way.length) e.place = e.to ?? null;
        } else {
          e.x += ((x - e.x) * far) / d;
          e.z += ((z - e.z) * far) / d;
          e.yaw = Math.atan2(e.x - x, e.z - z);
          far = 0;
        }
      }
      const walks = e.way.length > 0;
      if (!walks && !e.goal) {
        on.delete(i);
        continue;
      }
      const q = e.goal,
        look =
          i === HOST
            ? { build: 1, tall: 1.05 }
            : i < HOST
              ? { build: 0.7, tall: 1.08, armed: !(storm && (e.place || e.to)) }
              : {}; // no swords over everybody's heads
      void was;
      add(this.side.world, p, {
        ...look,
        ...(!walks && q.up !== undefined ? { y: this.of.tavern.d.y + q.up } : {}),
        ...(walks ? { yaw: e.yaw } : { yaw: q.yaw, act: q.act, high: q.high, seat: q.seat }),
        x: e.x,
        z: e.z,
        gear: look.armed ? GEAR.sword : GEAR.none,
        doing: 'inn',
      });
    }
  }
  // Those from the road who have stopped here: { cart: where theirs stands, men: [where they sit or stand] }.
  stay(p, day) {
    if (!this.works) return null;
    if (this.works.w.storm) {
      // the cart stands where the snow stopped it, or in the yard; they are all inside (show)
      const w = this.city.trade.where(p, day);
      if (D(w.x - this.at.gate[0], w.z - this.at.gate[1]) > 130) return { cart: { x: w.x, z: w.z, yaw: w.yaw, still: true, left: true }, men: [] }; // prettier-ignore
      const C = this.spots.carts[p.id % this.spots.carts.length],
        [x, z] = this.to(C[0], C[1]);
      return { cart: { x, z, yaw: this.at.yaw + C[2], still: true }, men: [] };
    }
    const { parties } = this.city.trade.s,
      l = parties.filter(o => o.inn === this.at.id),
      n = l.indexOf(p),
      from = l.slice(0, n).reduce((v, o) => v + o.men.length, 0),
      h = day % 1,
      C = this.spots.carts[n % this.spots.carts.length],
      { well } = this.spots,
      [x, z] = this.to(C[0], C[1]),
      put = (u, v, yaw, o) => {
        const [X, Z] = this.to(u, v);
        return { x: X, z: Z, yaw: this.at.yaw + yaw, gear: GEAR.none, ...o };
      },
      [fx, fz] = this.spots.fire;
    return {
      cart: { x, z, yaw: this.at.yaw + C[2], still: true },
      men: p.men.map((m, i) => {
        const k = from + i;
        if (h > SHUT || h < MORNING) return null; // asleep, wherever they have paid for
        if (h > OPEN) {
          const a = (k * 6.283) / 7 + 0.5,
            r = k < 7 ? 1.7 : 2.6;
          return put(fx + Math.cos(a) * r, fz + Math.sin(a) * r, Math.atan2(Math.cos(a), Math.sin(a)), {
            sit: 1,
          });
        }
        return i % 2
          ? put(
              well.x + 0.8 * Math.cos(well.yaw) * ((k % 3) - 1),
              well.z - 0.8 * Math.sin(well.yaw) * ((k % 3) - 1),
              well.yaw,
              { act: 'idle-talking' },
            )
          : put(
              C[0] + 1.5 * Math.cos(C[2]) + 0.8 * i * Math.sin(C[2]),
              C[1] - 1.5 * Math.sin(C[2]) + 0.8 * i * Math.cos(C[2]),
              C[2] + 1.2,
              { act: 'interact' },
            );
      }),
    };
  }

  // ---------------------------------------------------------------- light and smoke
  lit(day) {
    const W = this.works,
      h = day % 1,
      l = [];
    if (!W || h < 0.55 || h > 0.985) return l;
    const at = (p, x, y, z) => {
      const [X, Z] = this.part(p, x, z);
      l.push({ x: X, y: p.spot.y + y, z: Z });
    };
    if (h < SHUT || W.w.storm) at(this.of.tavern, -1.6, 1.8, -5);
    if (h < 0.8 && W.w.help) at(this.of.stable, 1.2, 1.8, -4.4);
    at(this.of.rooms, 0.5, 1.8, -3.6);
    return l;
  }
  // The three chimneys, as outskirts.js wants whoever has a fire.
  get smokes() {
    const W = this.works;
    if (!W) return [];
    const { w } = W,
      { tavern: T, rooms: R, barn: B } = this.of,
      one = (p, pipe, home, k) => ({
        o: { ...p.d, k, kind: '' },
        to: (x, z) => this.world(p, x, z),
        stack: { pipe },
        home,
      });
    return [
      ...(w.store.wood > 0 ? [one(T, T.P.pipe, true, 1)] : []),
      ...(w.brew.length
        ? B
          ? [one(B, [5.3 * B.flip, 5.6, 1.2], true, 3)]
          : []
        : w.kept > 0.4
          ? [one(R, [-7.2 * R.flip, 6.2, 0.5], false, 2)]
          : []),
    ];
  }

  // ---------------------------------------------------------------- what can be done there
  barred(st) {
    const at = this.works?.w.you?.barred;
    return at !== undefined && this.city.now - at < 40 && !!st;
  }
  greets(st) {
    const { w } = this.works,
      E = w.host.name;
    if (this.barred(st))
      return `“Out,” says ${E}, without raising her voice. Two of the guards have stopped leaning.`;
    if (w.lean > 6) return `“Sit where you like,” says ${E}. “There is room enough.”`;
    return st.kit.sheaf
      ? `“Ah,” says ${E}. “The archer.”`
      : `${E} looks you up and down, and sees what you have in your purse. “Well?”`;
  }
  // What else there is on the page at the counter. act(f): f does it and gives back what is said then: a line, or [line, small].
  offers(st, act) {
    const W = this.works,
      { w } = W,
      S = w.store,
      { bag, kit } = st,
      l = [],
      day = Math.floor(this.city.now + 0.8),
      sell = (label, coin, small, give) => {
        if (bag.coin < coin) return l.push({ text: label, small: `${coin} coin. ${small}` });
        l.push({
          act: [
            `${label}, ${coin} coin`,
            act(() => {
              bag.coin -= coin;
              W.take(coin, 'goods');
              return give();
            }),
          ],
          small,
        });
        l.push({ text: '', small });
      };
    if (this.barred(st)) return l;
    l.push({ head: 'A place to sleep' });
    const mine = w.you?.bed && w.you.day === day ? w.you.bed : null;
    if (mine) l.push({ text: `${cap(this.beds[mine])} is yours tonight.` });
    else
      for (const k in BEDS) {
        const small = {
          fine: 'A bed with curtains, a fire of its own, and a door. First door under the gallery.',
          bed: 'Middle door. You may have to share it.',
          barn: 'Straw, and whoever else is in it. It is dry.',
          shed: this.of.barn
            ? 'Round the back, beside the midden. It is not dry.'
            : 'Beside the copper. Warm while she is brewing, and only then.',
        }[k];
        if (W.free(k) < 1) {
          l.push({ text: `${cap(this.beds[k])}: ${k === 'fine' && w.kept < 0.4 ? 'the rain comes in there now' : 'taken'}.` }); // prettier-ignore
          continue;
        }
        if (bag.coin < BEDS[k].coin) {
          l.push({ text: `${cap(this.beds[k])}, ${BEDS[k].coin} coin`, small });
          continue;
        }
        l.push({
          act: [
            `${cap(this.beds[k])}, ${BEDS[k].coin} coin`,
            act(() => {
              if (!W.bed(k, bag)) return 'Somebody else was quicker.';
              w.you = { ...w.you, bed: k, day };
              return k === 'shed' ? '“It is your back,” says she.' : '“Mind the step. There is always somebody who does not.”'; // prettier-ignore
            }),
          ],
        });
        l.push({ text: '', small });
      }
    l.push({ head: 'For the road' });
    if (kit.skin === undefined)
      sell('A waterskin', 3, 'Goatskin, and only a little of the goat. Five good swallows.', () => {
        kit.skin = 5;
        return 'She fills it for you at the well while you count out the coin.';
      });
    else if (kit.skin < 5)
      l.push({
        act: [
          'Have your waterskin filled',
          act(() => {
            kit.skin = 5;
            return '“Water is free. It is the only thing here that is.”';
          }),
        ],
      });
    if (S.food > 0.3)
      sell('Bread and cheese to take along', 2, 'Keeps for a week, if nobody looks at it.', () => {
        S.food -= 0.15;
        bag.food += 2;
        return 'Wrapped in a cloth that has been a shirt.';
      });
    const fish = this.from('fish'),
      deer = this.from('game');
    if (S.food > 0.3 && fish)
      sell('Two smoked fish', 2, `From ${fish}, down by the water. They keep.`, () => {
        S.food -= 0.15;
        bag.food += 2;
        return 'She ties them together by the tails, so that you can hang them from your belt.';
      });
    if (S.food > 0.3 && deer)
      sell(
        'Dried venison',
        4,
        `${deer} lives out there in the trees, and comes in when there is meat.`,
        () => {
          S.food -= 0.2;
          bag.food += 4;
          return 'You could mend a boot with it. It tastes better than that.';
        },
      );
    if (!st.arms.includes(DAGGER))
      sell(
        'A small knife',
        7,
        'Short and very fast. She has a drawer of them that people left behind.',
        () => {
          const was = st.sword;
          arm(st, DAGGER);
          st.sword = was;
          return 'There is a name scratched into the handle. It is not yours.';
        },
      );
    sell('A snare', 2, 'For whoever would rather have hare than beans.', () => {
      kit.snare = (kit.snare ?? 0) + 1;
      return 'Horsehair, and well made.';
    });
    sell('A sheaf of arrows', 3, 'You never seem to run out of arrows.', () => {
      kit.sheaf = (kit.sheaf ?? 0) + 1;
      return SAY.sheaf[Math.min(SAY.sheaf.length, kit.sheaf) - 1];
    });
    if (this.blade(st) && !(kit.keen > 30))
      sell('Your blade put to the stone', 2, `One of the guards does it. It bites harder for a while.`, () =>
        this.#whet(st),
      );
    l.push({
      act: [
        'Ask how the road is',
        act(() => {
          const bad = W.trade.inns.bad(st),
            g = W.w.seen;
          return [
            bad.length
              ? `“Keep your eyes open by ${bad.join(', and by ').replace(/^a farm/, 'the farm')}. Carts have been stopped there.”`
              : '“Quiet, from what I hear. Which is what they always say, before.”',
            g > 1.5 ? 'She has it from the drivers, who come by every day.' : g > 0.7 ? '' : 'She has not had many to ask, lately.', // prettier-ignore
          ];
        }),
      ],
      quiet: true,
    });
    return l;
  }
  // Who near by sells her fish or deer: their name, or null if nobody lives there now. what: 'fish' or 'game'.
  from(what) {
    const o = this.at.gives[what];
    return (o && this.side.g.edge.loners.who({ o }, 0, this.city.now)?.name) ?? null;
  }
  // What there is to eat that is hot: { name, says }.
  get dish() {
    const fish = this.from('fish'),
      deer = this.from('game'),
      day = Math.floor(this.city.now);
    if (deer && (!fish || day % 3 === 0))
      return {
        name: 'Venison and barley',
        says: `${deer} brought the deer in on foot. It was a long way for both of them.`,
      };
    if (fish)
      return day % 2
        ? {
            name: 'Fish from the pan, with bread',
            says: `${fish} pulled it out this morning. Mind the bones.`,
          }
        : {
            name: 'Fish stew',
            says: `Whatever ${fish} could not sell whole. It is better than the whole ones.`,
          };
    return this.sand
      ? { name: 'Flat bread and lentils', says: 'There is sand in it. There is sand in everything.' }
      : null;
  }
  blade(st) {
    return st.arms.some(i => ARMS[i].long > 0 && !ARMS[i].blunt && !ARMS[i].shot);
  }
  #whet(st) {
    st.kit.keen = 40;
    this.city.g.sound.clang(0.3);
    return 'Sparks, for as long as it takes to say a short prayer. He tries it on the hair of his arm, and nods.';
  }
  hands(st, l) {
    const W = this.works;
    if (!W || D(this.at.x - st.x, this.at.z - st.z) > this.at.plan.R + 12) return;
    const { w } = W,
      g = this.city.g,
      now = this.city.now,
      h = now % 1,
      near = (x, z, r, label, act, o) => {
        const d = D(x - st.x, z - st.z);
        if (d < r) l.push({ d: d * 0.6, label, act, ...o });
      },
      at = (kind, x, z) => this.world(this.of[kind], x, z),
      T = this.of.tavern.plan.spots;
    if (h < SHUT || h > 1 - MORNING) {
      if (!w.own)
        near(...this.part(this.of.tavern, 3.45, 0.35), 2.1, `Talk to ${w.host.name}`, () =>
          g.inn.counter(this),
        );
      const N = W.tavern.s.night;
      if (h > OPEN && N?.dice.length && Math.floor(now) === N.day && !this.fight && !this.barred(st))
        near(...at('tavern', T.dice.reduce((v, q) => v + q.x / T.dice.length, 0), T.dice.reduce((v, q) => v + q.z / T.dice.length, 0)), 2.2, 'Sit down to the dice', () => g.inn.dice(this)); // prettier-ignore
    }
    if (st.kit.skin >= 0 && st.kit.skin < 5)
      near(...this.to(...this.spots.at), 2.4, 'Fill your waterskin', () => {
        st.kit.skin = 5;
        g.hint('Cold enough to hurt your teeth.', 4);
      });
    else if (st.hp < 1)
      near(...this.to(...this.spots.at), 2.4, 'Drink from the well', () => {
        st.hp = Math.min(1, st.hp + 0.12);
        g.hint('Cold enough to hurt your teeth.', 4);
      });
    if (
      h > MORNING &&
      h < OPEN &&
      st.bag.coin > 1 &&
      this.blade(st) &&
      !(st.kit.keen > 30) &&
      !this.barred(st)
    )
      near(...this.to(...this.spots.grind), 2.6, 'Have your blade sharpened, 2 coin', () => {
        st.bag.coin -= 2;
        W.take(2, 'goods');
        g.hint(this.#whet(st), 6);
      });
    // the bed one has paid for
    const mine = !w.own && w.you?.bed && w.you.day === Math.floor(now + 0.8) ? w.you.bed : null;
    if (mine && (h > 0.4 || h < MORNING)) {
      const [x, z] = { fine: this.part(this.of.rooms, -3.6, 0.4), bed: this.part(this.of.rooms, 0.4, 0.4), barn: this.straw, shed: this.shed }[mine]; // prettier-ignore
      near(x, z, 2.6, 'Lie down', () => this.#night(st, mine));
    }
  }
  #night(st, kind) {
    const W = this.works,
      { g } = this.city,
      { bag } = st,
      r = () => W.trade.r('inns');
    let words = NIGHT[kind];
    if (kind === 'fine') bag.food++;
    // Nobody steals from the good room. In the straw it is known to happen, and out there it is usual.
    else if (bag.coin > 2 && r() < { bed: 0.03, barn: 0.12, shed: 0.35 }[kind]) {
      const n = 1 + Math.floor(Math.min(6, bag.coin * 0.3) * r());
      bag.coin -= n;
      words = `${words} And ${n} coin lighter.`;
    }
    delete W.w.you.bed;
    g.sleep(true, words, BEDS[kind].rest);
  }
  says(p, n) {
    const W = this.works;
    if (!W) return null;
    const { w } = W,
      i = p.at,
      pick = l => l[(n + Math.floor(9 * hash(i, 1, 1988))) % l.length],
      { snowed } = W,
      here = t => (this.of.barn ? t : t.replace('barn, lean-to', 'stable, and under the brewing roof').replace('barn', 'stable').replace('in the lean-to', 'beside the copper')); // prettier-ignore
    if (i >= REGULAR) {
      const t = this.#snowbound(i - REGULAR, n);
      if (t || i >= REGULAR + REGULARS) return t;
    }
    if (i === HOST && w.storm && !this.barred(true) && n % 2 === 0) {
      const all = snowed.here.length;
      return w.storm.saved && n % 4 ? `${snowed.called(w.storm.saved.at(-1)[0])} brought ${snowed.called(w.storm.saved.at(-1)[1])} in out of that. There is one who drinks for nothing tonight.` : `There are ${all} of you in here, and I have five beds. Nobody is going anywhere, so be nice.`; // prettier-ignore
    }
    if (
      (i === HOST || i === SERVER) &&
      w.snowed &&
      !w.storm &&
      this.city.now - w.snowed.day < 40 &&
      n % 3 === 2
    ) {
      const { n: all, out, saved, names } = w.snowed,
        call = id => snowed.called(id, { facts: { names } });
      return saved.length && n % 2 ? `When it snowed ${call(saved[0][0])} carried ${call(saved[0][1])} in here like a sack of beans. They come in together now.` : out.length ? `We had ${all} in here when it snowed. ${call(out[0])} had to go outside for a while.` : `We had ${all} in here when it snowed, and not one of them hit another. I am still thinking about it.`; // prettier-ignore
    }
    if (i === HOST)
      return this.barred(true)
        ? 'Out.'
        : here(pick(w.seen < 0.6 || w.lean > 5 ? [...SAY.few, ...SAY.host] : SAY.host));
    if (i < HOST) {
      if (w.lean > 6 && n % 3 === 0) return SAY.unpaid;
      return n % 3 === 1 ? here(SAY.why[w.guards[i - GUARD].why]) : pick(SAY.guard);
    }
    if (i === SERVER) return here(pick(SAY.server));
    if (i === OSTLER)
      return w.store.hay < 1 ? 'That is the last of the hay, and they keep coming.' : pick(SAY.ostler);
    return this.gossip(i - REGULAR, n);
  }
  // What one of those who are snowed in has to say: what has happened to them, or how it is with them now.
  #snowbound(n, k) {
    const { snowed } = this.works,
      g = snowed.s && snowed.guest(n);
    if (!g?.in) return null;
    if (g.bed) return g.drunk > 0.5 && k % 3 === 0 ? 'Mmmh. Five more. Put it on the... on the...' : null;
    if (g.out) return 'It is quite pleasant out here. You can tell her I said so.';
    const now = this.city.now,
      own = snowed.lives.life(g.id).moments.map(m => yarn(m, (id, m) => snowed.called(id, m), now)).filter(Boolean), // prettier-ignore
      is = [
        ...(g.lost > 4 ? [`I have lost ${g.lost} tonight. I had plans for that.`] : g.lost < -4 ? ['I like the snow. I hope it snows until spring.'] : []), // prettier-ignore
        ...(g.drunk > 0.6 ? ['I love everybody in here. Nearly everybody.'] : []),
        ...(g.party && g.i % 2 ? ['The cart is still out there. I can hear it getting heavier.'] : []),
        ...own.reverse(),
      ];
    return is.length ? is[k % is.length] : n < REGULARS ? null : 'I only came in to get warm.';
  }
  // Said aloud in the taproom, while whoever plays is there to hear it.
  #aloud() {
    const { snowed, w } = this.works,
      { eye } = this.side.g,
      T = this.of.tavern,
      s = w.storm;
    if (!s || D(T.d.x - eye.x, T.d.z - eye.z) > 13) return;
    const [x, z] = this.local(T, eye.x, eye.z);
    if (Math.abs(x) > 7.5 || Math.abs(z) > 5) return;
    const { row } = s,
      t = snowed.telling;
    if (row ? row.day === this.heardRow : !t || t.day === this.heardTale) return;
    if (row) this.heardRow = row.day;
    else this.heardTale = t.day;
    const o = this.spoken;
    if (o) this.city.onNews(o.text, row ? 7 : 9);
  }
  // What is being said so loud that the whole room hears it: { at: whose it is (person), text }, or null.
  get spoken() {
    const { snowed, w } = this.works ?? {},
      { row } = w?.storm ?? {},
      t = snowed?.telling;
    if (row) {
      const owed = row.a < REGULARS && row.b < REGULARS ? snowed.folk[row.b].owes[row.a] : 0,
        [a, b] = bicker(row.why, owed);
      return { at: REGULAR + row.a, text: `${snowed.name(row.a)}: “${a}” ${snowed.name(row.b)}: “${b}”` };
    }
    if (!t) return null;
    const e = t.news && this.city.trade.ledger.s.deeds.find(d => d.id === t.news),
      k = e && snowed.folk[t.i]?.know.find(k => k[0] === t.news),
      text = t.m ? yarn(t.m, (id, m) => snowed.called(id, m), this.city.now) : k ? this.heard({ e, from: k[1] }) : null; // prettier-ignore
    return (
      text && { at: REGULAR + t.i, text: `${snowed.name(t.i)}: “${text[0].toUpperCase() + text.slice(1)}”` }
    );
  }
  // Somebody here has been hit. With bare hands in the taproom that is a brawl, and hers to put up with; anything else is not.
  struck(p, hurt, st) {
    if (this.brawling(st) && p.at >= REGULAR) return (this.punched(p), false);
    const W = this.works,
      day = this.city.now,
      { people } = this.city;
    p.health -= hurt;
    this.side.world.wrong('road', -0.3);
    if (W) W.w.you = { ...W.w.you, barred: Math.floor(day) };
    for (const o of people.list)
      if (o.p.of === this && o.p.job === 'guard' && !o.dead) people.rouse(o, 'fight');
    bearing.of?.wicked(p.health < 0.05 ? 0.2 : 0.05);
    if (p.health > 0.05) return false;
    p.dead = day;
    this.side.g.ledger.note('killed at an inn', Math.floor(day), st.x, st.z, {
      by: 'you',
      who: p.name,
      what: this.at.name,
      w: 3,
    });
    if (p.at >= REGULAR + REGULARS) void 0;
    else if (p.at >= REGULAR) W && (W.tavern.s.folk[p.at - REGULAR].hurt = Math.floor(day) + 9);
    else W?.lose(p.at === HOST ? 'host' : p.at < HOST ? p.at - GUARD : null);
    return true;
  }
  update(dt, day, st, playing) {
    super.update(dt, day, st, playing);
    if (this.works) this.#aloud();
  }
  pens() {
    const p = this.of.stable;
    return !this.works
      ? []
      : this.#hens().concat(
          p.plan.spots.berth.slice(0, 4).map((q, i) => {
            const [x, z] = this.world(p, q.x, q.z),
              m = this.person(OSTLER);
            return { id: `${this.at.id}:stall:${i}`, x, y: p.spot.y, z, yaw: p.yaw, w: 2.1, d: 2.7, owner: { name: m.name, id: m.id }, city: this.at.id }; // prettier-ignore
          }),
        );
  }
  // Hers, for the pot and the eggs: loose about the yard by day, and not to be seen in a snowstorm.
  #hens() {
    const { plan } = this.at,
      { coop } = plan;
    if (!coop || this.works.w.storm) return [];
    const c = Math.cos(this.at.yaw),
      s = Math.sin(this.at.yaw),
      [x, z] = this.to(...coop),
      n = 3 + Math.floor(3 * hash(this.at.x, 71, 1986)),
      m = this.person(HOST),
      plots = [{ x: 0, z: 0, r: 0.8, w: 1.2, d: 1, yaw: this.at.yaw, seed: 0.5 }];
    for (const h of Object.values(plan.houses))
      for (const [a, b, lo, hi] of covers(h)) {
        const [u, v] = placed(h, (a + b) / 2, (lo + hi) / 2),
          dx = u - coop[0],
          dz = v - coop[1];
        plots.push({ x: dx * c + dz * s, z: -dx * s + dz * c, r: Math.hypot(b - a, hi - lo) / 2, w: b - a, d: hi - lo, yaw: this.at.yaw + (h.yaw ?? 0), seed: 0.5 }); // prettier-ignore
      }
    return [{ id: `${this.at.id}:hens`, x, y: this.at.y, z, yaw: this.at.yaw, w: 8, d: 8, keeps: [...Array(n).fill('hen'), 'cock'], plots, owner: { name: m.name, id: m.id }, city: this.at.id }]; // prettier-ignore
  }
}
const turned = (o, x, z) => {
  const c = Math.cos(o.yaw),
    s = Math.sin(o.yaw);
  return [o.x + x * c + z * s, o.z - x * s + z * c];
};
// Nothing to be seen inside any more.
const lightOff = lodge => {
  lodge.near = null;
  lodge.dark?.();
};

export class Wayside {
  constructor(g) {
    this.g = g;
    this.look = 0;
    const you = { road: 0 };
    this.world = {
      tag: TAG,
      s: { people: {}, folks: { road: { leader: null, regard: {} } }, parties: [], log: [], marks: [], places: {}, roads: {}, you, hour: 0 }, // prettier-ignore
      set: { folks: { road: DEF } },
      at: () => [],
      abroad: () => true,
      kin: () => 'human',
      age: p => -p.born,
      def: () => DEF,
      leader: () => null,
      fighters: () => [],
      own: () => you.road,
      you: () => you.road,
      wrong: (f, by) => (you.road = Math.max(-1, Math.min(1, you.road + by))),
      strike: (p, hurt) => p.of.struck(p, hurt, g.st),
      talk: ({ p }, n) => p.of.says(p, n),
    };
  }
  // Made once the roads are known.
  get all() {
    if (!this.lodges && this.g.roads?.trade) this.lodges = inns.map(o => new Lodge(this, o));
    return this.lodges ?? [];
  }
  // Which way the roads go from the fork beside one: [[x, z], ...].
  leaves(at) {
    return this.g.roads.trade.set.roads.flatMap(({ a, b, way }) => {
      const l = a === at.at ? way : b === at.at ? [...way].reverse() : null,
        q = l?.[Math.min(3, l.length - 1)];
      return q ? [[q[0] - l[0][0], q[1] - l[0][1]]] : [];
    });
  }
  clear() {
    for (const o of this.all) o.clear();
    this.world.s.you.road = 0;
  }
  far(o) {
    const { eye } = this.g;
    return D(o.at.x - eye.x, o.at.z - eye.z);
  }
  update(dt, st, playing) {
    const now = this.g.date();
    for (const o of this.all) {
      const d = this.far(o);
      if (d > SEEN + 60) {
        if (Object.keys(o.drawn).length) o.clear();
        continue;
      }
      if ((o.look = (o.look ?? 0) - dt) < 0 && d < SEEN) {
        o.look = 0.12;
        o.draw();
      }
      if (d < 110) o.update(dt, now, st, playing);
    }
  }
  show(add, day) {
    this.world.s.hour = day * 24;
    const { roads } = this.g;
    for (const o of this.all) {
      if (this.far(o) > FOLK) continue;
      o.show(add, day);
      const h = day % 1;
      if (o.works && !o.works.w.storm && h > OPEN && h < 0.86) {
        const [x, z] = o.to(...o.spots.fire);
        roads.fires.push({ x, y: roads.up(x, z), z, wide: 1, hot: 0.9 });
      }
    }
  }
  stay(p, day) {
    return this.all.find(o => o.at.id === p.inn)?.stay(p, day) ?? null;
  }
  around(x, z, r) {
    const l = [];
    for (const o of this.all) if (o.near !== undefined) o.around(x, z, r, l);
    return l;
  }
  hands(st) {
    const l = [];
    for (const o of this.all) o.hands(st, l);
    return l;
  }
  lit(day) {
    return this.all.filter(o => this.far(o) < 400).flatMap(o => o.lit(day));
  }
  chimneys() {
    return this.all.filter(o => this.far(o) < 700).flatMap(o => o.smokes);
  }
  pens() {
    return this.all.flatMap(o => o.pens());
  }
}
