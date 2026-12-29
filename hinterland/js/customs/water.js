// Water for the houses of a village: somebody from each goes to the well when the morning's pot is empty and again before the evening's, a child if there is
// one who can carry it. Neighbours go about the same time, so that there is somebody to talk to while the other one draws.
import { wellOf } from 'base/wells.js';
import { ASHLAR, shares } from '../lands.js';
import { hash } from 'base/random.js';

const { hypot } = Math,
  LONG = 0.034, // of a day: there and back, once or twice
  TIMES = [0.071, 0.545],
  SAYS = [
    'Mind the edge. It has had a goat, and it has had a hat.',
    'My grandmother drew here. She said that it was sweeter then. She said that of everything.',
    'You learn more at the well in a morning than in a week of walking.',
    'Two pails are easier than one. One pulls you over.',
    'The rope is new. We all paid for it, and one of us says that they paid twice.',
    'In a dry summer you hear the bucket for a long time before it lands.',
    'I was only sent for water. I have been here since the shadow was over there.',
  ];

export class Water {
  constructor(g) {
    Object.assign(this, { g, shares: true });
  }
  plan(v, date, free, clear = () => true) {
    const { h } = v,
      l = [];
    if (!h.well || !v.n) return l;
    const o = wellOf(h, shares(h.x, h.z)[ASHLAR] > 0.5),
      at = o.stands.map(([x, z]) => [h.x + x, h.z + z]),
      middle = [h.x + h.well.x, h.z + h.well.z],
      by = new Map();
    for (const p of free) {
      if (v.age(p) < 9 || v.age(p) > 70 || p.job === 'guard') continue;
      const i = v.home(p);
      if (!by.has(i)) by.set(i, []);
      by.get(i).push(p);
    }
    TIMES.forEach((t, m) => {
      let n = 0;
      for (const i of [...by.keys()].sort((a, b) => hash(a, v.K, 2146) - hash(b, v.K, 2146))) {
        const from = t + 0.011 * n + 0.004 * hash(i, date + m, 2147),
          to = from + LONG,
          who = by
            .get(i)
            .filter(p => clear(p, from, to) && !l.some(([q, a, b]) => q === p && a < to && b > from))
            .sort((a, b) => (v.age(b) < 17) - (v.age(a) < 17) || hash(a.id, date, 2148) - hash(b.id, date, 2148))[0]; // prettier-ignore
        if (!who || to > (m ? 0.6 : 0.2)) continue;
        const p = h.plots[i],
          door = v.to(p, 0.5, -p.d / 2 - 1.1),
          look = v.to(p, 0.5, 0),
          wait = at[1 + (n % (at.length - 1))];
        n++;
        l.push([
          who,
          from,
          to,
          {
            at: at[0],
            look: middle,
            act: 'draw',
            carry: 'yoke',
            says: SAYS[Math.floor(hash(who.id, date + m, 2149) * SAYS.length)],
            turns: [
              { x: wait[0], z: wait[1], stay: 3 + 5 * hash(i, date, 2150), act: 'idle-talking', look: at[0], carry: 'yoke' }, // prettier-ignore
              { x: at[0][0], z: at[0][1], stay: 7, act: 'draw', look: middle, carry: 'yoke' },
              { x: door[0], z: door[1], stay: 4, act: 'pick-up', look, carry: 'yoke' },
            ],
          },
        ]);
      }
    });
    return l;
  }
  // The well itself is drawn with the other things that belong to everybody: js/commons.js.
  things() {
    return [];
  }
  hands(v, st) {
    const { h } = v,
      { g } = this;
    if (!h.well) return [];
    const d = hypot(h.x + h.well.x - st.x, h.z + h.well.z - st.z);
    if (d > 2.6) return [];
    const full = !(st.kit.skin >= 0 && st.kit.skin < 5);
    if (full && st.hp >= 1) return [];
    const cold = () => g.hint('Cold enough to hurt your teeth.', 4);
    return [
      full
        ? { d, label: 'Drink from the well', act: () => ((st.hp = Math.min(1, st.hp + 0.12)), cold()) }
        : { d, label: 'Fill your waterskin', act: () => ((st.kit.skin = 5), cold()) },
    ];
  }
}
