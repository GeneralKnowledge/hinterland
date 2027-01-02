// What lies about and is worth having, as it looks: the heaps of base/lies.js, those who are seen coming for them, and what whoever is playing can do with
// them: take what is there, or put something of their own down. Who comes and when is settled in lies.js, whether anybody watches or not.
import { WORTH } from 'base/purses.js';

const GOODS = ['wares', 'iron', 'wool', 'food', 'wood'],
  NEAR = 110, // somebody is really seen going there
  HANDS = 70, // and has to be this near to it already; else they come from further off (salvage.js)
  { hypot, round, floor } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z);

export class Lying {
  constructor(g) {
    this.g = g;
    this.sent = new Map(); // what somebody one can see has gone for: when
    this.had = new Set(); // and what they have in their hands by now
  }
  get lies() {
    return this.g.roads.trade?.lies;
  }
  // For whoever draws what stands about (base/works.js).
  standing(at) {
    if (!this.lies) return [];
    return this.lies.list
      .filter(L => D(L, at) < 420 && !this.had.has(L.id) && this.lies.worth(L) >= 0.5)
      .map(L => ({ id: 'lies' + L.id, kind: 'left', x: L.x, z: L.z, yaw: (L.id * 2.399) % 6.283, done: 1, goods: L.goods, coin: L.coin, arms: L.arms, cart: L.cart,
        sig: [...GOODS.map(k => Math.ceil((L.goods[k] ?? 0) / 4)), L.coin > 0.5, Math.ceil(L.arms), L.cart].join(' ') })); // prettier-ignore
  }
  update(playing) {
    const { g, lies } = this;
    if (!lies || !playing) return;
    const { st } = g,
      there = new Set(lies.list.map(L => L.id));
    for (const id of this.sent.keys()) if (!there.has(id)) (this.sent.delete(id), this.had.delete(id));
    for (const L of lies.list) {
      if (!L.by && !L.comes) {
        if (this.sent.delete(L.id)) this.#shows(L); // it came to nothing, or some of it is still there
        continue;
      }
      if (this.sent.has(L.id) || D(L, st) > NEAR) continue;
      if (L.by)
        this.#goes(L, g.roads, g.roads.people.list.filter(o => o.net?.id === L.by && !o.dead && !o.rides).sort((a, b) => D(a, L) - D(b, L))); // prettier-ignore
      else
        for (const [p, kind] of g.fallen.parts()) {
          if (kind === 'road' || !g.here(p)) continue;
          const l = g.fallen.able(p, L, HANDS);
          if (kind === 'city')
            l.sort((a, b) => (b.p.job === 'guard') - (a.p.job === 'guard') || D(a, L) - D(b, L));
          if (this.#goes(L, p, l.slice(0, 3))) break;
        }
    }
  }
  #shows(L) {
    if (this.had.delete(L.id)) this.g.roads.works.wait = 0;
  }
  #goes(L, p, who) {
    for (const o of who) {
      const t = p.people.errands.send(o, [
        {
          to: { x: L.x, z: L.z },
          near: 0.7,
          does: { act: 'pick-up' },
          secs: 1.9,
          ends: () => {
            this.had.add(L.id);
            this.g.roads.works.wait = 0;
          },
        },
      ]);
      if (!t) continue;
      this.sent.set(L.id, o.id);
      return true;
    }
    return false;
  }
  // Those who are not near enough to be anybody one sees already, for salvage.js: they come walking from their house.
  visits(day, span) {
    return (this.lies?.list ?? [])
      .filter(L => L.comes && !this.sent.has(L.id) && Math.abs(L.comes.at / 96 - day) < span)
      .map(L => ({
        x: L.x,
        z: L.z,
        at: L.comes.at / 96,
        wood: (L.goods.wood ?? 0) > 1,
        finds: true,
        who: L.comes.who,
        guard: !L.comes.who,
      }));
  }

  // ---- whoever is playing
  hands(st) {
    const { g, lies } = this;
    if (!lies || g.busy()) return [];
    return lies.list
      .filter(L => D(L, st) < 2.8 && !this.had.has(L.id) && (this.#worth(L) || L.of === 'you'))
      .map(L => {
        const free = L.of === 'you' || lies.abandoned(L);
        return {
          d: 0.6 * D(L, st),
          label:
            L.of === 'you'
              ? 'Pick it up again'
              : free
                ? 'Take what was left here'
                : 'Take it, though it is somebody’s',
          act: () => this.takes(L),
        };
      });
  }
  #worth(L) {
    return GOODS.some(k => L.goods[k] >= 0.5) || L.coin >= 0.5 || L.arms >= 0.5;
  }
  takes(L) {
    const { g } = this;
    this.lies.taken(L, 'you');
    g.roads.works.wait = 0;
    g.one.play('interact', { arms: true });
    g.hint(L.of === 'you' ? 'You have it back.' : g.roads.gain(L.goods, L.coin + 2 * L.arms), 5);
    if (L.of === 'you') {
      const { bag } = g.st;
      bag.food += round(L.goods.food ?? 0);
      bag.wood += round(L.goods.wood ?? 0);
      bag.coin += round(L.coin);
    }
  }
  // What they could put down here, for the page of what they carry: [{ what, n }].
  has({ bag }) {
    return ['food', 'wood', 'coin'].filter(k => bag[k] >= 1).map(what => ({ what, n: floor(bag[what]) }));
  }
  puts(what) {
    const { g, lies } = this,
      { st } = g,
      n = floor(st.bag[what]);
    if (!lies || n < 1) return;
    st.bag[what] -= n;
    const x = st.x - Math.sin(st.yaw) * 1.1,
      z = st.z - Math.cos(st.yaw) * 1.1;
    lies.leave(x, z, what === 'coin' ? { coin: n, of: 'you' } : { goods: { [what]: n }, of: 'you' });
    g.roads.works.wait = 0;
    g.hint(
      n * (WORTH[what] ?? 1) > 1 ? 'It lies there. Do not go far if you want it to stay.' : 'It lies there.',
      5,
    );
  }
}
