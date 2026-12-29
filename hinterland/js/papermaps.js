// Maps on paper. Whoever gets about knows the country round where they live, and draws it for somebody who asks: out of their head, larger where they are at home, a
// little wrong, and without what they have never seen. In a city there are people who do it for a living; in a village it is whoever drives a cart. A sheet is a few
// numbers until somebody looks at it (base/scrawl.js draws it). Nothing that is meant to be found is on one, for whoever knew it would not say.
//   st.book.maps   [{ x, z, R, k, crude, by, day, title }]
import { Folio } from 'base/folio.js';
import { scrawl, paper } from 'base/scrawl.js';
import { hash } from 'base/random.js';
import { far } from 'base/lanes.js';
import * as atlas from './atlas.js';
import { loneNear } from './lone.js';
import { sample, out, water } from './map.js';

const { hypot, floor, round, min, max } = Math,
  MOST = 12,
  num = key => [...String(key)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 7),
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  // how far they get about, in metres, how good they are at it, and what they want for it
  KNOWS = {
    trader: [5200, 0.25, 6], hawker: [4200, 0.5, 4], reckoner: [6000, 0.1, 9], carter: [4200, 0.45, 4], porter: [2600, 0.7, 2], captain: [5200, 0.2, 5], guard: [2400, 0.6, 2],
    hunter: [2800, 0.35, 3], shepherd: [2000, 0.5, 2], fisher: [1700, 0.6, 2], woodcutter: [1700, 0.7, 2], healer: [2200, 0.45, 2], innkeeper: [3600, 0.4, 3], landlord: [3600, 0.3, 5], miller: [1800, 0.6, 2], traveller: [3800, 0.55, 2], leader: [2400, 0.4, 2],
  }; // prettier-ignore
export class PaperMaps {
  constructor(g) {
    this.g = g;
    this.sheets = new Map();
    this.folio = new Folio({
      title: 'Your maps',
      share: 'Save it as a picture',
      empty:
        'You have none. Whoever drives a cart, keeps an inn, hunts or sells knows the country round about, and draws it for you if you ask.',
      pages: () => this.s.map(m => this.leaf(m)),
      acts: i => [
        ...(this.s[i] ? [['Throw it into the fire', () => (this.s.splice(i, 1), this.folio.open(max(0, i - 1))), true]] : []),
      ], // prettier-ignore
      onShut: () => g.shell.play(),
    });
  }
  get s() {
    return (this.g.st.book.maps ??= []);
  }
  get empty() {
    return !this.s.length;
  }
  open(i = this.s.length - 1) {
    this.folio.at = max(0, i);
    this.g.shell.aside(this.folio);
  }
  // What is on it: { d, names }, worked out when somebody looks.
  drawn({ x, z, R, k, crude }) {
    const id = [x, z, R, k, crude].join();
    let m = this.sheets.get(id);
    if (m) return m;
    const from = [x - R * 1.4, z - R * 1.4, x + R * 1.4, z + R * 1.4],
      { lines, places } = atlas.things(from, min(12.5, R / 160), 99),
      KIND = { town: 'town', ruin: 'ruin', wonder: 'wonder' },
      l = [];
    for (const p of places) {
      if (p.mark === 'land' || p.bare || !(p.mark in KIND)) continue;
      l.push({ x: p.x, z: p.z, name: p.name, kind: /^A city/.test(p.note ?? '') ? 'city' : KIND[p.mark] });
    }
    for (const o of loneNear(x, z, R)) if (o.kind === 'mill' || o.kind === 'wheel') l.push({ x: o.x, z: o.z, name: null, kind: 'mill' }); // prettier-ignore
    for (const o of this.g.wayside?.all ?? []) if (o.at && D(o.at, { x, z }) < R) l.push({ x: o.at.x, z: o.at.z, name: o.title ?? o.name ?? null, kind: 'inn' }); // prettier-ignore
    const here = l.filter(p => p.kind !== 'mill' && p.kind !== 'ruin' && D(p, { x, z }) < 220).sort((a, b) => D(a, { x, z }) - D(b, { x, z }))[0]; // prettier-ignore
    if (here && here.kind !== 'city') here.kind = 'here';
    else if (!here) l.push({ x, z, name: 'here', kind: 'here' });
    const see = (X, Z) => {
      far.on = true;
      const h = sample(X, Z, 0),
        { hue, rock } = out,
        wet = water(X, Z) > h;
      far.on = false;
      return { h, wood: max(0, hue), sand: max(0, min(1, -hue)), rock, wet };
    };
    m = scrawl({ x, z, R, k, crude, see, lines: lines.map(w => ({ way: w.way, use: w.use, water: !!w.colour })), places: l }); // prettier-ignore
    this.sheets.set(id, m);
    if (this.sheets.size > 8) this.sheets.delete(this.sheets.keys().next().value);
    return m;
  }
  leaf(m, more) {
    const w = this;
    let pic;
    return {
      of: m,
      d: () => w.drawn(m).d,
      get pic() {
        return (pic ??= paper(w.drawn(m), 1300, undefined, m.k));
      },
      set pic(v) {
        pic = v;
      },
      a: 0.8,
      line: m.title,
      small: `Drawn by ${m.by}, out of their head. From edge to edge it is ${m.R > 2400 ? `a day on foot` : m.R > 1500 ? 'half a day on foot' : 'a morning on foot'}, or so they say.`, // prettier-ignore
      ...more,
    };
  }
  // The map somebody would draw who is at home at { x, z }.
  of(p, world, { x, z }) {
    const trade = p.trade ?? p.job,
      [R, crude, coin] = KNOWS[trade] ?? [1500, 0.8, 1],
      k = num(`${p.name}${p.id}`),
      place = atlas.things([x - 900, z - 900, x + 900, z + 900], 10, 9).places.filter(q => q.name && !q.bare && (q.mark === 'town' || /^A city/.test(q.note ?? ''))).sort((a, b) => D(a, { x, z }) - D(b, { x, z }))[0]; // prettier-ignore
    return {
      coin,
      m: { x: round(x / 20) * 20, z: round(z / 20) * 20, R: round((R * (0.85 + 0.3 * hash(k, 1, 3061))) / 50) * 50, k: k % 9973, crude: round(100 * min(1, max(0.05, crude + 0.3 * (hash(k, 2, 3061) - 0.5)))) / 100, by: p.name, title: `The land round ${place && D(place, { x, z }) < 700 ? place.name : 'here'}, as ${p.name} has it` }, // prettier-ignore
    };
  }
  // ------------------------------------------------------------------ to ask for one
  hands(st) {
    const { g } = this;
    if (g.crowd.hunted || g.flight.on || st.savage) return [];
    let best = null,
      least = 2.2;
    for (const o of g.crowd.list) {
      const t = o.p?.trade ?? o.p?.job;
      if (o.dead || !o.p?.name || !(t in KNOWS) || o.p.folk === undefined) continue;
      const d = D(o, st);
      if (d < least && !this.s.some(m => m.by === o.p.name && D(m, st) < 600)) [best, least] = [o, d];
    }
    return best ? [{ d: least + 1.1, label: `Ask ${best.p.name} to draw you the way`, act: () => this.#asks(best) }] : []; // prettier-ignore
  }
  #asks({ p, world }) {
    const { g } = this,
      { st } = g,
      { coin, m } = this.of(p, world, st),
      u = floor(g.date()) + m.k,
      say = l => l[floor(hash(u, 3, 3062) * l.length)];
    g.errands.talk(() => {
      const replies = [];
      if (this.s.length >= MOST) return { name: p.name, text: ['“You have more of those than I have shirts. Burn one, and come back.”'], replies }; // prettier-ignore
      const gives = how => () => {
        how?.();
        this.s.push({ ...m, day: round(g.date() * 10) / 10 });
        g.sound.swish?.();
        setTimeout(() => this.open(), 0);
        return null;
      };
      if (st.bag.coin >= coin) replies.push([`Give ${coin} coin for it`, gives(() => (st.bag.coin -= coin))]);
      if (st.bag.food > 1) replies.push(['Give two pieces of food for it', gives(() => (st.bag.food -= 2))]);
      return {
        name: p.name,
        text: [
          say([
            '“From here? You go down there, and then, no. Give me something to draw on.”',
            '“I can draw you what I know. What I do not know I leave white, that is more than others do.”',
            '“I have been as far as the edge of the paper. After that I turned round.”',
            '“It is not to scale. I walked it with a bad foot, so some of it is longer.”',
          ]),
          `${p.name} wants ${coin} coin for it, or something to eat.`,
        ],
        replies,
      };
    });
  }
  clear() {
    this.sheets.clear();
  }
}
