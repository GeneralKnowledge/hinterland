// Every horse that is somebody's, or nobody's: a few wild herds, those that people ride from town to town, and whichever whoever is playing has caught. Each is one
// animal from the day it is foaled to the day it dies, with what it knows and what is strapped to it, whether anybody looks or not.
//   trade.horses.l       all of them, plain data (trade.s.horses.l):
//     { id, seed, mare, born, x, z, px, pz, bold, strong, wild: foaled in a herd, state, trust, broke, war: 0 to 1, dry, empty: days without water and food,
//       owner: the id of a person, a gang, or 'you', name, home: [x, z, node or 'you'], saddle: 0 to 1 how sound the girth is, bags: { coin, food, wares, things: [] },
//       tie: { hold, at: [x, z], day, worn }, of: { who, name, x, z, day, dead, why }: whom it has lost, track: [[x, z, day] ...] since then, brand, held: until when }
//     state   'herd' (herd: which), 'loose' (mind: 'stands', 'home', 'herd', 'grazes'), 'tied', 'kept' (at home), 'ridden' (by: the party, or 'you'), 'led' (by 'you')
//   trade.horses.herds   { id, range, spot, x, z, px, pz, goal, until, shy: how much they have come to fear people }
//   trade.horses.riders  { id, name, node, horse, goes, party }: those who go to other towns on one now and then
//   trade.horses.fallen  { id, who, name, x, z, day, by, from, why, home, found }: riders who lie somewhere, until somebody finds them
// Only where a game says where wild ones could live: set.horses = [{ spots: [[x, z] ...], water: [x, z] }]
//
// A horse without its rider has a mind, not a die. It stands by them for a time, the longer the more they were to it. Then the nearest of what it knows wins: home, if
// it was ever kind to it; a herd, the more so if it was foaled in one; or grass and water. And on the way somebody may see that there is nobody in the saddle.
// One that is tied pulls with its hunger and its fear against what it is tied with. The knot and the branch have only so much in them (HOLD).
import { YEAR } from './world.js';
import { because } from './ledger.js';
import { ofHorse, traits, young } from './strain.js';

const { hypot, atan2, cos, sin, min, max, floor, round, exp, PI } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  STEP = 1 / 96, // of a day
  HERD = 7, // about as many as a herd begins with, and what it does not grow beyond
  MOST = 11,
  RIDERS = 7,
  AMBLES = 42, // metres in a quarter of an hour: a loose horse eats as it goes
  RIDES = 74,
  ROAMS = 46,
  BOLTS = 420,
  DIES = { dry: 5.5, empty: 24 }, // days
  OLD = 24, // years
  SEEN = 45, // metres from which a loose horse is as good as caught, by somebody it does not mind
  TRACKS = 40,
  PLACE = new Set(['x', 'z', 'px', 'pz']);
// What a knot can take, in days of a calm horse's pulling; a branch by how thick it is at the place. (hinterland/js/horses.js asks.)
export const HOLD = { slip: 0.35, hitch: 1.6, sound: 5 };
export const NAMES = ['Bramble', 'Ash', 'Thistle', 'Moth', 'Barley', 'Cinder', 'Wren', 'Tallow', 'Juniper', 'Rook', 'Sorrel', 'Pepper', 'Fennel', 'Burdock', 'Clover', 'Hazel', 'Soot', 'Linnet', 'Marl', 'Teasel', 'Copper', 'Dapple', 'Gorse', 'Plum', 'Quill', 'Sedge', 'Tansy', 'Umber', 'Vetch', 'Yarrow']; // prettier-ignore

const EATS = new WeakMap();
export class Horses {
  constructor(trade) {
    this.trade = trade;
    if (!trade.s.horses) this.#begin();
  }
  get s() {
    return this.trade.s.horses;
  }
  get l() {
    return this.s.l;
  }
  get herds() {
    return this.s.herds;
  }
  get riders() {
    return this.s.riders;
  }
  get fallen() {
    return this.s.fallen;
  }
  r() {
    return this.trade.r('horses');
  }
  one(l) {
    return l[floor(this.r() * l.length)];
  }
  get(id) {
    return this.l.find(h => h.id === id);
  }
  // Whose each of them is, for whoever asks (owns.js). One that robbers have is still somebody's.
  get owned() {
    return {
      all: () => this.l.filter(h => h.owner).map(h => [h.id, h.gang ? (h.was ?? h.owner) : h.owner, h.owner]),
      gives: (id, to) => this.#given(this.get(+id), to),
      renamed: (a, b) => {
        for (const h of this.l) for (const k of ['owner', 'was']) if (h[k] === a) h[k] = b;
      },
    };
  }
  #given(h, to) {
    if (!h) return;
    const { trade } = this,
      n = trade.node[/^at:/.test(to) ? to.slice(3) : trade.residents.person(to)?.node];
    Object.assign(h, { owner: to, gang: undefined, was: undefined });
    if (h.by === 'you') h.by = undefined;
    if (n && h.home?.[2] !== n.id) this.#stable(h, n);
    else if (n) h.state = 'kept';
  }
  // Nobody is left to hold what those robbers had: whatever belongs to somebody goes home.
  freed(gang, e) {
    for (const h of this.l.filter(h => h.gang === gang && h.was && h.was !== 'you')) {
      const p = this.trade.residents.person(h.was);
      if (!p || p.gone) continue;
      this.#given(h, h.was);
      this.trade.note('horse given back', this.trade.node[p.node], { by: e.by, to: p.id, node: p.node, of: p.name, name: h.name, why: because(e.id), w: 1 }); // prettier-ignore
      this.trade.lives.happened({ who: [p.id], thing: h.name ?? 'the horse', did: 'got back', good: 0.6, relief: 0.6 }); // prettier-ignore
    }
  }
  of(who) {
    return this.l.filter(h => h.owner === who);
  }
  in(herd) {
    return this.l.filter(h => h.state === 'herd' && h.herd === herd.id);
  }
  age(h) {
    return (this.trade.day - h.born) / YEAR;
  }
  // One that no other has.
  #name() {
    const l = NAMES.filter(n => !this.l.some(h => h.name === n));
    return this.one(l.length ? l : NAMES);
  }
  #new(o) {
    const h = {
      id: this.trade.s.next++,
      seed: floor(this.r() * 1e6),
      mare: this.r() < 0.55,
      born: 0,
      x: 0,
      z: 0,
      bold: 0.15 + 0.7 * this.r(),
      strong: 0.3 + 0.6 * this.r(),
      trust: 0,
      broke: 0,
      war: 0,
      dry: 0,
      empty: 0,
      ...o,
    };
    h.px = h.x;
    h.pz = h.z;
    this.l.push(h);
    return h;
  }
  // One that has its mother and its father in it. dad: a horse, or what only is known of one, { genes }.
  #foal(mum, dad, o) {
    const h = this.#new({ ...o, mum: mum.id }),
      genes = young(ofHorse(mum), ofHorse(dad), `horse ${h.seed}`);
    for (const k of ['bold', 'strong']) h[k] = clamp(0.5 * (mum[k] + (dad[k] ?? 0.5)) + 0.5 * (h[k] - 0.5));
    h.genes = genes;
    return h;
  }
  // A foal of a mare of the traveller's, where she stands. It grows up in a good half of a year, as all do that somebody feeds by hand.
  foals(mare, dad) {
    const h = this.#foal(mare, dad, { x: mare.x, z: mare.z, born: floor(this.trade.day), owner: 'you', name: this.#name(), trust: 0.45, reared: true, state: 'kept', home: [...(mare.home?.[2] === 'you' ? mare.home : [mare.x, mare.z, 'you'])], hay: 0, water: 0 }); // prettier-ignore
    this.trade.note('foal born', h, { by: 'you', name: h.name, of: mare.name, w: 1 });
    return h;
  }
  // What it eats beside an ordinary one: who is big or quick eats more.
  #eats(h) {
    let n = EATS.get(h);
    if (!n) EATS.set(h, (n = traits('horse', ofHorse(h)).feed));
    return n;
  }
  #begin() {
    const { trade } = this,
      { set } = trade;
    trade.s.horses = { l: [], herds: [], riders: [], fallen: [] };
    set.horses.forEach((R, range) => {
      const [x, z] = R.spots[0],
        H = { id: trade.s.next++, range, spot: 0, x, z, px: x, pz: z, until: 0, shy: 0.3 + 0.4 * this.r() };
      this.herds.push(H);
      const n = HERD + floor(this.r() * 3) - 1;
      for (let i = 0; i < n; i++) {
        // one stallion, his mares, and what has not been sent away yet
        const years = i === 0 ? 7 + 6 * this.r() : i < n - 2 ? 3 + 12 * this.r() : 0.4 + 1.6 * this.r();
        // every second herd are ponies, which is what becomes of horses that nobody has fed for a few hundred years
        this.#new({ x, z, state: 'herd', herd: H.id, wild: true, ...(range % 2 && { breed: 'hill pony' }), mare: i > 0 && (i < n - 2 || this.r() < 0.5), born: trade.day - years * YEAR }); // prettier-ignore
      }
    });
  }

  // ---------------------------------------------------------------- every quarter of an hour
  step() {
    for (const H of this.herds) this.#roams(H);
    for (const h of [...this.l]) {
      h.px = h.x;
      h.pz = h.z;
      this[`$${h.state}`](h);
    }
    // What is not there is not kept either, so that a saved game goes on just as this one does; and nobody needs to know to the hair where a horse stands.
    for (const l of [this.l, this.herds, this.riders])
      for (const o of l)
        for (const k in o) {
          const v = o[k];
          if (v === undefined) delete o[k];
          else if (typeof v === 'number' && v % 1)
            o[k] = PLACE.has(k) ? round(v * 10) / 10 : round(v * 1e5) / 1e5;
        }
  }
  // They drink in the morning, eat their way round what they know, and in the heat stand where there is wind.
  #roams(H) {
    const { trade } = this,
      R = trade.set.horses[H.range],
      hour = trade.day % 1;
    H.px = H.x;
    H.pz = H.z;
    if (!H.goal && trade.day >= H.until) {
      if (hour < 0.12 && H.drank !== floor(trade.day)) {
        H.goal = R.water;
        H.drank = floor(trade.day);
        H.until = trade.day + 0.08;
      } else {
        H.spot = (H.spot + 1 + floor(this.r() * (R.spots.length - 1))) % R.spots.length;
        H.goal = R.spots[H.spot];
        H.until = trade.day + 0.18 + 0.2 * this.r();
      }
    }
    if (H.goal && this.#goes(H, H.goal, H.run ? BOLTS : ROAMS)) H.goal = H.run = undefined;
  }
  // Something has frightened them: they are gone at once, away from it, and will know people from further off the next time.
  scared(H, x, z, k = 1) {
    const { spots } = this.trade.set.horses[H.range],
      far = spots.map((q, i) => [hypot(q[0] - x, q[1] - z), i]).sort((a, b) => b[0] - a[0]),
      [d, i] = far[0];
    H.shy = clamp(H.shy + 0.05 * k);
    if (d < 60) return;
    H.spot = i;
    H.goal = spots[i];
    H.run = true;
    H.until = this.trade.day + 0.3;
  }
  $herd(h) {
    const H = this.herds.find(H => H.id === h.herd);
    if (!H) return this.#lets(h, 'grazes');
    h.x = H.x;
    h.z = H.z;
    h.dry = h.empty = 0;
    // a girth wears through, and one day the saddle hangs under its belly, and then it lies in the grass
    if (h.saddle > 0 && (h.saddle -= STEP / 45) <= 0) {
      h.saddle = undefined;
      this.#spills(h);
      this.trade.note('saddle fell', h, { name: h.name, w: 0 });
    }
  }
  $kept(h) {
    h.x = h.home?.[0] ?? h.x;
    h.z = h.home?.[1] ?? h.z;
    if (h.owner === 'you') return this.#shut(h);
    h.dry = h.empty = 0;
    if (h.gang) {
      const g = this.trade.gang(h.gang);
      if (g) return void ((h.x = g.x), (h.z = g.z));
      // nobody is left there to hold it
      h.gang = h.owner = undefined;
      this.#lets(h, 'stands', 0.2);
    }
  }
  // In a pen of the traveller's: what they put into the trough is what there is.
  #shut(h) {
    const mum = h.mum && this.age(h) < 1 && this.get(h.mum);
    if (mum && D(mum, h) < 12) return void Object.assign(h, { dry: mum.dry, empty: mum.empty }); // it has what she has
    h.dry += STEP;
    h.empty += STEP;
    if (h.water > 0) {
      h.water = max(0, h.water - STEP);
      h.dry = 0;
    }
    if (h.hay > 0) {
      h.hay = max(0, h.hay - STEP * this.#eats(h));
      h.empty = 0;
    }
    const need = this.need(h);
    // a horse that is kept, fed and left in peace gets used to it by itself, slowly; one that is starved does not forget that either
    if (need < 0.25 && h.trust < 0.45) h.trust += STEP * 0.08;
    else if (need > 0.4) h.trust = max(0, h.trust - STEP * 0.12 * need);
    if (this.#withers(h)) return;
    if (need > 0.75 && h.trust < 0.7) {
      h.over = true; // over the rails
      this.trade.note('over the fence', h, { to: 'you', name: h.name, w: 0 });
      this.#lets(h, 'herd');
    }
  }
  $led() {}
  $ridden(h) {
    if (h.by === 'you') return;
    const p = this.trade.party(h.by);
    if (!p) return this.#stable(h); // they are where they wanted to be
    h.x = p.x;
    h.z = p.z;
    h.dry = h.empty = 0;
    const moved = hypot(p.x - p.px, p.z - p.pz) > 5;
    // A hare, a wasp, a branch over the way: one rider in some dozens comes down, and not all of them get up.
    if (moved && !p.fight && this.r() < 0.00045 * (1.6 - h.broke)) this.#throws(p, h);
  }
  // How badly it wants something, 0 to 1 and over.
  need(h) {
    return max(h.dry / 3, h.empty / 11);
  }
  #withers(h) {
    if (h.dry < DIES.dry && h.empty < DIES.empty) return false;
    this.trade.note('horse died', h, { to: h.owner, name: h.name, what: h.state === 'tied' ? 'tied' : h.dry > DIES.dry ? 'thirst' : 'hunger', why: because(h.of?.why), w: 1 }); // prettier-ignore
    this.#spills(h);
    this.gone(h);
    return true;
  }
  gone(h) {
    this.s.l = this.l.filter(o => o !== h);
    for (const q of this.riders) if (q.horse === h.id) q.horse = undefined;
  }
  // What it carried lies there now (lies.js).
  #spills(h) {
    const b = h.bags;
    h.bags = undefined;
    if (b) this.trade.lies.leave(h.x, h.z, { goods: { food: b.food ?? 0, wares: b.wares ?? 0 }, coin: b.coin ?? 0, of: h.owner ?? 'nobody' }); // prettier-ignore
  }

  // ---- tied
  $tied(h) {
    const t = h.tie,
      { trade } = this;
    if (!t) return this.#lets(h, 'stands');
    h.dry += STEP;
    h.empty += STEP * 0.6; // it eats what it can reach
    const need = this.need(h),
      weak = h.dry > 4 ? 0.3 : 1; // it has no strength left for it
    t.worn += STEP * weak * (0.15 + 2.6 * need * need + 0.5 * h.bold * need) * (0.7 + 0.6 * h.strong);
    if (t.worn >= t.hold) {
      trade.note('broke loose', h, { to: h.owner, name: h.name, what: t.hold < 1 ? 'knot' : 'branch', why: because(h.of?.why), w: 0 }); // prettier-ignore
      h.rope = true;
      return this.#lets(h, 'stands', 0.05);
    }
    if (this.#withers(h)) return;
    // somebody else's horse, and nobody comes for it: for whoever goes by it is a matter of days
    if (trade.day - t.day > 1 && !this.minded(h)) this.#met(h);
  }
  // Is somebody with it who would say something?
  minded(h) {
    const { you } = this.trade;
    return h.owner === 'you' && !!you && hypot(you.x - h.x, you.z - h.z) < 60;
  }

  // ---- loose
  #lets(h, mind, wait = 0) {
    Object.assign(h, { state: 'loose', mind, until: this.trade.day + wait, tie: undefined, by: undefined, goal: undefined, herd: undefined }); // prettier-ignore
    (h.track ??= []).push([round(h.x), round(h.z), +this.trade.day.toFixed(2)]);
  }
  $loose(h) {
    const { trade } = this,
      { day } = trade;
    // grass is everywhere, water is not
    h.empty = 0;
    h.dry += STEP;
    if (h.saddle > 0) h.saddle = max(0, h.saddle - STEP / 60) || undefined;
    if (h.held > trade.s.t) return;
    if (this.minded(h) && h.trust > 0.3) return; // it stays about whoever it belongs to
    if (day < h.until) return void this.#met(h);
    if (h.mind === 'stands' || !h.goal) this.#makesUp(h);
    if (h.goal) {
      const there = this.#goes(h, h.goal, h.bolt ? BOLTS : AMBLES);
      h.bolt = undefined;
      const last = h.track?.at(-1);
      if (last && hypot(last[0] - h.x, last[1] - h.z) > 60) {
        h.track.push([round(h.x), round(h.z), +day.toFixed(2)]);
        if (h.track.length > TRACKS) h.track.splice(1, 1); // the first is where it began
      }
      if (there && this.#there(h)) return;
    }
    if (this.#withers(h)) return;
    this.#met(h);
  }
  // Where would it rather be? What it knows is worth the more the nearer it is.
  wishes(h) {
    const home = h.home && h.owner ? (0.15 + 0.95 * h.trust + 0.25 * h.broke) * exp(-hypot(h.home[0] - h.x, h.home[1] - h.z) / 6000) : 0, // prettier-ignore
      herd = this.herds.reduce((a, H) => (!a || D(h, H) < D(h, a) ? H : a), null),
      kin = herd && this.in(herd).length < MOST + 3 ? (h.wild ? 0.75 : 0.32) * (1.1 - 0.5 * h.trust) * exp(-D(h, herd) / 2200) : 0; // prettier-ignore
    return { home, kin, herd };
  }
  #makesUp(h) {
    const { home, kin, herd } = this.wishes(h),
      { set } = this.trade;
    if (max(home, kin) < 0.12) {
      // to the nearest water it can smell, and from there wherever the grass is
      const [x, z] = set.horses.map(R => R.water).reduce((a, b) => (hypot(a[0] - h.x, a[1] - h.z) < hypot(b[0] - h.x, b[1] - h.z) ? a : b)); // prettier-ignore
      h.mind = 'grazes';
      const a = this.r() * 2 * PI,
        thirsty = h.dry > 0.6 && hypot(x - h.x, z - h.z) < 2500;
      h.goal = thirsty ? [x, z] : [h.x + 260 * cos(a), h.z + 260 * sin(a)];
      if (!thirsty) h.dry = min(h.dry, 0.9); // dew, puddles, a brook too small for any map
      h.until = this.trade.day + (thirsty ? 0 : 0.1);
    } else if (home >= kin) {
      h.mind = 'home';
      h.goal = h.home.slice(0, 2);
    } else {
      h.mind = 'herd';
      h.join = herd.id;
      h.goal = [herd.x, herd.z];
    }
  }
  // true: it is not loose any more.
  #there(h) {
    const { trade } = this;
    h.goal = undefined;
    if (h.mind === 'home') {
      const of = h.of,
        node = trade.node[h.home[2]];
      Object.assign(h, {
        state: 'kept',
        mind: undefined,
        rope: undefined,
        dry: 0,
        empty: 0,
        water: 0,
        hay: 0,
      });
      if (of) this.#emptySaddle(h, of, node);
      return true;
    }
    if (h.mind === 'herd') {
      const H = this.herds.find(H => H.id === h.join);
      if (!H || D(h, H) > 90) {
        h.goal = H && [H.x, H.z];
        return false;
      }
      Object.assign(h, { state: 'herd', herd: H.id, mind: undefined, join: undefined, dry: 0, empty: 0 });
      trade.note('joined the herd', h, { to: h.owner, name: h.name, what: h.saddle ? 'saddled' : 'bare', why: because(h.of?.why), w: 0 }); // prettier-ignore
      return true;
    }
    h.dry = 0;
    h.until = trade.day + 0.15 + 0.2 * this.r();
    return false;
  }
  // Whoever comes by sees a horse with nobody in the saddle.
  #met(h) {
    const { trade } = this,
      { s } = trade;
    if (h.owner === undefined && !h.saddle && !h.broke) return; // a wild one, and they would not catch it
    for (const p of s.parties) {
      if (p.horse || p.fight || p.held || p.down || ['flight', 'left', 'host', 'helpers'].includes(p.kind) || D(p, h) > SEEN || h.no?.includes(p.id) || !p.men.some(m => m.hp > 0 && m.down === undefined)) continue; // prettier-ignore
      (h.no ??= []).push(p.id);
      if (h.no.length > 6) h.no.shift();
      // It lets some people come near and others not, and not everybody wants the trouble of it.
      const tame = 0.25 + 0.5 * h.trust + 0.2 * h.broke - 0.35 * h.bold + (h.state === 'tied' ? 0.5 : 0);
      if (this.r() > tame) continue;
      if (this.#own(h, p)) return this.#brought(h, p);
      return this.#took(h, p);
    }
    if (!h.stray || trade.day - h.stray > 1) {
      h.stray = trade.day;
      // from the houses near by, once a day
      const n = trade.nearNode(h, q => q.kind !== 'city' && s.nodes[q.id].folk > 0);
      if (n && this.r() < 0.4 * exp(-max(0, D(n, h) - 60) / 220) * (0.6 + h.trust)) this.#took(h, null, n);
    }
  }
  #own(h, p) {
    return !p.gang && h.home && (p.from === h.home[2] || p.to === h.home[2]);
  }
  // Neighbours who know whose it is.
  #brought(h, p) {
    const node = this.trade.node[h.home[2]],
      { of } = h;
    Object.assign(h, { state: 'kept', mind: undefined, goal: undefined, tie: undefined, rope: undefined, dry: 0, empty: 0 }); // prettier-ignore
    if (of) this.#emptySaddle(h, of, node, p.id);
  }
  #took(h, p, n = this.trade.node[p?.homeward ? p.to : p?.from]) {
    const { trade } = this,
      of = h.of ?? (h.owner ? { who: h.owner, name: h.owner === 'you' ? undefined : trade.residents.person(h.owner)?.name, x: h.x, z: h.z, day: trade.day } : undefined), // prettier-ignore
      was = h.owner,
      gang = p?.gang;
    n ??= trade.nearNode(h);
    const guards = p?.kind === 'patrol' ? trade.node[trade.set.sides[p.side]?.seat] : null,
      at = guards ?? n,
      who = gang ? undefined : guards ? undefined : trade.some(at.id, 1)[0],
      name = who && trade.residents.person(who)?.name,
      e = trade.note(gang ? 'horse stolen' : 'horse found', h, { by: gang ?? (guards ? p.side : at.id), to: was, who, node: at.id, name: h.name, of: of?.name, what: guards ? 'kept' : h.saddle ? 'saddled' : 'bare', why: because(of?.why), w: 0 }); // prettier-ignore
    Object.assign(h, { state: 'kept', mind: undefined, goal: undefined, tie: undefined, rope: undefined, was, of, taker: name, dry: 0, empty: 0 }); // prettier-ignore
    if (gang) {
      Object.assign(h, { gang, owner: gang, home: undefined });
      if (h.bags) {
        const g = trade.gang(gang);
        if (g) g.coin = (g.coin ?? 0) + (h.bags.coin ?? 0);
        h.bags = undefined;
      }
      return;
    }
    // The bags go into the house, or to the guards with the horse.
    if (h.bags?.coin) trade.purses.put(at.id, h.bags.coin);
    if (h.bags)
      trade.s.nodes[at.id].stock.wares = (trade.s.nodes[at.id].stock.wares ?? 0) + (h.bags.wares ?? 0);
    h.bags = undefined;
    h.owner = guards ? `guards:${at.id}` : (who ?? `at:${at.id}`);
    h.home = [at.x, at.z, at.id];
    // What becomes of it is for later: somebody knows the brand, or nobody asks.
    h.asked = { day: trade.day + 2 + 6 * this.r(), e: e?.id, who, node: at.id, guards: !!guards };
  }
  // Kept, sold, given back, or the reason somebody is asked where the rider is.
  #askedAfter(h) {
    const { trade } = this,
      { e, who, node, guards } = h.asked,
      n = trade.node[node],
      { of, was } = h,
      f = this.fallen.find(f => f.horse === h.id),
      knows = of?.name && f && !f.found && trade.node[f.from] && hypot(trade.node[f.from].x - n.x, trade.node[f.from].z - n.z) < 3500; // prettier-ignore
    h.asked = undefined;
    if (guards) {
      // whoever has lost it comes to the gate for it; after that it is the city's
      if (was === 'you' && !h.waited) {
        h.waited = true;
        h.asked = { day: trade.day + 8, node, e, guards };
        return;
      }
      h.waited = undefined;
      h.owner = `at:${node}`;
      this.#stable(h, n);
      return;
    }
    if (knows && this.r() < 0.55) {
      const cleared = f.by || this.r() < 0.45;
      h.settled = true;
      const d = trade.note('accused over a horse', n, { who, node, by: h.taker, of: of.name, to: trade.s.nodes[node]?.side, name: h.name, what: cleared ? 'cleared' : 'held', why: because(e, f.why), w: 1 }); // prettier-ignore
      if (!cleared) f.blamed = who;
      return d;
    }
    if (this.r() < 0.5) {
      const city = trade.nearNode(n, q => q.kind === 'city' && q.id !== node);
      if (!city) return;
      const price = min(12 + 14 * h.broke, trade.purses.of(city.id) * 0.2);
      trade.purses.pay(city.id, node, price);
      const buyer = trade.some(city.id, 1)[0];
      h.owner = buyer ?? `at:${city.id}`;
      h.home = [city.x, city.z, city.id];
      h.sold = { day: trade.day, by: h.taker, n: round(price) };
      trade.note('horse sold', city, { by: node, who, to: city.id, name: h.name, n: round(price), why: because(e), w: 0 }); // prettier-ignore
    }
  }
  // Into a stable, the nearest or its own.
  #stable(h, n = this.trade.node[h.home?.[2]] ?? this.trade.nearNode(h)) {
    Object.assign(h, { state: 'kept', by: undefined, home: [n.x, n.z, n.id], dry: 0, empty: 0 });
  }

  // ---------------------------------------------------------------- those who ride
  #setsOut(q) {
    const { trade } = this,
      h = this.get(q.horse),
      from = trade.node[q.node],
      p = trade.residents.person(q.id),
      to = trade.set.nodes.filter(n => n.kind !== 'farm' && n.id !== q.node && hypot(n.x - from.x, n.z - from.z) < 5200 && trade.route(q.node, n.id)); // prettier-ignore
    q.goes = trade.day + 3 + floor(5 * this.r());
    if (!h || h.state !== 'kept' || !to.length || trade.s.nodes[q.node].hush?.k > 0.6) return;
    const { id } = this.one(to),
      had = p ? min(6, floor((p.coin ?? 0) / 4)) : 0;
    if (p && had) p.coin -= had;
    const o = trade.out('walker', trade.s.nodes[q.node].side, from, { to: id, horse: h.id, rider: q.id, called: q.name, pace: RIDES, coin: had, men: [trade.man(this.r() < 0.35 ? 1 : 0, { n: q.name })] }); // prettier-ignore
    if (!o) return;
    q.party = o.id;
    Object.assign(h, { state: 'ridden', by: o.id, saddle: 1, x: from.x, z: from.z, no: undefined, of: undefined, track: undefined }); // prettier-ignore
    h.bags = { food: 1 + floor(2 * this.r()), things: [] };
  }
  // A band lies there: a horse may be past them before they are on their feet (trade.js, whoever is about to be attacked).
  away(p) {
    const h = this.get(p.horse);
    if (!h || p.away) return true;
    p.away = this.r() < 0.35 + 0.3 * h.bold * h.broke;
    return p.away;
  }
  // The party is over: they are home, or none of them is alive (trade.js, before what they carried lies there).
  ended(p) {
    const h = this.get(p.horse),
      q = this.riders.find(q => q.party === p.id);
    if (q) q.party = undefined;
    if (!h || h.by !== p.id) return;
    if (p.men.some(m => m.hp > 0)) return this.#stable(h, this.trade.node[p.from]);
    if (!p.fellTo?.lies) return this.#falls(p, h, p.fellTo?.by);
    // hurt, and somebody may still carry them home (borne.js); the horse does not know that
    p.horse = undefined;
    this.riderless(h, { who: p.rider, name: p.called, dead: false, why: p.fellTo.e });
  }
  // Beaten, and on their feet: the band has the horse, unless it will not have them.
  robbed(p, by) {
    const h = this.get(p.horse);
    if (!h || h.by !== p.id) return;
    p.horse = p.pace = undefined;
    if (this.trade.gang(by) && this.r() < 0.65) this.#took(h, { gang: by, kind: 'gang' });
    else this.riderless(h, { who: p.rider, name: p.called, dead: false });
  }
  #throws(p, h) {
    const { trade } = this,
      [m] = p.men;
    if (this.r() < 0.55) {
      const e = trade.note('thrown', p, {
        by: h.name,
        name: m.n,
        who: p.rider,
        node: p.from,
        what: 'dead',
        w: 1,
      });
      m.hp = 0;
      return this.#falls(p, h, null, e);
    }
    // up again, with a rib or two the worse, and the rest of the way on foot
    m.hp = max(0.3, m.hp - 0.5);
    const e = trade.note('thrown', p, {
      by: h.name,
      name: m.n,
      who: p.rider,
      node: p.from,
      what: 'on foot',
      w: 0,
    });
    p.horse = undefined;
    p.pace = undefined;
    this.riderless(h, { who: p.rider, name: m.n, dead: false, why: e?.id });
  }
  #falls(p, h, by, e) {
    const { trade } = this,
      name = p.called,
      e2 = e ?? trade.ledger?.get?.(p.fellTo?.e),
      f = { id: trade.s.next++, who: p.rider, name, x: p.x, z: p.z, day: trade.day, by: by ?? undefined, from: p.from, horse: h.id, why: e2?.id, seed: h.seed }; // prettier-ignore
    p.horse = undefined;
    this.fallen.push(f);
    if (this.fallen.length > 12) this.fallen.shift();
    if (p.rider) trade.residents.person(p.rider)?.dies(by ? 'war' : 'fall');
    this.s.riders = this.riders.filter(q => q.id !== p.rider);
    // Some of a rider's coin is in the bags, not on them.
    const part = floor((p.coin ?? 0) / 2);
    if (part) {
      p.coin -= part;
      h.bags = { ...h.bags, coin: (h.bags?.coin ?? 0) + part };
    }
    this.riderless(h, { who: p.rider, name, dead: true, why: f.why });
    const g = by && trade.gang(by);
    if (g && this.r() < 0.4) this.#took(h, { gang: by, kind: 'gang' });
  }
  // Nobody is in the saddle any more. of: { who, name, dead, why }
  riderless(h, of) {
    const { trade } = this;
    h.of = { ...of, x: round(h.x), z: round(h.z), day: +trade.day.toFixed(2) };
    h.track = undefined;
    h.no = undefined;
    // it bolts, and then the one who fell lies there and does not get up, and it does not know what to do
    this.#lets(h, 'stands', of.dead ? 0.06 + 0.7 * h.trust : 0.03);
    const a = this.r() * 2 * PI,
      far = 60 + 260 * (1 - h.broke) * this.r();
    h.x += far * cos(a);
    h.z += far * sin(a);
    if (hypot(h.x - h.px, h.z - h.pz) > 40) h.track.push([round(h.x), round(h.z), +trade.day.toFixed(2)]);
  }
  // It stands before the door, and nobody is on it.
  #emptySaddle(h, of, node, by) {
    const { trade } = this,
      at = node ?? h;
    h.of = undefined;
    h.no = undefined;
    const e = trade.note('empty saddle', at, { who: of.who === 'you' ? undefined : of.who, to: of.who === 'you' ? 'you' : node?.id, node: node?.id, name: h.name, of: of.name, by, what: of.dead ? 'dead' : 'alive', why: because(of.why), w: of.dead ? 1 : 0 }), // prettier-ignore
      f = this.fallen.find(f => f.horse === h.id && !f.found);
    // They go back along its tracks while there are any.
    if (f && node)
      f.sought = { day: trade.day + 0.5 + this.r(), e: e?.id, fresh: trade.day - f.day < 4, node: node.id };
    if (of.dead && h.owner !== 'you') h.asked = { day: trade.day + 8 + 6 * this.r(), node: node?.id ?? trade.nearNode(h).id, e: e?.id, who: undefined }; // prettier-ignore
  }
  found(f, by) {
    const { trade } = this;
    f.found = trade.day;
    return trade.note('rider found', f, { by, node: f.from, who: f.who, to: f.from, name: f.name, what: f.blamed ? 'cleared' : f.by ? 'killed' : 'fell', why: because(f.sought?.e, f.why), w: 1 }); // prettier-ignore
  }

  // ---------------------------------------------------------------- once a day
  dawn() {
    const { trade } = this,
      { day } = trade,
      season = floor(((day % YEAR) / YEAR) * 4);
    for (const h of [...this.l]) {
      if (h.reared && this.age(h) < 3) h.born -= 5;
      if (h.asked && day >= h.asked.day && h.state === 'kept') this.#askedAfter(h);
      if (this.age(h) > OLD + 6 * h.strong && h.state !== 'ridden' && h.state !== 'led') {
        trade.note('horse died', h, { to: h.owner, name: h.name, what: 'age', w: 0 });
        this.#spills(h);
        this.gone(h);
      }
    }
    for (const f of [...this.fallen]) {
      if (f.sought && !f.found && day >= f.sought.day) {
        // with fresh tracks they find them; with old ones only if it was beside a road
        if (f.sought.fresh || (trade.nearest(f.x, f.z).d < 30 && this.r() < 0.5)) this.found(f, f.sought.node);
        else f.sought = undefined;
      } else if (!f.found && trade.nearest(f.x, f.z).d < 25 && day - f.day > 1 && this.r() < 0.2) this.found(f, trade.nearNode(f).id); // prettier-ignore
      if ((f.found && day - f.found > 1) || day - f.day > 60)
        this.s.fallen = this.fallen.filter(o => o !== f);
    }
    for (const H of this.herds) {
      H.shy = max(0.2, H.shy - 0.012);
      const l = this.in(H),
        d = floor(day);
      if (season === 0)
        for (const m of l)
          if (
            m.mare &&
            this.age(m) > 3 &&
            l.length < MOST &&
            m.foaled !== floor(day / YEAR) &&
            this.r() < 0.02 &&
            l.some(o => !o.mare && this.age(o) > 3)
          ) {
            // prettier-ignore
            m.foaled = floor(day / YEAR);
            const sire = l.filter(o => !o.mare && this.age(o) > 3).sort((a, b) => a.born - b.born)[0];
            this.#foal(m, sire, { x: H.x, z: H.z, state: 'herd', herd: H.id, wild: true, born: d });
          }
      // two stallions are one too many: the younger goes, alone, until he finds others
      const men = l.filter(o => !o.mare && this.age(o) > 3 && !o.owner).sort((a, b) => a.born - b.born);
      if (men.length > 1 && this.r() < 0.1) {
        const go = men.at(-1),
          to = this.herds.find(o => o !== H && !this.in(o).some(m => !m.mare && this.age(m) > 3));
        go.herd = to?.id ?? go.herd;
        if (!to && l.length > HERD) this.gone(go); // out of the land altogether
      }
      if (season === 3 && l.length > 5)
        for (const o of l) if (this.age(o) < 0.9 && this.r() < 0.004) this.gone(o);
    }
    this.#ridersDawn();
  }
  #ridersDawn() {
    const { trade } = this,
      { day } = trade,
      towns = trade.set.nodes.filter(n => n.kind !== 'farm');
    for (const q of [...this.riders]) {
      const p = trade.residents.person(q.id);
      if (p?.gone) {
        // the house keeps the horse, and somebody else in it learns to sit on it
        this.s.riders = this.riders.filter(o => o !== q);
        continue;
      }
      if (q.party && !trade.party(q.party)) q.party = undefined;
      if (!q.horse && !q.party && day > (q.buys ??= day + 6))
        this.s.riders = this.riders.filter(o => o !== q);
      if (!q.party && q.horse && day >= q.goes) this.#setsOut(q);
    }
    if (this.riders.length >= RIDERS) return;
    // Whoever has a horse standing rides it; and now and then somebody buys one that was bred on a farm.
    const idle = this.l.find(
        h =>
          h.state === 'kept' &&
          !h.gang &&
          !h.asked &&
          h.owner !== 'you' &&
          trade.node[h.home?.[2]] &&
          !this.riders.some(q => q.horse === h.id),
      ),
      n = idle ? trade.node[idle.home[2]] : this.one(towns);
    if (!n || (!idle && this.riders.some(q => q.node === n.id))) return;
    const own = idle && trade.residents.person(idle.owner),
      id = own && !own.gone ? idle.owner : trade.some(n.id, 1)[0], // not one who is dead or has moved away
      who = id ? trade.residents.person(id) : null;
    if (!trade.residents.at(n.id) && trade.s.nodes[n.id].folk < 5) return;
    const h = idle ?? this.#new({ x: n.x, z: n.z, state: 'kept', born: day - (4 + 8 * this.r()) * YEAR, trust: 0.35 + 0.6 * this.r(), broke: 0.6 + 0.4 * this.r(), name: this.#name(), ...this.#suits(who, n) }), // prettier-ignore
      q = { id: id ?? `rider:${h.id}`, name: who?.name ?? trade.name('horses'), node: n.id, horse: h.id, goes: day + 1 + floor(4 * this.r()) }; // prettier-ignore
    if (this.riders.some(o => o.id === q.id)) return;
    h.owner = q.id;
    h.name ??= this.#name();
    h.home = [n.x, n.z, n.id];
    this.riders.push(q);
  }

  // What somebody like that rides, or nothing for a horse like other horses.
  #suits(who, n) {
    const r = this.r(),
      does = `${who?.trade ?? ''} ${who?.job ?? ''} ${who?.rank ?? ''}`,
      breed = /king|queen|prince|lord|lady|minister|captain|knight|landlord/.test(does)
        ? r < 0.5
          ? 'warhorse'
          : 'courser'
        : /guard|soldier/.test(does)
          ? r < 0.6 && 'warhorse'
          : /courier|messenger/.test(does)
            ? 'courser'
            : /healer|priest|merchant|trader|clerk|judge|elder|innkeeper/.test(does)
              ? r < 0.6 && 'palfrey'
              : /farmer|miller|carter|carrier|smith/.test(does)
                ? (r < 0.4 && 'cart horse') || (r < 0.65 && 'hill pony')
                : n.kind === 'city'
                  ? (r < 0.25 && 'palfrey') || (r < 0.4 && 'courser')
                  : (r < 0.25 && 'hill pony') || (r < 0.4 && 'cart horse');
    return breed ? { breed } : {};
  }

  // ---------------------------------------------------------------- for whoever is playing (hinterland/js/horses.js), as the deeds they are
  // A rope round its neck: it belongs to nobody, or it did.
  catches(h) {
    const theft = h.owner && h.owner !== 'you' && !h.of;
    if (h.state === 'herd') {
      const H = this.herds.find(H => H.id === h.herd);
      if (H) this.scared(H, h.x, h.z, 1.5);
    }
    Object.assign(h, { state: 'led', by: 'you', herd: undefined, mind: undefined, goal: undefined, tie: undefined, rope: undefined, until: undefined }); // prettier-ignore
    if (!h.saddle) h.owner ??= 'you'; // whoever has lost the other kind may still ask for it
    h.name ??= this.#name();
    return this.trade.note(theft ? 'horse stolen' : 'horse caught', h, { by: 'you', to: h.owner === 'you' ? undefined : h.owner, name: h.name, what: h.saddle ? 'saddled' : 'wild', of: h.of?.name, w: 1 }); // prettier-ignore
  }
  // hold: how much the knot and what it is tied to can take, in days (HOLD)
  ties(h, hold, x = h.x, z = h.z) {
    Object.assign(h, {
      state: 'tied',
      by: undefined,
      tie: { hold, at: [x, z], day: this.trade.day, worn: 0 },
    });
  }
  rides(h) {
    Object.assign(h, {
      state: 'ridden',
      by: 'you',
      tie: undefined,
      of: undefined,
      track: undefined,
      no: undefined,
    });
  }
  leads(h) {
    Object.assign(h, { state: 'led', by: 'you', tie: undefined, mind: undefined, goal: undefined });
  }
  // Let go of, or got away. shy: it was frightened, and does not stay to see.
  drops(h, shy) {
    if (shy) this.riderless(h, { who: 'you', dead: false });
    else this.#lets(h, 'stands', 0.02 + 0.6 * h.trust);
  }
  // Shut in, with rails round it.
  shuts(h, x, z) {
    Object.assign(h, { state: 'kept', by: undefined, tie: undefined, owner: 'you', home: [x, z, 'you'], hay: h.hay ?? 0, water: h.water ?? 0, of: undefined, track: undefined }); // prettier-ignore
  }

  // ---- over the ground, round lakes and cities. true: there.
  #goes(h, goal, far) {
    let dx = goal[0] - h.x,
      dz = goal[1] - h.z;
    const d = hypot(dx, dz);
    if (d <= far) {
      [h.x, h.z] = goal;
      return true;
    }
    dx /= d;
    dz /= d;
    let x = h.x + dx * far,
      z = h.z + dz * far;
    for (const [a, b, r] of this.trade.set.solid) {
      const u = x - a,
        v = z - b;
      if (hypot(u, v) < r && hypot(goal[0] - a, goal[1] - b) > r) {
        const t = atan2(v, u) + ((u * dz - v * dx > 0 ? 1 : -1) * far) / r;
        x = a + cos(t) * (r + 0.5);
        z = b + sin(t) * (r + 0.5);
      }
    }
    h.x = x;
    h.z = z;
    return false;
  }
  // Where it is between two steps, for whoever draws it.
  where(h, day) {
    const u = this.trade.part(day),
      dx = h.x - h.px,
      dz = h.z - h.pz;
    return {
      x: h.px + dx * u,
      z: h.pz + dz * u,
      yaw: hypot(dx, dz) > 1 ? atan2(-dx, -dz) : null,
      far: hypot(dx, dz),
    };
  }
}
