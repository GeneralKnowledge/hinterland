// What the drawings of the people here look like. Nothing is made up for them: whoever is drawn is stood or sat somewhere as they are, at their work, and seen through
// base/drawn.js (base/studio.js does it, between two pictures of the game); churches, bridges, beasts and views were taken in the land itself beforehand, by
// tools/drawings.mjs, and lie in drawings/. Who draws has a hand of their own, so the same bridge hangs in ten houses and no two of them are alike.
//   gallery.sheet(o, key)     the drawing on paper: a canvas, a promise of one, or null where there is nothing better than base/sitters.js; key: who drew it
//   gallery.lines(o, key)     the same in lines, for a wall (base/homely.js), or null as long as there is none; gallery.wants(l) has them made one by one
// o: as artists.js keeps it: { kind, k, f, b: the body of whoever it is of, room, view: one of drawings/, m: a map (papermaps.js) }
import { Studio } from 'base/studio.js';
import { Drawn } from 'base/drawn.js';
import { seen, unpack } from 'base/pen.js';
import { hash } from 'base/random.js';
import { paper } from 'base/scrawl.js';
import { VIEWS, BEASTS } from './views.js';

const { floor, min } = Math,
  KEPT = 14, // sheets
  WIDE = 420, // what is left of it on a wall
  num = key => [...String(key)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 7),
  // what they are at, as base/uses.js has it
  WORK = { knit: 'knit', sew: 'sew', carve: 'whittle', mend: 'mend', spin: 'spin', doze: 'sitting-idle', sup: 'sup', drink: 'drink' }; // prettier-ignore
// How somebody draws: heavy or light, sure or not, how much they shade.
export const handOf = key => {
  const n = num(key),
    u = i => hash(n, i, 3021);
  return { k: 1 + (n % 89), press: 0.78 + 0.4 * u(1), shake: 0.5 + 1.5 * u(2) * u(2), hatch: 0.55 + 0.75 * u(3), wash: u(4) < 0.4 ? 0 : 0.9 * u(5), bare: 0.7 + 1.1 * u(6) }; // prettier-ignore
};
export class Gallery {
  constructor(g) {
    this.g = g;
    this.lined = new Map(); // what hangs somewhere, in lines
    this.sheets = new Map();
    this.todo = [];
    this.views = null; // drawings/index.js: { name: { at, d } }, once it has come
  }
  // What there is to be drawn out of doors is fetched when somebody first wants to know. Until then nobody has a picture of it.
  look() {
    this.coming ??= import('../drawings/index.js').then(
      m => (this.views = m.PLATES),
      () => null,
    );
    return this.views;
  }
  // Places and beasts one may have a picture of who lives at x, z: [{ view, kind, far: 0 to 1, says }]
  known(x, z) {
    const v = this.look(),
      l = [];
    for (const k in v ?? {}) {
      const V = VIEWS[k],
        far = V && Math.hypot(v[k].at[0] - x, v[k].at[1] - z) / V.near;
      if (V ? far < 1 : BEASTS[k]) l.push({ view: k, kind: V?.kind ?? 'beast', far: V ? far : 0, says: (V ?? BEASTS[k]).says }); // prettier-ignore
    }
    return l;
  }
  #id = (o, key) => `${key}/${o.view ?? o.kind}/${o.k}`;
  get #tools() {
    const { g } = this;
    if (!this.pen) {
      this.pen = new Drawn(g.stage);
      this.studio = new Studio(g.stage, g.cities[0].homes, this.pen);
    }
    return this;
  }
  posed = o => !!o.b && (o.kind === 'portrait' || o.kind === 'home');
  // What stands before whoever draws, or null: { px, wide, high }
  #plate(o, wide) {
    if (!this.posed(o) || !this.g.stage?.renderer || this.g.stage.deep) return null;
    const p = this.#tools.studio.take({ kind: o.kind === 'home' ? 'home' : 'face', k: o.k, who: [o.b], does: WORK[o.f?.does] ?? 'sitting-idle', room: o.room, wide }); // prettier-ignore
    this.pen.close();
    return p;
  }
  #keep(map, id, v, most) {
    map.set(id, v);
    if (map.size > most) map.delete(map.keys().next().value);
    return v;
  }
  sheet(o, key) {
    const id = this.#id(o, key),
      had = this.sheets.get(id);
    if (had) return had;
    if (o.m) return this.#keep(this.sheets, id, paper(this.g.papermaps.drawn(o.m), 1000, undefined, o.k), KEPT); // prettier-ignore
    if (o.view) return this.#keep(this.sheets, id, this.#fetched(o, key), KEPT);
    const p = this.#plate(o, 820);
    return p && this.#keep(this.sheets, id, this.pen.sheet(p, { wide: 1000, hand: handOf(key) }), KEPT);
  }
  // Out of drawings/: the four parts of the picture are put together again, bottom row first. Beasts face either way.
  async #fetched(o, key) {
    const im = new Image();
    im.src = new URL('../drawings/', import.meta.url) + o.view + '.webp';
    await im.decode();
    const [w, h] = [im.width / 2, im.height / 2],
      c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }),
      q = c.getContext('2d', { willReadFrequently: true }),
      px = new Uint8Array(w * h * 4),
      turned = this.turned(o);
    q.drawImage(im, 0, 0);
    const { data } = q.getImageData(0, 0, im.width, im.height);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = 4 * ((h - 1 - y) * w + (turned ? w - 1 - x : x));
        for (let n = 0; n < 4; n++) px[i + n] = data[4 * ((y + (n >> 1) * h) * 2 * w + x + (n & 1) * w)];
      }
    return this.#tools.pen.sheet({ px, wide: w, high: h }, { wide: 1000, hand: handOf(key) });
  }
  turned = o => o.view in BEASTS && hash(o.k, 3, 3022) < 0.5;
  // The same view on a wall: whoever is quick leaves lines out, whoever is heavy leans on them.
  #viewed(o, key) {
    const v = this.look()?.[o.view];
    if (!v) return null;
    const { press, shake, hatch } = handOf(key),
      d = unpack(v.d),
      turned = this.turned(o),
      out = 0.3 - 0.25 * min(1, hatch);
    return {
      ...d,
      lines: d.lines
        .filter((_, i) => i < 12 || hash(i, o.k, 3023) > out)
        .map(({ p, w }, i) => {
          const [dx, dy] = [1, 2].map(n => 0.004 * shake * (hash(i, o.k + n, 3024) - 0.5));
          return { p: p.map((q, j) => (j % 2 ? q + dy : (turned ? 1 - q : q) + dx)), w: w * press };
        }),
    };
  }
  lines(o, key) {
    if (o.m || o.view) {
      const id = this.#id(o, key),
        d = this.lined.get(id) ?? (o.m ? this.g.papermaps.drawn(o.m).d : this.#viewed(o, key));
      return d && this.#keep(this.lined, id, d, 60);
    }
    return this.lined.get(this.#id(o, key)) ?? null;
  }
  // l: [{ o, key }], for walls near by.
  wants(l) {
    for (const { o, key } of l) {
      const id = this.#id(o, key);
      if (this.posed(o) && !this.lined.has(id) && !this.todo.some(t => t.id === id)) this.todo.push({ id, o, key }); // prettier-ignore
    }
  }
  // One at a time, and not in every picture. True when there is a new one.
  update() {
    if (!this.todo.length || this.g.stage.deep || (this.rest = (this.rest ?? 0) + 1) % 12) return false;
    const { id, o } = this.todo.shift(),
      p = this.#plate(o, WIDE);
    if (!p) return false;
    this.#keep(this.lined, id, this.#lined(p, o.k), 60);
    return true;
  }
  #lined({ px: from, wide: w, high: h }, k) {
    const px = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = 4 * ((h - 1 - y) * w + x),
          t = min(from[i], 255 - from[i + 1]);
        px.set([t, t, t, 255], 4 * (y * w + x));
      }
    return seen(px, w, h, 1 + (floor(k) % 997));
  }
  clear() {
    this.todo.length = 0;
  }
}
