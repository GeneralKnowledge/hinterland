// Work for a meal, the oldest bargain on the road. At any farm where people are out in the field somebody can be asked whether they need another
// pair of hands. A row takes a while, and so the sun moves on; afterwards there is a pot on the fire by the door. What was cut goes to the farm
// itself (base/trade.js), and whoever lives there remembers it. One of the kinds in errands.js, which says what each part is for.
import { bearing } from 'base/world.js';
import { GEAR } from 'base/crowd.js';
import { D, any } from './asking.js';

const ROWS = 8, // how many strokes make a day's help
  STROKE = 0.0055, // how much of a day each takes
  FULL = 0.6; // until when anybody is still in the field
const YES = [
  'Can you tell barley from weeds? Then yes.',
  'I will not say no. There is a sickle by the fence.',
  'There is no coin in it. There is soup.',
];
const THANKS = [
  'You have done that before.',
  'That is more than my brother does in a day.',
  'Leave the rest. It will still be there tomorrow, it always is.',
];
const TABLE = [
  'Barley, onions, and something that was a hen.',
  'Sit down. Nobody works here on an empty stomach, not even strangers.',
  'Where are you going, then? No, do not tell me. It is always further than you think.',
];
export class Hire {
  constructor(g, { hint, all }) {
    Object.assign(this, { g, hint, all });
  }
  get t() {
    return this.all.of('hire');
  }
  set t(v) {
    this.all.put('hire', v);
  }
  get trade() {
    return this.g.roads.trade;
  }
  // From a farm's own frame into the world.
  at(n, u, v) {
    const c = Math.cos(n.yaw),
      s = Math.sin(n.yaw);
    return { x: n.x + u * c + v * s, z: n.z - u * s + v * c };
  }
  inField(n, p) {
    const c = Math.cos(n.yaw),
      s = Math.sin(n.yaw),
      x = p.x - n.x,
      z = p.z - n.z,
      u = x * c - z * s,
      v = x * s + z * c;
    return u > 0.2 && u < 10.6 && v > -8.6 && v < 6.5;
  }
  pot(n) {
    return this.at(n, -5.2, -0.6);
  }
  // The last time this farm gave somebody work: once in two days is enough for either side.
  #lately(id) {
    return this.g.ledger.deeds({ kind: 'worked', to: id, since: this.g.date() - 2 }, 1).length > 0;
  }

  hands(st) {
    const l = [],
      { g, t } = this,
      { roads } = g;
    if (!this.trade || roads.people.hunted) return l;
    if (!t) {
      if (g.date() % 1 > FULL - ROWS * STROKE) return l;
      for (const o of roads.people.list) {
        const n = o.p.farm && this.trade.node[o.p.farm];
        if (!n || o.dead || o.fray || D(o, st) > 2.8 || roads.opinion(o.p.folk) < -0.2 || this.#lately(n.id))
          continue;
        l.push({
          d: D(o, st) * 0.7,
          label: `Offer ${o.p.name} a hand`,
          act: () => {
            this.t = { farm: n.id, name: o.p.name, id: o.p.id, folk: o.p.folk, done: 0, day: g.date() };
            this.hint(`“${any(YES, o.p.id)}”`, 6);
          },
        });
      }
      return l;
    }
    const n = this.trade.node[t.farm];
    if (!n) return l;
    if (t.done < ROWS && this.inField(n, st))
      l.push({ d: 0.5, label: 'Cut the next row', act: () => this.cut(), stay: true });
    if (t.done >= ROWS && D(this.pot(n), st) < 3)
      l.push({ d: 0.4, label: `Eat with ${t.name}`, act: () => this.eat() });
    return l;
  }
  cut() {
    const { t, g } = this,
      { st, one, sound } = g;
    if (one.act) return; // still bent over the last one
    one.play('farm-harvest', { rate: 1.5 });
    sound.swish?.();
    st.T += STROKE;
    t.done++;
    if (t.done < ROWS) return;
    const n = this.trade.node[t.farm],
      N = this.trade.s.nodes[t.farm];
    N.stock.food = (N.stock.food ?? 0) + 2;
    g.ledger.note('worked', Math.floor(g.date()), n.x, n.z, { by: 'you', to: n.id, name: t.name, w: 1 });
    g.roads.works.wait = 0;
    this.hint(`“${any(THANKS, t.id, 3)} Come and eat.” There is a pot on the fire by the door.`, 7);
  }
  eat() {
    const { t, g } = this,
      { st, one } = g;
    st.hp = 1;
    g.wants.eats(1, true);
    st.bag.food += 2;
    one.play('pick-up', {});
    g.roads.world.wrong(t.folk, 0.12);
    bearing.of?.wicked(-0.03);
    this.hint(`“${any(TABLE, t.id, 5)}” They put two loaves in your bag, and will not hear about it.`, 8);
    this.t = null;
    g.roads.works.wait = 0;
  }
  notes() {
    const { t } = this,
      n = t && this.trade?.node[t.farm];
    if (!n) return [];
    return [
      t.done < ROWS
        ? `You are helping ${t.name} with the barley, at ${n.name}. ${ROWS - t.done} rows to go.`
        : `${t.name} has a pot on the fire, at ${n.name}.`,
    ];
  }
  marks() {
    const n = this.t && this.trade?.node[this.t.farm];
    return n ? [{ x: n.x, z: n.z, name: n.name, mark: 'wonder', note: this.notes()[0], m: 60, dot: 60 }] : [];
  }
  props(at) {
    const { t } = this,
      n = t?.done >= ROWS && this.trade?.node[t.farm];
    if (!n || D(n, at) > 200) return [];
    return [{ id: 'supper', kind: 'fire', ...this.pot(n), yaw: n.yaw, done: 1 }];
  }
  // Whoever asked for help sits down by the pot first.
  figures(add) {
    const { t, g } = this,
      n = t?.done >= ROWS && this.trade?.node[t.farm];
    if (!n || D(n, g.st) > 160) return;
    const { world } = g.roads,
      p = world.s.people[t.id];
    if (!p || p.dead) return;
    const a = n.yaw - 0.9,
      q = this.pot(n);
    add(world, p, {
      x: q.x + Math.sin(a) * 1.6,
      z: q.z + Math.cos(a) * 1.6,
      yaw: a,
      sit: 1,
      gear: GEAR.none,
      doing: 'wait',
    });
  }
  // The farmer has been given a place by the fire already, so nobody puts them in the field too.
  busy(id) {
    const { t } = this;
    return !!t && t.id === id && t.done >= ROWS;
  }
  says(o) {
    const { t } = this;
    if (!t || o.p.id !== t.id) return null;
    return t.done < ROWS ? 'Low, and away from your shins.' : any(TABLE, o.p.id, 5);
  }
  rumour() {
    return null;
  }
  load() {
    return null;
  }
  // Somewhere there is work today: the nearest farm with people on it.
  go() {
    const { g, trade } = this,
      n = trade.set.nodes
        .filter(o => o.kind === 'farm' && trade.s.nodes[o.id].folk >= 1)
        .sort((a, b) => D(a, g.st) - D(b, g.st))[0];
    if (!n) return null;
    const p = this.at(n, 3, -12);
    return { ...p, yaw: Math.atan2(p.x - n.x, p.z - n.z), pitch: 0 };
  }
  update() {
    const { t, g } = this;
    if (!t) return;
    const n = this.trade?.node[t.farm];
    // Nobody waits with the soup for ever.
    if (!n || g.date() - t.day > 0.8 || g.roads.world.s.people[t.id]?.dead) this.t = null;
  }
}
