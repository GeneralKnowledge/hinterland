// The houses of sworn brothers where one meets them, and what whoever is playing can do there: leave coin, grain or wood and have a letter for it, show a letter, buy and sell.
// Who they are, what is in their chests and what becomes of them is base/sworn.js; nothing of that is decided here. Nothing is kept either: the letters are in the book there, and a
// robber who takes everything one carries leaves them where they are.
//   post(h)          where a house is: beside the road, a little way outside the place
//   standing, show   its tents, and those who are at home (wayfarers.js draws both)
//   seat(o)          how their own place lies: the fort, and round it the huts and strips of those who belong to them (base/serfs.js, base/stronghold.js)
//   hands, says      what one can do there, and what they say on the road
import { hash } from 'base/random.js';
import { GEAR } from 'base/crowd.js';
import { told } from './told.js';
import { WORTH } from 'base/purses.js';
import { SWORN, prays } from 'base/sworn.js';
import { SEAT } from 'base/serfs.js';
import { creed, hue } from 'base/bonds.js';
import { YEAR } from 'base/world.js';
import { W as FW, D as FD, PLOT, ripe } from 'base/stronghold.js';
import { WORK } from 'base/fieldwork.js';

const { floor, hypot, sin, cos, atan2, min, max, ceil, abs } = Math,
  SEEN = 300,
  OUT = { city: 46, town: 74 }, // metres from the line where a city ends, and from the middle of a town
  SORTS = ['coin', 'food', 'wood'], // what one can have in a bag
  CALL = { coin: 'coin', food: 'food', wood: 'wood' },
  of = (n, k) => (k === 'coin' ? `${n} coin` : `${n} of ${CALL[k]}`),
  WANTS = { strong: 'somebody young, with a strong back', land: 'somebody who has worked the land', craft: 'somebody who can make things with their hands' }, // prettier-ignore
  any = (l, a, b = 0) => l[floor(hash(a, b, 2117) * l.length)];
export class Brothers {
  constructor(g) {
    this.g = g;
    this.posts = new Map();
    this.seats = new Map();
    this.stood = '';
  }
  get trade() {
    return this.g.roads.trade;
  }
  get sworn() {
    return this.trade?.sworn;
  }
  clear() {
    this.posts.clear();
    this.seats.clear();
  }
  #name(id) {
    return this.g.roads.name1(id);
  }
  // Beside the road that most leads to, where there is room for two tents. Asked only once somebody is near enough to see it.
  post(n) {
    const own = this.sworn.at(n.id)?.[0];
    if (own?.seat?.node === n.id) return this.seat(own).post;
    const was = this.posts.get(n.id),
      { st } = this.g,
      now = this.g.stage.U.uTime.value;
    // what else stands there is only known once somebody comes nearer: until then it is looked at again now and then
    if (was && (hypot(was.x - st.x, was.z - st.z) < 150 || now - was.seen < 1.5)) return was;
    const { g, trade } = this,
      c = n.kind === 'city' && g.cities.find(c => hypot(c.at.x - n.x, c.at.z - n.z) < 60),
      out = a =>
        c ? c.site.outside(a.x - c.at.x, a.z - c.at.z) - OUT.city : hypot(a.x - n.x, a.z - n.z) - OUT.town,
      shut = (X, Z) => g.stage.inWall?.(X, g.roads.up(X, Z) + 0.5, Z),
      free = (x, z) =>
        !g.edge?.outside?.test(x, z, 7) && // somebody has a hut there, or a stall
        !g.roads.people.aside?.near(x, z, 6).length &&
        !g.grove.around(x, z, 5).length &&
        [0, 1, 2, 3, 4, 5, 6, 7].every(k => !shut(x + 4.5 * sin(k * 0.785), z + 4.5 * cos(k * 0.785)));
    let best = null;
    for (const [i] of trade.ends[n.id] ?? []) {
      const w = trade.ways[i],
        back = w.b === n.id,
        at = m => trade.on(i, back ? w.long - m : m);
      for (let m = 20, k = 0; m < w.long - 20 && k < 40 && !best; m += 5) {
        const a = at(m);
        if (out(a) < 0) continue;
        k++;
        const b = at(m + 2),
          l = hypot(b.x - a.x, b.z - a.z) || 1,
          [ux, uz] = [(b.x - a.x) / l, (b.z - a.z) / l];
        for (const side of hash(floor(n.x), 1, 2118) < 0.5 ? [1, -1] : [-1, 1]) {
          const x = a.x - uz * 9 * side,
            z = a.z + ux * 9 * side;
          if (abs(g.roads.up(x, z) - g.roads.up(a.x, a.z)) > 1.6 || !free(x, z)) continue;
          best = { x, z, road: a, seen: now, yaw: atan2(x - a.x, z - a.z) }; // yaw: looking at the road
          break;
        }
      }
      if (best) break;
    }
    if (best) this.posts.set(n.id, best);
    return best;
  }
  // How it lies never changes as long as it stands. The gate looks to the nearest road.
  seat(o) {
    const { x, z, since } = o.seat,
      key = `${o.id} ${since} ${x}`;
    if (this.seats.has(key)) return this.seats.get(key);
    const { g, trade } = this,
      up = g.roads.up;
    let a = trade.node[o.seat.node],
      d = 1e9;
    for (let i = 0; i < trade.ways.length; i++)
      for (let m = 0; m < trade.ways[i].long; m += 30) {
        const q = trade.on(i, m),
          e = hypot(q.x - x, q.z - z);
        if (e < d) ((d = e), (a = q));
      }
    const yaw = atan2(x - a.x, z - a.z),
      y = up(x, z),
      out = (turn, far) => ({ x: x - sin(yaw + turn) * far, z: z - cos(yaw + turn) * far, yaw: yaw + turn }),
      level = (p, w, most) => [[-w, -w], [w, -w], [w, w], [-w, w]].every(([u, v]) => abs(up(p.x + u, p.z + v) - up(p.x, p.z)) < most) && abs(up(p.x, p.z) - y) < 7, // prettier-ignore
      farms = [];
    for (let i = 0; i < 10 && farms.length < ceil(SEAT.most / SEAT.to) + 1; i++) {
      // alternately on one side and the other, and not before the gate
      const turn = (i % 2 ? -1 : 1) * (0.72 + 0.58 * floor(i / 2)) + 0.08 * (hash(i, floor(x), 2150) - 0.5),
        field = out(turn, 47 + 3 * hash(i, floor(z), 2151)),
        hut = out(turn + 0.14, 31 + 2 * hash(i, floor(z), 2152));
      if (level(field, 9, 2.6) && level(hut, 2, 1.1)) farms.push({ field, hut: { ...hut, yaw: hut.yaw + 0.5 * (hash(i, floor(x), 2153) - 0.5) } }); // prettier-ignore
    }
    const gate = out(0, FD + 1),
      it = { x, z, yaw, farms, post: { ...gate, yaw, road: out(0, FD + 9), seat: true } };
    this.seats.set(key, it);
    return it;
  }
  // What is in use of it: as many farms as there are people for, and one is broken in before anybody comes.
  #farms(o) {
    return this.seat(o).farms.slice(0, max(1, this.sworn.serfs.farms(o.seat)));
  }
  // No tree is left standing there. r: how wide it is.
  test(x, z, r = 0) {
    for (const o of this.sworn?.serfs.seats ?? []) {
      if (hypot(o.seat.x - x, o.seat.z - z) < 62 + r) return true; // nobody is to come near it unseen
    }
    return false;
  }
  #near(at, r) {
    return (this.sworn?.lodges ?? [])
      .filter(l => hypot(l.n.x - at.x, l.n.z - at.z) < r + (l.o.seat?.node === l.n.id ? 1400 : 900))
      .map(l => ({ ...l, at: this.post(l.n) }))
      .filter(l => l.at && hypot(l.at.x - at.x, l.at.z - at.z) < r);
  }
  // From the road: to the right and back.
  #spot(P, a, b) {
    return { x: P.x + cos(P.yaw) * a + sin(P.yaw) * b, z: P.z - sin(P.yaw) * a + cos(P.yaw) * b };
  }
  standing(at) {
    const day = this.g.date();
    this.#clears();
    return this.#near(at, 420).flatMap(({ o, h, at: P }) => {
      if (!P.seat)
        return [-3.4, 3.4].slice(0, 1 + (h.men.length > 3)).map((a, i) => ({ id: `sworn ${o.id} ${h.node} ${i}`, kind: 'tent', ...this.#spot(P, a, 2.4), yaw: P.yaw - a * 0.05, done: 1, dye: 0 })); // prettier-ignore
      const S = this.seat(o),
        id = `seat ${o.id} ${o.seat.since}`;
      return [
        { id, kind: 'fort', x: S.x, z: S.z, yaw: S.yaw, wood: 24, done: o.seat.walls, to: o.faith.to },
        ...this.#farms(o).flatMap(({ field, hut }, i) => [
          {
            id: `${id} f${i}`,
            kind: 'plot',
            ...field,
            done: 1,
            turn: i,
            day: floor(day / 5) * 5,
            sig: floor(day / 5),
          },
          { id: `${id} h${i}`, kind: 'shanty', ...hut, done: 1, seed: hash(i, floor(S.x), 2154), years: 0.3 + 0.7 * hash(i, 1, 2155) }, // prettier-ignore
        ]),
      ];
    });
  }
  // The trees go when they come, and come back once nobody is there.
  #clears() {
    const now = this.sworn.serfs.seats.map(o => `${o.seat.x},${o.seat.z}`);
    if (now.join(' ') === this.stood) return;
    const was = this.stood.split(' ').filter(Boolean);
    this.stood = now.join(' ');
    for (const q of [...now.filter(q => !was.includes(q)), ...was.filter(q => !now.includes(q))]) {
      const [x, z] = q.split(',').map(Number);
      this.g.grove.renew(x, z, 70);
    }
  }
  // Two stand before it and keep an eye on the road; the others mend, talk, and kneel when the sun comes up and goes down.
  show(put, day, add) {
    for (const o of this.sworn?.serfs.seats ?? [])
      if (hypot(o.seat.x - this.g.st.x, o.seat.z - this.g.st.z) < SEEN) this.#bound(o, day, add);
    for (const { o, h, n, at: P } of this.#near(this.g.st, SEEN)) {
      const hour = day % 1,
        pray = hour < 0.06 || (hour > 0.6 && hour < 0.66),
        night = hour > 0.74;
      h.men.slice(0, 7).forEach((m, i) => {
        const turn = floor(day * 30 + 9 * hash(m.i, 1, 2119)),
          t = k => hash(m.i, turn, 2120 + k),
          door = i < (night ? 1 : 2),
          over = P.seat && i === 2 && hour > 0.1 && hour < 0.6, // one of them is out where the others work
          [a, b] = door
            ? [(i ? 1.1 : -1.1) * (P.seat ? 1.5 : 1), P.seat ? -1.8 : -2.6]
            : P.seat
              ? [-6 + 2.4 * (i - 2) + t(1), 5 + 8 * t(2)]
              : [-4 + 2 * (i - 2) + t(1), 0.2 + 1.4 * t(2)],
          F = over && this.#farms(P.seat && o)[floor(day * 6) % this.#farms(o).length].field,
          s = F ? { x: F.x - sin(F.yaw) * (PLOT.d / 2 + 1.2), z: F.z - cos(F.yaw) * (PLOT.d / 2 + 1.2) } : this.#spot(P, a, b); // prettier-ignore
        if (night && !door && i % 3) return; // in the tent
        put(
          {
            id: `house ${o.id} ${h.node}`,
            side: o.id,
            sworn: o.id,
            kind: 'sworn',
            lodge: true,
            men: h.men,
            x: P.x,
            z: P.z,
            px: P.x,
            pz: P.z,
            load: {},
          },
          m,
          {
            ...s,
            yaw: F ? F.yaw + Math.PI : P.yaw + (door ? 0 : pray ? 0 : 6.28 * t(3)),
            lodge: h.node,
            ...(door || F ? { act: F ? 'idle-foldarms' : undefined } : pray ? { act: 'pray', gear: GEAR.none } : { act: ['idle-talking', 'mend', 'idle-foldarms', 'fixing-kneeling'][floor(4 * t(4))], gear: GEAR.none }), // prettier-ignore
          },
        );
      });
      void n;
    }
  }

  // Those who belong to them: in the strips while it is light, stones for the wall as long as there is one to build, and in the huts when it is dark.
  #bound(o, day, add) {
    const { roads } = this.g,
      hour = day % 1,
      farms = this.#farms(o),
      S = this.seat(o),
      carries = o.seat.walls < 1;
    if (!farms.length) return;
    o.seat.serfs.forEach((m, i) => {
      const f = farms[floor(i / SEAT.to) % farms.length],
        turn = floor(day * 22 + 9 * hash(m.i, 1, 2156)),
        t = k => hash(m.i, turn, 2157 + k),
        dark = hour > 0.66 || hour < 0.02,
        rest = !dark && hour > 0.57;
      if (dark && (hour > 0.74 || i % 3)) return; // indoors
      const b = roads.body({ id: `bound ${o.id}`, side: 'free', kind: 'helpers' }, { i: m.i, n: m.n, tier: 0, hp: m.hp ?? 1 }); // prettier-ignore
      b.party = null;
      b.bound = { o: o.id, m };
      Object.assign(b.p, {
        dye: [8, 9, 11][m.i % 3],
        born: floor(m.born / YEAR),
        bound: hue(o.id),
        order: o.id,
      });
      let at;
      if (dark || rest) {
        const a = f.hut.yaw + 1.1 * ((i % SEAT.to) - 1.5);
        at = { x: f.hut.x - sin(a) * 3.4, z: f.hut.z - cos(a) * 3.4, yaw: a + Math.PI, act: ['sit-ground-idle', 'mend', 'sit-ground-idle', 'idle-subtle'][i % SEAT.to] }; // prettier-ignore
      } else if (carries && i % 3 === 0) {
        const [a, c] = [-7 + 14 * t(1), -FD - 1.6 - 2 * t(2)];
        if (abs(a) < 4) return;
        at = { x: S.x + cos(S.yaw) * a + sin(S.yaw) * c, z: S.z - sin(S.yaw) * a + cos(S.yaw) * c, yaw: S.yaw + Math.PI, act: t(3) < 0.5 ? 'pick-up' : 'fixing-kneeling' }; // prettier-ignore
      } else {
        const r = floor(6 * t(1)),
          u = (r + 0.5) * (PLOT.w / 6) - PLOT.w / 2 + 1,
          v = (0.8 * t(2) - 0.4) * PLOT.d,
          { work } = ripe(day, floor(r / 2) + farms.indexOf(f)),
          l = WORK[work] ?? WORK.plough,
          { x, z, yaw } = f.field;
        at = { x: x + cos(yaw) * u + sin(yaw) * v, z: z - sin(yaw) * u + cos(yaw) * v, yaw: yaw - Math.PI / 2, act: l[floor(l.length * t(4))] }; // prettier-ignore
      }
      add(roads.world, b.p, { armed: false, gear: GEAR.none, ...at });
    });
  }
  // Somebody who belongs to them is hurt. To them that is damage.
  struck(p, { o: id, m }, hurt) {
    const { g, sworn } = this,
      o = sworn.of(id);
    m.hp = (m.hp ?? 1) - hurt;
    p.health = max(0, m.hp);
    g.roads.world.wrong(p.folk, m.hp <= 0.05 ? -0.25 : -0.1);
    if (o && m.hp <= 0.05 && o.seat?.serfs.includes(m)) {
      sworn.serfs.dies(o, m, 'killed', 'you');
      o.cross = floor(this.trade.day);
    }
    if (m.hp > 0.05) return false;
    p.dead = g.date();
    return true;
  }
  // One of the brothers, near enough to see what is going on there.
  #watched(o, at) {
    return this.g.roads.people.list.find(q => q.p.livery && !q.dead && hypot(q.x - at.x, q.z - at.z) < 24 && this.g.roads.bodies.get(q.p.id)?.m.sworn === o.id)?.p; // prettier-ignore
  }
  tied(o, m, p) {
    this.g.errands.talk(() => {
      const from = this.#name(m.from),
        here = o.seat?.serfs.includes(m),
        seen = this.#watched(o, this.g.st),
        years = floor((this.trade.day - m.since) / YEAR),
        text = [
          {
            hungry: `“There was nothing at ${from} that winter. They had bread. You do not ask for the rest of it until you have eaten.”`,
            burnt: `“We had a farm at ${from}. It burnt. Here there is a wall, so here I am.”`,
            born: '“I was born behind that wall. My mother came for bread, they say, so I am theirs as well.”',
            sold: '“Somebody took coin for me at that gate. I was told that there was a bed here. There is a bed here.”',
            nothing: `“I had nothing at ${from}. Now I have nothing here, but they have written it down.”`,
          }[m.why],
          m.why === 'born'
            ? `That is ${years} years now.`
            : years > 0
              ? `That was ${years === 1 ? 'a year' : `${years} years`} ago.`
              : 'That was not long ago.',
        ],
        replies = [];
      if (!here) return { name: p.name, text: ['“I do not belong here any more. Let me go past.”'], replies };
      replies.push(['“What is it like?”', () =>
        seen ? `They look at ${seen.name}. “It is good here. We are well looked after.”`
        : m.back ? `“I have been outside for a day. They had horses. ${o.seat.hard > 0.5 ? 'Everybody had to come and watch, afterwards.' : 'They only looked at me, and that was enough.'}”`
        : o.seat.hard > 0.55 ? '“Of three sheaves, two are theirs. Then they come and ask why there is so little in our pot.”'
        : m.woe > 0.4 ? '“I know how far it is to the trees. I have counted it. That is all, I have only counted it.”'
        : '“They leave us enough, and nobody burns anything down. I only may not go and see my sister.”']); // prettier-ignore
      replies.push(['“What do you hold with, here?”', () => `“${creed(o.seat.word, seen ? 1 : (o.seat.faith ?? 0.2), hash(m.i, 1, 2161), hash(m.i, floor(this.trade.day), 2162))}”`]); // prettier-ignore
      replies.push(['“A year and a day?”', () => `“Whoever is gone for a year and a day is nobody’s. So they say. ${(o.runs ?? []).length ? `${o.runs.at(-1).n} is counting, wherever that is.` : 'I have not met anybody who is.'}”`]); // prettier-ignore
      replies.push(['“Come with me. I know a way.”', () => {
        if (seen) return `“Not so loud.” ${seen.name} has turned round, and is looking at you both.`;
        if (m.woe < 0.15) return '“And then? There I am in the wood, with you. No. But thank you for asking.”';
        if (!this.trade.brought.room) return '“There are three behind you already. One sees you from here to the road.”';
        this.g.along.from(p, this.trade.belongs.leads(m.i, 'ran'));
        return 'They put down what they are holding, very carefully, as if it could call out. “You go first. If a white cloak looks at us, I have never seen you.”'; // prettier-ignore
      }]); // prettier-ignore
      return {
        name: `${p.name}, one of ${this.trade.belongs.of(m.i)?.word ?? 'breadfolk'} of ${o.name}`,
        text,
        replies,
      };
    });
  }

  // ---------------------------------------------------------------- what one can do there
  hands(st) {
    const { g, trade } = this,
      l = [];
    if (!trade || st.savage || g.roads.people.hunted) return l;
    for (const q of g.roads.people.list) {
      if (!q.p.livery || q.dead || q.fray || q.net?.fight) continue;
      const d = hypot(q.x - st.x, q.z - st.z),
        o = d < 3.2 && this.sworn.of(g.roads.bodies.get(q.p.id)?.m.sworn);
      if (!o) continue;
      l.push({ d: d * 0.5, label: `Talk to ${q.p.name}, of ${o.name}`, act: () => this.talk(o, q.lodge ? this.sworn.at(q.lodge)?.[1] : null, q.p) }); // prettier-ignore
    }
    for (const q of g.roads.people.list) {
      if (!q.p.order || q.dead || q.fray) continue;
      const d = hypot(q.x - st.x, q.z - st.z),
        b = d < 3 && g.roads.bodies.get(q.p.id)?.bound,
        o = b && this.sworn.of(b.o);
      if (o) l.push({ d, label: `Talk to ${q.p.name}`, act: () => this.tied(o, b.m, q.p) });
    }
    return l;
  }
  // What they have for whoever is playing.
  letters(o) {
    return this.sworn.letters.filter(l => l.o === o.id && l.who === 'you');
  }
  talk(o, h, p) {
    this.g.errands.talk(() => this.page(o, h, p));
  }
  page(o, h, p) {
    const { g, sworn, trade } = this,
      name = `${p.name}, of ${o.name}`,
      { bag } = g.st,
      mine = this.letters(o);
    if (!sworn.willing(o))
      return {
        name,
        text: ['“You have our dead on your hands. Walk on, while I am still only talking.”'],
        replies: [],
      };
    const others = o.houses.filter(q => q !== h).map(q => this.#name(q.node)),
      where = others.length ? others.join(', ').replace(/, ([^,]*)$/, ' or $1') : null,
      ask = ['“What is this order?”', () => [`“We ${prays(o.faith)}, and we keep the road. We own nothing. ${o.name.replace(/^the/, 'The')} own${/s$/.test(o.name) ? '' : 's'} a good deal, but that is another matter.”`, this.#tells(o)].filter(Boolean)]; // prettier-ignore
    if (!h)
      return { name, text: [`“Walk with us, if it is your way too. Nobody has to walk it alone.”`, mine.length ? `“Your letter is good at every house of ours: ${o.houses.map(q => this.#name(q.node)).join(', ')}.”` : `“If you carry more than you would like to lose, leave it at a house of ours. There is one at ${this.#name(o.houses[0]?.node)}.”`], replies: [ask] }; // prettier-ignore
    const k = sworn.cut(h.node),
      text = [
        where
          ? `“Leave it here, and have it at ${where}. All you carry is a letter, and nobody has ever been killed for a letter.” Of twenty they keep ${max(1, Math.round(20 * k))}.`
          : '“There is only this house so far. What you leave here is safe here.”',
      ],
      replies = [];
    for (const l of mine) {
      const due = floor(l.n - (l.at === h.node ? 0 : l.cut)),
        there = floor(l.what === 'coin' ? h.coin : h.store[l.what]);
      text.push(`You have a letter from ${this.#name(l.at)}, for ${of(due, l.what)}.`);
      if (due > 0)
        replies.push([
          `Show the letter for ${of(due, l.what)}`,
          () => {
            if (there < 1)
              return `“It is good, and we have none of it here. They will bring some. Or ask at ${where ?? 'the door again tomorrow'}.”`;
            const got = sworn.pays(l, h.node);
            bag[l.what] = (bag[l.what] ?? 0) + got;
            return got >= due ? `They hold it beside another half of the same sheet, and the edges fit. ${of(got, l.what)}, counted on the table.` : `“${of(got, l.what)}. That is all there is here today. The rest stays on your letter.”`; // prettier-ignore
          },
        ]);
    }
    for (const w of SORTS) {
      const has = floor(bag[w] ?? 0);
      if (has < 2) continue;
      const sizes = [...new Set([has, floor(has / 2)])].filter(n => n > 1);
      for (const n of sizes) {
        const cut = max(1, Math.round(n * k));
        if (n - cut < 1) continue;
        replies.push([`Leave ${of(n, w)}, for a letter worth ${n - cut}`, () => (sworn.leaves(h.node, 'you', n, { what: w }) ? ((bag[w] -= n), any([`They tear a sheet in two, crookedly, and give you one half. “The other goes to every house we have.”`, '“It is written twice. If you lose it, come and tell us your name, and where you were born.”'], o.master ?? 1, n)) : '“Not today.”')]); // prettier-ignore
      }
    }
    // they buy what a place has too much of, and sell what it lacks
    for (const w of ['food', 'wood']) {
      const has = floor(bag[w] ?? 0),
        n = min(has, 10, floor((h.coin - 5) / (WORTH[w] * SWORN.under))),
        pays = floor(n * WORTH[w] * SWORN.under),
        m = min(10, floor(sworn.spare(o, h, w)), floor((bag.coin ?? 0) / (WORTH[w] * SWORN.over))),
        costs = ceil(m * WORTH[w] * SWORN.over);
      if (n > 1 && pays > 0) replies.push([`Sell them ${of(n, w)} for ${pays} coin`, () => (sworn.buys(h, w, n, pays), (bag[w] -= n), (bag.coin += pays), '“It is wanted somewhere. We need not know where yet.”')]); // prettier-ignore
      if (m > 1) replies.push([`Buy ${of(m, w)} for ${costs} coin`, () => (sworn.buys(h, w, -m, -costs), (bag[w] = (bag[w] ?? 0) + m), (bag.coin -= costs), '“Somebody brought that in this week. It never had to go anywhere.”')]); // prettier-ignore
    }
    // and whoever belongs to them has a price
    if (o.seat?.node === h.node && o.seat.serfs.length) {
      const m = o.seat.serfs.reduce((a, q) => (q.woe > a.woe ? q : a));
      text.push(`${o.seat.serfs.length === 1 ? 'One person belongs' : `${o.seat.serfs.length} people belong`} to this place, with what they grow. They are called ${trade.belongs.of(m.i)?.word ?? 'breadfolk'}.`); // prettier-ignore
      if ((bag.coin ?? 0) >= SEAT.price) replies.push([`Pay ${SEAT.price} coin, so that ${m.n} may go home`, () => (sworn.serfs.frees(o, m, 'you'), (bag.coin -= SEAT.price), `“${m.n}? That one is always looking at the trees.” They cross out a line in a book. It is a very full book.`)]); // prettier-ignore
    }
    if (o.seat && o.seat.node === h.node) {
      if (o.seat.serfs.length && (bag.coin ?? 0) >= SEAT.price && trade.brought.room) {
        const m = o.seat.serfs.reduce((a, q) => (q.woe > a.woe ? q : a));
        replies.push([`Pay ${SEAT.price} coin, and take ${m.n} with you`, () => (this.g.along.from(null, trade.belongs.leads(m.i, 'bought')), (bag.coin -= SEAT.price), `${m.n} comes out with what they have, which is a blanket. “Is that all? One line in a book?”`)]); // prettier-ignore
      }
      // those who walk with whoever is playing: nobody who is not grown is ever asked about
      for (const m of trade.brought.list) {
        const L = trade.belongs.lords().find(l => l.kind === 'order' && l.id === o.id),
          n = trade.belongs.pays(m, L);
        if (n < 1) continue;
        replies.push([m.of === o.id ? `Give ${m.n} back to them, for ${n} coin` : `Leave ${m.n} with them, for ${n} coin`, () => {
          if (!trade.belongs.sells(m, L)) return '“Not today.”';
          bag.coin += n;
          this.g.along.sold();
          return m.of === o.id ? `${m.n} looks at you the whole way through the gate. “Everybody will have to come and watch,” says ${p.name}. “We do not like it either.”`
            : m.said === 'bound' ? `They write ${m.n} into a book. ${m.n} asks where the kitchen is.`
            : `“You said you knew a place,” says ${m.n}. Nobody answers. ${p.name} counts ${n} coin into your hand, and the gate goes shut.`; // prettier-ignore
        }]); // prettier-ignore
      }
    }
    if (o.seat?.want) text.push(`“We are looking for ${WANTS[o.seat.want.what]}. Whoever brings one to ${o.seat.node === h.node ? 'this gate' : `our own place, near ${this.#name(o.seat.node)},`} has ${SEAT.pays[1]} coin from us.”`); // prettier-ignore
    replies.push(ask);
    return { name, text, replies };
  }
  #tells(o) {
    const { ledger } = this.g,
      e = o.e != null && ledger.get(o.e),
      said = e && told(e, id => this.#name(id));
    const all = this.sworn.all(o).length;
    return `“There are ${all} of us${o.fell ? `. There were ${o.fell} more` : ''}.”${said ? ` ${said}` : ''}`;
  }

  // ---------------------------------------------------------------- what they say
  sighs(o, n) {
    const S = this.sworn.of(o.p.order);
    return any(
      this.#watched(S ?? {}, o)
        ? ['Good day. I am working.', 'It is a good place. Good day.', 'Not now. Please.']
        : ['This row is theirs. The next row is theirs too. The third one is ours, and it is under the tree.', 'I came for a week. Until the spring, I said.', 'You can just walk in and out, can you? I was only asking.', 'They keep the road safe. I have not been on it since.'], // prettier-ignore
      o.p.id,
      n,
    );
  }
  says(o, n) {
    const p = o.net,
      S = this.sworn.of(p?.sworn ?? p?.with);
    if (!S) return 'Walk safely.';
    if (!this.sworn.willing(S))
      return any(['We know what you did.', 'Keep your hands where they are.'], o.p.id, n);
    const to = p.to ? this.#name(p.to) : 'the next house';
    const own = {
      coin: ['Further away from the wagon. Please.', 'It is a chest, yes. There are five of us, yes.'],
      goods: [
        `They are short of it at ${to}. We had it nearer than anybody.`,
        'We only move what we could not trade away.',
      ],
      house: [`There is to be a house of ours at ${to}.`],
      home: ['There were more of us on the way there.', 'Home. Then the next one.'],
      round: [
        `They say nobody dares to walk to ${to}. So we walk to ${to}.`,
        'Is anybody with you? Then stay close to us for a while.',
      ],
    }[p.errand] ?? [
      'Shoulder to shoulder. That is all there is to it.',
      'You keep your shield before the one on your left. The one on your right keeps theirs before you.',
      `We ${prays(S.faith)}. It takes no time at all.`,
    ];
    return any(own, o.p.id, n);
  }
}
