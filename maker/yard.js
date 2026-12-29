// A yard and the people who had it, one household after another. History comes first here and the things follow from it: each year brings wants, and
// whoever has a want looks round the yard before making anything. Everything lying there is turned this way and that and measured by the judge, so an old
// table may end up as a hen's shelter because it would do, not because anybody wrote that tables can. What nothing will do for is made, out of what lies
// about as far as possible. Nothing in here says what a thing "is".
//
// The past of a thing, as agreed with base/tenure.js: past: [{ year, by, did, job, why }], oldest first, years before the first day of play negative,
// did: made, used, broke, mended, took, moved or left. A thing made out of another has `of`. A household is { id, trade, from, to, means, why }.
import { rng } from '../base/random.js';
import { FINDS, MATTER } from './matter.js';
import { add, sub, len, turned, long } from './form.js';
import { Measured, low, top } from './judge.js';
import { ask, meets, tell, must, serves, STUFF } from './needs.js';
import { invent, title, short, a, kindOf } from './invent.js';
import { MUCH } from './wants.js';
import { pen, mendPen } from './pen.js';

const { max, min, abs, PI, floor, round, hypot } = Math;
// What each trade wants to do at home, and what it leaves lying about. [need, how pressing]
export const TRADES = {
  fisher: { say: 'fisher', wants: [['dry', 'fish', 'cats'], ['dry', 'nets'], ['use', 'gut'], ['keep', 'live_fish'], ['keep', 'salt', 0, 1], ['reach', 'crabs'], ['move', 'live_fish_', 'two']], brings: ['oar', 'net', 'sail', 'mast', 'barrel', 'rib', 'oar'] }, // prettier-ignore
  goatherd: { say: 'goatherd', wants: [['pen', 'goats', 6], ['keep', 'milk', 'dogs'], ['keep', 'hay', 0, 1], ['keep', 'lamb', 0, 1], ['dry', 'skins', 'dogs'], ['press', 'apples']], brings: ['hurdle', 'trough', 'rack', 'hurdle', 'cowhide'] }, // prettier-ignore
  orchard: { say: 'apple grower', wants: [['keep', 'apples', 'mice', 1], ['reach', 'apples_up'], ['press', 'apples'], ['move', 'apples', 'push'], ['use', 'sell']], brings: ['ladder', 'barrel', 'smallwheel', 'tabletop', 'shaft'] }, // prettier-ignore
  carter: { say: 'carter', wants: [['keep', 'hay', 0, 1], ['keep', 'water'], ['dry', 'tools', 0, 1], ['use', 'chop'], ['pen', 'goats', 2]], brings: ['cartside', 'wheel', 'wheel', 'axle', 'tailboard', 'shaft', 'cartside'] }, // prettier-ignore
  dyer: { say: 'dyer', wants: [['keep', 'dye'], ['dry', 'washing'], ['reach', 'ladle'], ['keep', 'embers'], ['keep', 'firewood', 0, 1], ['dry', 'herbs', 0, 1]], brings: ['barrel', 'barrel', 'rack', 'trough'] }, // prettier-ignore
  poultry: { say: 'poultry keeper', wants: [['keep', 'hens', 'foxes'], ['keep', 'geese', 'foxes'], ['keep', 'grain', 'mice', 1], ['keep', 'eggs', 'dogs'], ['move', 'geese', 'two'], ['pen', 'geese', 8]], brings: ['hurdle', 'shutter', 'trough', 'door'] }, // prettier-ignore
  hunter: { say: 'hunter', wants: [['dry', 'skins', 'dogs'], ['dry', 'meat', 'dogs'], ['keep', 'rabbits', 'foxes'], ['keep', 'embers'], ['use', 'chop']], brings: ['cowhide', 'net', 'rack', 'shaft'] }, // prettier-ignore
};
const HOME = [['keep', 'firewood', 0, 1], ['keep', 'water'], ['use', 'sit'], ['dry', 'washing'], ['use', 'sit_two'], ['use', 'chop'], ['keep', 'hens', 'foxes'], ['keep', 'turnips', 'mice', 1], ['keep', 'baby'], ['use', 'climb'], ['dry', 'herbs', 0, 1]]; // prettier-ignore
const NAMES = 'Ansa Berrin Corm Dovie Edda Farrow Gil Hesper Iven Jora Kell Linnet Marrec Nessa Orrin Perrin Quill Rosk Senna Tam Ulla Verity Wick Yarrow'.split(' '); // prettier-ignore
const WHY = ['died, and nobody came after', 'went to live with a daughter', 'could not pay what was owed', 'moved to the town', 'left after a hard winter', 'fell out with the neighbours', 'took over a better place']; // prettier-ignore
export const HOUSE = { x: 0, z: 2.1, w: 5.2, d: 3.6, wall: 0.3 }; // its front is at z = z - d / 2, and looks to -z

export class Yard {
  constructor(seed, { place, years } = {}) {
    const r = (this.r = rng(seed));
    this.seed = seed;
    this.place = place ?? ['forest', 'valley', 'shore'][floor(r() * 3)];
    this.from = -(years ?? 62 + floor(r() * 25));
    this.year = this.from;
    this.things = [];
    this.log = [];
    this.n = 0;
    this.households = [];
    this.tree = { x: (r() < 0.5 ? -1 : 1) * (4.9 + r()), z: -1.6 - 2.5 * r() };
    this.rocks = Array.from({ length: 4 + floor(3 * r()) }, () => ({ x: (r() - 0.5) * 17, z: -5 - 6 * r(), r: 0.4 + 0.5 * r(), k: r() })).filter(q => hypot(q.x - this.tree.x, q.z - this.tree.z) > 1.6 && abs(q.x) > 1.2); // prettier-ignore
    this.stumps = [{ x: this.tree.x * -0.9, z: -2.5 - 2 * r() }];
    let y = this.from,
      last;
    while (y < -2) {
      const T = Object.keys(TRADES).filter(k => k !== last && !(this.place !== 'shore' && k === 'fisher')),
        trade = (last = T[floor(r() * T.length)]),
        to = min(0, y + 13 + floor(r() * 20));
      this.households.push({ id: 'h' + this.households.length, name: NAMES[floor(r() * NAMES.length)], trade, from: y, to: to > -9 ? 0 : to, means: 0.1 + 0.65 * r(), thrift: 0.55 + 0.45 * r(), why: WHY[floor(r() * WHY.length)], wants: [] }); // prettier-ignore
      y = this.households.at(-1).to;
    }
    // each does things its own way, but has seen how the one before did them
    let ways = null;
    for (const h of this.households) {
      const mine = {};
      for (const k of ['box', 'drum', 'basket', 'log', 'sling', 'shed', 'hoops', 'lid', 'hat', 'dug', 'posts', 'legs', 'crossed', 'piles', 'stump', 'mast', 'wall', 'hung', 'barrow', 'cart', 'board', 'pole', 'woven', 'hide', 'net', 'clay', 'iron', 'cord', 'thatch']) mine[k] = ways ? 0.35 * ways[k] + 0.65 * r() : r(); // prettier-ignore
      h.ways = ways = mine;
    }
    this.known = { tried: 0, made: 0, reused: 0, changed: 0, pieces: 0 };
  }
  get done() {
    return this.year >= 0;
  }
  who(year = this.year) {
    return this.households.find(h => year >= h.from && year < h.to) ?? this.households.at(-1);
  }
  say(text, thing, by) {
    this.log.push({ year: this.year, text, thing: thing?.id, by: by?.id });
  }
  // Something happens to a thing, and how it is from now on is kept, so that any year can be looked at again.
  note(t, did, by, { job, why } = {}) {
    t.past.push({ year: this.year, by: by.id, did, job: job ?? null, ...(why && { why }) });
    t.states.push({
      year: this.year,
      pieces: t.pieces,
      at: { ...t.at },
      job: t.need ? tell(t.need) : null,
      state: t.state,
      fixed: t.fixed,
    });
  }
  at(year) {
    return this.things.flatMap(t => {
      const s = t.states.filter(v => v.year <= year).at(-1);
      return s && s.state !== 'gone'
        ? [{ id: t.id, t, ...s, age: year - t.states[0].year, idle: s.job ? 0 : year - s.year }]
        : [];
    });
  }
  thing(pieces, o) {
    const t = {
      id: 't' + this.n++,
      pieces,
      past: [],
      states: [],
      state: 'whole',
      need: null,
      at: { x: 0, z: 0, yaw: 0 },
      fixed: [],
      ...o,
    };
    this.things.push(t);
    return t;
  }
  // One year goes by.
  step() {
    const r = this.r,
      h = this.who();
    if (h.from === this.year) this.moveIn(h);
    this.wear(h);
    for (const w of h.wants.filter(w => w.year <= this.year)) {
      h.wants.splice(h.wants.indexOf(w), 1);
      this.want(h, w.need);
    }
    this.burn(h);
    this.year++;
    if (h.to === this.year && this.year < 0) {
      this.say(`${h.name} ${h.why}`, null, h);
      // what can be carried goes along; the rest is left where it is
      for (const t of this.things)
        if (t.need && t.state !== 'gone') {
          if (t.need.do === 'move' || (t.need.do === 'reach' && r() < 0.5))
            this.end(t, h, 'took', 'taken along');
          else {
            t.need = null;
            this.note(t, 'left', h);
          }
        }
    }
    return this;
  }
  run() {
    while (!this.done) this.step();
    return this;
  }
  moveIn(h) {
    const r = this.r,
      T = TRADES[h.trade];
    this.say(`${h.name}, ${a(T.say)}, came to live here`, null, h);
    const L = [...T.wants.slice(0, 5 + floor(r() * 2)), ...[...HOME].sort(() => r() - 0.5).slice(0, 5)],
      seen = new Set();
    L.forEach((w, i) => {
      if (seen.has(w[0] + w[1]) || w[1].endsWith('_')) return;
      seen.add(w[0] + w[1]);
      h.wants.push({ year: h.from + floor((i < 3 ? 0 : (i - 2) * 1.4) + r() * 2), need: this.need(w, h) });
    });
    // odds and ends that came with them, or that their work leaves behind
    const n = 2 + floor(r() * 3);
    for (let i = 0; i < n; i++) this.odd(T.brings[floor(r() * T.brings.length)], h);
  }
  need([d, what, more, rain], h) {
    const r = this.r;
    if (d === 'pen') return { do: 'pen', what, much: more + floor(r() * 4) };
    if (d === 'reach' || d === 'use') return { do: d, what, ...(rain && { rain: true }) };
    if (d === 'press') return { do: 'press', what, much: 150 + 50 * floor(r() * 4) };
    const [a, b] = MUCH[what] ?? [4, 10],
      v = a + (b - a) * (0.15 + 0.5 * r()),
      q = { do: d, what, much: b > 60 ? round(v / 5) * 5 : max(1, round(v)) };
    if (d === 'move')
      return {
        ...q,
        way: more,
        much: max(1, min(q.much, floor((more === 'two' ? 45 : 60) / STUFF[what].kg))),
      };
    if (more) q.foe = more;
    if (rain && r() < 0.8) q.rain = true;
    return q;
  }
  // A single large piece, lying or leaning somewhere.
  odd(what, h) {
    const k = FINDS[what],
      id = `${what}${this.n}`,
      from = { what, id };
    let p;
    if (k.form === 'panel') p = { form: 'panel', of: k.of, a: [-k.size[0] / 2, 0.03, 0], b: [k.size[0] / 2, 0.03, 0], w: k.size[1], t: k.size[2], n: [0, 1, 0], gap: k.gap, job: 'floor', from }; // prettier-ignore
    if (k.form === 'pole')
      p = { form: 'pole', of: k.of, a: [-k.L / 2, k.R, 0], b: [k.L / 2, k.R, 0], r: k.R, job: 'rail', from };
    if (k.form === 'wheel')
      p = { form: 'wheel', of: k.of, c: [0, 0.03, 0], axis: [0, 1, 0], R: k.R, t: 0.055, job: 'wheel', from };
    if (k.form === 'drum') p = { form: 'drum', of: k.of, tight: true, a: [0, 0, 0], b: [0, k.L, 0], r: k.R, R: k.R, t: 0.022, job: 'vessel', from }; // prettier-ignore
    if (k.form === 'half') p = { form: 'half', of: k.of, tight: true, a: [-k.L / 2, k.R, 0], b: [k.L / 2, k.R, 0], r: k.R, R: k.R, t: 0.028, up: [0, 1, 0], job: 'vessel', from }; // prettier-ignore
    if (k.form === 'sheet') p = { form: 'sheet', of: k.of, gap: k.gap, p: [[-0.5, 0.05, -0.4], [0.5, 0.05, -0.4], [0.5, 0.05, 0.4], [-0.5, 0.05, 0.4]], sag: 0.02, job: 'roof', from, folded: k.size }; // prettier-ignore
    const t = this.thing([p], { odd: what, name: k.say });
    if (p.form === 'panel' || p.form === 'wheel') {
      // it leans on the house or against a boulder, on its long edge
      const flat = t.pieces,
        a = 1.25;
      t.pieces = settle(
        flat.map(p =>
          turned(p, ([x, y, z]) => [x, y * Math.cos(a) - z * Math.sin(a), z * Math.cos(a) + y * Math.sin(a)]),
        ),
      );
      t.on = 'wall';
      t.at = this.spot(t, { idle: true });
      t.on = null;
      if (!t.at) t.pieces = flat;
    }
    t.at ??= null;
    if (!t.at?.r) t.at = this.spot(t, { idle: true });
    if (!t.at) return void this.things.pop();
    this.note(t, 'left', h, { why: 'from their work' });
  }

  // ---------------------------------------------------------------- a want
  want(h, need) {
    const same = this.things.find(
      t => t.need && t.need.do === need.do && t.need.what === need.what && t.state === 'whole',
    );
    if (same) return;
    if (need.do === 'pen') return this.penned(h, need);
    const found = this.look(h, need);
    if (found) return;
    this.make(h, need);
  }
  // Is there something that would do, as it is or turned over, or with a small change?
  look(h, need) {
    const q = ask(need),
      r = this.r;
    let best = null;
    for (const t of this.things) {
      if (t.need || t.state !== 'whole' || t.pen) continue;
      const L = ways(t);
      for (let i = 0; i < L.length; i++) {
        const way = L[i],
          m = new Measured(way.pieces, way.keep ? t.fixed : []),
          j = meets(q, m),
          bad = j.list.filter(l => !l.ok);
        // almost: it only stands too low, or the rain gets in
        if (bad.length && !way.cost && bad.every(l => l.k === 'above' || l.k === 'ground' || l.k === 'flat'))
          L.push(...raised(way, bad, q));
        if (bad.length && !way.cost && j.place[0]?.middle && bad.every(l => l.k === 'dry'))
          L.push(...covered(way, m, j.place));
        // it need not be good. It must hold together and more or less do
        if (
          j.list.some(
            l => l.how < (l.k === 'strong' || l.k === 'joined' ? 0.98 : l.k === 'stands' ? 0.55 : 0.5),
          )
        )
          continue;
        const how = j.how * (way.cost ? 0.8 : 1) * (0.85 + 0.3 * r());
        if (how > 0.36 + 0.3 * (1 - h.thrift) && (!best || how > best.how)) best = { t, way, how, bad, m };
      }
    }
    if (!best) return false;
    const { t, way, bad } = best,
      was = t.past.filter(p => p.job).at(-1),
      moved = !way.keep;
    t.pieces = way.pieces;
    if (moved) t.fixed = [];
    t.need = need;
    if (moved) {
      const at = this.spot(t, { need });
      if (at) t.at = at;
    }
    this.known[way.cost ? 'changed' : 'reused']++;
    const flaw = bad[0]?.say,
      name = t.name;
    this.note(t, 'used', h, { job: tell(need), why: [way.say, flaw && `not quite right: ${flaw[0].toLowerCase()}${flaw.slice(1)}`].filter(Boolean).join('; ') || undefined }); // prettier-ignore
    this.say(`${h.name} ${must(need)}, and took ${t.odd ? name : this.old(t, h)}${way.say ? `, ${way.say}` : ''}${flaw ? `. ${flaw}, but it had to do` : ''}`, t, h); // prettier-ignore
    return true;
  }
  // Everything idle, taken apart: whole finds, and poles and boards out of things that nobody uses.
  heap() {
    const L = [];
    for (const t of this.things) {
      if (t.need || t.state === 'gone' || t.pen) continue;
      // what is still whole is left alone for some years: it may come in useful
      if (!t.odd && t.state === 'whole' && this.year - t.past.at(-1).year < 9) continue;
      t.pieces.forEach((p, i) => {
        if (p.grown || p.rot) return;
        const src = { t, i, id: p.from?.id ?? `${t.id}.${i}`, of: p.of };
        if (p.from && FINDS[p.from.what] && !p.sawn) L.push({ ...src, what: p.from.what });
        else if (p.form === 'pole' && p.of !== 'iron' && long(p) > 0.5)
          L.push({ ...src, what: 'piece', form: 'pole', L: long(p), R: p.r, say: 'a pole' });
        else if ((p.form === 'board' || p.form === 'panel') && p.of !== 'straw')
          L.push({ ...src, what: p.form === 'panel' ? (p.from?.what ?? 'piece') : 'piece', form: 'panel', single: p.form === 'board', size: [long(p), p.w, p.t], gap: p.gap ?? 0, say: 'boards' }); // prettier-ignore
        else if (p.form === 'drum' && p.tight && p.of !== 'clay')
          L.push({ ...src, what: 'piece', form: 'drum', L: long(p), R: p.R, say: 'a tub' });
      });
    }
    return L;
  }
  make(h, need) {
    const r = this.r,
      heap = this.heap(),
      t = invent(need, {
        seed: r(),
        place: this.place,
        means: h.means,
        thrift: h.thrift,
        ways: h.ways,
        heap,
        has: { wall: this.wallFree(), bough: !this.things.some(t => t.on === 'bough' && t.state !== 'gone'), stump: false },
      }, { tries: 9 }); // prettier-ignore
    this.known.tried += t.tried;
    if (!t.works)
      return void this.say(`${h.name} tried to find a way to ${tell(need)}, and could not`, null, h);
    const it = this.thing(t.pieces, {
      need,
      name: short(t),
      full: title(t).replace(/^./, c => c.toLowerCase()),
      fixed: t.fixed,
      on: t.at,
      list: t.list,
    });
    if (need.do === 'reach') it.pieces = lean(it.pieces);
    it.at = this.spot(it, { need });
    if (!it.at) {
      this.things.pop();
      return void this.say(`There was no room left to ${tell(need)}`, null, h);
    }
    // what it is made of is gone from where it was
    const from = new Map();
    for (const p of it.pieces) {
      if (!p.from?.t) continue;
      const { t: src, i, id, what } = p.from;
      p.from = { what, id, of: src.id };
      from.set(src, [...(from.get(src) ?? []), i]);
    }
    const names = [];
    for (const [src, L] of from) {
      it.of ??= src.id;
      names.push([
        src.odd ? 99 : L.length,
        src.odd ? src.name : `${L.length > 1 ? `${L.length} pieces` : 'a piece'} of ${this.old(src, h)}`,
      ]);
      this.known.pieces += L.length;
      this.rob(src, L, h, it);
    }
    names.sort((p, q) => q[0] - p[0]);
    names.forEach((n, i) => (names[i] = n[1]));
    if (names.length > 3) names.splice(2, 99, 'pieces of other old things');
    this.known.made++;
    this.note(it, 'made', h, {
      job: tell(need),
      why: names.length ? `out of ${names.join(', ')}, and some new wood` : undefined,
    });
    this.say(
      `${h.name} made ${a(it.full)}${/^have/.test(tell(need)) ? '' : ','} ${serves(tell(need))}${names.length ? `. In it: ${names.join(', ')}` : ''}`,
      it,
      h,
    );
  }
  // Whose it was, if that was somebody else.
  old(t, h) {
    const who = this.households.find(q => q.id === t.past[0]?.by);
    return who && who !== h ? `${who.name}’s old ${t.name}` : `the old ${t.name}`;
  }
  // Pieces are taken out of an old thing. What nothing holds up any more comes down.
  rob(t, gone, h, into) {
    t.pieces = t.pieces.filter((_, i) => !gone.includes(i));
    if (!t.pieces.length) {
      t.state = 'gone';
      return this.note(t, 'took', h, { why: `went into the ${into.name}` });
    }
    this.fall(t);
    t.state = t.odd ? 'whole' : 'ruin';
    this.note(t, 'took', h, { why: `a part of it went into the ${into.name}` });
  }
  fall(t) {
    for (let k = 0; k < 12 && t.pieces.length; k++) {
      const m = new Measured(t.pieces, t.fixed),
        down = new Set(m.loose()),
        b = down.size ? null : m.bear();
      // what is held at one end only, or would fold over, comes down too
      if (b?.worst.use > 1) down.add(b.worst.i);
      if (b && b.tip < 2) t.pieces.forEach((p, i) => p.a && abs(p.a[1] - p.b[1]) > 0.3 && down.add(i));
      if (!down.size) break;
      t.pieces = t.pieces
        .map((p, i) =>
          down.has(i) ? dropped(p, rng((this.seed + i * 0.317 + k * 0.11 + this.year * 0.013) % 1)) : p,
        )
        .filter(Boolean);
    }
  }
  end(t, h, did, why) {
    t.state = 'gone';
    t.need = null;
    this.note(t, did, h, { why });
  }

  // ---------------------------------------------------------------- years
  wear(h) {
    const r = this.r;
    for (const t of this.things) {
      if (t.state === 'gone') continue;
      let hit = -1;
      t.pieces = t.pieces.map((p, i) => {
        const life = MATTER[p.of].life * (p.from ? 0.8 : 1) * (p.a && min(p.a[1], p.b[1]) < 0 ? 0.7 : 1),
          worn = min(1, (p.worn ?? (p.from ? 0.35 : 0)) + 1 / life);
        if (
          hit < 0 &&
          worn > 0.55 &&
          r() < 0.07 * (worn - 0.45) * (t.need ? 1 : 0.7) &&
          !p.grown &&
          p.of !== 'stone'
        )
          hit = i;
        return { ...p, worn };
      });
      if (hit < 0) continue;
      const p = t.pieces[hit];
      if (t.pen) {
        mendPen(this, t, hit, h);
        continue;
      }
      if (t.need) this.mend(t, hit, h);
      else if (r() < 0.6) {
        t.pieces = t.pieces.filter((_, i) => i !== hit);
        if (!t.pieces.length) this.end(t, h, 'broke', 'rotted away');
        else {
          this.fall(t);
          if (!t.odd) t.state = 'ruin';
          this.note(t, 'broke', h, { why: `its ${part(p)} rotted through` });
        }
      }
    }
  }
  // A piece has given way: something else goes in its place, whatever there is that is long enough.
  mend(t, i, h) {
    const p = t.pieces[i],
      L = long(p),
      H = this.heap().filter(f => f.t !== t),
      fits = f => {
        const k = kindOf(f);
        if (p.form === 'pole')
          return k.form === 'pole' && k.L >= L * 0.97 && k.L < L * 2.2 && k.R > p.r * 0.7 && k.R < p.r * 2.2;
        if (p.form === 'board')
          return (
            k.form === 'panel' &&
            k.size[0] >= L * 0.98 &&
            k.size[1] >= p.w * 0.85 &&
            k.size[1] < p.w * 3.4 &&
            (k.gap ?? 0) < 0.03
          );
        if (p.form === 'panel' || p.form === 'sheet')
          return (
            k.form === 'panel' &&
            k.size[0] >= L * 0.95 &&
            k.size[1] >= (p.w ?? len(sub(p.p[3], p.p[0]))) * 0.9
          );
        return false;
      },
      f = H.filter(fits).sort((a, b) => long2(a) - long2(b))[0],
      now = [...t.pieces];
    if (f && this.r() < h.thrift + 0.2) {
      const k = kindOf(f);
      if (p.form === 'pole')
        now[i] = {
          ...p,
          of: k.of,
          r: min(p.r * 1.7, k.R),
          from: { what: f.what, id: f.id, of: f.t.id },
          worn: 0.4,
        };
      else if (p.form === 'board')
        now[i] = { ...p, form: k.single ? 'board' : 'panel', of: k.of, w: min(k.size[1], p.w * 1.6), t: k.size[2], gap: k.gap, from: { what: f.what, id: f.id, of: f.t.id }, sawn: true, worn: 0.4 }; // prettier-ignore
      else {
        const a = p.a ?? add(p.p[0], sub(p.p[3], p.p[0]), 0.5),
          b = p.b ?? add(p.p[1], sub(p.p[2], p.p[1]), 0.5);
        now[i] = { form: 'panel', of: k.of, a, b, w: p.w ?? len(sub(p.p[3], p.p[0])), t: k.size[2], n: p.n ?? [0, 0, 1], gap: k.gap, job: p.job, from: { what: f.what, id: f.id, of: f.t.id }, sawn: true, worn: 0.4 }; // prettier-ignore
        if (p.p) now[i].n = cross2(sub(p.p[1], p.p[0]), sub(p.p[3], p.p[0]));
      }
      const say = f.t.odd ? f.t.name : `a piece of ${this.old(f.t, h)}`;
      this.rob(f.t, [f.i], h, t);
      this.known.pieces++;
      t.pieces = now;
      this.note(t, 'mended', h, { job: tell(t.need), why: `${a(part(p))} gave way, and ${say} went in` });
      if (f.t.odd) this.say(`The ${part(p)} of the ${t.name} gave way, and ${h.name} put in ${say}`, t, h);
    } else {
      now[i] = { ...p, worn: 0, from: undefined, of: p.of === 'cloth' ? 'hide' : p.of };
      t.pieces = now;
      this.note(t, 'mended', h, { job: tell(t.need), why: `a new ${part(p)}` });
    }
  }
  // Old wood nobody needs goes on the fire, sooner where people are poor. What stays sinks in and is grown over.
  burn(h) {
    for (const t of this.things) {
      if (t.need || t.state === 'gone' || t.pen) continue;
      const idle = this.year - t.past.at(-1).year;
      if (idle > 6 && this.r() < 0.035 * (1.4 - h.means) && t.pieces.some(p => MATTER[p.of].burns)) {
        const rest = t.pieces.filter(p => !MATTER[p.of].burns || p.grown);
        t.pieces = rest;
        if (rest.length) {
          this.fall(t);
          t.state = 'ruin';
          this.note(t, 'took', h, { why: 'its wood was burnt' });
        } else this.end(t, h, 'took', 'burnt for firewood');
      }
    }
    for (const t of this.things)
      if (!t.need && t.state === 'ruin' && t.pieces.length < 3 && this.r() < 0.12)
        this.end(t, h, 'broke', 'nothing was left of it');
  }

  // ---------------------------------------------------------------- where
  wallFree() {
    return this.things.filter(t => t.on === 'wall' && t.state !== 'gone').length < 2;
  }
  spot(t, { need, idle } = {}) {
    const r = this.r,
      m = new Measured(t.pieces),
      box = [1e9, 1e9, -1e9, -1e9];
    for (const b of m.L)
      for (const [k, i] of [
        [0, 0],
        [2, 1],
      ]) {
        // prettier-ignore
        const e = [0, 1, 2].reduce((s, j) => s + b.h[j] * abs(b.a[j][k]), 0);
        box[i] = min(box[i], b.c[k] - e);
        box[i + 2] = max(box[i + 2], b.c[k] + e);
      }
    const rad = max(0.35, hypot(box[2] - box[0], box[3] - box[1]) / 2),
      c = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2],
      front = HOUSE.z - HOUSE.d / 2,
      put = (x, z, yaw) => ({ x: x - (c[0] * Math.cos(yaw) + c[1] * Math.sin(yaw)), z: z + c[0] * Math.sin(yaw) - c[1] * Math.cos(yaw), yaw, r: rad, cx: x, cz: z }), // prettier-ignore
      clash = (x, z, s = 0.82) =>
        this.things.some(o => o !== t && o.state !== 'gone' && (o.pen ? hypot(o.at.cx - x, o.at.cz - z) < o.at.r + rad : hypot(o.at.cx - x, o.at.cz - z) < (o.at.r + rad) * s)); // prettier-ignore
    if (t.on === 'bough') {
      const s = this.tree.x > 0 ? -1 : 1;
      return {
        ...put(this.tree.x + s * 1.9, this.tree.z, 0),
        ...(clash(this.tree.x + s * 1.9, this.tree.z, 0.4) && {}),
      };
    }
    const wide = box[2] - box[0];
    if (t.on === 'wall' || (need && (need.do === 'reach' || (need.do === 'use' && r() < 0.6) || r() < 0.3))) {
      // along the house, the door left free
      for (let i = 0; i < 14; i++) {
        const side = r() < 0.6 ? 'front' : r() < 0.5 ? 'left' : 'right',
          deep = box[3] - box[1],
          s = side === 'front' ? (r() < 0.5 ? -1 : 1) * (0.75 + wide / 2 + r() * max(0, HOUSE.w / 2 - 0.75 - wide)) : HOUSE.z + (r() - 0.5) * max(0, HOUSE.d - wide), // prettier-ignore
          q = side === 'front' ? put(s, front - deep / 2 - 0.03, 0) : side === 'left' ? put(-HOUSE.w / 2 - deep / 2 - 0.03, s, -PI / 2) : put(HOUSE.w / 2 + deep / 2 + 0.03, s, PI / 2); // prettier-ignore
        if (side === 'front' && abs(s) + wide / 2 > HOUSE.w / 2 + 0.5) continue;
        const near = this.things.some(
          o =>
            o !== t &&
            o.state !== 'gone' &&
            !o.pen &&
            hypot(o.at.cx - q.cx, o.at.cz - q.cz) < (max(o.at.r, 0.3) + rad) * 0.8,
        );
        if (!near) return q;
      }
      if (t.on === 'wall') return null;
    }
    let best = null;
    for (let i = 0; i < 90; i++) {
      const x = (r() - 0.5) * 15,
        z = front - 0.6 - rad - r() ** 1.3 * 8.5;
      if (abs(x) < 0.7 + rad && z > front - 7) continue; // the way to the door
      if (hypot(x - this.tree.x, z - this.tree.z) < 0.6 + rad) continue;
      if (this.rocks.some(o => hypot(o.x - x, o.z - z) < o.r + rad)) continue;
      if (clash(x, z)) continue;
      const v = -hypot(x, z - front) * (idle ? -0.15 : 0.5) + 3 * r();
      if (!best || v > best.v) best = { v, ...put(x, z, (r() - 0.5) * (idle ? 6 : 1.1)) };
    }
    return best;
  }
  penned(h, need) {
    const old = this.things.find(t => t.pen && t.state === 'whole');
    if (old && old.room >= need.much) {
      old.need = need;
      old.name = `${need.what === 'geese' ? 'goose' : 'goat'} pen`;
      this.known.reused++;
      this.note(old, 'used', h, { job: `keep ${need.much} ${need.what} in` });
      return void this.say(
        `${h.name} had ${need.much} ${need.what}, and used the pen that was there`,
        old,
        h,
      );
    }
    const t = pen(this, need, h);
    if (!t)
      this.say(`${h.name} looked for somewhere to pen ${need.much} ${need.what}, and found no room`, null, h);
  }
}
// What a piece is called when something happens to it.
export const part = p => (p.job === 'vessel' ? { drum: p.tight ? 'tub' : 'basket', half: 'trough', sheet: 'hide', cord: 'cord' }[p.form] ?? 'side' : p.job === 'lash' ? 'lashing' : p.job); // prettier-ignore
const long2 = f => {
    const k = kindOf(f);
    return k.L ?? (k.size ? k.size[0] * k.size[1] : 0);
  },
  cross2 = (a, b) => {
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      l = len(n) || 1;
    return n.map(v => v / l);
  };

// The ways an old thing can be put: as it stands; and, if it isn't dug in, upside down, on its side, on end, or with its legs cut shorter.
export function ways(t) {
  const L = [{ pieces: t.pieces, keep: true, say: '' }];
  if (
    t.fixed.length ||
    t.pieces.some(p => p.grown || (p.a && min(p.a[1], p.b[1]) < -0.2)) ||
    t.pieces.some(p => p.folded)
  )
    return L;
  if (t.pieces.length > 40 || (t.pieces.length > 1 && t.pieces.some(p => p.form === 'stone'))) return L; // stones that are only piled up can't be turned over
  const TURN = [
    [([x, y, z]) => [x, -y, -z], 'turned upside down'],
    [([x, y, z]) => [x, z, -y], 'laid on its back'],
    [([x, y, z]) => [x, -z, y], 'laid on its face'],
    [([x, y, z]) => [-y, x, z], 'stood on end'],
  ];
  for (const [f, say] of TURN) {
    const w = settle(t.pieces.map(p => turned(p, f)));
    if (w) L.push({ pieces: w, say });
  }
  // cut down: only what the thing stands on is shortened
  const legs = t.pieces.filter(
      p => p.form === 'pole' && min(p.a[1], p.b[1]) < 0.06 && abs(p.a[1] - p.b[1]) > 0.35,
    ),
    rest = t.pieces.filter(p => !legs.includes(p)),
    y0 = min(...new Measured(rest.length ? rest : t.pieces).L.map(low));
  if (legs.length > 2 && y0 > 0.3)
    for (const cut of [y0 * 0.4, y0 * 0.75]) {
      const down = p => {
        const [lo, hi] = p.a[1] < p.b[1] ? [p.a, p.b] : [p.b, p.a],
          e = add(lo, sub(hi, lo), (cut - lo[1]) / (hi[1] - lo[1]));
        return { ...p, a: [e[0], 0, e[2]], b: add(hi, [0, -cut, 0]) };
      };
      L.push({ pieces: t.pieces.map(p => (legs.includes(p) ? down(p) : turned(p, v => add(v, [0, -cut, 0])))).map(p => (p.n ? { ...p } : p)), say: 'with its legs cut shorter', cost: 1 }); // prettier-ignore
    }
  return L;
}
// Put up on stones, by as much as it is too low.
function raised(way, bad, q) {
  if (way.pieces.some(p => p.grown || (p.a && min(p.a[1], p.b[1]) < -0.2))) return [];
  const m = new Measured(way.pieces),
    feet = m.joins.feet,
    above = q.demands.find(d => d.k === 'above')?.y,
    f = bad.find(l => l.k === 'flat'),
    now = +(bad[0].say.match(/([\d]+) cm (?:off|up)/)?.[1] ?? 0) / 100,
    up = bad.some(l => l.k === 'above')
      ? above - now + 0.03
      : f
        ? f.d.y[0] - +(f.say.match(/, (\d+) cm up/)?.[1] ?? 99) / 100 + 0.04
        : 0.12;
  if (!(up > 0.04) || up > 0.6 || feet.length < 4) return [];
  const X = feet.map(p => p[0]),
    Z = feet.map(p => p[2]),
    P = way.pieces.map(p => turned(p, v => [v[0], v[1] + up, v[2]]));
  for (const x of [min(...X) + 0.08, max(...X) - 0.08]) for (const z of [min(...Z) + 0.07, max(...Z) - 0.07]) P.push({ form: 'stone', of: 'stone', c: [x, up / 2, z], s: [0.3, up + 0.008, 0.27], yaw: 0.3 * Math.sin(x * 9 + z), job: 'foot' }); // prettier-ignore
  return [{ pieces: P, say: 'put up on stones', cost: 1, fixed: true }];
}
// Boards laid over it.
function covered(way, m, place) {
  const c = place?.[0];
  if (!c) return [];
  const y = max(...m.L.filter(b => abs(b.c[0] - c.middle[0]) < 1.5).map(top)),
    x0 = c.lo[0] - 0.12,
    x1 = c.hi[0] + 0.12,
    z0 = c.lo[2] - 0.12,
    z1 = c.hi[2] + 0.12, // prettier-ignore
    n = max(2, round((x1 - x0) / 0.2)),
    w = (x1 - x0) / n,
    P = [...way.pieces];
  if (y > 2.2 || x1 - x0 > 2 || z1 - z0 > 1.6) return [];
  for (let i = 0; i < n; i++) P.push({ form: 'board', of: 'pine', a: [x0 + (i + 0.5) * w, y + 0.012, z0], b: [x0 + (i + 0.5) * w, y + 0.012, z1], w, t: 0.024, n: [0, 1, 0], job: 'lid' }); // prettier-ignore
  return [{ pieces: P, say: `${way.say ? way.say + ' and ' : ''}with boards laid over it`, cost: 1 }];
}
// Down onto the ground.
function settle(P) {
  const y = min(...new Measured(P).L.map(low));
  if (!Number.isFinite(y)) return null;
  return P.map(p => turned(p, v => [v[0], v[1] - y, v[2]]));
}
// A piece that has come down: it lies near where it was.
function dropped(p, r) {
  const c = p.a
      ? [(p.a[0] + p.b[0]) / 2, 0, (p.a[2] + p.b[2]) / 2]
      : p.c
        ? [p.c[0], 0, p.c[2]]
        : [p.p[0][0], 0, p.p[0][2]],
    a =
      p.a && hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]) > 0.3
        ? Math.atan2(p.b[2] - p.a[2], p.b[0] - p.a[0]) + (r() - 0.5) * 0.7
        : r() * 6.28,
    x = c[0] + (r() - 0.5) * 0.4,
    z = c[2] + (r() - 0.5) * 0.4,
    d = [Math.cos(a), 0, Math.sin(a)];
  if (p.form === 'cord' || p.form === 'sheet') return null;
  if (p.form === 'pole' || p.form === 'half' || p.form === 'drum') {
    const h = long(p) / 2,
      R = p.r;
    return {
      ...p,
      form: p.form,
      a: [x - d[0] * h, R * 0.7, z - d[2] * h],
      b: [x + d[0] * h, R * 0.8, z + d[2] * h],
      up: [0, 1, 0],
    };
  }
  if (p.form === 'board' || p.form === 'panel') {
    const h = long(p) / 2;
    return {
      ...p,
      a: [x - d[0] * h, p.t / 2, z - d[2] * h],
      b: [x + d[0] * h, p.t / 2 + 0.01, z + d[2] * h],
      n: [0, 1, 0],
    };
  }
  if (p.form === 'stone') return { ...p, c: [x, p.s[1] * 0.4, z] };
  if (p.form === 'wheel') return { ...p, c: [x, p.t / 2, z], axis: [0, 1, 0] };
  return p;
}
// A long tool stands against the wall.
const lean = P => {
  const a = 0.2,
    c = Math.cos(a),
    s = Math.sin(a);
  return P.map(p => turned(p, ([x, y, z]) => [x, y * c - z * s, z * c + y * s]));
};
export { top };
