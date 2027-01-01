// Meetings on the road as the traveller has them (base/encounters.js says what there is, and why; roadwords.js what is said, roadcries.js what they call out). Out between the places somebody
// comes up: they walk, or run, or stand about something ahead. Nothing opens by itself: one talks to them, or walks on, and then it has gone by.
// What a villager simply does, the traveller has to do: go along behind the hill, carry a letter to a door, be somewhere first. And whoever means it, fights.
//
// An errand kind like the others (errands.js). Kept with the traveller's own (st.book.happens, base/happens.js, mine):
//   at      where they came from, or where they stand      spot, way      where it is that one is begged to come to, and which way that is
//   left    what is still to be done: there, carries, warns, owes, told, due      near      they have been close      fought      it came to blows
// Where each of them stands just now is not kept (this.out). Those who have said their piece walk off, and are forgotten once they are out of sight.
import { GEAR, guise } from 'base/crowd.js';
import { ROAD, named, toldOf } from 'base/encounters.js';
import { KINDS, THINGS } from 'base/happens.js';
import { GOODS } from 'base/everyday.js';
import { WORDS } from 'base/waymade.js'; // what is said in those that nobody has written
import { D, open, wind } from './asking.js';
import { ROADS } from './roadwords.js';
import { cry } from './roadcries.js';
import { asked } from './specialwords.js'; // and puts its words with the others
import './waysidewords.js'; // and so does this

ROADS.made = WORDS;
const callOf = h => ROAD[h.kind]?.callOf?.(h) ?? ROAD[h.kind]?.call ?? {}; // how they come

const { sin, cos, floor, min, atan2 } = Math,
  FIRST = 540000, // ids of these people
  GAP = 0.35, // of a day between two meetings, at least
  CHANCE = 0.16, // sixteen times a day, once that has gone by
  SELDOM = 1 / 7, // how often it is one of those there is only one of (base/specials.js)
  MADE = 2 / 3, // how often it is one of those put together from what has happened (base/waymade.js)
  BETWEEN = 3, // days between two of those, at least
  FAR = 230, // metres: whom one has left behind like this has not been met
  STOPS = 2.6, // metres from one, where they stop
  DAYS = ['No days', 'One day', 'Two days', 'Three days', 'Four days', 'Five days'],
  LOADS = { food: 'food', wood: 'wood', iron: 'iron', wares: 'wares' },
  cap = s => s && s[0].toUpperCase() + s.slice(1);

// Somebody on the ground, as plight.js has them: dead, or with a leg that will not do what it should.
const laid = (k, dead) => ({ kind: dead ? 'belly' : 'sits', sore: { part: dead ? 'chest' : 'leg', side: k % 2 ? 1 : -1 }, weak: 0.95, moves: 0, asks: dead ? 0 : 1, round: k, limp: 0 }); // prettier-ignore

// A meeting with the names of everything in it.
export function called(h, trade, from) {
  const place = id => trade.node[id]?.name ?? trade.set.sides[id]?.name ?? 'the next place',
    g = h.gang && trade.gang(h.gang),
    many = GOODS[h.good]?.many ?? LOADS[h.good];
  const w = {
    ...h,
    place,
    bear: id => (from && trade.gang(id) ? wind(from, trade.gang(id)) : 'north'),
    Kin: h.kin,
    home: place(h.home),
    to: place(h.to),
    at2: h.at2 && place(h.at2),
    from: h.side && trade.set.sides[h.side].name,
    a: h.an && place(h.an),
    b: h.bn && place(h.bn),
    boss: h.boss ?? g?.boss,
    seat: place(trade.set.sides[trade.s.nodes[h.home]?.side]?.seat),
    many,
    goods: many,
    Goods: cap(many),
    thing: THINGS[h.what]?.one,
    lair: g && from ? wind(from, g) : 'north',
    way: h.way ?? 'north',
    Days: DAYS[h.days],
  };
  if (h.qs) w.q = h.qs[h.i] && asked(h.qs[h.i], w);
  const e = h.tale && trade.ledger?.get(h.tale);
  if (h.tale) w.said = e ? `${cap(toldOf(e, 'I', place, k => THINGS[k]?.one ?? 'something') ?? 'It was nothing')}` : 'It was a long time ago'; // prettier-ignore
  return w;
}

export class Encounters {
  constructor(g, { hint, all, talk }) {
    Object.assign(this, { g, hint, all, talk, kind: 'road', wait: 1, tick: null, out: new Map(), leaving: [], still: [], ids: new Map(), fight: null }); // prettier-ignore
    g.encounters = this;
  }
  get trade() {
    return this.g.roads.trade;
  }
  get H() {
    return this.g.happens?.H;
  }
  get own() {
    return this.H?.mine?.live.filter(h => !h.over && KINDS[h.kind].road) ?? [];
  }
  get now() {
    return this.own.find(h => !h.did) ?? this.own[0] ?? null;
  }
  get day() {
    return this.g.date();
  }
  words(h) {
    return called(h, this.trade, this.trade.node[h.node]);
  }
  #line(o, w) {
    return typeof o === 'function' ? o(w) : o;
  }

  // ---------------------------------------------------------------- somebody comes
  begin(only, once) {
    const { g, H, trade } = this,
      { st } = g,
      n = trade.nearNode(st, n => trade.s.nodes[n.id].folk > 2 && H.people(n.id).length > 0);
    if (!n) return null;
    const h = H.yours(n, only, true, once);
    if (!h) return null;
    H.mine.road = this.day;
    if (ROAD[h.kind].special) H.mine.seldom = this.day;
    const call = callOf(h);
    h.at = open(g, ...(call.waits ? [34, 52, 0] : [44, 60, call.runs ? Math.PI : 0]));
    if (h.at && h.kind === 'rope') {
      // it takes a tree
      const t = g.grove.around(h.at.x, h.at.z, 60).map(t => t.d).filter(t => !g.solid?.(t.x, t.z, 4)).sort((a, b) => D(a, h.at) - D(b, h.at))[0]; // prettier-ignore
      if (t) {
        const a = atan2(st.x - t.x, st.z - t.z);
        h.at = { ...h.at, x: t.x + sin(a) * 2, z: t.z + cos(a) * 2 };
      } else h.at = null;
    }
    if (h.at && h.kind === 'plea') {
      h.spot = open(g, 60, 85, 1.2);
      if (h.spot) h.way = wind(h.at, h.spot);
    }
    if (h.at && (h.kind !== 'plea' || h.spot)) return h;
    // no room for it here: as if it had not been
    this.#forget(h);
    return null;
  }
  #forget(h) {
    const { mine } = this.H;
    mine.live = mine.live.filter(o => o !== h);
    delete mine.had.you?.[h.key];
    if (mine.once?.[h.kind] === h.key) delete mine.once[h.kind];
    this.out.delete(h.id);
  }
  // Out on the land, on foot or on a horse, and not at anybody's door.
  get outside() {
    const { g, trade } = this,
      { st } = g,
      n = trade.nearNode(st);
    return !!n && D(n, st) > (n.r ?? 60) + 45 && D(n, st) < 1500 && !(g.water(st.x, st.z) > g.sample(st.x, st.z) + 0.6); // prettier-ignore
  }
  update(dt) {
    if ((this.wait -= dt) > 0 || !this.H?.mine || !this.trade) return;
    this.wait = 0.5;
    const { g } = this,
      { st } = g,
      tick = floor(this.day * 16),
      calm = !g.busy() && !st.savage && !st.out;
    if (tick !== this.tick && calm && this.own.length < 4 && this.day - (this.H.mine.road ?? -9) >= GAP && Math.random() < CHANCE && this.outside) this.#comes(); // prettier-ignore
    this.tick = tick;
    for (const h of this.own) this.#watch(h, calm);
  }
  // None of the written ones comes twice, and of the others there is always another, as long as anything happens. Now and then it is one of the seldom ones, and those too when nothing else is left that fits.
  #comes() {
    const due = this.day - (this.H.mine.seldom ?? -9) > BETWEEN,
      first = due && Math.random() < SELDOM;
    if (!first && Math.random() < MADE) {
      const h = this.begin('made');
      if (h) return h;
    }
    return this.begin(undefined, first) ?? (due ? this.begin(undefined, !first) : null);
  }
  #watch(h, calm) {
    const { g, H } = this,
      { st } = g,
      W = ROADS[h.kind],
      men = this.out.get(h.id),
      lead = men?.[0];
    if (!h.did) {
      const d = lead ? D(lead, st) : D(h.at, st);
      if (d < (callOf(h).waits ? 24 : 30) && !h.called) {
        h.called = true;
        this.hint(W.calls(this.words(h)), 6);
      }
      // one has walked on, and they have given it up; or one was carried off somewhere else altogether
      if (!h.met && d > FAR) return h.called ? H.ends(h, 'passed') : this.#forget(h);
      if (h.met && d > 40) return H.ends(h, 'passed');
    }
    if (h.left === 'there' && D(h.spot, st) < (h.lies ? 7 : 4.5) && !this.fight) {
      if (!h.lies) return this.#finds(h);
      this.hint(W.trap(this.words(h)), 7);
      return this.#attack(h);
    }
    if (h.left === 'there' && D(h.spot, st) > 260) {
      h.did = 'pass';
      H.tells(h, 'on the road', { id: 'you', name: 'you' }, { what: 'plea', did: 'pass', of: h.other, kin: h.kin, ...(h.q && { mind: h.q }), ...(h.lies && { lies: true, gang: h.gang }), w: 0 }); // prettier-ignore
      return H.ends(h, 'passed');
    }
    const to = { carries: h.to, warns: h.to }[h.left],
      n = to && this.trade.node[to];
    if (n && D(n, st) < (n.r ?? 60) + 25) return this.#finds(h);
    // whoever goes from door to door gets there too, in the end
    if (h.left === 'warns' && this.day - h.since > 2) {
      this.#own(() => ROAD.seeker.ways.tell.does(H, { ...h, e: h.e }, H.whose(h)));
      return H.ends(h, 'late');
    }
    // the days are over, and here they are
    if (h.left === 'due' && calm && !this.fight && this.outside && !h.back) {
      const at = open(g, 40, 55, 0);
      if (at) Object.assign(h, { at, back: true, called: false });
      if (at) this.out.delete(h.id);
    }
    if (h.back && !this.fight) {
      const d = lead ? D(lead, st) : 99;
      if (d < 30 && !h.called) ((h.called = true), this.hint(W.calls(this.words(h)), 6));
      if (d < 4) h.stood = (h.stood ?? 0) + 0.5;
      if (h.stood > 14 && calm) this.#attack(h); // one cannot look at somebody for ever
      if (d > FAR) this.#later(h);
    }
  }
  #later(h) {
    h.back = false;
    h.stood = 0;
    h.left = 'owes';
    h.due = floor(this.day) + 1;
    this.out.delete(h.id);
  }
  // Whatever is done in the traveller's name draws on the traveller's own chance.
  #own(f) {
    const { H } = this;
    H.own = true;
    f();
    H.own = false;
  }
  // One is there, and it is as it was said.
  #finds(h) {
    const W = ROADS[h.kind],
      w = this.words(h);
    this.#own(() => ROAD[h.kind].there(this.H, h, this.H.whose(h)));
    const name = h.kind === 'plea' || h.kind === 'made' ? h.kin : h.kind === 'seeker' ? h.name2 : h.other;
    this.talk(() => ({ name, text: W.there(w), replies: [] }));
  }

  // ---------------------------------------------------------------- where they are
  // Everybody who belongs to it: { key, name, x, z, yaw }, the one who speaks first.
  #men(h) {
    const was = this.out.get(h.id);
    if (was) return was;
    const call = callOf(h),
      G = h.gang && this.trade.gang(h.gang),
      // whoever a band can spare, and its boss sends and does not come
      more = call.armed && G ? G.men.filter(m => m.n !== h.other && m.n !== h.boss) : null,
      n = Math.min(call.n ?? 1, more ? 1 + more.length : 9),
      names = [h.other, h.second, h.third],
      // the others have names as well, though nobody asks
      another = () => {
        let n;
        this.#own(() => (n = named(this.H, [h.other])));
        return n;
      },
      side = { x: cos(h.at.yaw), z: -sin(h.at.yaw) },
      l = Array.from({ length: n }, (_, i) => {
        const m = more?.[i - 1],
          off = call.waits
            ? (call.sole ? 0 : i === 2 ? 0 : i ? 1 : -1) * 0.9
            : (i % 2 ? 1 : -1) * 0.95 * Math.ceil(i / 2);
        return { key: `${h.id} ${i}`, name: names[i] ?? m?.n ?? another(), off, x: h.at.x + side.x * off, z: h.at.z + side.z * off, yaw: call.waits ? atan2(side.x * off, side.z * off) : h.at.yaw }; // prettier-ignore
      });
    this.out.set(h.id, l);
    return l;
  }
  // Every frame: they come, they stand, they lead the way, they go.
  step(dt) {
    const { st } = this.g;
    for (const h of this.own) {
      const call = callOf(h),
        here = (!h.did || h.back || h.left === 'there') && h.at;
      if (!here) {
        if (this.out.has(h.id)) this.#off(h);
        continue;
      }
      const men = this.#men(h);
      if (this.fight?.h === h) continue;
      if (h.left === 'there') {
        // ahead of one, and never so far that one loses them
        const a = men[0];
        if (a) this.#walks(a, h.spot, D(a, st) < 14 ? 2.9 : 0, dt, h.lies ? 5 : 2);
        if (a && D(a, h.spot) < 6) a.yaw = atan2(a.x - st.x, a.z - st.z);
        continue;
      }
      if (call.waits) {
        if (h.met) for (const m of men) m.yaw = atan2(m.x - st.x, m.z - st.z);
        continue;
      }
      const yaw = atan2(men[0].x - st.x, men[0].z - st.z),
        d = D(men[0], st);
      for (const m of men) {
        const to = { x: st.x + sin(yaw) * STOPS + cos(yaw) * m.off, z: st.z + cos(yaw) * STOPS - sin(yaw) * m.off }; // prettier-ignore
        this.#walks(m, to, call.runs && d > 7 ? 4.4 : d > 30 ? 2.2 : 1.5, dt, 0.25);
        if (D(m, st) < STOPS + 1.6) m.yaw = atan2(m.x - st.x, m.z - st.z);
      }
    }
    for (const id of this.out.keys()) {
      const h = this.H?.mine?.live.find(h => h.id === id);
      if (!h || h.over) this.#off(h ?? { id });
    }
    this.leaving = this.leaving.filter(m => {
      m.t += dt;
      this.#walks(m, { x: m.x - sin(m.go) * 9, z: m.z - cos(m.go) * 9 }, m.quick ? 4.2 : 1.5, dt, 0);
      return m.t < 90 && D(m, st) < 190 && !(m.t > 25 && D(m, st) > 90);
    });
    this.still = this.still.filter(m => D(m, st) < FAR);
    if (this.fight) this.#fights(dt);
  }
  #walks(m, to, v, dt, near) {
    const d = D(m, to);
    if (d <= near || !v) return;
    const { grove } = this.g,
      step = min(d, v * dt);
    let a = atan2(to.x - m.x, to.z - m.z);
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4])
      if (!grove.around(m.x + sin(a + turn) * 1.1, m.z + cos(a + turn) * 1.1, 0.5).length) {
        a += turn;
        break;
      }
    m.x += sin(a) * step;
    m.z += cos(a) * step;
    m.yaw = a + Math.PI;
  }
  // Their business is done: away from here, each of them.
  #off(h) {
    const { st } = this.g;
    for (const [i, m] of (this.out.get(h.id) ?? []).entries()) {
      if (this.#p(m)?.dead) continue;
      if (h.how === 'hanged' && i === 2) {
        this.still.push({ h, key: `${h.id} dead`, name: m.name, x: m.x, z: m.z });
        continue;
      }
      const go = atan2(st.x - m.x, st.z - m.z) + 0.5 + 0.12 * i;
      this.leaving.push({ ...m, go, t: 0, quick: h.did === 'tell' && h.kind === 'seeker', h });
    }
    this.out.delete(h.id);
  }
  #p(m) {
    return this.g.roads.world.s.people[this.ids.get(m.key)];
  }
  figures(add) {
    const { g } = this,
      { world } = g.roads;
    if (!this.H) return;
    const put = (h, m, o = {}) => {
      if (!this.ids.has(m.key)) this.ids.set(m.key, FIRST + this.ids.size);
      const id = this.ids.get(m.key),
        call = callOf(h),
        armed = call.armed || m.armed;
      let p = world.s.people[id];
      if (p?.name !== m.name) p = world.s.people[id] = { id, name: m.name, folk: h.gang && armed ? 'gang' : (h.side ?? this.trade.s.nodes[h.node]?.side), job: armed ? 'guard' : 'elder', home: null, health: 1, bold: armed ? 0.9 : 0.1, born: call.old ? -66 - (id % 12) : call.child ? -8 : -20 - (id % 41), grudge: {}, parents: [], keeps: 'road' }; // prettier-ignore
      if (p.dead) return this.#slain(h, m);
      p.dye = id % 8;
      add(world, p, { x: m.x, z: m.z, yaw: m.yaw, exact: true, gear: call.old ? GEAR.tool : armed ? [GEAR.sword, GEAR.spear, GEAR.mace][id % 3] : GEAR.none, doing: call.old ? 'robs' : 'wait', ...(call.act && { act: call.act }), ...(call.skin && this.#skin(call.skin, id)), ...o }); // prettier-ignore
    };
    for (const h of this.own) for (const m of this.out.get(h.id) ?? []) put(h, m);
    for (const m of this.leaving) put(m.h, m);
    for (const m of this.still) put(m.h, m, { act: undefined, doing: undefined, sprawls: true, armed: false, gear: GEAR.none, yaw: m.h.id % 6.28, mixes: (this.lain ??= {})[m.key] ??= laid(m.h.id, true) }); // prettier-ignore
    for (const h of this.own) {
      // who has to be helped up, and who cannot be
      const lies = h.left === 'there' && !h.lies && !h.over ? { key: `${h.id} lies`, name: h.kin, ...h.spot } : (callOf(h).dead || (callOf(h).lies && !h.did)) && h.at ? { key: `${h.id} dead`, name: h.dead, ...h.at, ...(callOf(h).lies && { x: h.at.x + 1.2 * sin(h.at.yaw), z: h.at.z + 1.2 * cos(h.at.yaw) }) } : null; // prettier-ignore
      if (lies) put(h, lies, { act: undefined, doing: undefined, sprawls: true, armed: false, gear: GEAR.none, yaw: h.id % 6.28, mixes: (this.lain ??= {})[lies.key] ??= laid(h.id, h.left !== 'there') }); // prettier-ignore
    }
  }
  // Somebody who had only asked for something has been killed for it. Or somebody who had it coming.
  #slain(h, m) {
    if (m.gone || m.key.endsWith('dead')) return;
    m.gone = true;
    const { trade, H } = this,
      G = h.gang && trade.gang(h.gang),
      armed = callOf(h).armed || h.lies;
    if (G && armed) {
      const i = G.men.findIndex(o => o.n === m.name);
      if (i >= 0) G.men.splice(i, 1); // there is one fewer of them, in the hills too
      return;
    }
    if (h.side && armed) return;
    const N = trade.node[h.node],
      l = [h.q, h.kinId, h.r, h.a, h.b].map(id => id && H.person(id)),
      q = l.find(q => q?.name === m.name);
    if (q) q.gone = 'dead';
    trade.want(trade.s.nodes[h.node].side, 'you', 1.5, N.x, N.z);
    this.g.ledger.note('killed', floor(this.day), N.x, N.z, { by: 'you', to: h.node, name: m.name, w: 1 });
    if (!h.over) H.ends(h, 'gone');
  }
  // Somebody in the skin of something, its head over their own.
  #skin(sign, id) {
    const { wear, ...body } = guise(id, { sign, skins: 1, first: true });
    return { ...body, worn: wear };
  }
  props(at) {
    const l = [],
      put = (id, thing, p) => p && D(p, at) < 200 && l.push({ id: `road ${id}`, kind: 'small', thing, sig: thing, x: p.x, z: p.z, yaw: p.yaw ?? 0, done: 1 }); // prettier-ignore
    for (const h of this.own) {
      const call = callOf(h),
        { thing } = call;
      if (thing && !h.did && h.at)
        put(h.id, thing, h.kind === 'letter' || call.sole ? { ...h.at, x: h.at.x + 0.9 } : h.at);
      if (h.left === 'there' && h.lies) put(h.id, 'basket', h.spot);
    }
    return l;
  }

  // ---------------------------------------------------------------- blows
  // They mean it now. Those who stand here, and where it was a trap, those who were behind the trees.
  #attack(h) {
    const { g } = this,
      { st } = g,
      men = this.#men(h),
      G = h.gang && this.trade.gang(h.gang);
    if (h.lies) {
      const l = (G?.men ?? []).filter(m => m.n !== h.other).slice(0, 2);
      for (const [i, m] of l.entries()) {
        const a = g.facing() + (i ? 0.9 : -0.9);
        men.push({ key: `${h.id} ${i + 1}`, name: m.n, off: 0, x: st.x + sin(a) * 9, z: st.z + cos(a) * 9, yaw: a }); // prettier-ignore
      }
      for (const m of men) m.armed = true;
      // the one who begged has a knife too, and was never anybody's neighbour
      const p = this.#p(men[0]);
      if (p) Object.assign(p, { folk: 'gang', job: 'guard', bold: 0.9 });
    }
    h.fought = true;
    this.fight = { h, t: 0, seen: false };
  }
  // Until nobody is left who wants to go on.
  #fights(dt) {
    const F = this.fight,
      { h } = F,
      { people, world } = this.g.roads,
      men = this.out.get(h.id) ?? [];
    F.t += dt;
    let on = 0,
      hurt = 0;
    for (const m of men) {
      const p = this.#p(m),
        id = p && people.id(world, p),
        f = id !== undefined && people.fray.get(id);
      if (!p) continue;
      if (p.dead) {
        hurt++;
        continue;
      }
      if (!m.roused) {
        const o = people.list.find(o => o.id === id);
        if (o) ((m.roused = true), people.rouse(o, 'fight', { end: 70 }));
        if (F.t < 8) on++; // too far off to be of any use to them, otherwise
        continue;
      }
      if (f) Object.assign(m, { x: f.x, z: f.z, yaw: f.yaw });
      if (f?.mode === 'fight') on++;
      else if (p.health < 0.6 || (f && f.mode !== 'back')) hurt++;
    }
    if (on || F.t < 1 || this.g.st.out) return; // and when the traveller is down, see beaten
    this.#settle(h, hurt * 2 >= men.length ? true : 'away');
  }
  #settle(h, won) {
    const { H } = this;
    this.fight = null;
    if (won === 'away' && h.kind === 'warned') return this.#later(h);
    this.#own(() => ROAD[h.kind][h.kind === 'plea' ? 'there' : 'came'](H, h, H.whose(h), won));
  }
  // The traveller lies there, and it was o. Gives what is said of it when they wake, or null where it was none of these.
  beaten(o) {
    const h = this.fight?.h;
    if (o?.p?.keeps !== 'road' || !h) return null;
    const w = this.words(h);
    this.#settle(h, false);
    this.out.delete(h.id); // long gone, by the time one wakes
    return ROADS[h.kind].ended.robbed(w);
  }
  // It is over, in the night or because of what was said.
  ended(h) {
    const s = ROADS[h.kind].ended[h.how]?.(this.words(h));
    if (s && !(h.how === 'robbed' && h.fought)) this.hint(s, 8);
    if (h.how === 'follows') this.g.yard.adopt({ id: `road/${h.id}/${floor(this.day)}`, kind: 'dog', young: 0, coat: h.id % 4, mark: -1, name: 'Stay', x: h.at.x + 1, z: h.at.z + 1, yours: true, led: 'you', since: floor(this.day), from: { key: null, owner: h.dead, person: null, folk: null, stolen: false } }); // prettier-ignore
  }
  // A dog that stays by the one who lies there, or is being taken home: { id, kind, at, with } (happens.js draws it, with the other animals that go with somebody).
  beasts() {
    const { st } = this.g;
    return this.own.filter(h => h.at && callOf(h).dog && (!h.did || h.left)).map(h => ({ id: `road ${h.id}`, kind: 'dog', coat: h.id % 4, at: h.at, with: () => (h.left ? { x: st.x, z: st.z, yaw: this.g.facing() } : { ...h.at, x: h.at.x - 0.6 }) })); // prettier-ignore
  }

  // ---------------------------------------------------------------- what can be done
  hands(st) {
    const l = [];
    if (!this.H || this.g.busy() || this.fight) return l;
    for (const h of this.own) {
      if (h.did && !h.back) continue;
      if (callOf(h).dead) {
        const d = D(h.at, st);
        if (d < 3.6) l.push({ d: 0.3, label: `Look at ${h.met ? h.dead : 'whoever lies there'}`, act: () => (this.g.one.play('kneel', {}), this.#talks(h)) }); // prettier-ignore
        continue;
      }
      for (const m of this.out.get(h.id) ?? []) {
        const d = D(m, st);
        if (d < 3.8) l.push({ d: 0.1 + 0.05 * d, label: h.met ? `Talk to ${m.name}` : 'Talk', act: () => this.#talks(h) }); // prettier-ignore
      }
    }
    return l;
  }
  #talks(h) {
    const { H } = this,
      W = ROADS[h.kind];
    let over = false;
    h.met = true;
    this.talk(() => {
      const w = this.words(h),
        p = H.whose(h);
      if (h.back) {
        const pay = [`Give them the ${h.sum}`, () => ((over = true), (h.back = false), this.#own(() => ROAD.warned.paid(H, h, p)), W.ways.pay.says(w))], // prettier-ignore
          no = ['“No.”', () => ((over = true), this.#attack(h), ['“No,” says somebody behind, quite pleased. “That was a no.”'])]; // prettier-ignore
        return { name: h.other, text: W.due(w), replies: over ? [] : p.coin >= h.sum ? [pay, no] : [no] };
      }
      const ways = over || h.did || h.over ? [] : H.ways(h).filter(k => W.ways[k]?.do);
      return {
        name: callOf(h).dead ? h.dead : h.other,
        text: [].concat(W.met(w)),
        replies: ways.map(k => [
          this.#line(W.ways[k].do, w),
          () => {
            H.choose(h, k);
            // whoever lay there still does, when there is nothing more to be done about it
            if (h.over && callOf(h).dead) this.still.push({ h, key: `${h.id} dead`, name: h.dead, ...h.at }); // prettier-ignore
            over = !!(h.did || h.over);
            return [].concat(W.ways[k].says(this.words(h)));
          },
        ]),
      };
    });
  }

  // ---------------------------------------------------------------- what is said and remembered of it
  says(o) {
    if (o.p.keeps !== 'road') return null;
    const is = m => this.ids.get(m.key) === o.p.id,
      place = m => +m.key.split(' ')[1],
      m = this.leaving.find(is);
    if (m) return m.h.kind === 'made' ? WORDS.bye(this.words(m.h)) : cry(m.h.kind, 'bye', place(m));
    for (const h of this.own) {
      const i = (this.out.get(h.id) ?? []).findIndex(is);
      if (i >= 0 && h.kind === 'made') return WORDS.hail(this.words(h));
      if (i >= 0) return cry(h.kind, h.back ? 'due' : h.left === 'there' ? 'leads' : 'hail', i);
      if (h.left === 'there' && !h.lies && is({ key: `${h.id} lies` })) return cry(h.kind, 'lies');
    }
    return '…'; // who lies there dead
  }
  rumour() {
    return null;
  }
  notes() {
    return this.own.filter(h => h.did && h.left).map(h => ROADS[h.kind].note(this.words(h))).filter(Boolean); // prettier-ignore
  }
  marks() {
    return [];
  }
  load() {
    const h = this.own.find(h => h.left === 'carries' && (h.kind !== 'made' || h.want === 'bring'));
    return h ? (h.kind === 'made' ? WORDS.load(this.words(h)) : 'a letter') : null;
  }
  clear() {
    this.out.clear();
    this.leaving = [];
    this.still = []; // who stays lying where it was
    this.fight = null;
  }
  // For the list of places and for tests: one of that kind comes now.
  go(kind) {
    const { H } = this,
      { st } = this.g;
    this.clear();
    H.mine.live = H.mine.live.filter(h => !KINDS[h.kind].road);
    for (const k in H.mine.had.you ?? {}) if (k.startsWith(kind + ' ')) delete H.mine.had.you[k];
    delete H.mine.once?.[kind];
    let h = null;
    for (let i = 0; i < 40 && !h; i++) h = this.begin(kind);
    if (!h) return (this.hint('Nobody of that kind is about just now.', 6), null);
    return { x: st.x, z: st.z, yaw: st.yaw, pitch: 0 };
  }
}
