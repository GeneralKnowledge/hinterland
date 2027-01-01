// Brewing day. Every village has one house or another that brews, a different one each time: whoever has grain to spare. On the first day somebody stirs
// the tun while the others bring water and wood; on the second it is left alone; on the third a pole with a bush goes out over the door, somebody has a
// first cup of it in the morning to say whether it is any good, and towards evening whoever likes comes over. By the end of the fourth day it is drunk, or sour.
// How it looks and where one stands: base/alehouse.js.
import { Mason } from 'base/blocks.js';
import { aleplace, brewday, TUN } from 'base/alehouse.js';
import { sexOf } from 'base/clothes.js';
import { seatOn } from 'base/seat.js';
import { hash } from 'base/random.js';

const SAYS = {
  mash: ['Do not stop me now. If this gets cold, it is pig feed.', 'Tomorrow it stands, and the day after you may come back with a coin.', 'More water. There is always more water to fetch.'], // prettier-ignore
  helps: ['Three times to the well already. For a drink I do not get until the day after tomorrow.', 'I carry, somebody else stirs. Guess who will be told that it is good.'], // prettier-ignore
  sells: ['The pole is out, so there is ale. One coin, and you bring the cup back.', 'Drink it today. By the end of the week you will not want to.', 'My mother made it the same way, and nobody died of hers either.'], // prettier-ignore
  tastes: [
    'I am here to say whether it is fit to drink. That takes more than one cup.',
    'Hm. Again. I have to be sure.',
  ],
  drinks: ['Better than last week’s. Last week’s had a frog in it.', 'I only came to bring the bucket back.', 'It is somebody else’s turn next. Theirs is thin.', 'Sit down, if you find a place. It does not keep.', 'After the second cup it tastes of something.'], // prettier-ignore
};
const any = (l, ...k) => l[Math.floor(hash(...k, 1991) * l.length)],
  BEGINS = 0.035,
  OUT = 0.075,
  OVER = 0.69;

// Which brewing a village is at on a date, by its number K (customs.js), and how many days into it: 0 it is made, 1 it stands, 2 and 3 it is sold.
export const turn = (K, date) => {
  const every = 6 + Math.floor(3 * hash(K, 1, 1992)),
    d = date + Math.floor(every * hash(K, 2, 1992)),
    no = Math.floor(d / every);
  return { no, k: d - no * every };
};
// How much of it there is on that day, in cups.
export const cups = k => (k === 2 ? 40 : k === 3 ? 12 : 0);

export class Brewing {
  constructor(g) {
    this.g = g;
  }
  turn(v, date) {
    return turn(v.K, date);
  }
  stage(v, day) {
    const date = Math.floor(day),
      t = day - date,
      { no, k } = this.turn(v, date),
      at = k === 0 ? t > BEGINS && 'mash' : k === 1 || (k === 2 && t < OUT) ? 'wait' : k === 2 || (k === 3 && t < OVER) ? 'ready' : false; // prettier-ignore
    return at ? { no, k, at } : null;
  }
  // The house whose turn it is: one with a grown person in it, and room before the door. It stays the same until the ale is gone, whoever moves in or out.
  house(v, no) {
    if (v.brews?.no === no) return v.brews;
    const { h } = v,
      grown = h.world.at(h.id).filter(p => v.age(p) >= 16),
      l = h.plots
        .slice(0, v.n)
        .map((p, i) => ({
          no,
          i,
          p,
          o: aleplace(p, no),
          by: grown.filter(q => v.home(q) === i).map(q => q.id),
        }))
        .filter(e => e.by.length && this.#room(v, e));
    if (!l.length) return null;
    // where the people have a book (js/village.js), that says whose turn it is; should there be no room before that door, the tun stands before another
    const own = this.g.village?.brewer?.(h.id, no);
    return (v.brews = l.find(e => e.i === own) ?? l[(no + v.K) % l.length]);
  }
  // Which house is at it on a date.
  at(v, date) {
    const { no, k } = this.turn(v, date);
    return k < 4 ? this.house(v, no)?.i : undefined;
  }
  #room(v, { i, p, o }) {
    const { h } = v;
    return [o.fire, o.tun, o.stand, ...o.benches.map(q => [q.x, q.z])].every(q => {
      const [X, Z] = v.to(p, ...q),
        x = X - h.x,
        z = Z - h.z;
      return (
        h.plots.every((m, j) => j === i || Math.hypot(m.x - x, m.z - z) > m.r) &&
        h.fields.every(f => Math.abs(x - f.x) > f.w + 0.6 || Math.abs(z - f.z) > f.d + 0.6) &&
        (h.spots ?? []).every(s => Math.hypot(s.x - x, s.z - z) > s.r) &&
        this.g.edge.road(X, Z) > 2.2 &&
        Math.abs(v.ground(X, Z) - v.ground(h.x + p.x, h.z + p.z)) < 0.9
      );
    });
  }
  plan(v, date, free) {
    const { no, k } = this.turn(v, date),
      e = k < 4 && k !== 1 && this.house(v, no),
      l = [];
    if (!e) return l;
    const { h } = v,
      { o, p } = e,
      W = q => v.to(p, ...q),
      grown = free.filter(q => v.age(q) >= 16),
      own = grown
        .filter(q => v.home(q) === e.i)
        .sort((a, b) => (sexOf(b) ?? 0) - (sexOf(a) ?? 0) || a.id - b.id), // most often the woman of the house
      brewer = own[0];
    if (!brewer) return l;
    const tun = W(o.tun),
      fire = W(o.fire),
      stirs = W([o.tun[0], o.tun[1] - TUN]),
      by = (q, look, more) => ({ at: q, look, ...more });
    if (k === 0) {
      const leg = (q, stay, act, look, carry) => ({ x: q[0], z: q[1], stay, act, look, carry }),
        pot = W([o.fire[0] - o.side * 0.75, o.fire[1] - 0.45]),
        turns = [
          leg(stirs, 21, 'stir', tun),
          leg(pot, 4, 'ladle', fire),
          leg(stirs, 5, 'pour', tun, 'bucket'),
        ],
        works = by(stirs, tun, { act: 'stir', turns, says: any(SAYS.mash, no, v.K) });
      l.push([brewer, BEGINS, 0.29, works], [brewer, 0.33, 0.55, works]);
      // Whoever else is in the house, and old enough, brings wood in the morning and water all day.
      const helps = own[1] ?? free.find(q => v.home(q) === e.i && v.age(q) > 7 && v.age(q) < 16);
      if (helps) {
        const put = W([o.fire[0] + o.side * 0.2, o.fire[1] - 0.95]),
          well = h.well ?? h.store,
          from = (s, r) => {
            // up to 21 m of the way: further than that and they would not be back in time
            const x = h.x + s.x - put[0],
              z = h.z + s.z - put[1],
              d = Math.hypot(x, z);
            return [put[0] + (x / d) * Math.min(d - r, 21), put[1] + (z / d) * Math.min(d - r, 21)];
          },
          to = (s, r, act, carry) => {
            const q = from(s, r);
            return by(put, fire, { act: 'pick-up', carry, turns: [leg(put, 3, 'pick-up', fire, carry), leg(q, 4, act, [h.x + s.x, h.z + s.z])], says: any(SAYS.helps, no, v.K) }); // prettier-ignore
          };
        l.push([helps, BEGINS, 0.13, to(h.pile, 1.9, 'pick-up', 'armful')]);
        l.push([helps, 0.13, 0.27, to(well, 3.2, 'pick-up', 'buckets')], [helps, 0.36, 0.5, to(well, 3.2, 'pick-up', 'buckets')]); // prettier-ignore
      }
      return l;
    }
    const casks = W(o.stand),
      serve = W(o.serve),
      mid = W(o.mid),
      round = [0, 1].map(i => o.room[(no + i * 2) % Math.max(1, o.room.length)]).filter(Boolean).map(W), // prettier-ignore
      sells = by(serve, casks, {
        act: 'pick-up',
        says: any(SAYS.sells, no, date),
        turns: [
          { x: serve[0], z: serve[1], stay: 6, act: 'pick-up', look: casks },
          ...round.map(q => ({ x: q[0] + (serve[0] - q[0]) * 0.35, z: q[1] + (serve[1] - q[1]) * 0.35, stay: 5, act: 'fills', look: q })), // prettier-ignore
          { x: serve[0], z: serve[1], stay: 9, act: 'idle-talking', look: mid },
        ],
      });
    l.push([brewer, OUT, 0.115, sells], [brewer, 0.45, 0.67, sells]);
    if (k === 2) {
      // in some places somebody was sworn to do this; here it is whoever speaks for the others
      const t = grown.find(q => q.job === 'leader' && q !== brewer) ?? grown.find(q => q !== brewer && v.age(q) > 45), // prettier-ignore
        q = o.room[no % Math.max(1, o.room.length)];
      if (t && q) l.push([t, OUT + 0.01, 0.14, by(W(q), serve, { act: 'quaff', says: any(SAYS.tastes, no, date) })]); // prettier-ignore
    }
    // The neighbours, each in their own time, once most of the day's work is done.
    const places = [
        ...o.benches.flatMap(q => [-0.42, 0.42].map(a => ({ q, a }))),
        ...o.room.map(r => ({ r })),
      ].sort((a, b) => hash(no, a.r ? 1 : a.a * 100, Math.round((a.r ?? [a.q.x])[0] * 99), 1993) - hash(no, b.r ? 1 : b.a * 100, Math.round((b.r ?? [b.q.x])[0] * 99), 1993)), // prettier-ignore
      guests = grown
        .filter(q => !['guard', 'leader'].includes(q.job) && !own.includes(q))
        .sort((a, b) => hash(a.id, date, 1994) - hash(b.id, date, 1994))
        .slice(0, Math.min(places.length, 2 + Math.round(grown.length * (k === 2 ? 0.55 : 0.4))));
    guests.forEach((q, i) => {
      const r = n => hash(q.id, date, 1995 + n),
        from = 0.47 + 0.13 * r(1) ** 0.8,
        to = Math.min(0.675 + 0.012 * r(2), from + 0.07 + 0.1 * r(3)),
        { r: spot, q: seat, a } = places[i],
        says = any(SAYS.drinks, q.id, date);
      if (spot) {
        const at = W(spot),
          stay = (s, act) => ({ x: at[0], z: at[1], stay: s, act, look: mid }),
          turns = [stay(8 + 8 * Math.floor(2 * r(4)), 'quaff'), stay(5 + 7 * r(5), r(6) < 0.6 ? 'idle-talking' : 'idle-listening'), stay(8, 'quaff'), stay(4 + 4 * r(7), 'idle-listening')]; // prettier-ignore
        l.push([q, from, to, by(at, mid, { act: 'quaff', turns, says })]);
      } else {
        const c = Math.cos(seat.yaw),
          s = Math.sin(seat.yaw),
          at = W([seat.x + c * a, seat.z - s * a]),
          look = W([seat.x + c * a - s, seat.z - s * a - c]);
        const on = seatOn(seat.low ? 'stool' : 'bench', {
          x: at[0],
          y: v.ground(...W([seat.x, seat.z])),
          z: at[1],
        });
        l.push([
          q,
          from,
          to,
          by(at, look, { act: r(8) < 0.75 ? 'drink' : 'sitting-talking', seat: on, says }),
        ]);
      }
    });
    return l;
  }
  things(v, day) {
    const s = this.stage(v, day),
      e = s && this.house(v, s.no);
    if (!e) return [];
    return [
      {
        id: 'brewing ' + v.h.id,
        sig: `${s.no} ${s.at}`,
        make: () => {
          const { p } = e,
            [x, z] = v.to(p, 0, 0),
            y = v.h.y,
            b = new Mason(p.seed);
          brewday(b, p, s.no, s.at, (a, c) => v.ground(...v.to(p, a, c)) - y);
          return { at: { x, y, z, yaw: p.yaw }, b, reach: 9 };
        },
      },
    ];
  }
  hands(v, st, day) {
    const s = this.stage(v, day),
      e = s?.at === 'ready' && this.house(v, s.no);
    if (!e) return [];
    const [x, z] = v.to(e.p, ...e.o.stand),
      d = Math.hypot(x - st.x, z - st.z);
    if (d > 2.3) return [];
    const { g } = this;
    return [
      {
        d,
        label: 'A cup of ale, 1 coin',
        act: () => {
          if (!(st.bag.coin > 0)) return g.hint('“No coin, no cup.”', 4);
          st.bag.coin--;
          st.ale = Math.min(6, (st.ale ?? 0) + 1);
          st.hp = Math.min(1, st.hp + 0.03);
          g.hint(any(['It is cloudy, and tastes of smoke and bread.', 'There is a husk in it. Somebody says that this is luck.', 'Thin. But it is wet, and everybody is looking at you.', 'It is good, and you say so, and you are given a place to stand.'], s.no, st.ale, v.K), 5); // prettier-ignore
        },
      },
    ];
  }
}
