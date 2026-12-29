// Keeping bees, by whoever wants to: the traveller, and the villagers (customs/hives.js) by the same rules.
// In late spring a full nest parts: the old queen goes off with half of them, and they hang in a bunch near by for a day or two, full of honey and gentle, until they have found a
// hollow tree. Whoever holds an empty hive under them and gives the bough a shake has bees of their own. A hive wants half a year to fill. One comb at a
// time costs it nothing; whoever cuts out all of it has an empty hive by winter, unless the bees are first drummed over into another.
// Half of what a hive had was left to it for the winter; swarms, straw hives and smoke pots: https://www.beekeepclub.com/medieval-beekeeping/ . What wax was worth, five days' work
// for a pound: https://kclpure.kcl.ac.uk/ws/files/88269533/ (Sapoznik).
// Saved with the nests in st.book.bees: own: [{ id, x, z, yaw, day, bare }], 'swarm <nest> <year>': the day somebody took it. In st.kit: skep, empty hives; hive, full ones.
import { hash } from 'base/random.js';
import { some } from 'base/needs.js';
import { Puffs } from 'base/water.js';
import { YEAR } from 'base/world.js';
import { sample, water } from './map.js';

const FROM = 12, // the days of the year in which they swarm
  LONG = 22,
  SHARE = 0.6, // of all nests in a year
  HANGS = 2.2, // days
  LEAVES = 0.3, // the hour, as a part of the day
  FLIGHT = 0.014,
  POT = 0.05, // for how much of a day the smoke of a pot keeps them quiet
  HIVE = 5, // coins for an empty one
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  num = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 99991, 7),
  yearOf = date => Math.floor(date / YEAR);

export class Beecare {
  constructor(hives) {
    Object.assign(this, { hives, g: hives.g, found: new Map(), smoked: [] });
  }
  get s() {
    return this.hives.s;
  }
  get kit() {
    return (this.g.st.kit ??= {});
  }
  get own() {
    return (this.s.own ??= []);
  }
  // ---- swarms
  // The day a nest parts in a year, and where they hang: { id, day, x, y, z } or null.
  leaves(n, year) {
    const id = `swarm ${n.id} ${year}`;
    if (this.found.has(id)) return this.found.get(id);
    const k = num(n.id);
    if (hash(k, year, 1711) > SHARE) return (this.found.set(id, null), null);
    const day = year * YEAR + FROM + Math.floor(LONG * hash(k, year, 1712)) + LEAVES,
      p = this.#hold(n, k + year);
    if (!p) return null; // the trees there are not up yet
    const o = { id, nest: n.id, of: n.of, own: n.own, day, seed: hash(k, year, 1713), long: 0.42 + 0.2 * hash(k, year, 1714), ...p }; // prettier-ignore
    if (this.found.size > 300) this.found.clear();
    this.found.set(id, o);
    return o;
  }
  // The nearest bough one can reach, or else the side of a trunk.
  #hold(n, k) {
    const { grove } = this.g,
      l = grove.about(n.x, n.z, 60).filter(t => D(t, n) > 3).sort((a, b) => D(a, n) - D(b, n)), // prettier-ignore
      low = p => p && p.y - sample(p.x, p.z) > 1.7 && p.y - sample(p.x, p.z) < 3.4 && water(p.x, p.z) < sample(p.x, p.z); // prettier-ignore
    for (const t of l.slice(0, 7)) {
      const p = grove.bough?.(t, 1.8, 3.2, () => hash(k, 1715)),
        w = grove.trunk(t, 2.25);
      // well out from the trunk, or it would hang inside it
      if (low(p) && D(p, w) > w.r + 0.4) return { x: p.x, y: p.y - 0.05, z: p.z };
    }
    if (!l.length) return null;
    const w = grove.trunk(l[0], 2.25),
      a = Math.atan2(n.x - w.x, n.z - w.z);
    return { x: w.x + Math.sin(a) * (w.r + 0.25), y: w.y + 0.2, z: w.z + Math.cos(a) * (w.r + 0.25) };
  }
  // The swarms about a place now, for the drawing in base/bees.js.
  near(x, z, r) {
    const date = this.g.date(),
      at = date % YEAR;
    if (at < FROM || at > FROM + LONG + 4) return [];
    const l = [];
    for (const n of this.hives.land.nests(x, z, r + 60)) {
      const o = !n.empty && this.leaves(n, yearOf(date)),
        t = o ? date - o.day : -1;
      // whoever keeps them has fetched them the morning after (customs/hives.js)
      if (!o || t < 0 || t > HANGS + FLIGHT || this.s[o.id] || (o.of && date > Math.floor(o.day) + 1.445) || Math.hypot(o.x - x, o.z - z) > r) continue;
      // out of the nest and to the bough; there they hang; and one morning off they go
      const m = this.hives.land.mouth(n),
        u = Math.min(1, t / FLIGHT);
      if (t < FLIGHT) l.push({ ...o, x: m.x + (o.x - m.x) * u, y: m.y + (o.y - m.y) * u + 2.2 * Math.sin(u * 3.14), z: m.z + (o.z - m.z) * u, gone: 1 }); // prettier-ignore
      else l.push(t > HANGS ? { ...o, y: o.y + (6 * (t - HANGS)) / FLIGHT, gone: 1 } : o);
    }
    return l;
  }
  // ---- the hives somebody has set down
  nests(x, z, r) {
    return this.own.filter(o => Math.hypot(o.x - x, o.z - z) < r).map(o => this.hives.nest(o.id, { kind: 'skep', x: o.x, y: sample(o.x, o.z), z: o.z, yaw: o.yaw, coat: 0, own: o, empty: this.dead(o) })); // prettier-ignore
  }
  // Those who had nothing left when winter came are gone, and so is a hive that nobody has put bees in.
  dead(o) {
    if (o.bare == null) return false;
    const winter = (yearOf(o.bare) + 0.75) * YEAR;
    return this.g.date() >= Math.max(o.bare, winter);
  }
  quiet(x, z) {
    const t = this.g.date();
    this.smoked = this.smoked.filter(s => s.till > t && s.till < t + 1);
    return this.smoked.some(s => Math.hypot(s.x - x, s.z - z) < 4);
  }
  // Smoke out of a pot: a handful of damp wood, and they fill themselves with honey instead of minding who is there.
  smoke(n) {
    const { g } = this;
    if (!(g.st.bag.wood >= 1)) return;
    g.st.bag.wood--;
    this.smoked.push({ x: n.x, z: n.z, y: n.y + 0.3, till: g.date() + POT });
    this.hives.anger.delete(n.id);
    g.one.play('pick-up', {});
    g.hint('Damp wood and moss in a clay pot. You wave it before the way in, and the sound inside changes.', 5);
  }
  // The smoke itself, for the traveller's pot and for that of a villager (pot, set by customs/hives.js).
  update() {
    const t = this.g.date(),
      l = [...this.smoked, this.pot].filter(s => s && s.till > t && s.till < t + 1);
    if (!l.length && !this.puffs) return;
    this.puffs ??= new Puffs(this.g.stage, 14);
    const now = this.g.stage.U.uTime.value;
    this.puffs.list = l.flatMap(s =>
      Array.from({ length: 6 }, (_, i) => {
        const u = (now * 0.16 + i / 6) % 1;
        return { x: s.x + 0.25 * Math.sin(i * 2.1 + u * 3), y: s.y + 0.1 + u * 1.7, z: s.z + 0.25 * Math.cos(i * 1.7 + u * 2), w: 0.16 + 0.6 * u, h: 0.16 + 0.5 * u, thick: 0.5 * Math.min(1, u * 6) * (1 - u), seed: i / 6, climb: 0 }; // prettier-ignore
      }),
    );
  }
  take(o) {
    const { g, kit } = this;
    kit.skep--;
    kit.hive = (kit.hive ?? 0) + 1;
    this.s[o.id] = Math.floor(g.date());
    g.one.play('pick-up', {});
    let more = '';
    if (o.of && g.yard.sees?.(o.of.key)) {
      o.of.h.world.wrong(o.of.h.world.s.places[o.of.h.id].folk, -0.04);
      more = ' Somebody comes running and beating on a pan. It was their swarm.';
    }
    g.hint(`You hold the hive under them and shake the bough. They fall into it like wet grain, and hum.${more}`, 6);
  }
  // Where a hive may stand: { x, z, yaw }, or nothing.
  #room(st) {
    const { g } = this,
      f = g.facing(),
      x = st.x - Math.sin(f) * 1.1,
      z = st.z - Math.cos(f) * 1.1,
      y = sample(x, z);
    if (g.inside() || !this.hives.land.flower(x, z) || Math.abs(y - st.y) > 0.6 || g.solidAt(x, y + 0.3, z)) return null; // prettier-ignore
    return this.hives.land.nests(x, z, 1).length ? null : { x, z, yaw: f + Math.PI };
  }
  set(p) {
    const { g, kit } = this,
      day = Math.floor(g.date());
    kit.hive--;
    const id = `own ${(this.s.next = (this.s.next ?? 0) + 1)}`;
    this.own.push({ id, x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, yaw: Math.round(p.yaw * 100) / 100, day });
    this.s[id] = day;
    g.one.play('pick-up', {});
    g.hint('You set the hive on a stump. By evening they go in and out as if they had always lived here. Come back when summer is over.', 6); // prettier-ignore
  }
  hands(st) {
    const l = [],
      { hives, kit, g } = this;
    for (const o of hives.swarms) {
      const d = D(o, st);
      if (d > 2.2 || o.gone) continue;
      if (kit.skep > 0) l.push({ d: 0.3, label: 'Shake the bees into your hive', act: () => this.take(o) });
      else l.push({ d: Math.max(0.6, d), label: 'Look at the bees', stay: true, act: () => g.hint('Thousands of them, holding on to each other. They have left home and have not found another. With an empty hive you could take them along.', 6) }); // prettier-ignore
    }
    for (const n of hives.nests) {
      const d = D(n, st);
      if (d < 1.9 && !n.empty && st.bag.wood >= 1 && hives.warm > 0.1 && !hives.land.smoke(n.x, n.z) && (n.kind === 'comb' ? hives.has(n) > 0 : n.own))
        l.push({ d: 0.35, label: 'Smoke the bees first', stay: true, act: () => this.smoke(n) }); // prettier-ignore
    }
    if (kit.hive > 0) {
      const p = this.#room(st);
      if (p) l.push({ d: 1.85, label: 'Set down the hive with your bees', act: () => this.set(p) });
    }
    return l;
  }
  // ---- what one reads at a hive
  // An empty hive from whoever keeps some.
  sells(act, h, kept) {
    const { st } = this.g;
    if (st.bag.coin < HIVE) return;
    act(`Buy an empty hive of straw for ${HIVE} coins`, () => {
      st.bag.coin -= HIVE;
      if (!kept) h.world.s.places[h.id].coin += HIVE;
      this.kit.skep = (this.kit.skep ?? 0) + 1;
      this.g.hint('“For a swarm? Late spring, when it is warm. Look where people keep bees, a stone’s throw off, and look up. And do not run.”', 7); // prettier-ignore
    });
  }
  page(n, act, l) {
    const { g, kit, hives } = this,
      o = n.own,
      jar = hives.has(n),
      gone = i => {
        this.own.splice(this.own.indexOf(o), 1);
        kit[i] = (kit[i] ?? 0) + 1;
      };
    if (n.empty) {
      l.push({ text: 'It is quiet in there. They had nothing to eat when the cold came.', small: 'A few of them lie in the straw.' }); // prettier-ignore
      act('Take the empty hive with you', () => gone('skep'));
      return l;
    }
    l.push({ text: 'Your own bees.', small: ['They bring in more than they eat, for the first time this year.', 'It is getting heavy.', 'It is as heavy as it will be this year.', 'They hang together in there, and hum. Better to leave them alone.'][Math.floor(hives.season)] }); // prettier-ignore
    if (o.bare != null) l.push({ text: 'You have left them nothing. Without a miracle they will not see the spring.' });
    if (!jar) l.push({ text: 'There is nothing to spare in it yet.' });
    else {
      l.push({ text: `They have about ${some('honey', jar)}.` });
      act('Cut out one comb, and leave them the rest', () => {
        hives.sip(n);
        g.needs.add('honey', 1);
        g.hint('One comb, as long as your hand. They will not miss it.', 4);
        if (!this.quiet(n.x, n.z)) hives.rouse(n, 0.2);
      });
      const all = drum => {
        g.needs.add('honey', jar);
        g.needs.add('wax', jar);
        this.s[n.id] = Math.floor(g.date());
        if (!drum) {
          o.bare = g.date();
          hives.rob(n);
        }
        g.hint(`${some('honey', jar)}, and ${some('wax', jar)}.${drum ? ' You turn the hive over, set the empty one on top, and drum on the side with both hands. After a while they walk up into it, all of them, like people going to church.' : ''}`, 8); // prettier-ignore
      };
      if (kit.skep > 0) act('Drum them over into your empty hive, and take all of it', () => all(true));
      act('Cut out all of it', () => all(false), true);
    }
    act('Carry the hive somewhere else', () => gone('hive'), true);
    return l;
  }
}
