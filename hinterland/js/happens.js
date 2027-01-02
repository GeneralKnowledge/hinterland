// Small happenings as the traveller meets them: what comes to the traveller, and what has come to other people. What can happen, to whom, and what goes on from
// there is base/happens.js, which knows nothing of pictures; here is the goose that stands behind one, the ring in the grass, the stranger by the road who is
// certain, the two with their pumpkins, the child who walks as one walks. What is said is in happenwords.js. The wolf is in wolf.js, once it is the traveller's.
//
// An errand kind like the others (errands.js). Where something stands is kept with the traveller's own, in st.book.happens (base/happens.js, mine):
//   at      where it lies or stands      seat, seat2    where people stand because of it      met      it has been looked at      eaten, there   what was longed for
// Where somebody else stands who does not know what to do is only looked for while one is near, and not kept: nothing of theirs may hang on who is near.
import { GEAR } from 'base/crowd.js';
import { toldOf } from 'base/encounters.js';
import { CREATURES, KINDS, SAYINGS, THINGS } from 'base/happens.js';
import { GOODS } from 'base/everyday.js';
import { TURNS, ended, settles, whole, words as oddly } from 'base/oddly.js';
import { D, open } from './asking.js';
import { Beside } from './beside.js';
import { GOES, WORDS } from './happenwords.js';
import { called } from './encounters.js';
import { HEARD, ROADS } from './roadwords.js';
import { Wolves } from './wolf.js';

const { sin, cos, hypot, floor } = Math,
  FIRST = 530000, // ids of these people
  MOST = 5, // of the traveller's own that go on at once
  GAP = 2, // days between two of the traveller's own, at least
  CHANCE = 0.06, // sixteen times a day, once that has gone by
  SEEN = 170,
  NEAR = 420, // a village with somebody in it whom something has happened to
  SEATED = new Set(['cousin', 'wrong', 'saying', 'charm', 'smell', 'judge']), // somebody by the road
  PAIR = new Set(['judge', 'smell']),
  cap = s => s[0].toUpperCase() + s.slice(1),
  bare = s => s.replace(/^(an?|one) /, ''),
  WHERE = { fish: 'inside a fish, a fish that I had paid for', ditch: 'in the ditch, with the good side up', field: 'in the furrow, behind the plough', hedge: 'in the hedge, pointing', well: 'in the bucket' }; // prettier-ignore

export class Happenings {
  constructor(g, { hint, all, talk }) {
    Object.assign(this, { g, hint, all, talk, kind: 'happens', wait: 0.5, tick: null, seats: new Map(), ids: new Map() }); // prettier-ignore
    this.beside = new Beside(g);
    this.wolves = new Wolves(g, this);
    g.happens = this;
    g.countryfolk.says = (id, n, node) => id && this.overheard(id, n, node);
  }
  get trade() {
    return this.g.roads.trade;
  }
  get H() {
    const H = this.trade?.happens;
    if (H && !H.onEnd) H.onEnd = h => this.ended(h);
    return H;
  }
  get mine() {
    return this.H?.mine;
  }
  // The traveller's own that is going on, if there is one.
  get now() {
    return this.own.find(h => !h.did) ?? this.own[0] ?? null;
  }
  // Whom one meets on the road is another matter (encounters.js).
  // All of the traveller's own that go on: something can come while an old one still goes along behind.
  get own() {
    return this.mine?.live.filter(h => !h.over && !KINDS[h.kind].road) ?? [];
  }
  get day() {
    return this.g.date();
  }
  // Everything one could want to say of it.
  words(h) {
    const place = id => this.trade.node[id]?.name ?? 'the next place',
      one = CREATURES[h.what]?.one ?? THINGS[h.what]?.one,
      G = GOODS[h.what];
    if (KINDS[h.kind].road) return called(h, this.trade, this.trade.node[h.node]);
    if (h.kind === 'begs') return { ...h, name: h.what, pet: `a ${h.what}`, Other: cap(h.other) };
    if (h.kind === 'odd') return { ...h, thing: h.m.one, name: bare(h.m.one), coin: h.m.coin };
    return {
      ...h,
      name: one ? bare(one) : '',
      One: one && cap(one),
      thing: one,
      coin: CREATURES[h.what]?.coin ?? THINGS[h.what]?.coin,
      where: WHERE[THINGS[h.what]?.in],
      Other: h.other && cap(h.other),
      home: h.home && place(h.home),
      there: h.there && place(h.there),
      to: h.to && place(h.to),
      say: h.form && SAYINGS[h.form](h.about),
      many: G?.many,
      Many: G && cap(G.many),
      single: G?.one,
    };
  }
  // What is said of it: from the list, or put together from what it is.
  #said(h) {
    return h.kind === 'odd' ? oddly(h) : (WORDS[h.kind] ?? ROADS[h.kind]);
  }
  // The animal in it that goes along with whoever it has come to, if there is one.
  #pet(h) {
    if (h.kind === 'fond') return h.what;
    return h.kind === 'odd' && ['stays', 'strange', 'named'].includes(h.turn) && CREATURES[h.m.k] && (!h.did || h.left === 'has') ? h.m.k : null; // prettier-ignore
  }
  #key(h) {
    return h.kind === 'fond' ? 'mine' : `mine ${h.id}`;
  }
  #line(o, w) {
    return typeof o === 'function' ? o(w) : o;
  }

  // ---------------------------------------------------------------- something comes to the traveller
  begin(only) {
    const { g, H, trade } = this,
      { st } = g,
      n = trade.nearNode(st, n => trade.s.nodes[n.id].folk > 2 && H.people(n.id).length > 0);
    if (!n || D(n, st) > (only ? 1e9 : 1100)) return null;
    const h = H.yours(n, only);
    if (!h) return null;
    if (!this.#place(h, n)) {
      // nowhere for it to be: as if it had not been, and it may come another day
      this.mine.live = this.mine.live.filter(o => o !== h);
      delete this.mine.had.you[h.key ?? h.kind];
      return null;
    }
    return h;
  }
  #place(h, n) {
    const { g } = this,
      { st } = g,
      w = this.words(h);
    const way = h.kind === 'odd' && TURNS[h.turn].you;
    if (way === 'beside') h.where = 'across your feet';
    if (way === 'thing') h.where = 'in the grass';
    if (way === 'beside') return !!(h.at = open(this.g, 17, 26, Math.PI));
    if (way === 'thing') return !!(h.at = open(this.g, 9, 24, 0));
    if (h.kind === 'fond') return !!(h.at = open(this.g, 17, 26, Math.PI)); // from behind
    if (h.kind === 'copied') return !!(h.at = open(this.g, 14, 24, Math.PI));
    if (h.kind === 'found') return !!(h.at = open(this.g, 9, 24, 0));
    if (h.kind === 'gift') {
      const home = ['tent', 'cabin', 'shaped', 'fire'].flatMap(k => g.ledger.made(st.x, st.z, 60, k)).find(o => o.by === 'you' && o.done >= 1); // prettier-ignore
      return (
        !!home &&
        !!(h.at = { x: home.x + 2.2 * sin(home.yaw + 2.6), z: home.z + 2.2 * cos(home.yaw + 2.6), yaw: 1 })
      );
    }
    if (SEATED.has(h.kind) || way === 'seat') {
      h.seat = this.w.sit(n);
      if (h.seat && PAIR.has(h.kind)) h.seat2 = this.w.beside(h.seat, 2.1, 0.3);
      return !!h.seat;
    }
    // what is only in one's own head
    if (h.kind === 'craving') this.hint(`You have been thinking about ${w.many}. For an hour, and before that for another hour.`, 7); // prettier-ignore
    if (h.kind === 'dream') this.hint(`You have dreamt of ${w.to} again, where you have never been. Somebody opened a door.`, 7); // prettier-ignore
    h.did ??= h.kind === 'dream' ? 'go' : undefined;
    h.since ??= floor(this.day);
    h.met = true;
    return true;
  }
  get w() {
    return this.all.kinds.needs;
  }
  update(dt) {
    this.wolves.update(dt);
    if ((this.wait -= dt) > 0 || !this.H || !this.w.needs) return;
    this.wait = 0.6;
    const { g, now: h } = this,
      { st } = g,
      tick = floor(this.day * 16);
    if (!(h && !h.did) && this.own.length < MOST && tick !== this.tick && this.day - this.mine.last >= GAP && !g.busy() && !st.savage && Math.random() < CHANCE) this.begin(); // prettier-ignore
    this.tick = tick;
    for (const o of this.own) this.#mine(o);
    this.#theirs();
  }
  // What goes on with the traveller's own while they walk about.
  #mine(h) {
    const { g, H } = this,
      { st } = g,
      w = this.words(h);
    if (h.kind === 'dream' && D(this.trade.node[h.to], st) < 150) {
      H.tells(h, 'came to it', { id: 'you', name: 'you' }, { to: h.to, w: 1 });
      H.ends(h, 'found');
      this.trade.lives.happened({ who: ['you'], thing: w.to, did: 'found', wonder: 0.6, place: w.to });
      return this.hint(`This is the place. The well is where you knew it would be. The door is shut, and it is a different colour.`, 9); // prettier-ignore
    }
    if (h.seat && !h.called && D(h.seat, st) < 16) {
      h.called = true;
      this.hint({ wrong: '“You are not from here,” says somebody by the road. “That is good. One can tell you things.”', cousin: `“${w.lost}?” says somebody by the road. “${w.lost}!”`, judge: '“Ask that one,” says somebody by the road. “That one knows nobody here.”', saying: '“That is the one,” says somebody by the road.', odd: h.turn === 'taken' ? 'By the road, somebody has stopped talking.' : `“You there,” says somebody by the road. “It is about ${w.thing}.”`, smell: 'By the road, some people have stopped talking.', charm: '“You look like somebody who has had no luck,” says somebody by the road.' }[h.kind], 6); // prettier-ignore
    }
    if (h.need && h.left === 'tries') this.#tries(h);
    if (h.gift && h.gift !== h.seen) {
      h.seen = h.gift;
      this.hint(`The ${w.name} has put something down by your foot, and looks at you, and at it. It is a coin.`, 6); // prettier-ignore
    }
    if (h.kind === 'charm' && h.did && Math.abs((h.luck ?? 0) - (h.felt ?? 0.1)) > 0.25) {
      this.hint(h.luck > (h.felt ?? 0.1) ? 'The stone is warm. It has been a good few days, if one thinks about it.' : 'You put your hand on the stone. It has not been paying attention.', 6); // prettier-ignore
      h.felt = h.luck;
    }
    // it is the first to know when somebody comes who should not
    const b = h.kind === 'fond' && this.beside.get('mine'),
      foe = b && (CREATURES[h.what].wakes ?? 0) > 0.5 && this.day - (h.cried ?? -9) > 0.02 && g.crowd.marks(st, 55).find(m => m.foe); // prettier-ignore
    if (foe) {
      h.cried = this.day;
      g.yard.farm.say(h.what, b);
      this.hint(
        `The ${w.name} has its neck out, and is telling the whole country about something over there.`,
        5,
      );
    }
  }
  // A bet has been taken, and the traveller has to do it: be somewhere and come back, or bring something.
  #tries(h) {
    const { need, seat } = h,
      { st } = this.g,
      to = need.to && this.trade.node[need.to];
    if (to && !h.there && D(to, st) < (to.r ?? 60) + 40) {
      h.there = true;
      this.hint(`This is ${to.name}. Nobody here knows why you have come, and it would not sound any better if you told them. Now back.`, 7); // prettier-ignore
    }
    if (!seat || D(seat, st) > 9 || !(to ? h.there : this.w.have(need.good) >= need.n)) return;
    settles(this.H, h, this.H.whose(h), true);
  }
  // It has ended, in the night or because of what was said.
  ended(h) {
    if (h.who !== 'you') return;
    if (KINDS[h.kind].road) return void this.g.encounters?.ended(h);
    if (h.kind === 'odd') {
      const s = ended(h, 'you');
      return void (s && this.hint(s, 8));
    }
    const w = this.words(h),
      said = {
        left: `The ${w.name} is not there this morning. You had nothing for it, and it has understood.`,
        known: `Somebody has seen ${w.thing} on you, and has gone quite white, and has gone away quickly. It was ${w.of}’s.`, // prettier-ignore
        given: h.owner || !h.from ? `${cap(w.thing ?? 'it')} is with those it belongs to again.` : `They have found out whose ${bare(w.thing ?? 'thing')} it was: ${w.of}’s. Now they know where to look, and some of them know what for.`, // prettier-ignore
        inherited: `Somebody has come all the way from ${w.home}. ${w.other} is dead, and there is something for ${w.lost}. You count it twice.`, // prettier-ignore
        'found out': `They know in ${w.home} that you are not ${w.lost}. The real one has been seen. ${w.other} has put the soup away.`, // prettier-ignore
        lost: 'The stone is not in that pocket. It is not in the other pocket. You go through all of them again.',
        stopped: `There has been nothing beside your bed for some days. It was ${w.other}, they say, and there will be nothing any more.`, // prettier-ignore
        grown: `They have ${w.many} in ${this.trade.node[h.node]?.name} now. Somebody has said that it was your idea.`, // prettier-ignore
      }[h.how];
    if (said) this.hint(said, 8);
  }

  // ---------------------------------------------------------------- what has come to others
  // Which of the people of the land a body is, by the name the book has for them.
  idOf(o) {
    const { village, countryfolk, cities } = this.g;
    if (!o?.p) return null;
    if (village.world && o.world === village.world) return village.mind(o.p.id);
    for (const c of cities) if (c.world === o.world) return c.mind(o.p);
    return o.world?.land ? countryfolk.mind(o.world, o.p) : null;
  }
  // Somebody in a village near here who has not made up their mind stands by the road, and would ask anybody.
  #theirs() {
    const { g, H } = this,
      { st } = g,
      near = this.trade.set.nodes.filter(n => n.kind !== 'city' && D(n, st) < NEAR).map(n => n.id);
    this.open = H.s.live.filter(h => !h.over && near.includes(h.node) && this.trade.needs.people.person(h.who) && !this.w.needs.s.asks.some(a => !a.over && a.who === h.who)); // prettier-ignore
    const asks = this.open.filter(h => !h.did);
    for (const k of this.seats.keys()) if (!asks.some(h => h.id === k)) this.seats.delete(k);
    for (const id of near) {
      const h = asks.find(h => h.node === id);
      if (h && !this.seats.has(h.id)) return void this.seats.set(h.id, this.w.sit(this.trade.node[id], { best: 120 }) ?? 0); // prettier-ignore
    }
  }
  // Everybody who stands here because of something small: { key, at, name, h, them }.
  *people() {
    if (!this.H) return;
    for (const h of this.own) {
      if (h.seat && (!h.did || h.kind === 'judge' || (h.need && h.left === 'tries')) && !h.gone) {
        yield { key: `mine ${h.id}`, at: h.seat, name: ['cousin', 'charm', 'odd', 'wrong'].includes(h.kind) ? (h.other ?? this.#anybody(h)) : (h.one ?? this.#anybody(h)), h, n: h.node }; // prettier-ignore
        if (h.seat2) yield { key: `other ${h.id}`, at: h.seat2, name: h.other, h, n: h.node };
      }
      if (h.kind === 'copied' && h.did !== 'send' && h.at) yield { key: `child ${h.id}`, at: h.at, name: h.other, h, n: h.node, child: true }; // prettier-ignore
    }
    for (const o of this.open ?? []) {
      const at = this.seats.get(o.id);
      if (at && !o.did && !o.over && !this.wolves.feared(o.node))
        yield { key: `theirs ${o.id}`, at, name: o.name, h: o, n: o.node, them: true };
    }
  }
  #anybody(h) {
    return this.H.people(h.node)[0]?.name ?? 'Somebody';
  }
  // Every place somebody stands at, for whoever looks for one that is free.
  seated() {
    return [...this.own.flatMap(h => [h.seat, h.seat2]), ...this.seats.values()].filter(Boolean);
  }
  // Is this one of those who really live somewhere, and stands by the road just now to ask what to do?
  stands(id) {
    return !!this.open?.some(h => h.who === id && !h.did && this.seats.get(h.id));
  }
  figures(add) {
    const { g } = this,
      { world } = g.roads;
    for (const o of this.people()) {
      if (D(o.at, g.st) > SEEN) continue;
      if (!this.ids.has(o.key)) this.ids.set(o.key, FIRST + this.ids.size);
      const id = this.ids.get(o.key);
      let p = world.s.people[id];
      if (p?.name !== o.name) p = world.s.people[id] = { id, name: o.name, folk: this.trade.s.nodes[o.n].side, job: 'elder', home: null, health: 1, bold: 0.1, born: -20 - (id % 41), grudge: {}, parents: [], keeps: 'happens' }; // prettier-ignore
      if (p.dead) {
        this.#slain(o);
        continue;
      }
      if (o.child) p.born = -8 + ((this.trade.day / 96) | 0); // whom nobody can strike
      p.dye = id % 8;
      if (o.child) add(world, p, { ...o.at, exact: true, gear: GEAR.none, doing: 'following' });
      else add(world, p, { ...this.w.front(o.at), gear: GEAR.none, doing: 'wait', act: o.h.seat2 && o.key.startsWith('other') ? 'idle-foldarms' : 'idle-subtle' }); // prettier-ignore
    }
  }
  #slain({ h, n, them, name }) {
    if (h.over || h.gone) return;
    const N = this.trade.node[n],
      p = this.trade.needs.people.person(
        them ? h.who : ['cousin', 'odd', 'wrong'].includes(h.kind) ? h.q : h.a,
      );
    h.gone = true;
    this.H.ends(h, 'gone');
    if (p) p.gone = 'dead';
    this.trade.want(this.trade.s.nodes[n].side, 'you', 1.5, N.x, N.z);
    this.g.ledger.note('killed', floor(this.day), N.x, N.z, { by: 'you', to: n, name, w: 1 });
  }
  props(at) {
    const l = [],
      put = (id, thing, p) => p && D(p, at) < 200 && l.push({ id: `happens ${id}`, kind: 'small', thing, sig: thing, x: p.x, z: p.z, yaw: p.yaw ?? 0, done: 1 }); // prettier-ignore
    if (!this.H) return l;
    const lies = h =>
      CREATURES[h.m.k] || h.m.is.includes('deed') || h.m.is.includes('place')
        ? null
        : THINGS[h.m.k]
          ? h.m.k
          : 'basket';
    for (const h of this.own) {
      if (h.kind === 'found' && !h.did) put(h.id, h.what, h.at);
      if (h.kind === 'odd' && !h.did)
        put(
          h.id,
          lies(h),
          h.at ?? (h.turn === 'both' || h.turn === 'swapped' ? this.w.beside(h.seat, 0.9, 1.4) : null),
        );
      if (h.kind === 'gift' && (!h.did || h.did === 'answer')) put(h.id + ' ' + h.n, 'figure', h.at);
      if (h.kind === 'judge' && h.seat) for (const [k, s] of [h.seat, h.seat2].entries()) put(`${h.id} ${k}`, 'basket', this.w.beside(s, 0.9, 1.6)); // prettier-ignore
    }
    for (const o of this.open ?? []) {
      const s = !o.did && this.seats.get(o.id);
      if (s && o.kind === 'odd') put('of ' + o.id, ['turnsup', 'strange', 'swapped', 'left', 'both', 'more'].includes(o.turn) ? lies(o) : null, this.w.beside(s, 0.9, 1.4));
      else if (s && o.kind !== 'fond') put('of ' + o.id, THINGS[o.what] ? o.what : GOODS[o.what] ? 'basket' : null, this.w.beside(s, 0.9, 1.4)); // prettier-ignore
    }
    return l.filter(o => o.thing);
  }

  // Every frame: the animals, and the child.
  step(dt) {
    this.beside.hidden = false;
    const { beside, g } = this,
      { st } = g,
      keep = new Set(this.wolves.keep()),
      walker = () => ({ x: st.x, z: st.z, yaw: g.facing() });
    for (const h of this.own) {
      const what = h.at && this.#pet(h);
      if (!what || what === 'crow') continue;
      const b = beside.put(this.#key(h), { kind: what, size: this.#size(h), x: h.at.x, z: h.at.z });
      b.with = walker;
      keep.add(this.#key(h));
    }
    this.#crow(this.own.find(h => h.kind === 'fond' && h.what === 'crow') ?? null);
    // what has taken to one of the people of a village goes where they go, and stands with them if they have come out to the road
    for (const o of this.open ?? []) {
      const what = this.#pet(o);
      if (!what || what === 'crow' || (o.did && o.did !== 'keep')) continue;
      const seat = !o.did && this.seats.get(o.id),
        body = seat ? null : (this.found?.get(o.who) ?? null),
        at = seat ? this.w.beside(seat, 0.8, 1.9) : body && !body.dead ? body : null;
      if (!at) continue;
      const id = 'of ' + o.id,
        b = beside.put(id, { kind: what, size: this.#size(o), x: at.x + 1.5, z: at.z + 1.5 });
      b.with = () => at;
      keep.add(id);
    }
    for (const { id, kind, coat, at, with: goes } of g.encounters?.beasts() ?? []) {
      beside.put(id, { kind, coat, x: at.x - 1.4, z: at.z + 0.5 }).with = goes;
      keep.add(id);
    }
    for (const id of beside.all.keys()) if (!keep.has(id)) beside.drop(id);
    // who of those one sees it has happened to, looked up now and then
    if ((this.look = (this.look ?? 0) - dt) < 0) {
      this.look = 1.5;
      const who = new Set((this.open ?? []).filter(o => o.did).map(o => o.who));
      this.found = new Map(
        who.size ? g.crowd.list.map(o => [this.idOf(o), o]).filter(([id]) => who.has(id)) : [],
      );
    }
    beside.step(dt);
    for (const h of this.own) if (h.kind === 'copied' && h.at) this.#child(h, dt);
  }
  hide() {
    this.beside.hidden = true;
  }
  #size(h) {
    const c = CREATURES[h.what ?? h.m.k],
      k = c.grows ? Math.min(1, (this.day - h.day) / c.grows) : 1;
    return c.grows ? 0.42 + 0.58 * k : 1;
  }
  // The child walks where one has walked, some way behind, and stops when one stops.
  #child(h, dt) {
    const { st, one } = this.g,
      yaw = one.yaw,
      to = { x: st.x + sin(yaw) * 3 + cos(yaw), z: st.z + cos(yaw) * 3 - sin(yaw) },
      d = D(to, h.at),
      v = d < 0.4 ? 0 : Math.min(4.6, 0.8 + d);
    if (d > 60) h.at = { ...to, yaw };
    else if (v)
      h.at = { x: h.at.x + ((to.x - h.at.x) / d) * Math.min(d, v * dt), z: h.at.z + ((to.z - h.at.z) / d) * Math.min(d, v * dt), yaw: Math.atan2(h.at.x - to.x, h.at.z - to.z) }; // prettier-ignore
    else h.at.yaw = yaw;
  }
  // One of the crows, that has left the others.
  #crow(h) {
    const { birds } = this.g.crows,
      { st } = this.g;
    if (!h) {
      if (this.bird) {
        birds.go(this.bird, { x: st.x + 400, z: st.z + 400, r: 30 }, { high: 30, round: 1e3 });
        const gone = this.bird;
        setTimeout(() => (birds.flocks = birds.flocks.filter(f => f !== gone)), 40e3);
        this.bird = null;
      }
      return;
    }
    if (!this.bird) {
      this.bird = birds.flock({
        n: 1,
        look: 'dark',
        size: 0.64,
        home: { x: st.x, z: st.z, r: 8 },
        high: 8,
        shy: 0.4,
      });
      this.bird.spots = () => {
        // on the ground before one, or on whatever there is to sit on
        const a = this.g.facing() + (Math.random() - 0.5) * 2,
          [x, z] = [st.x - sin(a) * 3, st.z - cos(a) * 3],
          up = Math.random() < 0.5 && this.g.grove.tops(st.x, st.z, 14, 1);
        return up?.length ? up : [{ x, y: this.g.sample(x, z) + 0.01, z }];
      };
    }
    const f = this.bird,
      [b] = f.birds;
    if (hypot(f.home.x - st.x, f.home.z - st.z) > 9 || (f.mood === 'sit' && hypot(b.x - st.x, b.z - st.z) > 14)) birds.go(f, { x: st.x, z: st.z, r: 8 }, { high: 7, round: 1.5 }); // prettier-ignore
    h.at = { x: b.x, z: b.z };
  }

  // ---------------------------------------------------------------- what can be done
  hands(st) {
    const l = [];
    if (!this.H || this.g.busy()) return l;
    l.push(...this.wolves.hands(st));
    for (const o of this.people()) {
      const d = D(o.child ? o.at : this.w.front(o.at), st);
      if (d < 3.4 && (o.them || !o.h.did)) l.push({ d: 0.13 + 0.05 * d, label: o.h.met && !o.them ? `Talk to ${o.name}` : 'Talk', act: () => this.#talks(o.h, o) }); // prettier-ignore
    }
    for (const h of this.own) this.#does(h, st, l);
    return l;
  }
  #does(h, st, l) {
    const w = this.words(h),
      at = (this.#pet(h) && this.beside.get(this.#key(h))) ?? h.at,
      near = at && D(at, st) < 3;
    if (h.kind === 'odd' && !h.did && !h.seat && near)
      l.push(this.#pet(h) ? { d: 0.5, label: `Look at the ${w.name}`, act: () => this.#talks(h) } : { d: 0.3, label: `Pick up ${w.thing}`, act: () => (this.g.one.play('pick-up', {}), this.#talks(h)) }); // prettier-ignore
    if (h.kind === 'fond' && near) {
      if (!h.did) l.push({ d: 0.5, label: `Look at the ${w.name}`, act: () => this.#talks(h) });
      else if (h.did === 'keep' && st.bag.food >= 1 && h.fed !== floor(this.day))
        l.push({ d: 1.6, label: `Feed the ${w.name}`, act: () => this.#feed(h, w) });
    }
    if (h.kind === 'found' && !h.did && near) l.push({ d: 0.3, label: `Pick up ${w.thing}`, act: () => (this.g.one.play('pick-up', {}), this.#talks(h)) }); // prettier-ignore
    if (h.kind === 'gift' && near && (!h.did || (h.did === 'answer' && h.left !== h.n)))
      l.push({ d: 0.3, label: h.did ? 'Leave something in its place' : 'Look at the wooden animal', act: () => (h.did ? this.#leaves(h) : this.#talks(h)) }); // prettier-ignore
    if (h.kind === 'craving' && this.w.have(h.what) >= 1) l.push({ d: 1.5, label: `Eat ${w.single}`, act: () => this.#eats(h, w) }); // prettier-ignore
    if (h.kind === 'craving' && h.eaten && !h.did && this.H.ways(h).includes('plant') && D(this.trade.node[h.node], st) < 160)
      l.push({ d: 1.7, label: `Plant some ${w.many} here`, act: () => (this.H.choose(h, 'plant'), this.g.one.play('kneel', {}), this.hint(this.#line(WORDS.craving.ways.plant.says, w), 6)) }); // prettier-ignore
  }
  #feed(h, w) {
    this.g.st.bag.food--;
    h.fed = floor(this.day);
    h.bond = Math.min(1, h.bond + 0.12);
    this.g.one.play('kneel', {});
    this.hint(h.bond > 0.8 ? `The ${w.name} eats out of your hand, and then has a look whether that was all of the hand.` : `The ${w.name} eats, and does not let you out of its sight.`, 5); // prettier-ignore
  }
  #leaves(h) {
    h.left = h.n;
    this.hint(any(['You put down a feather and the end of a loaf.', 'You leave a round stone. You have looked for a round one.', 'You leave a knot that you are rather proud of.'], h.n), 5); // prettier-ignore
  }
  #eats(h, w) {
    this.w.take(h.what, 1);
    const first = !h.eaten;
    h.eaten = (h.eaten ?? 0) + 1;
    this.g.st.hp = Math.min(1, this.g.st.hp + 0.1);
    this.g.wants.eats(0.3);
    if (first) this.trade.lives.happened({ who: ['you'], thing: w.many, did: 'ate', relief: 0.5, good: 0.4 });
    this.hint(first ? `You eat it standing up. That was it. That was exactly it. You think about ${w.many} for the rest of the day, but kindly.` : `It is still very good. It is ${w.single}.`, 7); // prettier-ignore
    if (!this.H.ways(h).includes('plant')) this.H.ends(h, 'eaten');
  }
  // On a page of its own: what it is, and what one could do. o: whoever it is that speaks.
  #talks(h, o) {
    const { H, g } = this,
      them = !!o?.them,
      w = this.words(h),
      W = this.#said(h);
    let said = null;
    h.met = them ? h.met : true;
    this.talk(() => {
      const ways = said || h.did || h.over ? [] : H.ways(h).filter(k => W.ways[k] && (them || W.ways[k].do)),
        replies = ways.map(k => [
          this.#line(them ? W.ways[k].tell : W.ways[k].do, w),
          () => {
            const road = KINDS[h.kind].road,
              stays = KINDS[h.kind].ways[k].stays;
            said = [].concat(road && !stays ? any(HEARD, h.id + k.length) : this.#line((them && W.ways[k].heard) || W.ways[k].says, w)); // prettier-ignore
            if (stays) {
              // it has become clearer, and is still to be decided
              const heard = said;
              said = null;
              H.choose(h, k, 'you');
              return heard;
            }
            if (!them && h.kind === 'fond' && h.what === 'wolf' && k === 'keep') {
              this.wolves.adopt(h);
              return said;
            }
            H.choose(h, k, them ? 'you' : undefined);
            if (h.kind === 'judge') h.met = false;
            return said;
          },
        ]);
      if (them && h.kind === 'fond' && h.what === 'wolf' && !h.did && !said && g.st.bag.coin >= w.coin)
        replies.push([`Give ${w.coin} in coin for it`, () => {
          g.st.bag.coin -= w.coin;
          H.choose(h, 'sell', 'you');
          this.wolves.adopt(null, h);
          return (said = ['“You will want a name for it,” they say, and look rather lighter. “I have been calling it Stop.”']);
        }]); // prettier-ignore
      return {
        name: o ? (them ? `${o.name}, of ${this.trade.node[h.node]?.name}` : o.name) : cap(w.thing ?? 'You'),
        text: said ?? [].concat(this.#line(them ? W.asks : W.met, w)),
        replies,
      };
    });
  }

  // ---------------------------------------------------------------- what is said and remembered of it
  // What somebody of a village says about what has come to them, or what they say there; null for most.
  overheard(id, n, node) {
    const { H } = this;
    if (!H) return null;
    const h = H.s.live.find(h => h.who === id && h.did && !h.over),
      f = h && GOES[`${h.kind} ${h.did}`];
    // it is told as they would tell it, for some days after it is over too
    const o = n % 2 === 0 && H.s.live.find(h => h.who === id && h.kind === 'odd' && h.did);
    if (o) return ended(o, 'I') ?? `${cap(whole(o, 'I'))}.`;
    const met = n % 2 === 0 && H.s.live.find(h => h.who === id && KINDS[h.kind].road && h.did && h.e),
      e = met && this.trade.ledger.get(met.e);
    if (e?.kind === 'on the road' && e.by === id) return `${cap(toldOf(e, 'I', k => this.trade.node[k]?.name ?? this.trade.set.sides[k]?.name, k => THINGS[k]?.one))}.`; // prettier-ignore
    if (f && n % 2 === 0) return f(this.words(h));
    if (H.s.nick.you && n % 7 === 3) return `Are you not the one they call ${cap(H.s.nick.you)} Friend?`;
    if (n % 5 !== 1) return null;
    const s = [...H.s.live, ...this.mine.live].find(
      h => h.at?.[node] && h.form && typeof h.at[node] === 'string',
    );
    return s ? `As they say: “${SAYINGS[s.form](s.at[node])}”` : null;
  }
  says(o, n) {
    if (o.p.keeps !== 'happens') return null;
    const e = [...this.people()].find(e => this.ids.get(e.key) === o.p.id);
    return e?.child ? any(['I am not doing anything.', 'I am not doing anything.', 'You did that with the other hand.'], n) : 'Have you a moment? It is nothing. It is only a small thing.'; // prettier-ignore
  }
  rumour(n) {
    const h = n % 4 === 1 && this.now;
    return h && h.seat && !h.did ? `Somebody by the road outside ${this.trade.node[h.node].name} was asking about you.` : null; // prettier-ignore
  }
  notes() {
    return [
      ...this.own.filter(h => h.met).map(h => this.#note(h)),
      ...this.wolves.notes(),
      ...(this.g.breeding?.notes() ?? []),
    ].filter(Boolean);
  }
  #note(h) {
    const w = this.words(h),
      s = {
        odd: h.kind === 'odd' && `${cap(whole(h, 'you'))}.`,
        fond: h.did ? `A ${w.name} goes with you. It eats a little of what you carry.` : `A ${w.name} has begun to follow you.`,
        found: h.did === 'keep' ? `You have ${w.thing} that was somebody’s.` : `You have asked round whose ${w.name} it is.`,
        wrong: h.did ? null : `${w.other} says that it was not ${w.of}.`,
        cousin: h.did && `In ${w.home} they think that you are ${w.lost}.`,
        copied: h.did !== 'send' && `${w.other} does everything that you do.`,
        saying: `They have made a saying out of something you said: “${w.say}”`,
        craving: h.did ? `You have planted ${w.many} by ${this.trade.node[h.node].name}.` : `You cannot stop thinking about ${w.many}.`,
        dream: `You keep dreaming of ${w.to}, where you have never been.`,
        charm: h.did && 'There is a lucky stone in your pocket.',
        judge: h.did && `You have said whose ${w.many} are the biggest. They will ask again next year.`,
        gift: h.did && `Somebody leaves small carved animals where you sleep. ${h.n} so far.`,
      }[h.kind]; // prettier-ignore
    return s;
  }
  marks() {
    return [];
  }
  load() {
    const h = this.own.find(h => h.did && ['found', 'charm'].includes(h.kind));
    return h?.did && ['found', 'charm'].includes(h.kind) && THINGS[h.what] ? THINGS[h.what].one : null;
  }
  clear() {
    this.beside.clear();
    this.wolves.clear();
    this.seats.clear();
    this.open = [];
    this.bird = null;
  }
  // For the list of places and for tests: something of that kind comes now, and one stands before it.
  go(kind) {
    const { mine } = this;
    mine.live = [];
    if (kind === 'odd') mine.had.you = {};
    delete mine.had.you?.[kind];
    let h = null;
    for (let i = 0; i < 30 && !h; i++) h = this.begin(kind);
    if (!h) return (this.hint('Nothing of the kind happens just now.', 6), null);
    const at = h.seat ?? h.at;
    const a = at?.yaw ?? 0,
      { st } = this.g;
    return h.seat ? { x: at.x - sin(a) * 4 + cos(a), z: at.z - cos(a) * 4 - sin(a), yaw: Math.atan2(cos(a) - sin(a) * 4, -sin(a) - cos(a) * 4), pitch: 0 } : { x: st.x, z: st.z, yaw: st.yaw, pitch: 0 }; // prettier-ignore
  }
}
const any = (l, k) => l[((k % l.length) + l.length) % l.length];
