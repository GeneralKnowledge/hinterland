// The traveller's journal: no list of anything, only what they have drawn in it. "Draw what is before you" looks once through their own eyes and turns that into
// ink (base/pen.js); on every page one can go on with a finger or the mouse, and an empty page is an empty page. A journal has so many leaves and no more: then
// something has to be torn out, or given away. What is given hangs on somebody's wall afterwards (artists.js).
//   st.book.journal     { pages: [{ d: packed, line, day, x, z, by?, hand? }], given: [{ d, line, day, to, home }] }
import { Folio } from 'base/folio.js';
import { seen, pack, unpack } from 'base/pen.js';
import { YEAR } from 'base/world.js';
import { hash } from 'base/random.js';
import * as atlas from './atlas.js';
import { wind } from './asking.js';
import { sample, water } from './map.js';

const { sin, cos, hypot, floor, min, max, round } = Math,
  LEAVES = 24,
  GIVEN = 16, // of those one has given away, so many are still known
  WIDE = 600, // what the eye makes out
  SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'],
  hour = t => (t < 0.03 || t > 0.96 ? 'first light' : t < 0.2 ? 'morning' : t < 0.4 ? 'the middle of the day' : t < 0.55 ? 'afternoon' : t < 0.66 ? 'evening' : 'night'); // prettier-ignore

export class Journal {
  constructor(g) {
    this.g = g;
    this.known = new WeakMap();
    this.folio = new Folio({
      title: 'Your journal',
      empty: 'There is nothing in it yet.',
      pages: () => this.s.pages.map(p => this.#leaf(p, true)),
      acts: i => this.#acts(i),
      onShut: () => g.shell.play(),
      onStroke: (page, d) => Object.assign(page.of, { d: pack(d), hand: page.hand }),
      onLine: (page, words) => (page.of.line = words),
    });
    // somebody else's, or a picture on a wall
    this.other = new Folio({
      title: () => this.shown?.title ?? '',
      pages: () => this.shown?.pages ?? [],
      onShut: () => g.shell.play(),
    });
  }
  get s() {
    return (this.g.st.book.journal ??= { pages: [], given: [] });
  }
  // A page as folio.js wants it; what is drawn there is taken out of its packing once.
  #leaf(p, own = false) {
    let l = this.known.get(p);
    if (!l) this.known.set(p, (l = { of: p, own, d: unpack(p.d), hand: p.hand ?? 0 }));
    return Object.assign(l, {
      line: p.line,
      small: `${this.when(p.day)}${p.by ? ` Drawn by ${p.by}.` : ''}`,
    });
  }
  when(day) {
    const y = ((day % YEAR) + YEAR) % YEAR,
      ago = floor(this.g.date()) - floor(day);
    return `${SEASONS[floor(y / (YEAR / 4))]}, ${hour(day - floor(day))}, ${ago < 1 ? 'today' : ago < 2 ? 'yesterday' : ago < YEAR ? `${ago} days ago` : `${round(ago / YEAR)} ${ago < 1.5 * YEAR ? 'year' : 'years'} ago`}.`; // prettier-ignore
  }
  #acts(i) {
    const { pages } = this.s,
      full = pages.length >= LEAVES,
      l = [];
    if (!full) l.push(['Draw what is before you', () => this.draw()], ['An empty page', () => this.#new({ a: 0.66, lines: [], wash: null }, ''), true]); // prettier-ignore
    if (pages[i])
      l.push([
        full ? 'Tear this one out, there is no leaf left' : 'Tear it out',
        () => {
          pages.splice(i, 1);
          this.folio.open(max(0, i - 1));
        },
        true,
      ]);
    return l;
  }
  get empty() {
    return !this.s.pages.length;
  }
  open(i = this.s.pages.length - 1) {
    this.folio.at = max(0, i);
    this.g.shell.aside(this.folio);
  }
  // Somebody else's: pages as folio.js has them.
  read(title, pages, i = 0) {
    this.shown = { title, pages };
    this.other.at = i;
    this.g.shell.aside(this.other);
  }
  // What is before one's eyes, as RGBA: { px, w, h }. part: [from, to] across the screen, all of it if it is left out.
  look(part) {
    const { g } = this,
      { st, stage } = g,
      { first } = st;
    if (!first) g.view(true);
    g.update(0);
    g.draw(true);
    const from = stage.renderer.domElement,
      [a, b] = part ?? [0, 1],
      // a page lies across; on an upright telephone it is a square out of the middle
      W = from.width * (b - a),
      ratio = min(1, max(0.62, from.height / W)),
      w = min(W, from.height / ratio),
      c = Object.assign(document.createElement('canvas'), { width: WIDE, height: round(WIDE * ratio) }),
      q = c.getContext('2d', { willReadFrequently: true });
    q.imageSmoothingQuality = 'high';
    q.drawImage(from, from.width * a + (W - w) / 2, (from.height - w * ratio) / 2, w, w * ratio, 0, 0, c.width, c.height); // prettier-ignore
    if (!first) {
      g.view(false);
      g.update(0);
      g.draw(true);
    }
    return { px: q.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
  }
  draw({ part, line } = {}) {
    if (this.s.pages.length >= LEAVES) return void this.open();
    const { px, w, h } = this.look(part);
    this.#new(seen(px, w, h, this.s.pages.length + 1), line ?? this.what(), true);
  }
  #new(d, line, slowly = false) {
    const { g, s } = this,
      { st } = g;
    s.pages.push({ d: pack(d), line, day: round(g.date() * 100) / 100, x: round(st.x), z: round(st.z) });
    if (this.folio.el.hidden) g.shell.aside(this.folio);
    this.folio.open(s.pages.length - 1, slowly);
  }
  // A drawing that somebody gave to the traveller. False if there is no leaf left to lay it between.
  keep(d, line, by) {
    const { g, s } = this;
    if (s.pages.length >= LEAVES) return false;
    s.pages.push({
      d: pack(d),
      line,
      by,
      day: round(g.date() * 100) / 100,
      x: round(g.st.x),
      z: round(g.st.z),
    });
    return true;
  }
  // What one would write under it: where one is, or what is to be seen from there.
  what() {
    const { st } = this.g,
      { x, z, yaw } = st,
      R = 1500,
      l = atlas.things([x - R, z - R, x + R, z + R], 10, 3).places.filter(p => p.mark !== 'land' && p.name),
      far = p => hypot(p.x - x, p.z - z),
      ahead = p => (-(p.x - x) * sin(yaw) - (p.z - z) * cos(yaw)) / (far(p) || 1),
      here = l.filter(p => far(p) < (p.mark === 'town' ? 90 : 45)).sort((a, b) => far(a) - far(b))[0];
    if (here) return here.name;
    const there = l.filter(p => ahead(p) > 0.86 && far(p) < 900).sort((a, b) => far(a) - far(b))[0];
    if (there) return `${there.name}, from the ${wind(there, st)}`;
    for (const d of [6, 14, 30, 60, 100, 160, 240]) {
      const X = x - sin(yaw) * d,
        Z = z - cos(yaw) * d;
      if (water(X, Z) > sample(X, Z)) return d > 60 ? ['Water, a way off', 'As far as the water', 'The water, before I went there'][floor(hash(round(x), round(z), 2901) * 3)] : ['The water, and what is behind it', 'By the water', 'Where the ground stops'][floor(hash(round(x), round(z), 2901) * 3)]; // prettier-ignore
    }
    const land = atlas.about(x, z);
    return `${land}, looking ${wind(st, { x: x - 50 * sin(yaw), z: z - 50 * cos(yaw) })}`;
  }
  // ------------------------------------------------------------------ among people
  // For whoever sits at the same fire (evening.js): replies for a page of errands.talk().
  shows(on) {
    const { g, s } = this,
      l = [],
      { name } = on.p,
      last = s.pages.findLast(p => !p.by);
    if (!on.drawn && s.pages.length < LEAVES)
      l.push([
        `Draw ${name}`,
        () => {
          on.drawn = true;
          // the page of the talk stands at the right, or below: they are in what is left
          this.draw({
            part: innerWidth >= 800 ? [0, 1 - 0.42 * 1] : undefined,
            line: `${name}, by the fire`,
          });
          return null;
        },
      ]);
    if (last && on.saw !== last) {
      l.push([
        'Show them your last drawing',
        () => {
          on.saw = last;
          return `“${this.#thinks(last, on)}”`;
        },
      ]);
    } else if (last && !on.has)
      l.push([
        'Tear it out, and give it to them',
        () => {
          this.give(last, on);
          on.has = true;
          return on.from && on.sort === 'neighbour'
            ? '“I know which nail. There is one that has never had anything on it.”'
            : '“I have never had one. I will roll it round something, so that it does not get a fold.”';
        },
      ]);
    return l;
  }
  #thinks(p, on) {
    const { st } = this.g,
      d = hypot(p.x - st.x, p.z - st.z);
    if (p.line?.startsWith(on.p.name))
      return 'Is that what I look like? From there? Hm. My mother sat like that.';
    if (d < 60)
      return 'That is here. That is the tree, and that is, no, that is a tree, too. It is very like.';
    if (on.from && hypot(p.x - on.from.x, p.z - on.from.z) < 500) return 'I know that place! I come past it every day. I have never seen it before.'; // prettier-ignore
    const l = ['And that is where you were? One can nearly hear it.', 'You left the wind out. But I can see where it would be.', 'I could look at that for longer than at the thing itself. The thing itself always wants something.']; // prettier-ignore
    return l[((p.x + p.z + on.p.id) % l.length) | 0] ?? l[0];
  }
  give(p, on) {
    const { g, s } = this,
      day = g.date();
    s.pages.splice(s.pages.indexOf(p), 1);
    s.given.push({ d: p.d, line: p.line, day: p.day, to: on.id, home: on.to && on.sort === 'neighbour' ? `lone ${on.to.id}` : null }); // prettier-ignore
    if (s.given.length > GIVEN) s.given.shift();
    g.roads.trade.lives.happened({ day, who: [on.id], to: 'you', thing: 'drawing', did: 'was given', good: 0.6, facts: { kind: 'drawing', what: p.line ?? null } }); // prettier-ignore
  }
  // One of those one has given away.
  sheet(p) {
    return this.#leaf(p).d;
  }
  hung(home) {
    return this.s.given.filter(p => p.home === home);
  }
  clear() {
    this.shown = null;
  }
}
