// The four feast days as one can see them in Birchholt and Ashcote. When they are, what there is to eat and how it goes is lives/feasts.js. Here the tables are
// carried out the day before, wood is heaped up, branches go up beside the doors; on the day everybody has a seat, and in the evening they stand
// round the fire. What is on the tables is what they have really brought. The traveller can bring something, and sit down with them.
import { Mason } from 'base/blocks.js';
import { hash } from 'base/random.js';
import { WOOD, BURNT, GLOW, STONE, EARTH } from 'base/homes.js';
import { bench, bowl, candle, jug, loaf, plate, seats, setting, table, SEAT, TOP } from 'base/furniture.js';
import { put, rag, rock, stick } from 'base/goods.js';
import { rough } from 'base/handmade.js';
import { CUSTOMS } from 'lives/feasts.js';
import { ask } from './lone.js';
import { sample } from './map.js';
import { TOWN, FARM } from './village.js';

const SEEN = 300,
  FROM = 0.42, // they sit down
  OVER = 0.6, // and get up; those who believe in something have the hour after that (village.js)
  DUSK = 0.66,
  LATE = 0.75,
  LONG = 2.7,
  WIDE = 0.8,
  MOST = 7, // tables
  up = s => s[0].toUpperCase() + s.slice(1),
  and = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : (l[0] ?? '')),
  WEEK = ['today', 'tomorrow', 'the day after tomorrow'],
  FOOD = { meat: 'meat', cheese: 'cheese', bread: 'bread', eggs: 'eggs', milk: 'milk', flour: 'flat cakes', grain: 'porridge' }; // prettier-ignore

export class FeastDay {
  constructor(g) {
    this.g = g;
    this.clear();
  }
  clear() {
    for (const id of this.drawn?.keys() ?? []) this.g.edge.homes.drop(id);
    this.drawn = new Map(); // what is drawn, and how it stood then
    this.laid = new Map(); // where the tables are, by place
    this.look = 0;
    this.told = null;
  }
  get sim() {
    const v = this.g.village;
    return v.ready && v.L.feasts.on ? v.L.feasts : null;
  }
  // The place as the forest draws it.
  #home(id) {
    return this.g.woods.villages.find(v => v.id === id);
  }
  // Where the tables stand this time, and the fire: { day, tables: [{ x, z, yaw, k }], fire }, in the frame of the place. Never quite as the last time.
  #plan(id, h, n, day) {
    const was = this.laid.get(id);
    if (was && was.day === day && was.tables.length >= n) return was;
    const K = day * 7 + (id === TOWN ? 1 : 2),
      near = this.g.edge.commons.there.get(id) ?? [],
      took = [],
      free = (x, z, r) =>
        Math.hypot(x, z) > 3.6 + r &&
        h.plots.every(p => Math.hypot(p.x - x, p.z - z) > p.r * 0.85 + r) &&
        h.fields.every(f => Math.abs(x - f.x) > f.w + r || Math.abs(z - f.z) > f.d + r) &&
        [...(h.spots ?? []), ...near.map(o => ({ x: o.x - h.x, z: o.z - h.z, r: o.r }))].every(
          p => Math.hypot(p.x - x, p.z - z) > p.r + r,
        ) && // prettier-ignore
        [h.pole, h.well].every(p => !p || Math.hypot(p.x - x, p.z - z) > r + 0.8) &&
        took.every(p => Math.hypot(p.x - x, p.z - z) > p.r + r) &&
        ask.road(h.x + x, h.z + z) > r - 0.4,
      find = (r, from, salt) => {
        for (let i = 0; i < 160; i++) {
          const a = i * 2.4 + 6.28 * hash(K, salt, 2301),
            d = from + i * 0.12,
            x = Math.cos(a) * d,
            z = Math.sin(a) * d;
          if (!free(x, z, r)) continue;
          took.push({ x, z, r });
          return { x, z, a };
        }
        return null;
      },
      fire = find(1.7, 7, 90),
      tables = [];
    for (let i = 0; i < n; i++) {
      const q = find(1.95, 5.6, i);
      if (q)
        tables.push({ x: q.x, z: q.z, k: hash(K, i, 2302), yaw: Math.PI / 2 - q.a + (hash(K, i, 2303) < 0.6 ? Math.PI / 2 : 0) + 0.5 * (hash(K, i, 2304) - 0.5) }); // prettier-ignore
    }
    const o = { day, tables, fire };
    this.laid.set(id, o);
    return o;
  }
  // How it stands in one of the two places: { stage: 'ready' | 'on' | 'after', way, day: when it is, n: tables, f: today's feast }, or null.
  #of(id) {
    const { sim, g } = this,
      place = sim && g.village.at(id);
    if (!place) return null;
    const t = g.date() % 1,
      { day } = g.village.b,
      f = sim.today(place),
      way = sim.coming(place);
    if (f) return { stage: t < 0.24 ? 'ready' : t < OVER ? 'on' : 'after', way: f, day, n: Math.min(MOST, Math.ceil(f.who.length / 6)), f, in: 0 }; // prettier-ignore
    if (!way || way.in > 4 || !way.in) return null;
    const many = g.village.b.members(place).reduce((a, x) => a + g.village.b.members(x).length, 0);
    return { stage: 'ready', way, day: day + way.in, n: Math.min(MOST, Math.ceil(many / 6)), f: null, in: way.in }; // prettier-ignore
  }

  // ---------------------------------------------------------------- how it looks
  update(dt) {
    if ((this.look -= dt) > 0) return;
    this.look = 0.5;
    const { g, drawn } = this,
      { eye } = g;
    for (const id of [TOWN, FARM]) {
      const h = this.#home(id),
        near = h && Math.hypot(h.x - eye.x, h.z - eye.z) < SEEN,
        s = near && this.#of(id),
        key = 'feast ' + id;
      if (!s) {
        if (drawn.delete(key)) {
          g.edge.homes.drop(key);
          if (h?.shut) h.shut = h.shut.filter(o => !o.feast);
        }
        continue;
      }
      const t = g.date() % 1,
        burns = !!s.f && t > DUSK - 0.02 && t < 0.97,
        sig = [s.day, s.stage, s.in, burns].join(' ');
      if (drawn.get(key) === sig) continue;
      drawn.set(key, sig);
      this.#draw(key, id, h, s, burns);
      return;
    }
  }
  #draw(key, id, h, s, burns) {
    const b = new Mason(hash(s.day, 1, 2305)),
      { tables, fire } = this.#plan(id, h, s.n, s.day),
      y = (x, z) => sample(h.x + x, h.z + z) - h.y,
      has = c => s.way.does.includes(c);
    // Whoever has something else to do walks round it.
    const shut = (h.shut ?? []).filter(o => !o.feast);
    if (s.in < 2) for (const q of tables) shut.push({ x: q.x, z: q.z, r: 1.9, feast: true });
    if (fire) shut.push({ x: fire.x, z: fire.z, r: 1.9, feast: true });
    h.shut = shut;
    if (s.in < 2)
      tables.forEach((q, i) => {
        rough(put(b, q.x, y(q.x, q.z), q.z, q.yaw), q.k, o => this.#table(o, q, i, s), 0.03);
      });
    if (fire && (has('fire') || s.f)) {
      // it grows day by day, with whatever each of them had lying about
      const o = put(b, fire.x, y(fire.x, fire.z), fire.z),
        big = has('fire') ? 1 : 0.45,
        n = Math.round((has('fire') ? 34 : 13) * (1 - s.in / 5)),
        gone = s.stage === 'after' && burns ? 0.8 : 1;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + hash(i, s.day, 2306),
          r = big * (0.65 + 0.75 * hash(i, s.day, 2307)),
          H = big * gone * (1.1 + 1.3 * hash(i, s.day, 2308)),
          lean = 0.18 * hash(i, 3, 2309);
        stick(o, [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a + 2.6) * lean, H, Math.sin(a + 2.6) * lean], 0.03 + 0.035 * hash(i, 4, 2309), { mat: burns && i % 3 ? BURNT : WOOD, solid: false, seed: hash(i, 5, 2309) }); // prettier-ignore
      }
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + 0.5 * hash(i, 6, 2309),
          r = 1.75 * big + 0.15 * hash(i, 7, 2309);
        if (hash(i, s.day, 2310) < 0.8) rock(put(o, Math.cos(a) * r, 0, Math.sin(a) * r), 0.11 + 0.1 * hash(i, 8, 2309), i, false); // prettier-ignore
      }
      if (burns)
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4,
            r = big * 0.45 * hash(i, 9, 2309);
          o.block(Math.cos(a) * r, 0.05, Math.sin(a) * r, 0.3 * big, big * (0.7 + 0.9 * hash(i, 10, 2309)), 0.3 * big, { mat: GLOW, solid: false, tx: 0.15, tz: 0.15, yaw: a }); // prettier-ignore
        }
    }
    // Beside the doors of those who have got round to it.
    if (has('green') && s.in < 3)
      h.plots.slice(0, h.drawn ?? 3).forEach((p, i) => {
        if (hash(i, s.day, 2311) < 0.15 + 0.3 * s.in) return;
        const o = put(b, p.x, 0, p.z, p.yaw),
          door = Math.max(-0.5, Math.min(0.5, p.seed - 0.5)) * p.w * 0.35; // as house() in base/homes.js has it
        for (const e of [-1, 1]) {
          const top = 1.36 + 0.1 * hash(i, e + 2, 2312),
            n = 8 + Math.floor(8 * hash(i, e + 5, 2312)); // more on one side than on the other
          for (let j = 0; j < n; j++)
            o.block(door + e * (0.6 + 0.05 * hash(j, i + e, 2313)) + (hash(i, j, 2314 + e) - 0.5) * 0.16 * (1 - j / n), top - j * 0.065, -p.d / 2 - 0.16 - 0.05 * hash(j, i, 2317), 0.13 * (1.2 - j / n), 0.13, 0.06, { ...rag((j + i) % 6 ? 2 : j % 2 ? 10 : 3), roll: 1.6 * (hash(j, i + e, 2315) - 0.5), yaw: hash(j, i, 2316) - 0.5, tx: 0.4 }); // prettier-ignore
        }
      });
    if (b.p.length) this.g.edge.homes.thing(key, { x: h.x, y: h.y, z: h.z, yaw: 0 }, b, { reach: 60 });
    else this.g.edge.homes.drop(key);
  }
  // One table with its benches, and on it what there is. Before the day it is bare, afterwards most of it is eaten.
  #table(o, q, i, { stage, f, way }) {
    const k = q.k,
      r = j => hash(Math.floor(k * 9973), j, 2317);
    table(o, 'trestle', { L: LONG, W: WIDE, k });
    for (const e of [-1, 1]) bench(put(o, 0, 0, e * (WIDE / 2 + 0.24)), LONG - 0.3, k + e * 0.1);
    if (stage === 'ready' || !f) return;
    const at = seats('trestle', LONG, WIDE),
      left = stage === 'after';
    at.forEach(([x, z], j) => {
      const n = i * at.length + j;
      if (n >= f.who.length) return;
      const e = Math.sign(z);
      if (left && r(j) < 0.5) return;
      setting(put(o, x, TOP, e * 0.27, e > 0 ? 0 : Math.PI), k + j * 0.07);
    });
    // The middle: as many dishes as the feast was good for.
    const all = Object.keys(f.dishes).filter(d => f.dishes[d] > 0),
      n = Math.round((left ? 2 : 6) * Math.min(1, 0.35 + f.q));
    for (let j = 0; j < n && all.length; j++) {
      const d = all[(j + i) % all.length],
        c = put(o, ((j + 0.5) / n - 0.5) * (LONG - 0.6) + 0.1 * (r(20 + j) - 0.5), TOP, 0.12 * (r(30 + j) - 0.5), 6 * r(40 + j)); // prettier-ignore
      if (d === 'meat') this.#roast(c, k + j);
      else if (d === 'milk') jug(c, k + j);
      else if (d === 'cheese') c.block(0, 0, 0, 0.2, 0.09, 0.17, { ...rag(14), tx: 0.94, tz: 0.94 });
      else if (d === 'eggs') {
        bowl(c, k + j);
        for (let m = 0; m < 5; m++) c.block(0.04 * Math.cos(m * 1.26), 0.04, 0.04 * Math.sin(m * 1.26), 0.04, 0.05, 0.04, { ...rag(5), tx: 0.5, tz: 0.5 }); // prettier-ignore
      } else if (d === 'grain') bowl(c, k + j, true);
      else {
        loaf(c, k + j, 1.1);
        if (r(50 + j) < 0.5) loaf(put(c, 0.05, 0, 0.18, 0.4), k + j + 0.3, 0.9);
      }
    }
    if (f.ale) jug(put(o, 0.3 * (r(60) - 0.5), TOP, 0.05), k);
    // One place is laid, and nobody sits there.
    if (i === 0 && way.does.includes('dead')) {
      candle(put(o, LONG / 2 - 0.16, TOP, 0), k);
      plate(put(o, LONG / 2 - 0.14, TOP, 0.2, 1.4), k);
    }
  }
  #roast(c, k) {
    c.block(0, 0, 0, 0.42, 0.03, 0.27, { mat: WOOD, solid: false, seed: k });
    c.block(0, 0.03, 0, 0.29, 0.13, 0.18, { mat: EARTH, solid: false, tx: 0.75, tz: 0.7 });
    stick(c, [0.1, 0.09, 0], [0.24, 0.12, 0.02], 0.014, { mat: STONE, course: -1, solid: false });
  }
  // The great fire in the evening.
  lit(day) {
    const l = [],
      t = day % 1;
    if (t < DUSK - 0.02 || t > 0.97) return l;
    for (const id of [TOWN, FARM]) {
      const f = this.laid.get(id)?.fire,
        h = this.#home(id),
        s = f && h && this.#of(id);
      if (!s?.f) continue;
      const big = s.f.does.includes('fire');
      l.push({
        x: h.x + f.x,
        y: h.y + (big ? 1 : 0.4),
        z: h.z + f.z,
        wide: big ? 3 : 1.5,
        hot: big ? 1.2 : 0.9,
      });
    }
    return l;
  }

  // ---------------------------------------------------------------- the people
  // Where p is at t of the day, if the feast has to do with it. As base/people.js wants it.
  abouts(p, t) {
    const { sim, g } = this,
      place = sim && g.village.b.place(p);
    if (!place) return null;
    // Those who are after a stag for it are away all day.
    if (sim.coming(place)?.in && sim.s.party[place]?.who.includes(p) && !sim.s.party[place].got && t > 0.06 && t < 0.56) return { doing: 'travelling' }; // prettier-ignore
    const f = sim.today(place),
      id = f && [TOWN, FARM].find(x => g.village.at(x) === place),
      h = f && this.#home(id);
    if (!h || t < FROM || t > LATE || (t >= OVER && t < DUSK)) return null;
    const i = f.who.indexOf(p);
    if (i < 0) return null;
    const o = this.#plan(id, h, Math.min(MOST, Math.ceil(f.who.length / 6)), f.day),
      n = +p.slice(1),
      r = j => hash(n, f.day, 2320 + j),
      young = g.village.L.age(p) < 13;
    if (t < OVER) {
      const q = o.tables[Math.floor(i / 6)];
      // Children are up again long before the others, and whoever has no seat stands about.
      if (!q || (young && t > 0.49)) return null;
      const [u, v] = seats('trestle', LONG, WIDE)[i % 6],
        c = Math.cos(q.yaw),
        s = Math.sin(q.yaw),
        to = (a, b) => [h.x + q.x + a * c + b * s, h.z + q.z - a * s + b * c],
        at = to(u, v),
        y = sample(h.x + q.x, h.z + q.z),
        end = u < 0 ? -1 : 1;
      return {
        doing: 'there',
        at,
        look: to(u, 0),
        way: [to(end * (LONG / 2 + 0.6), v * 1.6), to(u, v * 1.6)],
        within: 'feast',
        act: ['drink', 'sitting-talking', 'sitting-idle', 'sitting-talking'][Math.floor(4 * hash(n, Math.floor(t * 40), 2321))], // prettier-ignore
        seat: { x: at[0], y: y + SEAT, z: at[1], lip: 0.13, floor: y },
      };
    }
    // In the evening round the fire. Two who were at each other's throats at table don't stay for it.
    if (!o.fire || (young && t > 0.7)) return null;
    if (f.what.some(e => { const x = g.village.b.get(e); return x.kind === 'quarrel' && (x.by === p || x.to === p); })) return null; // prettier-ignore
    const a = (6.283 * (i + 0.6 * r(1))) / f.who.length,
      R = (f.does.includes('fire') ? 3.4 : 2.4) + 1.3 * r(2) + (i % 2),
      m = [h.x + o.fire.x, h.z + o.fire.z],
      like = ['clapping', 'idle-talking', 'idle-listening', 'idle-foldarms'];
    if (f.how !== 'poor' && f.does.includes('dance'))
      like.push('dance-simple', 'dance-simple', 'dance-charleston');
    if (f.does.includes('songs')) like.push('singing', 'singing');
    return { doing: 'there', at: [m[0] + Math.cos(a) * R, m[1] + Math.sin(a) * R], look: m, act: like[Math.floor(r(3) * like.length)] }; // prettier-ignore
  }

  // ---------------------------------------------------------------- the traveller
  // A word about it on the way into the place.
  hears() {
    const { sim, g } = this,
      place = sim && g.village.within(g.st.x, g.st.z, 60),
      w = place && (sim.today(place) ?? sim.coming(place));
    if (!w || this.told === place + (w.day ?? g.village.b.day + w.in)) return;
    this.told = place + (w.day ?? g.village.b.day + w.in);
    const name = g.village.b.get(place).name;
    g.hint(
      w.who
        ? `Today is ${w.name} in ${name}.`
        : `${up(WEEK[w.in] ?? `in ${w.in} days`)} is ${w.name}, as they call it in ${name}. They are getting ready.`,
      7,
    );
  }
  // What one of them says about it: rows for the page on which one talks to them.
  lines(p, again) {
    const { sim, g } = this,
      { L, b } = g.village,
      { st } = g,
      place = sim && b.place(p),
      f = place && sim.today(place),
      c = place && !f && sim.coming(place);
    if (f) return this.#today(p, f, again);
    if (!c?.in) return this.#after(p, place);
    if (L.age(p) < 6) return [];
    const h = L.home(p),
      put_ = sim.put(h),
      need = 2 * L.mouths(h),
      party = sim.s.party[place],
      mine = party?.who.includes(p),
      l = [];
    l.push({
      text: `${up(WEEK[c.in] ?? `in ${c.in} days`)} is ${c.name}. ${L.poor.is(p) ? 'There may be something left for me.' : L.age(p) < 13 ? 'I cannot sleep any more!' : put_ >= 0.8 * need ? 'We have put by what we need.' : put_ > 0 ? 'We have something put by, but it will not be much.' : 'We have nothing put by yet. I do not like to think of it.'}`, // prettier-ignore
      small: [
        `Then we eat together, and ${and(c.does.map(x => CUSTOMS[x].does))}.`,
        party?.got ? (mine ? 'And we did bring something home from the wood.' : 'There will be meat, they have brought something home.') : party?.who.length ? (mine ? 'I am out in the wood every day for it, and have caught nothing yet.' : `${b.get(party.who[0]).name} goes hunting for it. Nothing yet.`) : '', // prettier-ignore
      ]
        .filter(Boolean)
        .join(' '),
    });
    if (st.bag.food >= 3 && L.home(p) && !L.poor.is(p) && L.age(p) >= 13)
      l.push({ act: [`Give 3 of your food for ${c.name} (you have ${Math.floor(st.bag.food)})`, () => {
        st.bag.food -= 3;
        sim.adds(h, 12);
        L.shift(p, L.you, 0.08);
        again(`That goes on the table. Then you must come as well, ${c.in === 1 ? 'tomorrow' : `in ${c.in} days`}, when the sun is high.`);
      }] }); // prettier-ignore
    return l;
  }
  #today(p, f, again) {
    const { g, sim } = this,
      { L, b } = g.village,
      l = [];
    if (L.age(p) < 6) return l;
    const kinds = Object.keys(f.dishes).filter(d => f.dishes[d] > 0).map(d => FOOD[d] ?? d), // prettier-ignore
      row = f.what.map(e => b.get(e)).find(e => e.kind === 'quarrel');
    l.push({
      text: `Today is ${f.name}! ${{ good: 'I have not seen a table like that for years.', fair: 'Everybody has brought what they could.', poor: 'It is not much this time. We sit together all the same.' }[f.how]}`, // prettier-ignore
      small: `${kinds.length ? `There is ${and(kinds)}${f.ale ? ', and ale' : ''}.` : 'There is next to nothing.'}${row ? ` If only ${g.village.said.name(p, row.by, 'by')} and ${g.village.said.name(p, row.to)} could have kept quiet.` : ''}`, // prettier-ignore
    });
    const t = g.date() % 1;
    if (sim.s.joined !== b.day && L.feel(p, L.you) > -0.3 && t < OVER)
      l.push({ act: ['Sit down with them', () => {
        const n = sim.joins(f.place);
        if (n) {
          if (f.how === 'good') g.st.bag.food += 2;
          again(`They move closer together, ${n} of them, and somebody puts a bowl in front of you.${f.how === 'good' ? ' You are not let go without something for the road.' : ''}`);
        }
      }] }); // prettier-ignore
    return l;
  }
  // For some days they still talk about the last one.
  #after(p, place) {
    const { L, b } = this.g.village,
      f = place && this.sim.s.last[place];
    if (!f || b.day - f.day > 5 || !f.who.includes(p) || L.age(p) < 8 || f.how === 'fair') return [];
    return [{ text: f.how === 'good' ? `That was ${f.name} as it should be. I can still feel it in my legs.` : `I would rather not talk about ${f.name}. ${f.rain ? 'It rained into the bowls.' : 'We got up hungry.'}`, small: '' }]; // prettier-ignore
  }
}
