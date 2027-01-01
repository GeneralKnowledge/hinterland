// What the drawings of the people here look like. Nothing is made up for them: whoever is drawn is stood or sat somewhere as they are, at their work, and seen through
// base/drawn.js (base/studio.js does it, between two pictures of the game), and so is a beast; churches, bridges and views were taken in the land itself beforehand, by
// tools/drawings.mjs, and lie in drawings/. Who draws has a hand of their own, so the same bridge hangs in ten houses and no two of them are alike.
//   gallery.sheet(o, key)     the drawing on paper: a canvas, a promise of one, or null where there is nothing better than base/sitters.js; key: who drew it
//   gallery.lines(o, key)     of a place or a map: roughly the same in lines, at once, until the sheet has come; otherwise null
//   gallery.wants(l)          has made ready, one by one, what hangs in a house near by; update() hangs it up once somebody has the door open
//   what is painted in oil or woven (o.kind 'state', 'woven') comes in colours, larger, and covers what it is laid over
// o: as artists.js keeps it: { kind, k, f, b: the body of whoever it is of, room, view: one of views.js, m: a map (papermaps.js) }
import { Studio } from 'base/studio.js';
import { Drawn, WAYS } from 'base/drawn.js';
import * as THREE from 'base/vendor/three.module.min.js';
import { frameOf, scrapOf } from 'base/homely.js';
import { paintingOf, tapestryOf } from 'base/regal.js';
import { weave } from 'base/tapestry.js';
import { unpack, ink } from 'base/pen.js';
import { hash } from 'base/random.js';
import { paper } from 'base/scrawl.js';
import { VIEWS, BEASTS } from './views.js';
import { COATS as YARD } from 'base/farmyard.js';
import { COATS as DEER } from 'base/beasts.js';
import { COATS as WILD } from 'base/wild.js';
import { COATS as ROVERS } from 'base/rovers.js';
import { COATS as SMALL } from 'base/small.js';
import { COATS as DRINKERS } from 'base/drinkers.js';
import { COATS as IBEX } from 'base/ibex.js';
import { COATS as MARMOTS } from 'base/marmots.js';

const { floor, max, min } = Math,
  COATS = { ...MARMOTS, ...IBEX, ...DRINKERS, ...SMALL, ...ROVERS, ...WILD, ...DEER, ...YARD },
  LONG = 200, // times one asks for a beast before one gives up
  KEPT = 14, // sheets
  WIDE = 512, // points across, on a wall
  GREAT = 820, // of a painting as tall as whoever is on it
  HUNG = 26, // of those
  // what a dot is without the colour of the paper: of red, green and blue
  LIGHT = [1.1, 1.17, 1.36].map(k => Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 - min(255, 1.3 * max(0, 255 - v * k)))), // prettier-ignore
  num = key => [...String(key)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 7),
  // what they are at, as base/uses.js has it
  WORK = { knit: 'knit', sew: 'sew', carve: 'whittle', mend: 'mend', spin: 'spin', doze: 'sitting-idle', sup: 'sup', drink: 'drink' }; // prettier-ignore
// How somebody draws: heavy or light, sure or not, how much they shade; most with a pen, some with charcoal out of the hearth, a few with a brush and water. What nobody here has
// drawn was bought off a tray, and half of that is cut in wood. One in six of those who draw has it in them: a fine pen, and shade that goes round things. Those who live by it (a
// key that begins with 'master') all have.
export const gifted = key =>
  /^master/.test(key ?? '') || (!/^passing/.test(key ?? '') && hash(num(key), 8, 3021) < 0.17);
export const handOf = key => {
  const n = num(key),
    u = i => hash(n, i, 3021);
  if (gifted(key)) return { way: WAYS.fine, k: 1 + (n % 89), press: 0.88 + 0.2 * u(1), shake: 0.16 + 0.2 * u(2), hatch: 0.85 + 0.35 * u(3), wash: 0, bare: 0.8 + 0.8 * u(6), detail: 0.8 }; // prettier-ignore
  const way = key?.startsWith?.('passing') ? (u(7) < 0.5 ? WAYS.wood : u(7) < 0.8 ? WAYS.pen : WAYS.wash) : u(7) < 0.58 ? WAYS.pen : u(7) < 0.83 ? WAYS.coal : WAYS.wash; // prettier-ignore
  return { way, k: 1 + (n % 89), press: 0.78 + 0.4 * u(1), shake: 0.5 + 1.5 * u(2) * u(2), hatch: 0.55 + 0.75 * u(3), wash: u(4) < 0.4 && way !== WAYS.wash ? 0 : 0.9 * u(5), bare: 0.7 + 1.1 * u(6) }; // prettier-ignore
};
// what household.js puts there for something of `shown` to be laid on
export const ONWALL = ['picture', 'painting', 'tapestry', 'pinned', 'scrap'];
export class Gallery {
  constructor(g) {
    this.g = g;
    this.small = new Map(); // what hangs somewhere near by, as canvases
    this.up = null; // what hangs in the house whose door is open: { now, l: [meshes] }
    this.sheets = new Map();
    this.taken = new Map(); // which drawing that lies ready hangs where: in one place only, so that no two houses have the same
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
      l = Object.entries(BEASTS).map(([view, { says }]) => ({ view, kind: 'beast', far: 0, says }));
    for (const k in v ?? {}) {
      const { near, kind, says } = VIEWS[k],
        far = Math.hypot(v[k].at[0] - x, v[k].at[1] - z) / near;
      if (far < 1) l.push({ view: k, kind, far, says });
    }
    return l;
  }
  #id = (o, key) => `${key}/${o.file ?? o.view ?? o.kind}/${o.k}`;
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
  #plate(o, wide, key) {
    if (!this.posed(o) || !this.g.stage?.renderer || this.g.stage.deep) return null;
    const p = this.#tools.studio.take({ kind: o.kind === 'home' ? 'home' : 'face', k: o.k, who: [o.b], does: WORK[o.f?.does] ?? 'sitting-idle', room: o.room, wide, face: o.f && { k: o.f.face, age: o.f.age, she: o.f.she, fine: +gifted(key) } }); // prettier-ignore
    this.pen.close();
    return p;
  }
  #keep(map, id, v, most) {
    map.set(id, v);
    if (map.size > most) map.delete(map.keys().next().value);
    return v;
  }
  // Whoever has themselves painted, in state; or what the weavers made. wide: how many points across, about.
  #great(o, key, wide) {
    if (o.file) return this.#hung(o.file);
    if (o.kind === 'woven') return this.#woven(o, wide);
    if (!this.g.stage?.renderer || this.g.stage.deep) return null;
    const p = this.#tools.studio.take({ kind: 'state', k: o.k, who: o.bs, room: o.room, wide });
    this.pen.close();
    const age = o.day ? min(1, (this.g.date() - o.day) / 3000) : 0.7;
    return p && this.pen.paint(p, { wide, k: 1 + (num(key) % 89), old: 0.2 + 0.6 * age });
  }
  // Painted long ago (ancestors.js): it only has to be fetched.
  async #hung(file) {
    const im = new Image();
    im.src = new URL('../drawings/', import.meta.url) + file + '.webp';
    await im.decode();
    const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height });
    c.getContext('2d').drawImage(im, 0, 0);
    return c;
  }
  async #woven(o, wide) {
    const l = await Promise.all((o.beasts ?? []).map((b, i) => this.#beast(b, o.k + i, 640, true)));
    return weave({ k: o.k, a: 0.78, wide, beasts: l.filter(Boolean), sand: o.sand });
  }
  sheet(o, key) {
    const id = this.#id(o, key),
      had = this.sheets.get(id);
    if (had) return had;
    if (o.file || o.bs || o.beasts) {
      const c = this.#great(o, key, 1100);
      return c && this.#keep(this.sheets, id, c, KEPT);
    }
    if (o.m) return this.#keep(this.sheets, id, paper(this.g.papermaps.drawn(o.m), 1000, undefined, o.k), KEPT); // prettier-ignore
    if (o.view) return this.#keep(this.sheets, id, this.#fetched(o, key), KEPT);
    const p = this.#plate(o, gifted(key) ? 1000 : 820, key);
    return (
      p &&
      this.#keep(
        this.sheets,
        id,
        this.pen.sheet(p, { wide: gifted(key) ? 1150 : 1000, hand: handOf(key) }),
        KEPT,
      )
    );
  }
  // One beast, as it stands there just now: another k, another beast. Its skin may still have to be made, a little at a time.
  async #beast(name, k, wide, bare = false) {
    const { of = name, do: does, side, size } = BEASTS[name],
      coats = COATS[of.split('+')[0]];
    for (let i = 0; i < LONG; i++) {
      if (this.g.stage?.renderer && !this.g.stage.deep) {
        const p = this.#tools.studio.beast({ k, of, does, side, size, wide, bare, coats });
        this.pen.close();
        if (p) return p;
      }
      await new Promise(r => setTimeout(r, 40));
    }
    return null;
  }
  // Out of drawings/: the four parts of the picture are put together again, bottom row first.
  async #fetched(o, key, how = { wide: 1000, hand: handOf(key) }) {
    const p = await (BEASTS[o.view] ? this.#beast(o.view, o.k, min(820, how.wide * 1.2)) : this.#plates(o.view)); // prettier-ignore
    if (!p) throw new Error('nobody came'); // asked for again another time
    return this.#tools.pen.sheet(p, how);
  }
  async #plates(name) {
    const im = new Image();
    im.src = new URL('../drawings/', import.meta.url) + name + '.webp';
    await im.decode();
    const [w, h] = [im.width / 2, im.height / 2],
      c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }),
      q = c.getContext('2d', { willReadFrequently: true }),
      px = new Uint8Array(w * h * 4);
    q.drawImage(im, 0, 0);
    const { data } = q.getImageData(0, 0, im.width, im.height);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = 4 * ((h - 1 - y) * w + x);
        for (let n = 0; n < 4; n++) px[i + n] = data[4 * ((y + (n >> 1) * h) * 2 * w + x + (n & 1) * w)];
      }
    return { px, wide: w, high: h };
  }
  // The same view on a wall: whoever is quick leaves lines out, whoever is heavy leans on them.
  #viewed(o, key) {
    const v = this.look()?.[o.view];
    if (!v) return null;
    const { press, shake, hatch } = handOf(key),
      d = unpack(v.d),
      out = 0.3 - 0.25 * min(1, hatch);
    return {
      ...d,
      lines: d.lines
        .filter((_, i) => i < 12 || hash(i, o.k, 3023) > out)
        .map(({ p, w }, i) => {
          const [dx, dy] = [1, 2].map(n => 0.004 * shake * (hash(i, o.k + n, 3024) - 0.5));
          return { p: p.map((q, j) => (j % 2 ? q + dy : q + dx)), w: w * press };
        }),
    };
  }
  lines(o, key) {
    return o.m ? this.g.papermaps.drawn(o.m).d : o.view ? this.#viewed(o, key) : null;
  }
  // l: as artists.js has it for a wall, [{ o, key }] or [{ mine }].
  #name = e => (e.mine ? `mine/${e.mine.day}/${e.mine.pic ?? ''}` : this.#id(e.o, e.key));
  // first: somebody is looking at it.
  wants(l, first) {
    for (const e of l) {
      const id = this.#name(e);
      if (this.small.has(id)) continue;
      const i = this.todo.findIndex(t => t.id === id);
      if (i >= 0 && !first) continue;
      if (i >= 0) this.todo.splice(i, 1);
      this.todo[first ? 'unshift' : 'push']({ id, e });
    }
    this.todo.splice(HUNG / 2);
  }
  // Whether whoever plays has stood still and looked one way for a moment.
  #still() {
    const { x, z, yaw, pitch } = this.g.st ?? {},
      was = this.stood;
    this.stood = [x, z, yaw, pitch];
    this.calm = was?.some((v, i) => Math.abs(v - this.stood[i]) > 0.003) ? 0 : (this.calm ?? 0) + 1;
    return this.calm > 12;
  }
  // Of every view and beast one sheet lies ready (tools/ancestors.mjs). The first who has it gets that; for anybody else somebody has to sit down and draw it again.
  #ready({ o, key, mine }) {
    if (mine || !o.view || !(BEASTS[o.view] || this.views?.[o.view])) return false;
    const id = this.#id(o, key);
    if (!this.taken.has(o.view)) this.taken.set(o.view, id);
    return this.taken.get(o.view) === id;
  }
  // One at a time, and not in every picture. To paint somebody takes a tenth of a second or more, so that is done while whoever plays stands still. What only has to
  // be fetched, or is a few lines, comes at once.
  update() {
    this.#hangs();
    const still = this.#still();
    if (!this.todo.length || this.g.stage.deep || (this.rest = (this.rest ?? 0) + 1) % 8) return;
    const next = still ? 0 : this.todo.findIndex(({ e }) => e.mine || e.o.file || e.o.m || e.o.kind === 'child' || this.#ready(e)); // prettier-ignore
    if (next < 0) return;
    const { id, e } = this.todo.splice(next, 1)[0],
      c = this.#small(e);
    if (!c) return;
    this.#keep(this.small, id, c.then ? null : c, HUNG);
    c.then?.(v => this.small.set(id, v)).catch(() => this.small.delete(id));
  }
  #small({ o, key, mine }) {
    const plain = d => {
        const c = this.#sized(d.a);
        ink(c.getContext('2d'), d, { x: 10, y: 10, w: c.width - 20, h: c.height - 20 });
        return c;
      },
      wide = { wide: !mine && gifted(key) ? GREAT : WIDE, hand: mine ? undefined : handOf(key) };
    if (mine) {
      const pic = this.g.journal.picture(mine);
      return pic?.then ? pic.then(q => (q ? this.#white(q) : plain(mine.d))) : pic ? this.#white(pic) : plain(this.g.journal.sheet(mine)); // prettier-ignore
    }
    if (o.file || o.bs || o.beasts) return this.#great(o, key, GREAT) ?? null;
    if (o.m) return this.#white(paper(this.g.papermaps.drawn(o.m), 900, undefined, o.k));
    if (this.#ready({ o, key })) return this.#hung(`drawn-${o.view}`).then(c => this.#white(c));
    if (o.view) return this.#fetched(o, key, wide).then(c => this.#white(c));
    const p = this.#plate(o, gifted(key) ? GREAT : 620, key);
    if (p) return this.#white(this.pen.sheet(p, wide));
    const d = this.g.artists.of(o, key);
    // charcoal, that one sees from above
    return plain(o.kind === 'child' ? { ...d, lines: d.lines.map(l => ({ ...l, w: 1.7 * l.w })) } : d);
  }
  #sized(a, wide = WIDE) {
    const c = Object.assign(document.createElement('canvas'), { width: wide, height: Math.round(wide * a) }),
      q = c.getContext('2d', { willReadFrequently: true });
    q.fillStyle = '#fff';
    q.fillRect(0, 0, c.width, c.height);
    return c;
  }
  // Only what is on the paper, for the paper on the wall is there already, in whatever light falls on it.
  #white(from) {
    const c = this.#sized(from.height / from.width, max(WIDE, min(from.width, GREAT))),
      q = c.getContext('2d');
    q.drawImage(from, 0, 0, c.width, c.height);
    const im = q.getImageData(0, 0, c.width, c.height),
      { data } = im;
    for (let i = 0; i < data.length; i++) if (i % 4 < 3) data[i] = LIGHT[i % 4][data[i]];
    q.putImageData(im, 0, 0);
    return c;
  }
  // On the wall: each sheet as a thin film over the paper that household.js has hung there. Ink takes away light, so it is right in any light.
  #hangs() {
    const { now } = this.g.indoors;
    if (this.up && this.up.now !== now) {
      for (const m of this.up.l) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.map.dispose();
        m.material.dispose();
      }
      this.up = null;
    }
    const shown = now?.h.who.shown;
    if (!shown?.length) return;
    this.up ??= { now, l: [], done: new Set() };
    for (const part of now.parts)
      for (const p of part.solids ? part.plan.items : []) {
        if (!ONWALL.includes(p.kind) || p.n === undefined || this.up.done.has(p)) continue;
        const id = this.#name(shown[p.n]),
          c = this.small.get(id);
        if (!c) {
          if (c === undefined) this.wants([shown[p.n]], true);
          continue;
        }
        this.up.done.add(p);
        const m = film(c, p, now.h.who.means);
        m.rotation.y = now.h.d.yaw;
        const on = this.g.stage.put(m, now.h.d, false);
        now.on.push(on);
        this.up.l.push(m);
      }
  }
  clear() {
    this.todo.length = 0;
  }
}
// at: where homely.js puts the paper, in the frame of the thing itself
function film(c, p, rich) {
  // a drawing is held by a peg, and never quite straight; a painting stands out from the wall by the depth of its frame
  const big = p.kind === 'painting' || p.kind === 'tapestry',
    flat = p.kind === 'scrap',
    {
      W,
      H,
      y1,
      lean = 0,
    } = big
      ? (p.kind === 'painting' ? paintingOf : tapestryOf)(p.k, p.a, p.room)
      : flat || p.kind === 'pinned'
        ? scrapOf(p.k)
        : frameOf(p.k, c.height / c.width, rich),
    [s, k] = [Math.sin(lean), Math.cos(lean)],
    [sy, cy] = [Math.sin(p.yaw), Math.cos(p.yaw)],
    // seen from the room, left is where x is greater
    P = [[1, 0], [-1, 0], [-1, -1], [1, -1]].flatMap(([a, b]) => {
      if (flat) {
        // on the floor, with its upper edge away from whoever drew it
        const [x, z] = [(a * W) / 2, (b + 0.5) * H];
        return [p.x + x * cy + z * sy, (p.y ?? 0) + 0.0155, p.z - x * sy + z * cy];
      }
      const u = (a * W) / 2,
        v = b * H,
        x = u * k - v * s,
        y = y1 + u * s + v * k,
        z = big ? -0.054 : -0.0105;
      return [p.x + x * cy + z * sy, (p.y ?? 0) + y, p.z - x * sy + z * cy];
    }), // prettier-ignore
    g = new THREE.BufferGeometry(),
    map = new THREE.CanvasTexture(c);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const m = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({ map, blending: THREE.MultiplyBlending, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), // prettier-ignore
  );
  m.frustumCulled = false;
  return m;
}
