// Those who can draw. One in a dozen or so, born with it, and nobody has taught them: they keep a journal of what they do not want to forget, whoever they share
// a house with, the bridge down by the river, the day the sun went dark. It is all from their own life: who is really there, what really happened to them
// (base/memory.js), what stands round about. What they are fond of hangs on the wall at home, and now and then a neighbour has been given one. Whoever they
// drew may be dead by now, and still hangs there. How it is drawn is in base/sitters.js; kept is only what it is of.
//   st.book.drawn       { [key]: { name, home, place, seen: day, l: [{ kind, k, day, line, f }] } }
//   kin                 a household: [{ key, mind, name, she, age, trade, look, partner?: key }], look as sitters.js has a person
import { hash } from 'base/random.js';
import { outfit, sexOf, KIT } from 'base/clothes.js';
import { FINERY, CUT } from 'base/looks.js';
import { sort } from 'base/stateroom.js';
import { drawing } from 'base/sitters.js';
import { scribble } from 'base/scribble.js';
import { gifted, ONWALL } from './gallery.js';
import { ERG, WEALD, shares } from './lands.js';
import { spansNear } from './bridges.js';
import { loneNear } from './lone.js';

const { floor, hypot, min, max, round } = Math,
  ONE = 0.085, // so many of all people can
  LEAVES = 7,
  MOST = 90, // of those who draw, so many are kept
  BLANK = { a: 0.66, lines: [], wash: null },
  HANDS = 24, // of those who go from door to door and draw for a meal
  NEXT = 45, // days until there is something new, and up to twice that
  FAR = 900,
  any = (l, u) => l[floor(u * l.length) % l.length],
  num = key => [...String(key)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 7),
  // which of the many small worlds: the tag it has is another every time it is grown
  of = world => world.s?.seed ?? world.tag ?? 0,
  D = (a, x, z) => hypot(a.x - x, a.z - z);
// What it says under a face. Mostly the name, and that is enough.
const words = ({ name, age, trade }, day, u, v) =>
  u < 0.42
    ? name
    : u < 0.62
      ? `${name}, ${any(['spring', 'summer', 'autumn', 'winter'], (((day % 96) + 96) % 96) / 96)}`
      : any(
          [
            age < 14 ? `${name}. I had to be quick` : `${name}, who held still for nearly long enough`,
            `${name}. The ears are too large. They are not that large`,
            `${name}, from close by`,
            age > 55
              ? `${name}. I counted the lines, and then I left some out`
              : `${name}, and nothing behind`,
            `${name}, listening to something`,
            trade && age > 14 ? `${name}, before work` : `${name}, before anybody had eaten`,
            `${name}. The mouth is right`,
            `${name}, by the light of one candle`,
          ],
          v,
        );
// What a person looks like on paper. p: as People has them, world: whose.
export function sitter(world, p, age = world.age?.(p) ?? 30) {
  const id = (world.tag ?? 0) * 1e5 + p.id,
    family = p.house ?? min(p.id, p.partner ?? p.id, ...(p.parents ?? [])),
    { style } = world,
    she = sexOf(p),
    o = outfit(id, { trade: age < 13 ? 'child' : (p.trade ?? p.job), rank: p.rank, sex: she, age, family, hood: !!p.hood, mode: style?.mode, set: style?.set?.[p.id] }),
    // clothes.js calls the length of a coat `cut` too
    [hair] = o.fit.slice(4),
    hat = { [KIT.kerchief]: 'kerchief', [KIT.straw]: 'straw', [KIT.cap]: 'cap', [KIT.coif]: 'coif' }; // prettier-ignore
  return {
    she: +!!she,
    age: round(age),
    cut: hair & 7 || CUT.short,
    beard: o.beard ?? 0,
    grey: o.grey ?? 0,
    hat: hat[Object.keys(hat).find(b => o.kit & b)] ?? null,
    glasses: +!!((o.pieces ?? 0) & FINERY.glasses),
    shawl: +!!(o.kit & KIT.shawl),
    gown: +!!(o.kit & KIT.gown),
    face: id % 999983,
  };
}
// Colours somebody has to pay for (looks.js), as the cloth of a house has them (homes.js): the nearest there is, and never twice the same.
const GRAND = { state: 'Look at the painting', woven: 'Look at the tapestry' },
  OLD = [0x9a1420, 0x1f3a8a, 0x1d6238, 0x5c2280, 0x1c1a20, 0x137070, 0xa83a5e],
  WALLS = { 3: 0x7e2a1f, 4: 0x263a6a, 2: 0x2f5a30, 6: 0x4a2a54, 13: 0x581a24, 7: 0x1f4c4a };
export function near(l) {
  const at = c => [16, 8, 0].map(b => (c >> b) & 255),
    out = [];
  for (const c of l) {
    const [a, b, d] = at(c ?? 0x9a1420);
    out.push(+Object.keys(WALLS).filter(k => !out.includes(+k)).sort((m, n) => { const f = k => { const [x, y, z] = at(WALLS[k]); return hypot(a / (a + b + d + 1) - x / (x + y + z), b / (a + b + d + 1) - y / (x + y + z), d / (a + b + d + 1) - z / (x + y + z)); }; return f(m) - f(n); })[0]); // prettier-ignore
  }
  return out;
}
export class Artists {
  constructor(g) {
    this.g = g;
    this.known = new WeakMap();
    this.walls = new Map(); // of houses whose door somebody has stood at, today
  }
  get s() {
    return (this.g.st.book.drawn ??= {});
  }
  can(key, age = 30) {
    return age >= 12 && hash(num(key), 5, 2931) < ONE;
  }
  // The drawing itself, made when somebody looks at it.
  of(o, key) {
    let d = this.known.get(o);
    if (!d) this.known.set(o, (d = o.kind === 'child' ? scribble(o) : drawing({ ...o, hand: num(key) })));
    return d;
  }
  // As a leaf one holds in one's hands: of what was really there, if there is a picture of that (gallery.js).
  #line = (o, key) =>
    this.g.gallery?.lines(o, key) ?? (o.view || o.m || GRAND[o.kind] ? BLANK : this.of(o, key));
  leaf(o, key, more) {
    const w = this;
    let pic;
    return { d: () => (o.view || o.m || GRAND[o.kind] ? w.#line(o, key) : w.of(o, key)), a: o.m ? 0.8 : o.bs ? sort({ k: o.k, who: o.bs, as: o.room?.as }).a : o.beasts ? 0.78 : undefined, get pic() { return (pic ??= w.g.gallery?.sheet(o, key) ?? undefined); }, set pic(v) { pic = v; }, line: o.line, ...more }; // prettier-ignore
  }
  // Everything somebody has drawn: { name, l }. at: { x, z, place: what it is called there, home: an id for the walls it may hang on }.
  book(me, kin, at) {
    const { s, g } = this,
      day = g.date(),
      e = (s[me.key] ??= { l: [] }),
      u = n => hash(num(me.key), n + e.l.length * 13 + 7 * (e.n ?? 0), 2932);
    Object.assign(e, { name: me.name, home: at.home ?? e.home ?? null, place: at.place ?? e.place ?? null });
    if (!e.l.length) {
      const many = 1 + floor(min(3.99, (0.35 + 0.65 * u(1)) * ((me.age - 8) / 9)));
      for (let i = many; i > 0; i--) this.#draws(e, me, kin, at, day - i * (20 + 60 * u(2)));
      const keys = Object.keys(s);
      if (keys.length > MOST) delete s[keys.sort((a, b) => (s[a].seen ?? 0) - (s[b].seen ?? 0))[0]];
    } else if (day - e.l.at(-1).day > NEXT * (1 + u(3))) this.#draws(e, me, kin, at, day - 1 - 9 * u(4));
    e.seen = floor(day);
    return e;
  }
  // One more: whatever weighs most of what is not drawn yet.
  #draws(e, me, kin, at, day) {
    e.n = (e.n ?? 0) + 1;
    const h = i => hash(num(me.key), e.n * 31 + i, 2933),
      had = new Set(e.l.map(o => o.of)),
      best = this.subjects(me, kin, at, day, h)
        .filter(o => !had.has(o.of))
        .sort((a, b) => b.w - a.w)[0];
    if (!best) return;
    const { w: _, ...o } = best;
    e.l.push({ ...o, k: floor(1e6 * h(1)), day: floor(day) + round(10 + 45 * h(2)) / 100 });
    // what they are fond of stays in, whatever else goes
    if (e.l.length > LEAVES)
      e.l.splice(
        max(
          1,
          e.l.findIndex((o, i) => i && o.kind !== 'portrait'),
        ),
        1,
      );
  }
  // The room they are drawn in: that of a household like theirs.
  #room(kin, at) {
    const age = f => kin.filter(p => f(p.age)).length;
    return { seed: (num(at.home ?? kin[0].key) % 9973) / 9973, trade: kin.find(p => p.trade && p.age > 14)?.trade ?? null, kids: age(a => a >= 2 && a < 13), babes: age(a => a < 2), heads: kin.length, means: at.city ? 0.45 : 0.3, sand: +(shares(at.x, at.z)[ERG] > 0.5) }; // prettier-ignore
  }
  subjects(me, kin, at, day, h) {
    const l = [],
      { g } = this,
      { trade } = g.roads,
      others = kin.filter(p => p.key !== me.key && p.name),
      put = (of, kind, w, line, f = {}, more = {}) =>
        l.push({ of, kind, line, f, ...more, w: w + 0.45 * h(l.length + 40) });
    // those they live with
    for (const p of others) {
      const near = p.key === me.partner || p.partner === me.key ? 0.75 : p.age < 14 ? 0.55 : 0.4,
        { look: f, name } = p,
        b = p.body;
      if (p.age > 2.5)
        put('face ' + p.key, 'portrait', near, words(p, day, h(20 + l.length), h(60 + l.length)), f, { b }); // prettier-ignore
      if (p.age > 13) {
        const does =
          p.age > 60 && h(21) < 0.4
            ? 'doze'
            : /fish/.test(p.trade ?? '')
              ? 'mend'
              : f.she || h(22) < 0.2
                ? h(23) < 0.62
                  ? 'knit'
                  : 'spin'
                : any(['carve', 'mend', 'doze'], h(24));
        const words = { knit: ['knitting', 'with the grey wool', 'counting stitches'], spin: ['spinning'], mend: ['mending the net'], carve: ['making a spoon'], doze: ['asleep, or nearly', 'only resting the eyes'] }[does]; // prettier-ignore
        put('home ' + p.key, 'home', near - 0.05, `${name}, ${any(words, h(25))}`, { ...f, does, window: +(h(26) < 0.45), cat: +(h(27) < 0.35), babe: +kin.some(q => q.age < 1.5) }, { b, room: this.#room(kin, at) }); // prettier-ignore
      }
    }
    // what has happened to them
    for (const m of trade?.lives.life?.(me.mind)?.moments ?? []) {
      if (day < m.day) continue;
      const kind = m.facts?.kind,
        heavy = max(m.loss ?? 0, m.danger ?? 0, m.wonder ?? 0),
        { b, L } = g.village ?? {},
        id = 'm' + (m.id ?? floor(m.day)) + m.thing;
      if (kind === 'beast' || (/wolf|wolves|bear/.test(m.thing) && heavy > 0.3)) put(id, 'dark', 0.95, any(['It stood there', 'What I saw. Nobody believes it', 'Between the third tree and the fourth'], h(28))); // prettier-ignore
      else if (kind === 'snow' || kind === 'rescue') put(id, 'snow', 0.85, any(['That night', 'From behind one looks quite small', 'The way home'], h(29))); // prettier-ignore
      else if (m.thing === 'the sun' || m.thing === 'the moon') put(m.thing, 'sun', 0.8, m.thing === 'the sun' ? 'The day it went dark' : 'The night the moon was red', { of: m.thing.slice(4) }); // prettier-ignore
      else if (/^p\d+$/.test(m.thing) && (m.loss ?? 0) > 0.3 && b?.is?.(m.thing) && !m.living) {
        // out of their head, and as they were
        const r = b.get(m.thing);
        put('face village:' + m.thing, 'portrait', 1.1, `${r.name}, as I have it in my head`, sitter(g.village.world, { id: g.village.number(m.thing), name: r.name, sex: r.sex, trade: r.trade }, max(3, L.age(m.thing)))); // prettier-ignore
      } else if (kind === 'fire') put(id, 'camp', 0.9, 'Somebody else’s fire. I was cold, and then I was not', {});
      else if (/fire|burn/.test(m.thing) && heavy > 0.3) put(id, 'blaze', 0.95, any(['We stood there', 'All that we had'], h(30)), { n: 2 + floor(4 * h(31)) }); // prettier-ignore
    }
    // and what is always there
    const { x, z } = at,
      wood = +(shares(x, z)[WEALD] > 0.3),
      span = spansNear(x, z, FAR).filter(o => o.kind === 'span').sort((a, b) => D(a, x, z) - D(b, x, z))[0], // prettier-ignore
      lone = loneNear(x, z, FAR).sort((a, b) => D(a, x, z) - D(b, x, z)),
      mill = lone.find(o => o.kind === 'mill' || o.kind === 'wheel'),
      fish = lone.find(o => o.kind === 'fish');
    if (span) put('span ' + span.id, 'span', 0.6, any(['The bridge down by the river', 'The bridge. I have crossed it more often than I have eaten', 'From the bank, before anybody was up'], h(32)), { sort: span.sort, long: round(span.long), wood }); // prettier-ignore
    if (mill) put('mill ' + mill.id, 'mill', 0.45, any(['The mill', 'The mill, when it stood still'], h(33)), { wind: +(mill.kind === 'mill') }); // prettier-ignore
    if (fish) put('shore ' + fish.lake?.id, 'shore', 0.5, any(['The lake, early', 'The lake. One can hear the other side'], h(34)), { stage: 1, boat: +(h(35) < 0.7) }); // prettier-ignore
    if (!at.city) put('house', 'farm', 0.4, any(['Our house', 'Where I live', 'The house, from where the washing hangs'], h(36)), { wood }); // prettier-ignore
    // and the places round about that everybody knows (views.js), as they really look from there
    const FOND = { church: 0.6, bridge: 0.62, mill: 0.5, water: 0.55, wood: 0.45, land: 0.5, old: 0.55, castle: 0.42, village: 0.5, town: 0.45 }; // prettier-ignore
    for (const v of g.gallery?.known(x, z) ?? []) if (FOND[v.kind] && v.far < 0.55) put('view ' + v.view, 'view', FOND[v.kind] - 0.3 * v.far, any(v.says, h(70 + l.length)), {}, { view: v.view }); // prettier-ignore
    for (const of of ['hen', ...(/shep/.test(me.trade ?? '') ? ['sheep', 'dog'] : /farm/.test(me.trade ?? '') ? ['cow'] : /hunt/.test(me.trade ?? '') ? ['dog'] : [])]) // prettier-ignore
      put('beast ' + of, 'beast', 0.32, { hen: 'One of the hens. It would not stop', cow: 'The cow. She held still', sheep: 'A sheep, thinking', goat: 'The goat, before it ate the other drawing', dog: 'The dog' }[of], { of }); // prettier-ignore
    return l;
  }
  // What hangs in a house: [{ of, key, by, line, day }], as walls() and look() want it.
  hangs(kin, at, all = []) {
    const { s, g } = this,
      l = [];
    for (const me of kin)
      if (me.name && this.can(me.key, me.age)) {
        const e = this.book(me, kin, at);
        // whoever it is they like to look at, then a place or a beast, then somebody else
        const [a, b] = [true, false].map(v => e.l.filter(o => !o.to && (o.kind === 'portrait' || o.kind === 'home') === v).reverse()); // prettier-ignore
        l.push(...[a[0], b[0], a[1]].filter(Boolean).map(o => ({ o, key: me.key, by: me.name })));
      }
    // somebody who lived here and drew is gone, and it has been left where it was
    for (const key in s) if (s[key].home === at.home && at.home && !kin.some(p => p.key === key)) l.push(...s[key].l.slice(-1).map(o => ({ o, key, by: s[key].name }))); // prettier-ignore
    // a neighbour's, given
    if (!l.length && kin.length) {
      const by = all.find(p => p.name && this.can(p.key, p.age)),
        e = by && s[by.key],
        // there is only one of each: it hangs here, or there
        o =
          e &&
          (e.l.find(o => o.to === at.home) ??
            (hash(num(at.home), num(by.key), 2934) < 0.3
              ? e.l.find(o => !o.to && !/^(portrait|home)$/.test(o.kind) && o.of !== 'house')
              : null));
      if (o) {
        o.to = at.home;
        l.push({ o, key: by.key, by: by.name });
      }
    }
    for (const p of g.journal?.hung(at.home) ?? []) l.unshift({ mine: p });
    if (l.length < 2) l.push(...this.bought(kin, at).slice(0, 3 - l.length));
    return l.slice(0, 3);
  }
  // What people have on the wall whom nobody has drawn for: it was bought on a market, or somebody came through and drew it for a meal. Where they have been, where
  // they would like to have been, a beast they had, one of themselves if they have the coin; and a map, if they live by the road. at: { x, z, home, means: 0 to 1, trade }
  bought(kin, { x, z, home, means = 0.3, trade }) {
    const { gallery, papermaps } = this.g,
      n = num(home ?? 0),
      u = i => hash(n, i, 2935),
      l = [],
      there = gallery?.known(x, z) ?? [];
    if (!home || !there.length) return l;
    const many = u(1) < 0.16 + 0.75 * means ? (u(2) < means - 0.2 ? (u(3) < means - 0.55 ? 3 : 2) : 1) : 0,
      // Whoever has a little over goes to somebody who can really do it, above all for a face
      put = (o, i) => {
        const by = floor(HANDS * u(i + 50)),
          good = !o.m && u(i + 70) < min(0.9, 2.2 * (means - 0.36)) * (o.b ? 1 : 0.5);
        l.push({ o: { k: floor(1e6 * u(i + 60)), f: {}, ...o }, key: good ? `master ${by % 7}` : `passing ${by}`, by: null }); // prettier-ignore
      };
    for (let i = 0; i < many; i++) {
      const face = kin.filter(p => p.body && p.age > 12);
      if (
        papermaps &&
        /trader|carter|hawker|innkeeper|landlord|reckoner|captain/.test(trade ?? '') &&
        !i &&
        u(4) < 0.55
      ) {
        const { m } = papermaps.of({ trade, name: '', id: n }, null, { x, z });
        put({ kind: 'map', m, line: 'The land round here' }, i);
      } else if (face.length && u(i + 10) < 0.12 + 0.35 * means + (means > 0.36 ? 0.18 : 0)) {
        const p = any(face, u(i + 20));
        if (!l.some(e => e.o.b)) put({ kind: 'portrait', b: p.body, f: p.look, line: p.name ?? '' }, i);
      } else {
        const v = there
          .filter(v => !l.some(e => e.o.view === v.view))
          .map((v, j) => [
            v,
            hash(n, 100 + j + 211 * i, 2936) *
              ({
                church: 1.12,
                beast: 0.95,
                bridge: 1.12,
                water: 1.1,
                old: 1.05,
                castle: means > 0.5 ? 1.2 : 0.8,
                work: 0.7,
                town: 0.95,
              }[v.kind] ?? 1) -
              0.25 * v.far,
          ]) // prettier-ignore
          .sort((a, b) => b[1] - a[1])[0]?.[0];
        if (v) put({ kind: 'view', view: v.view, line: any(v.says, u(i + 30)) }, i);
      }
    }
    return l;
  }
  // ------------------------------------------------------------------ painted in oil, for those who can have it done
  // What the court of a city has on its walls: whoever rules, with those who belong to them, and whoever ruled before, for as long as anybody keeps the frames up. They were all painted
  // in their best, which they had on for that day alone. [{ o, key, grand: { kind, a, in: the room } }], as household.js and gallery.js want it.
  reigning(c) {
    const court = c.trade?.court(c.side),
      R = court?.ruler;
    if (!R) return [];
    const { fashion } = court,
      day = c.trade.day,
      n = num(c.name),
      u = i => hash(n, i, 2937),
      key = `court ${c.name} ${floor(6 * u(1))}`,
      mode = fashion.set(R),
      pomp = fashion.s.pomp ?? 0.4,
      dyes = near([mode.colour, mode.hue]),
      l = [],
      room = { rich: 0.6 + 0.4 * pomp, dyes, sign: c.kind?.sand ? 4 : 6, sand: !!c.kind?.sand },
      keen = p => any(['books', 'stars', 'arms', 'garden'], hash(num(p.id), 6, 2937)),
      sat = (p, o) =>
        this.#robed(p, {
          age: court.age(p),
          day,
          set: fashion.set(p),
          tone: p === R || p.house === R.house ? tone : hash(num(p.id), 7, 2937),
          ...o,
        }),
      tone = c.folk?.[999]?.tone ?? u(3), // as they are when they sit before the seat (city.js)
      put = (where, bs, k, line, more, when) => {
        const o = { kind: 'state', k, bs, room: { ...room, ...more }, line, day: when, f: {} };
        l.push({ o, key, by: null, grand: { kind: 'painting', a: sort({ k, who: bs, as: more?.as }).a, in: where } }); // prettier-ignore
      },
      sits = u(4) < 0.6,
      kin = court.folk.filter(p => p !== R && p.house === R.house && !p.you),
      mate = court.who(R.mate),
      kids = kin.filter(p => p.of?.includes(R.id) || p.of?.includes(R.mate)).sort((a, b) => a.born - b.born),
      k = p => num(p.id) * 7 + 3;
    if (!R.you) {
      const own = sat(R, { crown: true });
      put('throne', [own], k(R), `${R.name}, who rules here. It took nine days, and the chair is not that large`, { as: sits ? 'seated' : 'standing', crowned: true, keen: keen(R) }, court.reigns.at(-1)?.from); // prettier-ignore
      const all = [mate && !mate.you && sat(mate, { mate: true }), ...kids.slice(0, mate ? 2 : 3).map(p => sat(p))].filter(Boolean); // prettier-ignore
      if (all.length) put('chamber', [own, ...all], k(R) + 1, all.length > 1 ? `${R.name}, and what belongs to ${R.name}. The smallest one was given an apple to stand still` : `${R.name} and ${(mate ?? kids[0]).name}`, { crowned: true, keen: keen(R) }, day); // prettier-ignore
    }
    if (mate && !mate.you) put('council', [sat(mate, { mate: true })], k(mate), `${mate.name}, on a Thursday`, { as: 'half', keen: keen(mate) }, day); // prettier-ignore
    // those before, the last one in the hall, others where there is a wall left
    const gone = court.reigns
      .slice(0, -1)
      .filter(r => r.name && r.name !== R.name)
      .reverse();
    for (const [i, r] of gone.slice(0, 4).entries()) {
      const p = court.who(r.id) ?? { id: r.id, name: r.name },
        was = this.#robed(p, { age: p.born === undefined ? 34 + 30 * u(20 + i) : max(16, (r.from - p.born) / 96), set: { ...mode, hue: any(OLD, u(30 + i)), colour: any(OLD, u(40 + i)), crown: floor(4 * u(50 + i)), motif: 1 + floor(7 * u(60 + i)) }, tone: 0.2 + 0.5 * u(70 + i), crown: true }); // prettier-ignore
      put(['throne', 'council', 'guests', 'study'][i], [was], k(p) + 5, r.went ? `${r.name}, who ruled here before. Nobody has taken it down` : `${r.name}, who ruled here`, { as: (i % 2 === 0) === sits ? 'standing' : 'seated', crowned: true, keen: keen(p), dyes: near([any(OLD, u(40 + i)), any(OLD, u(30 + i))]) }, r.from); // prettier-ignore
    }
    // of the first of the house nobody knows what they looked like, and they hang there all the same
    if (gone.length < 2) {
      const p = { id: `first of ${R.house}`, name: `The first of ${court.house(R)?.name ?? R.name}` };
      put(gone.length ? 'council' : 'throne', [this.#robed(p, { age: 58, set: { ...mode, hue: any(OLD, u(31)), colour: any(OLD, u(41)), crown: 3 }, tone: 0.35, crown: true })], k(p), `${p.name}. It was painted a hundred years afterwards`, { as: sits ? 'standing' : 'seated', crowned: true, keen: 'arms' }, null); // prettier-ignore
    }
    const beasts = any([['stag', 'fox'], ['horse', 'dog'], ['stag', 'rabbit'], ['wolf', 'stag'], ['bear', 'deer']], u(5)); // prettier-ignore
    for (const [i, where] of ['throne', 'chamber', 'council', 'throne'].entries())
      l.push(this.#woven(n + 31 * i, i ? any(['stag', 'dog', 'rabbit', 'fox', 'horse', 'goat'], u(80 + i)) : beasts, where, room.sand)); // prettier-ignore
    return l;
  }
  // And in a rich house: themselves, once, at a table with something on it; and wool from one of the weavers of the city.
  wealthy(kin, { home, means, sand }) {
    const n = num(home),
      u = i => hash(n, i, 2938),
      l = [],
      p = kin.find(p => p.body && p.age > 24),
      where = 'hall';
    if (p && u(1) < 0.8) {
      const mate = kin.find(o => o.key === p.partner && o.body),
        hue = i => any(OLD, u(i)),
        set = { rich: 0.6, thread: 3, motif: 1 + floor(7 * u(2)), metal: 0, marks: 0, hair: p.she ? 0.7 : u(3), beard: u(4), form: floor(4 * u(5)), pieces: 0, hue: hue(6), colour: hue(7), crown: 0 }, // prettier-ignore
        sat = q => ({ ...this.#robed({ id: q.key, name: q.name, sex: +!!q.she }, { age: q.age, set, plain: true }), tone: q.body.tone, tall: q.body.tall, id: q.body.id }), // prettier-ignore
        bs = [sat(p), ...(mate && u(8) < 0.45 ? [sat(mate)] : [])],
        k = n + 5;
      l.push({ o: { kind: 'state', k, bs, f: {}, day: null, line: bs.length > 1 ? `${p.name} and ${mate.name}, paid for in full` : `${p.name}. The ring is larger than it is`, room: { as: 'half', rich: 0.35 + 0.3 * means, dyes: near([hue(7), hue(6)]), keen: any(['books', 'stars', 'garden'], u(9)), sand } }, key: `court town ${floor(9 * u(10))}`, by: null, grand: { kind: 'painting', a: sort({ k, who: bs, as: 'half' }).a, in: where } }); // prettier-ignore
    }
    if (u(11) < 0.35 + 0.5 * (means - 0.7)) l.push(this.#woven(n, any(['stag', 'dog', 'rabbit', 'fox', 'horse', 'goat'], u(12)), where, sand)); // prettier-ignore
    return l;
  }
  #woven(k, beasts, where, sand) {
    return { o: { kind: 'woven', k, f: {}, beasts: [beasts].flat(), sand, line: 'Eleven people wove this, and two of them could not see it any more when it was done', day: null }, key: 'weavers', by: null, grand: { kind: 'tapestry', a: 0.78, in: where } }; // prettier-ignore
  }
  // Somebody in what they were painted in: a gown to the ground, a mantle, a chain; the crown for who has one. As crowd.js draws them.
  #robed(p, { age, set, crown, mate, plain, tone = 0.35 }) {
    const id = num(p.id),
      she = p.sex ?? sexOf(p),
      young = age < 15,
      { fit } = outfit(id, { trade: 'leader', rank: 1, age, sex: she, set: { ...set, rich: max(plain ? 0.6 : 0.9, set.rich ?? 0), thread: max(3, set.thread ?? 0), motif: set.motif || 1 + (id % 7), marks: 0, hair: she ? 0.7 : set.hair, pieces: plain ? (id % 3 ? FINERY.chain : FINERY.ruff) : ((set.pieces ?? 0) & (FINERY.glasses | FINERY.ruff)) | (young ? 0 : FINERY.mantle | FINERY.chain) | (crown ? FINERY.crown : 0) | (mate ? FINERY.circlet : 0) } }); // prettier-ignore
    fit[0] = (fit[0] | (young || hash(id, 1, 2939) < 0.8 ? KIT.gown : 0)) & ~(KIT.straw | KIT.cap | KIT.kerchief | KIT.coif | KIT.pouch); // prettier-ignore
    return { id, tall: age < 17 ? 0.5 + 0.028 * age : (she ? 0.94 : 1.01) + 0.04 * (hash(id, 2, 2939) - 0.5), folk: 3, tone, hood: 0, fit, gear: -1, wear: 0, work: 0, sit: 0, age, she: !!she }; // prettier-ignore
  }
  // The same for whoever furnishes the house (indoors.js), asked every moment that somebody stands near its door: { shown, pictures as household.js wants them, sign }.
  // who: () => ({ kin, at, all }).
  wall(id, who, grand, of) {
    const { g } = this;
    const day = floor(this.g.date()),
      given = this.g.journal?.hung(id).length ?? 0;
    let w = this.walls.get(id);
    if (w?.day === day && w.given === given && w.views === !!this.g.gallery?.look()) return w;
    const { kin, at, all } = who(),
      big = (grand || null)?.({ kin, home: id }) ?? [],
      small = big.length && !kin.length ? [] : this.hangs(kin, { ...at, home: id }, all),
      low = this.scraps(id, kin, at, of ?? {}),
      shown = [...small, ...big, ...low],
      pictures = small.map(
        ({ o, mine, key }) =>
          () => ({ a: mine ? (mine.a ?? mine.d?.a ?? 0.66) : o.m ? 0.8 : o.view ? 0.66 : o.kind === 'portrait' ? 1.22 : 0.72, lines: [], framed: !mine && /^master/.test(key) }), // prettier-ignore
      );
    this.g.gallery?.wants(shown);
    if (this.walls.size > 200) this.walls.clear();
    this.walls.set(id, (w = { day, given, views: !!g.gallery?.views, shown, pictures, scraps: low.map((_, i) => small.length + big.length + i), grand: big.map((e, i) => ({ n: small.length + i, ...e.grand })), get sign() { return shown.map(({ o, mine }) => (o ? o.k : mine.day)).join(); } })); // prettier-ignore
    return w;
  }
  // What the children of a house have drawn lately, and nobody has picked up: [{ o, key, by }]. It is their own family with the hats and beards they have, their own beasts, and what
  // happened to them; another few sheets every couple of weeks. of: kids and heads, where nobody knows who they are.
  scraps(id, kin, at, { kids = 0, heads = 3, trade }) {
    const n = num(id),
      day = this.g.date(),
      u = i => hash(n, i, 2941),
      known = kin.filter(p => p.age >= 2.5 && p.age < 12.5),
      // not every child sits still for it
      draws = p => hash(num(p.key), 2, 2942) < 0.62,
      own = known.length ? known : kin.length ? [] : Array.from({ length: min(3, kids) }, (_, i) => ({ key: `${id}/${i}`, age: 3 + floor(9 * u(i + 1)), she: u(i + 5) < 0.5 })), // prettier-ignore
      all = kin.length ? kin : [...Array.from({ length: max(1, min(2, heads - kids)) }, (_, i) => ({ key: 'grown' + i, age: 34, she: i === 1 })), ...own], // prettier-ignore
      l = [];
    for (const [i, me] of own.filter(draws).slice(0, 3).entries()) {
      const m = num(me.key),
        when = floor(day / 13 + hash(m, 1, 2942)),
        w = j => hash(m, when * 17 + j, 2943),
        f = {
          kin: all.slice(0, 7).map(p => ({ she: +!!p.she, ...p.look, tall: p.body?.tall ?? (p.age < 17 ? 0.5 + 0.028 * p.age : 1), me: p.key === me.key })), // prettier-ignore
        },
        self = f.kin.filter(p => p.me),
        dear = floor(w(1) * all.length) % all.length,
        beast = any(/farm|cow/.test(trade ?? '') ? ['cow', 'hen', 'horse', 'goat', 'dog'] : /shep/.test(trade ?? '') ? ['sheep', 'dog', 'sheep'] : ['dog', 'cat', 'hen', 'horse'], w(2)), // prettier-ignore
        // what they have seen, or been told about often enough
        lived = me.mind && this.g.roads ? this.subjects(me, kin, at, day, w).filter(o => ['sun', 'blaze', 'dark', 'snow', 'span', 'mill'].includes(o.kind)) : [], // prettier-ignore
        who = all[dear].key === me.key ? 'Me' : (all[dear].name ?? 'Somebody with hair'),
        can = [
          { of: 'kin', w: 0.62, f, line: any(['Everybody. I am the one with the arms up', 'Us', 'All of us, and the sun', 'Everybody who lives here'], w(3)) }, // prettier-ignore
          { of: 'one', w: 0.45, f: { kin: [f.kin[dear]] }, line: `${who}${any(['', ', with hands', ', smiling', '. The legs came out right'], w(4))}` }, // prettier-ignore
          { of: 'house', w: 0.45, f: { kin: self }, line: any(['Our house. I am taller than the door', 'Home', 'The smoke goes up to the sun'], w(5)) }, // prettier-ignore
          { of: 'beast', w: 0.6, f: { beast, kin: self }, line: any([`The ${beast}`, `The ${beast}. It has more legs than that when it runs`, `This is a ${beast}, not a cloud`], w(6)) }, // prettier-ignore
          ...(me.age > 5 ? [{ of: 'knight', w: 0.4, f: { kin: self }, line: any(['Me, on a horse. The other one is dead', 'When I am big', 'I won'], w(7)) }] : []), // prettier-ignore
          ...lived.map(o => ({ of: o.kind, w: o.w > 0.75 ? 0.95 : 0.4, f: { ...o.f, kin: ['blaze', 'sun'].includes(o.kind) ? f.kin : self }, line: o.kind === 'dark' ? 'It had this many teeth' : o.line })), // prettier-ignore
        ]
          .map((o, j) => ({ ...o, w: o.w + 0.8 * w(20 + j) }))
          .sort((a, b) => b.w - a.w);
      for (const [j, o] of can.slice(0, 1 + floor(2.6 * w(8))).entries())
        l.push({ o: { kind: 'child', of: o.of, f: o.f, age: me.age, k: floor(1e6 * w(40 + j)) + i, line: me.age < 3.6 ? any(['Nobody knows, and one must not ask', 'Round and round'], w(9)) : o.line, day: null }, key: me.key, by: me.name ?? null }); // prettier-ignore
    }
    return l.slice(0, 5);
  }
  // To look at one closely.
  look(l, i = 0) {
    const { journal } = this.g,
      small = l[i].o?.kind === 'child';
    // what lies about is one heap, what hangs there another
    i = l.slice(0, i).filter(e => (e.o?.kind === 'child') === small).length;
    l = l.filter(e => (e.o?.kind === 'child') === small);
    journal.read(
      small ? 'What somebody small has left there' : 'On the wall',
      l.map(({ o, key, by, mine }) =>
        mine
          ? { d: journal.sheet(mine), line: mine.line, small: 'Drawn by you.' }
          : this.leaf(o, key, {
              small:
                o.kind === 'woven'
                  ? 'Woven, for a wall like this one.'
                  : o.kind === 'state'
                    ? `In oil.${o.day ? ' ' + journal.when(o.day) : ''}`
                    : by
                      ? o.kind === 'child'
                        ? `By ${by}, who is ${max(1, floor(o.age))}.`
                        : `Drawn by ${by}. ${journal.when(o.day)}`
                      : o.kind === 'child'
                        ? 'With a thumb in one corner.'
                        : gifted(key)
                          ? 'There is a name in the corner, too small to read.'
                          : 'It is not signed.',
            }),
      ),
      i,
    );
  }
  // Somebody's own journal, opened by them.
  opens(me, kin, at) {
    const e = this.book(me, kin, at),
      { journal } = this.g;
    journal.read(
      `${me.name}’s journal`,
      e.l.map(o => this.leaf(o, me.key, { small: journal.when(o.day) })),
      e.l.length - 1,
    );
  }
  // ------------------------------------------------------------------ who is who, wherever they live
  person(world, p, { key, mind, age = world.age?.(p) ?? 30, partner } = {}) {
    const w = this;
    return {
      key,
      mind: mind ?? key,
      name: p.name,
      she: sexOf(p),
      age,
      trade: p.trade ?? p.job,
      partner,
      get look() {
        return w.g && sitter(world, p, age);
      },
      // as base/crowd.js draws them, without what they carry
      get body() {
        const { people } = w.g?.cities?.[0] ?? {};
        if (!people || !world.def?.(p.folk)) return undefined;
        const { id, tall, folk, tone, hood, manner, stoop, fit } = people.look(world, p, { plain: true });
        return { id, tall: round(1e3 * tall) / 1e3, folk, tone: round(1e3 * tone) / 1e3, hood: +hood, manner, stoop, fit, gear: -1, wear: 0, work: 0, sit: 0 }; // prettier-ignore
      },
    };
  }
  // The household of somebody who stands there: { me, kin, at } or null. o: as the crowd has them.
  whose({ p, world, x, z }) {
    const { g } = this;
    if (!p?.name) return null;
    const c = g.cities.find(c => c.world === world),
      find = r => r && { ...r, me: r.kin.find(q => q.p === p.id) ?? r.kin[0] };
    if (c) {
      const S = c.street?.street,
        q = p.street !== undefined && S?.s.people[p.street],
        h = q && S.of(q);
      return h ? find({ kin: this.street(c, h), at: { x: c.at.x, z: c.at.z, home: h.home === null ? null : `${c.name}:${h.home}`, place: c.name, city: true } }) : null; // prettier-ignore
    }
    if (world === g.farms.world) return p.at?.h ? find({ kin: this.farm(p.at.h), at: { x: p.at.o.x, z: p.at.o.z, home: `${p.at.o.id}/${p.at.h.i}` } }) : null; // prettier-ignore
    if (p.seat) return find({ kin: [this.alone(world, p)], at: { x, z, home: null } });
    if (!world?.s?.people?.[p.id] || !p.home || !world.s.places?.[p.home]) return null;
    const near = [p, ...world.at(p.home).filter(o => o !== p && (o.id === p.partner || o.parents.includes(p.id) || p.parents.includes(o.id)))]; // prettier-ignore
    return find({ kin: this.village(world, near), at: { x, z, home: this.g.artists.homes.get(of(world) + ':' + p.id) ?? null, place: world.s.places[p.home].name } }); // prettier-ignore
  }
  homes = new Map(); // of villagers, once their door has been looked at
  street(c, h) {
    const { street: S, bodies } = c.street,
      l = h.folk.map(i => S.s.people[i]).filter(Boolean),
      grown = l.filter(p => S.age(p) > 17 && !p.learns),
      pair = grown.length > 1 && Math.abs(S.age(grown[0]) - S.age(grown[1])) < 18 && sexOf(grown[0]) !== sexOf(grown[1]) ? grown.slice(0, 2) : []; // prettier-ignore
    return l.map(p => {
      const body = bodies.get(p.id)?.p ?? p,
        mate = pair.includes(p) && pair.find(q => q !== p);
      return Object.assign(this.person(c.world, { ...body, name: p.name, trade: h.trade }, { key: `${c.name}:${body.id}`, age: S.age(p), partner: mate ? `${c.name}:${(bodies.get(mate.id)?.p ?? mate).id}` : undefined }), { p: body.id }); // prettier-ignore
    });
  }
  farm(h) {
    const { farms } = this.g,
      { life, world } = farms,
      grown = h.folk.filter(p => life.age(p) > 17),
      pair = grown.length > 1 ? grown.slice(0, 2) : [];
    return h.folk.map(p => {
      const mate = pair.includes(p) && pair.find(q => q !== p);
      return Object.assign(this.person(world, { trade: 'farmer', ...p, ...farms.person?.(h, p) }, { key: 'farm:' + p.id, age: life.age(p), partner: mate ? 'farm:' + mate.id : undefined }), { p: p.id }); // prettier-ignore
    });
  }
  village(world, l) {
    const V = this.g.village;
    return l.map(p => Object.assign(this.person(world, p, { key: `${of(world)}:${p.id}`, mind: V?.mind?.(p.id) ?? p.id, partner: p.partner ? `${of(world)}:${p.partner}` : undefined }), { p: p.id })); // prettier-ignore
  }
  alone(world, p) {
    return Object.assign(this.person(world, p, { key: 'alone:' + p.seat }), { p: p.id });
  }
  // ------------------------------------------------------------------ what one can do
  hands(st) {
    const l = [],
      { g } = this;
    if (g.crowd.hunted || g.flight.on) return l;
    // on the wall one stands before
    const n = g.indoors.now;
    if (g.indoors.inside && n?.h.who.shown?.length)
      for (const part of n.parts)
        for (const p of part.solids ? part.plan.items : []) {
          if (!ONWALL.includes(p.kind) || p.n === undefined) continue;
          const [x, z] = g.indoors.place(p.x, p.z),
            d = hypot(x - st.x, z - st.z),
            to = d > 0.01 ? ((x - st.x) * -Math.sin(g.facing()) + (z - st.z) * -Math.cos(g.facing())) / d : 1;
          if (d < (GRAND[n.h.who.shown[p.n]?.o?.kind] ? 3.2 : p.kind === 'scrap' ? 1.5 : 2.1) && (to > 0.55 || d < 0.6)) l.push({ d: d + 0.1, label: GRAND[n.h.who.shown[p.n]?.o?.kind] ?? (p.kind === 'pinned' || p.kind === 'scrap' ? 'Look at the child’s drawing' : 'Look at the drawing'), act: () => this.look(n.h.who.shown, p.n) }); // prettier-ignore
        }
    // or in the hands of somebody who does not say so
    let best = null,
      least = 2.3;
    for (const o of g.crowd.list) {
      if (o.dead || !o.p?.name || o === g.evening.on) continue;
      const d = D(o, st.x, st.z);
      if (d < least) [best, least] = [o, d];
    }
    if (!best) return l;
    const { p, world } = best;
    if (this.asked?.p !== p || this.asked.day !== floor(g.date())) {
      const r = this.whose({ p, world, x: best.x, z: best.z });
      this.asked = { p, day: floor(g.date()), r: r && this.can(r.me.key, r.me.age) ? r : null };
    }
    const { r } = this.asked;
    if (r) l.push({ d: least + 1, label: `Ask ${p.name} what is in that journal`, act: () => this.opens(r.me, r.kin, r.at) }); // prettier-ignore
    return l;
  }
  // The guest at one's fire (evening.js), if they are one: what they leave in the morning, and what they show at night.
  guest(on) {
    const me = this.alone(this.g.edge.loners.world, { ...on.p, seat: on.p.seat ?? on.id });
    return this.can(me.key, me.age) ? { me, kin: [me], at: { x: on.from.x, z: on.from.z } } : null;
  }
  leaves(on) {
    const r = this.guest(on);
    if (!r) return null;
    const d = drawing({ kind: 'camp', k: floor(this.g.date()) * 7 + 3, hand: num(r.me.key), f: {} });
    return this.g.journal.keep(d, 'You, by the fire', on.p.name) ? `There is a leaf under the stone. It is you, by the fire.` : null; // prettier-ignore
  }
  clear() {
    this.homes.clear();
    this.walls.clear();
    this.asked = null;
  }
}
