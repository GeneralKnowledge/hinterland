// The houses of sworn brothers where one meets them, and what whoever is playing can do there: leave coin, grain or wood and have a letter for it, show a letter, buy and sell.
// Who they are, what is in their chests and what becomes of them is base/sworn.js; nothing of that is decided here. Nothing is kept either: the letters are in the book there, and a
// robber who takes everything one carries leaves them where they are.
//   post(h)          where a house is: beside the road, a little way outside the place
//   standing, show   its tents, and those who are at home (wayfarers.js draws both)
//   hands, says      what one can do there, and what they say on the road
import { hash } from 'base/random.js';
import { GEAR } from 'base/crowd.js';
import { told } from './told.js';
import { WORTH } from 'base/purses.js';
import { SWORN, prays } from 'base/sworn.js';

const { floor, hypot, sin, cos, atan2, min, max, ceil, abs } = Math,
  SEEN = 300,
  OUT = { city: 46, town: 74 }, // metres from the line where a city ends, and from the middle of a town
  SORTS = ['coin', 'food', 'wood'], // what one can have in a bag
  CALL = { coin: 'coin', food: 'food', wood: 'wood' },
  of = (n, k) => (k === 'coin' ? `${n} coin` : `${n} of ${CALL[k]}`),
  any = (l, a, b = 0) => l[floor(hash(a, b, 2117) * l.length)];
export class Brothers {
  constructor(g) {
    this.g = g;
    this.posts = new Map();
  }
  get trade() {
    return this.g.roads.trade;
  }
  get sworn() {
    return this.trade?.sworn;
  }
  clear() {
    this.posts.clear();
  }
  #name(id) {
    return this.g.roads.name1(id);
  }
  // Beside the road that most leads to, where there is room for two tents. Asked only once somebody is near enough to see it.
  post(n) {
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
  #near(at, r) {
    return (this.sworn?.lodges ?? [])
      .filter(l => hypot(l.n.x - at.x, l.n.z - at.z) < r + 900)
      .map(l => ({ ...l, at: this.post(l.n) }))
      .filter(l => l.at && hypot(l.at.x - at.x, l.at.z - at.z) < r);
  }
  // From the road: to the right and back.
  #spot(P, a, b) {
    return { x: P.x + cos(P.yaw) * a + sin(P.yaw) * b, z: P.z - sin(P.yaw) * a + cos(P.yaw) * b };
  }
  standing(at) {
    return this.#near(at, 420).flatMap(
      ({ o, h, at: P }) =>
      [-3.4, 3.4].slice(0, 1 + (h.men.length > 3)).map((a, i) => ({ id: `sworn ${o.id} ${h.node} ${i}`, kind: 'tent', ...this.#spot(P, a, 2.4), yaw: P.yaw - a * 0.05, done: 1, dye: 0 })), // prettier-ignore
    );
  }
  // Two stand before it and keep an eye on the road; the others mend, talk, and kneel when the sun comes up and goes down.
  show(put, day) {
    for (const { o, h, n, at: P } of this.#near(this.g.st, SEEN)) {
      const hour = day % 1,
        pray = hour < 0.06 || (hour > 0.6 && hour < 0.66),
        night = hour > 0.74;
      h.men.slice(0, 7).forEach((m, i) => {
        const turn = floor(day * 30 + 9 * hash(m.i, 1, 2119)),
          t = k => hash(m.i, turn, 2120 + k),
          door = i < (night ? 1 : 2),
          [a, b] = door ? [i ? 1.1 : -1.1, -2.6] : [-4 + 2 * (i - 2) + t(1), 0.2 + 1.4 * t(2)],
          s = this.#spot(P, a, b);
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
            yaw: P.yaw + (door ? 0 : pray ? 0 : 6.28 * t(3)),
            lodge: h.node,
            ...(door ? { act: undefined } : pray ? { act: 'pray', gear: GEAR.none } : { act: ['idle-talking', 'mend', 'idle-foldarms', 'fixing-kneeling'][floor(4 * t(4))], gear: GEAR.none }), // prettier-ignore
          },
        );
      });
      void n;
    }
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
