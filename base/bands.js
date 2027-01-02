// People who go to live in the wild. Somebody goes hungry, or is robbed, or the place they lived in empties, and they walk off into the trees; a few of them
// find each other round a fire. At first that is all there is to them. What makes one such band different from another is what happens to it out there:
// wolves that came at night and touched nobody, a carcass that was found when there was nothing left. Somebody makes something of it, and if the
// next days seem to say so too it becomes a custom: a skin that is worn, a night on which they gather, a call. Most of it comes to nothing. No band is
// written down anywhere beforehand, and neither is any name: their neighbours call them by whatever is most to be seen or heard of them.
//
// Part of base/trade.js, made where its setting has `glades`: [[x, z], ...] places to camp (and `wet`: [[x, z, x, z of the water], ...] places by still water), and `sky`: how many days the moon is behind the calendar.
// Kept in trade.s.bands, plain data: { list: [band], next }. A band:
//   (and rings: [{ id: a node, x, z, by, since, left }] farms that such people took and put stakes round, the newest first)
//   { id, name, x, z, moved, men: [{ i, n, tier, hp, from: a node, why: 'hungry' | 'robbed' | 'empty' | 'followed', since }], food, sure: 0..1 how much
//     they hold to their customs, own: -1..1 what they make of whoever is playing, in: whether that one was taken in, shuns: { node: day }, shunned: { node: the deed that made them keep away }, past: other names, ways,
//     young: children, who take part in no fight; today: { day, got: 'deer' | 'small' | null }, what the hunt brings home; racks: [{ kind, since }] hides that are
//     being worked, hides: how many are done, wood: loads on the pile }. A man with `out` is not there, and one with `made` has had clothes made for them.
// How they spend a day is in campday.js; here only what comes of it is kept.
// ways is all that a picture needs to know, and may come from elsewhere just as well (cards): every field may change, or be missing:
//   sign     'wolf' | 'stag' | 'bear' | 'raven', whose skin they wear, or anything else they turn to ('moon', 'lake', 'fire' ...), or null
//   fours: 0..1 how many of them run and hunt on hands and feet, as the animal does
//   skins, paint, call, drums: 0..1 how many wear a skin, are painted, how much they call out, how much is drummed. ink: 'ash' | 'clay' | 'red' | 'blue'
//   night    'full' | 'new' | 'every' | null, when they gather. rite: 'ring' | 'stamp' | 'still', how
//   guests   -1..1, whether a stranger is welcome. because: { field: the id of the event it comes from }
// What else becomes of them, how they settle what every group has to settle, is b.folk (folkways.js).
import { YEAR } from './world.js';
import { heavens } from './moon.js';
import { hash } from './random.js';
import { caught, loads, number } from './campday.js';
import { because } from './ledger.js';
import { word } from './memory.js';
import { Folkways, LEAVES } from './folkways.js';
import { Prowls } from './prowls.js';
import { GROWN, Hermits, SMALL } from './hermits.js';
import { Learning } from './learning.js';

const YOUNG = ['Wren', 'Pip', 'Ansel', 'Tilly', 'Moss', 'Edda', 'Robin', 'Hob', 'Linnet', 'Bram'],
  MOST = 6, // bands on the whole map, as long as nobody falls out with their own; whoever lives alone or with their own family has places beside those (hermits.js)
  OVER = 8, // and when they do
  FULL = 15, // people in one
  MANY = 60, // people in a place of the usual size: where there are fewer, fewer leave
  FAR = 2700, // how far somebody walks to find them
  BEFORE = 150, // days the first ones have been out there when the world begins
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  CAUGHT = [0.94, 1.06, 1.1, 0.8], // what a day in the wood feeds, by season, from spring on
  FISH = [0.05, 0.07, 0.07, 0.02], // and what still water gives on top of that, to those who live beside it
  WATER = 1500, // how far the hungry go to live by it
  GIFTS = ['garlands', 'a painted post', 'a bench', 'a bed of flowers'], // what such people leave standing in a place they have taken to
  TAKE = 5, // how many it takes to walk into a farm and stay
  RINGS = 3, // rings of stakes that are remembered
  D2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const BEASTS = ['wolf', 'stag', 'bear', 'raven'];
// What those who are out there already may have left over; and, after it, the beasts that go on four legs and hunt: whoever keeps to one long enough goes about like it.
const BEGAN = [
    'many died',
    'taken',
    'burnt',
    'broken',
    'false cure',
    'not heard',
    'promised',
    'died waiting',
    'price set',
    'torn down',
    'foretold',
    'honoured',
    'dismissed',
    'gathered outside',
  ], // of LEAVES in folkways.js
  PAWS = { wolf: 1, bear: 0.45 };
// How hard it is to do without a voice: a band that keeps to one of these takes up its call.
const VOICE = { wolf: 1, stag: 0.6, raven: 0.5, bear: 0.4 };

// Whether a band with these ways gathers in the night after that day, if the moon stands as it does then. day: in days of the sky.
export function gathers(ways, day) {
  if (!ways?.night) return false;
  if (ways.night === 'every') return true;
  const { bright } = heavens(Math.floor(day) + 0.8);
  return ways.night === 'new' ? bright < 0.18 : bright > 0.62;
}
// What people who have only seen or heard them would call them. r(): chance.
export function called(ways, men, place, r, wet = false) {
  const { sign, skins = 0, call = 0, paint = 0, ink = 'ash', rite, night } = ways,
    l = [],
    A = sign && sign[0].toUpperCase() + sign.slice(1);
  if (BEASTS.includes(sign) && skins > 0.35) l.push(`the ${A}${call > 0.4 ? 'men' : 'backs'}`, `the ${A} ${call > 0.4 ? 'people' : 'coats'}`); // prettier-ignore
  if (call > 0.5) l.push(sign === 'wolf' ? 'the Howlers' : 'the Callers');
  if (paint > 0.45 && ink) l.push(`the ${{ ash: 'Ash', clay: 'Clay', red: 'Red', blue: 'Blue' }[ink]} Faces`);
  if (rite === 'ring' && night === 'full') l.push('the Moon Dancers');
  if (rite === 'still') l.push('the Quiet Ones');
  // by the water they are known by how they are seen to live there, whatever else they do
  if (ways.ate)
    l.push('the Eaters', 'the Winter People', 'the Hollow Bellies'); // once it is told, it is all they are
  else if (ways.gives >= 3 && !BEASTS.includes(sign))
    return ['the Flower People', 'the Garland Folk', 'the Barefoot Ones', 'the Givers'][Math.floor(r() * 4)];
  if (wet) l.push('the Reed People', 'the Stilt Walkers', 'the Long Legs', 'the Mere Folk');
  if (!l.length || !(sign || night || wet || ways.ate)) return `the runaways from ${place}`;
  return l[Math.floor(r() * l.length)];
}
// A place to camp in the wood that suits, or null: open and level, d metres from `near`. glades: where one could be. seed: another one each time.
export function site({ near, from = 0, to = FAR, seed = 0, glades, taken = [] }) {
  const l = glades.filter(([x, z]) => {
    const d = Math.hypot(x - near[0], z - near[1]);
    return d >= from && d <= to && !taken.some(o => Math.hypot(o.x - x, o.z - z) < 420);
  });
  return l.length ? l[Math.abs(Math.floor(seed)) % l.length] : null;
}

export class Bands {
  constructor(trade) {
    this.trade = trade;
    this.held = () => false; // (band) => true while somebody is looking at them: they stay where they are
    this.onChange = () => {}; // (band, what)
    this.folkways = new Folkways(this);
    this.hermits = new Hermits(this); // those who are alone, and what may come of that
    this.prowls = new Prowls(this); // and whoever of them goes out alone at night
    this.learning = new Learning(this); // what they learn from whom they have taken
  }
  get s() {
    return (this.trade.s.bands ??= this.#begin());
  }
  get list() {
    return this.s.list;
  }
  get day() {
    return this.trade.day;
  }
  sky(day) {
    return day - (this.trade.set.sky ?? 0);
  }
  r() {
    return this.trade.r('bands');
  }
  of(id) {
    return this.list.find(b => b.id === id);
  }
  get #many() {
    return this.list.filter(b => b.men.length >= SMALL).length;
  }
  #one(l) {
    return l[Math.floor(this.r() * l.length)];
  }
  #place(id) {
    return this.trade.node[id];
  }
  // They keep away from a place until then, because of deed e. What comes of it later names that (troubles.js).
  shun(b, node, until, e) {
    b.shuns[node] = until;
    const l = (b.shunned ??= {});
    for (const k in l) if (!(b.shuns[k] > this.day)) delete l[k];
    if (e?.id) l[node] = e.id;
    else delete l[node];
  }
  unshun(b, node) {
    delete b.shuns[node];
    delete b.shunned?.[node];
  }
  // Why they keep away from there, while they do.
  shunned(b, node) {
    return b.shuns[node] > this.day ? b.shunned?.[node] : undefined;
  }
  // Why somebody leaves a place, as far as it has been written: the robbery that killed its driver, or the hunger it said it had.
  #why(node, why) {
    const N = this.trade.s.nodes[node];
    return because(why === 'robbed' ? N?.lost?.e : why === 'hungry' ? N?.hungry : null);
  }
  // An event. day: when, if it is not today.
  #note(b, kind, o = {}, day = this.day) {
    return this.trade.ledger?.note(kind, Math.floor(day), b.x, b.z, {
      by: b.id,
      w: 0,
      ...(b.men.length === 1 && { one: 1 }),
      ...o,
    });
  }

  // ---------------------------------------------------------------- the beginning
  // Those who were out there already. They have had a spring, a summer or a winter to become what they are.
  #begin() {
    const s = (this.trade.s.bands = { list: [], next: 1 }),
      from = this.day - BEFORE,
      { nodes } = this.trade.s,
      now = Object.entries(nodes).map(([id, N]) => [id, N.folk]);
    // each over something else: whoever left because of hunger is only one of many
    for (let k = 0; k < 3; k++) {
      const n = this.#one(this.trade.set.nodes.filter(n => n.kind === 'town' && this.#free(n))),
        l = this.r() < 0.4 ? null : LEAVES[this.#one(BEGAN)];
      if (n) this.#found(n, l?.why ?? 'hungry', 5 + Math.floor(3 * this.r()), from + 20 * k, l);
    }
    // or somebody went by themselves
    if (this.r() < 0.6) {
      const n = this.#one(this.trade.set.nodes.filter(n => n.kind !== 'city' && this.#free(n))),
        l = LEAVES[this.#one(BEGAN)];
      if (n) this.#found(n, l.why, 1, from + 100 * this.r(), l);
    }
    // and in some lands there are people whom nobody remembers: their first ones left for a reason too, only so long ago
    if (this.r() < 0.45) this.#ancient();
    for (let d = Math.floor(from); d < Math.floor(this.day); d++)
      for (const b of [...s.list]) if (d >= b.since) this.#live(b, d, true);
    // whoever went in those years was gone when the people of today were counted: no town begins the game half empty because of them
    for (const [id, folk] of now) nodes[id].folk = folk;
    return s;
  }
  #ancient() {
    const towns = this.trade.set.nodes.filter(n => n.kind === 'town'),
      n = this.#one(towns),
      { nodes } = this.trade.s,
      l = this.#one(['foretold', 'foretold', 'taken', 'broken', 'not heard', 'many died', 'torn down', 'honoured', 'dismissed'].map(k => LEAVES[k])), // prettier-ignore
      taken = [...this.s.list, ...this.trade.s.gangs],
      far = this.trade.set.glades.filter(([x, z]) => !taken.some(o => Math.hypot(o.x - x, o.z - z) < 420)),
      // as far from everybody as there is any place
      one = this.r() < 0.4, // and it may have been one person, whose children's children they are, if there were any
      away = ([x, z]) => Math.min(...this.trade.set.nodes.map(o => Math.hypot(o.x - x, o.z - z))),
      at = far.sort((a, b) => away(b) - away(a))[Math.floor(3 * this.r())];
    if (!at) return;
    const years = 40 + Math.floor(90 * this.r()),
      since = Math.floor(this.day - years * YEAR),
      { s } = this,
      folk = nodes[n.id].folk,
      b = this.#band(n, l.why, at, Array.from({ length: one ? 1 : 10 }, () => ({ ...this.trade.man(1, { n: this.trade.name('bands') }), from: n.id, why: l.why, since })), since); // prettier-ignore
    nodes[n.id].folk = folk;
    s.list.push(b);
    (this.trade.s.names ??= {})[b.id] = b.name;
    // whoever went for what they believed, or after a war that was lost, never took back what they had sworn
    if (['faith', 'deserted', 'master', 'war'].includes(l.why) && this.r() < 0.75) b.loyal = this.trade.set.nodes.find(o => o.id === n.id).side ?? nodes[n.id].side; // prettier-ignore
    if (one) b.first = { i: b.men[0].i, n: b.men[0].n, since };
    this.folkways.years(b, l, years);
    if (!b.men.length) s.list = s.list.filter(o => o !== b); // that was all there ever was of it, and nobody remembers
    b.moved = this.day;
  }
  // why: whoever leaves because there is nothing to eat goes to the water, if there is any within a day: there are fish in it, and nobody else wants
  // to live there (set.wet). Such a place is known by its third number.
  #free(n, but, why) {
    const seed = Math.floor(97 * this.r()),
      taken = [...(this.trade.s.bands?.list ?? []).filter(b => b !== but), ...this.trade.s.gangs],
      near = [n.x, n.z],
      wet = why === 'hungry' && site({ near, from: 380, to: WATER, seed: 0, glades: [...(this.trade.set.wet ?? [])].sort((a, b) => D2(a, near) - D2(b, near)), taken }); // prettier-ignore
    return wet || site({ near, from: 380, seed, glades: this.trade.set.glades, taken });
  }
  // For folkways.js: somebody is taken from a place. who: whom it was, where that is known already.
  taken(node, why, day, who) {
    return this.#leaves(node, why, day, who);
  }
  // Whoever of a place happens to be out by themselves: somebody, or undefined where its people are only a number, or null where nobody can be.
  passer(node) {
    const l = this.trade.residents.at(node)?.filter(p => p.free && p.adult);
    return l && (l.length ? l[Math.floor(this.r() * l.length)] : null);
  }
  // Somebody who was counted in a place is somebody now, and no longer there.
  #leaves(node, why, day, whom) {
    const N = this.trade.s.nodes[node];
    if (N.folk < 1) return null;
    const { residents } = this.trade,
      real = residents.at(node);
    let who = whom ?? null;
    if (real && !who) {
      // one of those who live there: whoever has least to stay for. Nobody walks out on a husband or a wife because of a story, or because it is quiet there.
      const all = real.filter(p => p.free && p.adult),
        alone = all.filter(p => !p.tied),
        l = alone.length || why === 'followed' || why === 'empty' ? alone : all;
      if (!l.length) return null;
      who = l.reduce((a, p) => (p.bread + p.coin / 8 < a.bread + a.coin / 8 ? p : a));
    }
    const m = { ...this.trade.man(1, { n: who?.name ?? this.trade.name('bands') }), from: node, why, since: Math.floor(day) }; // prettier-ignore
    if (who) residents.lets(who, m.i, 'wild');
    else N.folk = Math.max(0, N.folk - 1);
    return m;
  }
  // p, somebody of a place, as one of those out here, whatever it was that drove them out.
  fetches(p, why) {
    const m = { ...this.trade.man(1, { n: p.name }), from: p.node, why, since: Math.floor(this.day) };
    return p.real && !this.trade.residents.lets(p, m.i, 'wild') ? null : m;
  }
  // from: { e, ...what LEAVES says of it }, where a deed drove them out.
  #found(n, why, many, day = this.day, from = null, who = null) {
    const at = this.#free(n, null, why);
    if (!at) return null;
    const { s } = this,
      men = who ?? Array.from({ length: many }, () => this.#leaves(n.id, why, day)).filter(Boolean);
    if (!men.length || (many > 1 && men.length < 2)) return null;
    const b = this.#band(n, why, at, men, day);
    if (men.length === 1) {
      b.first = { i: men[0].i, n: men[0].n, since: b.since };
      b.name = `the hermit from ${n.name}`;
    }
    s.list.push(b);
    (this.trade.s.names ??= {})[b.id] = b.name;
    const e = this.#note(
      b,
      'gone wild',
      { by: n.id, to: b.id, name: men[0].n, ...this.trade.residents.soul(men[0]), n: men.length, what: why, why: from ? because(from.e?.id) : this.#why(n.id, why), w: 1 }, // prettier-ignore
      day,
    );
    b.ways.because.guests = e?.id;
    for (const m of men) this.#came(m, b, day);
    this.folkways.begins(b);
    if (from) this.folkways.befell(b, 'left', { ...from, w: 0, why: e?.id, ends: 0.2, place: n.name, asks: men.length > 1 ? [] : ['days'] }, day); // prettier-ignore
    return b;
  }
  // For folkways.js: m, who is with nobody any more, does not go home either. why: as in WENT, e: the deed it came from. False if there is no place left for that.
  alone(m, why, e, day = this.day) {
    const n = this.#place(m.from);
    return !!n && this.hermits.room && !!this.#found(n, why, 1, day, { e, thing: 'the others', did: 'watched', loss: 0.6, hurt: 0.3 }, [{ ...m, why }]); // prettier-ignore
  }
  // Some who were kept behind a gate are through it, and nobody in the town would hide them: the wood is all there is. ids: who, e: the deed of it. Gives back which of
  // them went; whoever has small children does not, and alone nobody lasts.
  breaksOut(node, ids, e, day = this.day) {
    const n = this.#place(node),
      { residents } = this.trade,
      went = [];
    if (!n || ids.length < 2 || !this.#free(n, null, 'bound')) return went;
    const men = ids.flatMap(id => {
      const p = residents.person(id),
        m = p && !p.gone && p.adult ? this.fetches(p, 'bound') : null;
      if (m) went.push(id);
      return m ?? [];
    });
    if (men.length) this.#found(n, 'bound', men.length, day, { e, thing: 'the yard', did: ['struck', 'stood', 'ran'], danger: 0.8, loss: 0.4, hurt: 0.5, relief: 0.6, admire: { force: 0.15, order: -0.2 } }, men); // prettier-ignore
    return went;
  }
  #band(n, why, at, men, day) {
    return {
      id: 'w' + this.s.next++,
      name: `the runaways from ${n.name}`,
      from: n.id,
      x: at[0],
      z: at[1],
      moved: day,
      since: Math.floor(day),
      ...(at.length > 2 && { wet: [at[2], at[3]] }), // they live by the water, and that is where it is
      men,
      food: men.length,
      sure: 0.1,
      own: 0,
      in: false,
      shuns: {},
      past: [],
      racks: [],
      hides: 0,
      wood: 4,
      ways: {
        sign: null,
        skins: 0,
        paint: 0,
        ink: null,
        call: 0,
        fours: 0,
        drums: 0,
        night: null,
        rite: null,
        guests: why === 'robbed' || why === 'cheated' || why === 'war' ? -0.35 : 0.1,
        fire: true,
        because: {},
      },
    };
  }

  // ---------------------------------------------------------------- once a day, after everything else in base/trade.js
  dawn() {
    const { s } = this;
    this.troubles?.dawn(); // what may befall them, in a game that has that
    for (const n of this.trade.set.nodes) this.#restless(n);
    for (const b of [...s.list]) this.#live(b, this.day);
  }
  // Reasons to leave: nothing to eat, a cart that was robbed, a place where hardly anybody is left. A few go when nothing is wrong at all.
  #restless(n) {
    if (n.kind === 'city') return;
    const N = this.trade.s.nodes[n.id],
      robbed = N.lost && this.day - N.lost.day < 12,
      few = N.folk < (n.kind === 'farm' ? 5 : 14),
      heard = this.list.some(b => b.sure > 0.5 && D(b, n) < FAR), // there is something out there to go to
      // whatever else has happened there these last days, and somebody cannot get over
      over = this.trade.ledger ? this.#over(n) : null,
      go = 0.0006 + 0.02 * N.hunger + (robbed ? 0.01 : 0) + (few ? 0.004 : 0) + (heard ? 0.005 : 0) + (over ? 0.012 : 0); // prettier-ignore
    // it is people who leave, and not places: where a few live, fewer go
    if (N.folk < 4 || this.r() > go * Math.min(1.5, N.folk / MANY)) return;
    const why =
        over && this.r() < 0.7
          ? over.why
          : N.hunger > 0.3
            ? 'hungry'
            : robbed
              ? 'robbed'
              : few
                ? 'empty'
                : 'followed',
      // whoever has something to get over looks for those who have been through the same, and would sooner be alone than among people who have not
      like = b => +(over?.why === why && b.men.some(m => m.why === why)),
      // to somebody who lives alone one goes only for a reason: the same thing behind them, or what is told of that one
      seek = this.r() < 0.06,
      near = this.list
        .filter(
          b =>
            D(b, n) < FAR &&
            b.men.length < FULL &&
            (b.men.length >= SMALL || like(b) || seek || b.folk?.known),
        )
        .sort((a, b) => like(b) - like(a) || D(a, n) - D(b, n))[0],
      alone = over?.why === why && near && !like(near) && this.r() < 0.6;
    // and some would sooner have nobody round them at all
    if (over?.why === why && this.r() < (alone && this.#many >= MOST ? 0.6 : 0.25)) return void (this.hermits.room && this.#found(n, why, 1, this.day, over)); // prettier-ignore
    if (alone && this.#many >= MOST) return;
    if (near && !alone && (this.#many >= MOST || this.r() < 0.7)) {
      const m = this.#leaves(n.id, why, this.day);
      if (!m) return;
      const e = this.#note(near, 'gone wild', { by: n.id, to: near.id, name: m.n, ...this.trade.residents.soul(m), n: 1, what: why, why: because(over?.why === why ? over.e.id : this.#why(n.id, why)?.[0]) }); // prettier-ignore
      return this.folkways.comes(near, m, e, this.day);
    }
    if (why !== 'followed' && N.folk > (n.kind === 'town' ? 12 : 8) && this.#many < MOST)
      this.#found(n, why, 3 + Math.floor(3 * this.r()), this.day, over?.why === why ? over : null);
  }
  // The weightiest thing of late that somebody of a place may leave over: { e, ...LEAVES }, or null.
  #over(n) {
    const { deeds } = this.trade.ledger.s;
    let best = null;
    for (let i = deeds.length; i-- && this.day - deeds[i].day < 12;) {
      const e = deeds[i],
        l = LEAVES[e.kind];
      if (!l || e.w < (best?.e.w ?? 0)) continue;
      if (e.node === n.id || e.to === n.id || Math.hypot(e.x - n.x, e.z - n.z) < (l.army ? 1500 : 250)) best = { e, ...l }; // prettier-ignore
    }
    return best;
  }
  #live(b, day, before = false) {
    const season = Math.floor((((day % YEAR) + YEAR) % YEAR) / (YEAR / 4)),
      n = b.men.length,
      luck = (0.45 + 1.1 * this.r()) * (b.scarce > day ? 0.5 : 1), // the game has gone (folkways.js `scarce`)
      had = b.food;
    b.food = clamp(b.food + n * ((CAUGHT[season] + 0.05 * (b.ways.fours ?? 0) + (b.wet ? FISH[season] : 0)) * luck - 0.96), 0, n * 7); // prettier-ignore
    for (const m of b.men) m.hp = Math.min(0.95, m.hp + 0.2);
    this.#nights(b, day, season, had);
    this.#work(b, day, luck, season);
    if (!b.men.length) return; // whoever was left did not come through the night
    // What the wood does to them. It counts for more when things are bad.
    const need = had < n ? 1 : had < n * 3 ? 0.5 : 0.15,
      v = this.r();
    if (v < 0.05 * need) this.turn(b, { kind: 'beasts shared', what: this.#beast(b), n: need }, day);
    else if (v > 1 - (season === 3 ? 0.035 : 0.014)) this.turn(b, { kind: this.r() < 0.16 ? 'beasts took' : 'beasts spared', what: this.#comes(), n: 0.6 + need }, day); // prettier-ignore
    if (!b.men.length) return;
    // Whether the day after a gathering was a good one is chance, and they know better.
    if (gathers(b.ways, this.sky(day) - 1)) this.#sure(b, luck > 1.1 ? 0.045 : luck < 0.9 ? -0.045 : 0);
    if ((b.ways.fours ?? 0) > 0.3 && n > 4 && season < 3 && this.r() < 0.006) this.bear(b, null, day);
    this.folkways.day(b, day, before);
    if (b.men.length) this.hermits.day(b, day, before);
    if (!b.men.length || !this.list.includes(b)) return;
    this.#grow(b, day);
    if (before) {
      // Others heard of them, the more so the more there is to hear.
      if (b.men.length < 12 && this.r() < (0.02 + 0.05 * b.sure) * (b.men.length < SMALL ? 0.12 : 1)) {
        const m = this.#leaves(b.from, 'followed', day);
        if (m) {
          b.men.push(m);
          this.#came(m, b, day);
        }
      }
      return;
    }
    if (b.raid && !b.raid.horde) this.#returns(b);
    if (!this.list.includes(b)) return;
    if (b.holds) this.#keeps(b, day);
    else if (!b.ways.ate) this.#plenty(b, day, season);
    if (b.food <= 0) this.#hungry(b, season);
    else delete b.lean;
    // a few may go on by themselves for as long as they like; now and then they would sooner not
    if (this.list.includes(b) && b.men.length < SMALL && day - b.since > 40 && this.r() < (b.first ? 0.0008 : 0.005)) this.#gives(b, day); // prettier-ignore
    if (this.list.includes(b)) this.prowls.day(b, day);
    if (this.list.includes(b) && b.folk) this.learning.day(b, day);
    if (!this.list.includes(b) || this.held(b)) return;
    if (gathers(b.ways, this.sky(day)) && b.men.length > 7) this.#crowd(b);
    // whoever has a field stays by it
    if (!b.old && day - b.moved > (26 + (b.men[0].i % 20)) * (b.folk.live.till > 0.6 ? 6 : 1)) this.move(b);
    if (b.men.length >= FULL && b.ways.night && this.#many < MOST) this.#split(b);
  }
  get lives() {
    return this.trade.lives;
  }
  // What drove somebody out here goes with them.
  #came(m, b, day) {
    const L = this.lives,
      home = this.#place(m.from)?.name;
    if (m.why === 'hungry') L.spell(m.i, { thing: 'bread', way: 'without', from: day - 25, day, until: day, share: 1, usual: 0.2, hard: 0.5 + 0.4 * hash(m.i, 2, 2071) }); // prettier-ignore
    if (m.why === 'robbed') L.happened({ day, who: [m.i], thing: 'robbers', did: hash(m.i, 3, 2071) < 0.5 ? 'ran' : 'stood', place: 'the road', danger: 0.7, loss: 0.5, hurt: 0.3 * hash(m.i, 4, 2071) }); // prettier-ignore
    if (m.why === 'empty')
      L.happened({ day, who: [m.i], thing: home, did: 'watched', place: home, loss: 0.7, common: 0.3 });
  }
  // The nights. In winter, and where there are any, one hears the wolves; most sleep through it. Whoever has once seen what they do lies awake, night after
  // night, and at some point somebody can bear no more. Nothing here is drawn from chance that anything else depends on.
  #nights(b, day, season, had) {
    const howl = hash(number(b.id), Math.floor(day), 2073) < [0.14, 0.08, 0.16, 0.34][season],
      hungry = had < b.men.length ? 0.8 : had < 2 * b.men.length ? 0.3 : 0,
      // or whatever else it is that they fear, all of them: some nights it is there, or they think so
      dread = b.folk?.mind?.first.fear > 0.25 && hash(number(b.id), Math.floor(day), 2075) < 0.12 ? b.folk.mind.first.about.replace('the wolf', 'wolf') : null; // prettier-ignore
    for (const m of [...b.men]) {
      if (m.out) continue;
      const near = howl ? 0.3 + 0.6 * hash(m.i, Math.floor(day), 2074) : 0,
        out = this.lives.night(
          m.i,
          {
            around: [near && { thing: 'wolf', near }, dread && { thing: dread, near: 0.7 }].filter(Boolean),
            hungry,
            cold: season === 3 ? 0.5 : 0,
          },
          day,
        );
      if (!out) continue;
      const why = out.from.filter(id => !String(id).startsWith('x'));
      // what everybody there has seen before is no news
      const e =
        out.n < 3 &&
        this.#note(
          b,
          'broke',
          { to: b.id, name: m.n, soul: m.i, what: word(out.about ?? out.most), how: out.does, why, w: 1 },
          day,
        );
      // whoever runs from it runs home, if there is one; the others have to live with what they see
      // and nobody can go on like that for ever
      if ((out.turn === 'away' || out.n > 2) && b.men.length > 3 && !this.held(b))
        this.#home(b, m, 'afraid', false, e);
      else this.lives.happened({ day, who: b.men.filter(q => q !== m && this.lives.temper(q.i).open > 0.6).map(q => q.i), thing: m.i, did: 'held', living: 1, danger: 0.1, loss: 0.25 }); // prettier-ignore
    }
  }
  // What yesterday's work has left, and what today brings home. Nothing here is drawn from the band's own chances, so that it changes no story.
  #work(b, day, luck, season) {
    const { ways } = b,
      racks = (b.racks ??= []),
      today = Math.floor(day),
      n = b.men.length;
    b.young ??= this.#young(b, today);
    if (b.today?.got === 'deer' && b.today.day < today && racks.length < 3)
      racks.push({ kind: 'deer', since: b.today.day });
    b.today = { day: today, got: caught(ways, luck, n) };
    // a hide is five days on its frame
    const done = racks.filter(r => today - r.since >= 5).length;
    b.racks = racks.filter(r => today - r.since < 5);
    b.hides = Math.min(9, (b.hides ?? 0) + done);
    // from a hide somebody has a coat, who until then goes about in what they came in
    const bare = (ways.skins ?? 0) > 0.2 && b.hides >= 1 && b.men.find(m => m.made === undefined && today - m.since > 2); // prettier-ignore
    if (bare) {
      bare.made = today;
      b.hides--;
    }
    const night = gathers(ways, this.sky(today) - 1);
    b.wood = clamp((b.wood ?? 4) + loads(b) - 2 - (night ? 3 : 0) - (season === 3 ? 1 : 0), 0, 9);
    for (const c of [...b.young])
      if (c.age + (today - c.since) / YEAR >= GROWN && b.men.length < FULL) {
        b.young = b.young.filter(o => o !== c);
        this.hermits.grown(
          b,
          c,
          { ...this.trade.man(1, { n: c.n }), from: b.from, why: 'born', since: today },
          day,
        );
      }
  }
  // Some had children with them when they left.
  #young(b, day) {
    const seed = number(b.id),
      n = b.men.length < 4 ? 0 : Math.floor(hash(seed, 1, 1983) * 3.4);
    return Array.from({ length: n }, (_, k) => ({
      i: 9e4 + (seed % 1000) * 8 + k,
      n: YOUNG[Math.floor(hash(seed, k, 1984) * YOUNG.length)],
      age: 5 + Math.floor(7 * hash(seed, k, 1985)),
      since: day,
    }));
  }
  // What stands at the fire at night: mostly wolves, but not only.
  #comes() {
    const v = this.r();
    return v < 0.6 ? 'wolf' : v < 0.78 ? 'bear' : v < 0.9 ? 'stag' : 'raven';
  }
  // Whom they think it was that helped them. Once they have an animal, it was that one.
  #beast(b) {
    if (BEASTS.includes(b.ways.sign) && this.r() < 0.7) return b.ways.sign;
    const v = this.r();
    return v < 0.38 ? 'wolf' : v < 0.62 ? 'raven' : v < 0.85 ? 'stag' : 'bear';
  }
  // A pack has killed a bear, and somebody did not get away from it whole. Whoever was first at its throat wears it from then on. m: who that is, if anybody
  // knows; whole: nobody was hurt.
  bear(b, m, day = this.day, whole = false) {
    const free = b.men.filter(o => !o.pelt);
    m ??= free.length ? this.#one(free) : null;
    if (m) m.pelt = 'bear';
    b.food += 14;
    const hurt = whole ? null : this.#one(b.men.filter(o => o !== m && !o.scar));
    if (hurt) hurt.scar = true;
    this.#sure(b, 0.1);
    return this.#note(b, 'killed a bear', { by: b.id, name: m?.n, what: hurt?.n ?? null, w: 1 }, day);
  }
  #sure(b, by) {
    b.sure = clamp(b.sure + by);
  }
  // Something happened to a band, and it may make something of it. e: { kind, what, n: how much it mattered }. The one place where customs begin and end.
  turn(b, e, day = this.day) {
    const { ways } = b;
    let w = 0;
    if (e.kind === 'beasts took') {
      if (e.what !== 'bear') e = { ...e, what: 'wolf' }; // no stag has ever eaten anybody
      if (b.men.length < 3 && (this.held(b) || this.r() < 0.85)) return; // whoever sleeps out there alone knows how
      const m = b.men.splice(Math.floor(this.r() * b.men.length), 1)[0],
        o = this.#note(b, e.kind, { what: e.what, name: m.n, soul: m.i, w: 1 }, day);
      this.lives.forget(m.i);
      if (!b.men.length) return (this.#end(b, null, o), o);
      // one lay still, one ran, and one went at them with a burning branch; what they did then they will do again
      this.lives.happened({ day, id: o?.id, who: b.men.map(q => q.i), thing: e.what, did: i => ['lay still', 'ran', 'struck', 'shouted', 'hid'][Math.floor(5 * hash(i, 1, 2071))], place: 'the camp', when: 'dark', came: 1, danger: 0.85, loss: 0.5, relief: 0.2, common: 0.3 }); // prettier-ignore
      if (ways.sign === e.what) {
        this.#sure(b, -0.35);
        if (b.sure < 0.2) this.#drop(b, o, day);
      }
      return o;
    }
    const mine = ways.sign === e.what,
      // whoever lives off the water does not take to a beast of the wood
      takes =
        b.wet || b.old // nor do those who have had ways of their own for longer than anybody remembers
          ? false
          : !ways.sign
            ? this.r() < 0.4 * e.n
            : !mine && b.sure < 0.2 && this.r() < 0.4 * e.n;
    if (takes) w = 1;
    const o = this.#note(b, e.kind, { what: e.what, w }, day);
    const spared = e.kind === 'beasts spared',
      // the one who was awake saw it best; the others have it from them
      saw = b.men[Math.floor(b.men.length * hash(b.men[0].i, Math.floor(day), 2072))].i;
    const tell = (who, more) => this.lives.happened({ day, id: o?.id, who, thing: e.what, relief: 0.9, living: 1, ...more }), // prettier-ignore
      night = {
        did: i => ['lay still', 'watched', 'hid', 'held'][Math.floor(4 * hash(i, 5, 2071))],
        place: 'the camp',
        when: 'dark',
        came: 1,
        danger: 0.6,
      };
    if (spared) {
      tell([saw], { ...night, wonder: 0.75 });
      tell(
        b.men.map(q => q.i).filter(i => i !== saw),
        { ...night, wonder: 0.3, common: 0.5 },
      );
    } else tell([saw], { did: 'ate', place: 'the wood', when: 'morning', danger: 0.35 * e.n, wonder: 0.75 });
    if (mine) this.#sure(b, 0.16 * e.n);
    else if (takes) {
      ways.sign = e.what;
      ways.skins = ways.call = ways.fours = 0;
      ways.because.sign = o?.id;
      b.sure = clamp(0.25 + 0.2 * e.n);
    } else if (ways.sign) this.#sure(b, -0.02);
    // The night it happened under becomes the night for it.
    if ((takes || mine) && !ways.night && this.r() < 0.75) {
      const { bright } = heavens(Math.floor(this.sky(day)) + 0.8),
        sad = b.men.filter(m => m.why === 'robbed' || m.why === 'empty').length / b.men.length;
      ways.night = bright > 0.4 ? 'full' : bright < 0.15 ? 'new' : 'every';
      ways.rite = sad > 0.5 ? 'still' : this.r() < 0.7 ? 'ring' : 'stamp';
      ways.because.night = ways.because.rite = o?.id;
      if (this.r() < 0.45) {
        ways.ink = this.#one(['ash', 'ash', 'clay', 'red', 'blue']);
        ways.because.paint = o?.id;
      }
      this.#note(b, 'gather', { what: ways.night, why: because(o?.id), w: 1 }, day);
    }
    this.onChange(b, 'ways');
    return o;
  }
  // It has let them down once too often.
  #drop(b, why, day) {
    const { ways } = b;
    this.#note(b, 'gave up', { what: ways.sign ?? 'gathering', why: because(why?.id), w: 1 }, day);
    Object.assign(ways, { sign: null, night: null, rite: null, ink: null });
    b.sure = 0.1;
    this.onChange(b, 'ways');
  }
  // What they hold to shows more from week to week; what they do not, wears off.
  #grow(b, day) {
    const { ways } = b,
      to = (k, v) => (ways[k] = clamp(ways[k] + clamp(v - ways[k], -0.02, 0.012)));
    this.#sure(b, -0.004);
    // what they do at night because of something that happened to them lasts as long as they hold to that (folkways.js)
    if (ways.own) b.sure = Math.max(b.sure, 0.4);
    if ((ways.sign || ways.night) && b.sure < 0.05) this.#drop(b, null, day);
    const beast = BEASTS.includes(ways.sign);
    to('skins', beast ? 0.25 + 0.75 * b.sure : 0);
    to('fours', beast ? (PAWS[ways.sign] ?? 0) * (0.2 + 0.8 * b.sure) : 0);
    to('paint', ways.ink ? 0.3 + 0.7 * b.sure : 0);
    to('call', ways.night && beast && ways.rite !== 'still' ? VOICE[ways.sign] * (0.4 + 0.6 * b.sure) : 0);
    to('drums', ways.rite === 'ring' || ways.rite === 'stamp' ? clamp(b.men.length / 9) : 0);
    // What they are called follows a little behind.
    if (Math.floor(day) % 12 !== b.men[0].i % 12) return;
    const lone = b.men.length === 1,
      plain = /^the (runaways|hermit) from/.test(b.name);
    if (this.#suits(b) && !plain) return;
    const thing = b.folk && this.folkways.name(b, plain); // asked only when a name is wanted: it is kept as the one they have
    const name =
      (b.men.length < SMALL &&
        (lone || (b.first && this.r() < 0.5)) &&
        this.hermits.called(b, () => this.r())) ||
      (!ways.ate && (!BEASTS.includes(ways.sign) || this.r() < 0.4) && thing) ||
      called(ways, b.men.length, this.#place(b.from).name, () => this.r(), !!b.wet && day - b.since > 24);
    if (name === b.name || this.list.some(o => o.name === name)) return;
    if (lone) b.lone = true;
    else delete b.lone;
    b.past.push(b.name);
    if (b.past.length > 4) b.past.shift();
    b.name = this.trade.s.names[b.id] = name;
    if (!/^the (runaways|hermit) from/.test(name)) this.#note(b, 'called', { name, to: b.from, w: 2 }, day);
    this.onChange(b, 'name');
  }
  // Does what they are called still say something that is so?
  #suits(b) {
    const { sign, skins, call, paint, rite, night } = b.ways,
      n = b.name.toLowerCase();
    if (!!b.lone !== (b.men.length === 1)) return false; // it was said of one, or of several
    if (/^(the (House|Children) of|Old) |’s People$/.test(b.name)) return b.men.length < 9 || this.r() < 0.8;
    if (b.lone) return this.r() < 0.93;
    if (b.folk?.name === b.name) return this.folkways.suits(b);
    if (/eaters|winter people|hollow/.test(n)) return true; // that does not wear off
    if (/reed|stilt|long legs|mere/.test(n)) return !!b.wet;
    const gentle = b.ways.gives >= 3 && !b.ways.ate && !BEASTS.includes(sign);
    if (/flower|garland|barefoot|givers/.test(n)) return gentle;
    if (gentle && !b.wet) return false; // whatever they were called before, this is what is seen of them now
    return BEASTS.some(k => n.includes(k))
      ? n.includes(sign) && skins > 0.2
      : /howl|callers/.test(n)
        ? call > 0.3
        : /faces/.test(n)
          ? paint > 0.25
          : /moon/.test(n)
            ? night === 'full'
            : /quiet/.test(n)
              ? rite === 'still'
              : !(sign || night);
  }
  // Nothing to eat: they take some from whoever has it, or somebody goes home.
  #hungry(b, season) {
    const { trade } = this,
      { s } = trade,
      n = trade.set.nodes
        .filter(
          n =>
            n.kind !== 'city' &&
            D(n, b) < 2300 &&
            s.nodes[n.id].stock.food > 6 &&
            !(b.shuns[n.id] > this.day) &&
            !trade.near(n.x, n.z),
        ) // prettier-ignore
        .sort((p, q) => D(p, b) - D(q, b) - 1500 * (!!this.#sore(b, p.id) - !!this.#sore(b, q.id)))[0];
    if (b.holds || b.horde) return; // a horde eats out of other pots (conquest.js)
    if (!b.raid && !this.held(b) && this.r() < 0.45 && this.#sets(b)) return;
    if (n && !this.held(b) && this.#may(b, n) && this.r() < 0.25) return void this.takes(b, n);
    if (n && !this.held(b) && this.r() < 0.3) {
      const N = s.nodes[n.id],
        k = Math.min(N.stock.food - 3, b.men.length * 1.6, 12);
      N.stock.food -= k;
      b.food += k;
      const e = this.#note(b, 'stole food', { to: n.id, n: Math.round(k), w: 1 });
      this.shun(b, n.id, this.day + 9, e);
      if (this.r() < 0.16 && b.men.length > 2) {
        // whether they keep him is for those of the place (follows.js); he is still one of the band
        const m = b.men[Math.floor(this.r() * b.men.length)],
          o = this.#note(b, 'caught stealing', { by: n.id, to: b.id, name: m.n, soul: m.i, i: m.i, why: because(e?.id), w: 1 }); // prettier-ignore
        this.shun(b, n.id, this.day + 60, o);
        b.ways.guests = clamp(b.ways.guests - 0.3, -1, 1);
        b.ways.because.guests = o?.id;
      }
      return;
    }
    // Winter, nothing in the pot for days and nowhere to take it from: the weakest does not see the morning. What the others may do then is the worst
    // there is to tell of anybody; and whoever has done it once does not wait so long the next time.
    b.lean = (b.lean ?? 0) + 1;
    const ate = b.ways.ate ?? 0;
    if (
      season === 3 &&
      b.lean > 2 - Math.min(2, ate) &&
      b.men.length > 3 &&
      !this.held(b) &&
      this.r() < 0.35 + 0.2 * ate
    )
      return void this.#eats(b);
    const few = b.men.length < SMALL;
    if (few && season === 3 && b.lean > 9 && !this.held(b) && this.r() < 0.04) return void this.hermits.dies(b, this.#one(b.men), 'hunger'); // prettier-ignore
    // whoever has got used to being alone does not go home over one bad week
    if (this.r() > (season === 3 ? 0.1 : 0.05) * (1.3 - b.sure) * (few ? 0.25 : 1)) return;
    const last = b.men.findLast(m => !m.out);
    if (!last) return;
    const e = this.#home(b, last, 'hungry');
    if (!b.men.length) this.#end(b, null, e);
  }
  // One of them is dead of hunger, and the others live on. Nothing of it is seen by anybody: it is a deed, a mark on each who was there (m.ate), and
  // a way they have from now on (ways.ate: how often). They want nobody near them after that.
  #eats(b, day = this.day) {
    const m = b.men.filter(q => !q.out).reduce((a, q) => (a && a.hp <= q.hp ? a : q), null),
      { ways } = b;
    if (!m) return;
    b.men = b.men.filter(q => q !== m);
    this.lives.forget(m.i);
    for (const q of b.men) q.ate = true;
    ways.ate = (ways.ate ?? 0) + 1;
    ways.guests = clamp(ways.guests - 0.5, -1, -0.1);
    b.food += 3 * b.men.length;
    delete b.lean;
    const e = this.#note(
      b,
      'ate the dead',
      { by: b.id, to: b.from, name: m.n, soul: m.i, n: b.men.length, w: 2 },
      day,
    );
    ways.because.ate = ways.because.guests = e?.id;
    this.lives.happened({ day, id: e?.id, who: b.men.map(q => q.i), thing: 'the dead', did: 'ate', place: 'the camp', when: 'winter', came: 1, danger: 0.5, loss: 0.7 }); // prettier-ignore
    this.onChange(b, 'ways');
    return e;
  }
  // The other end of it. A band that has had more than it can eat for weeks, and has learnt that strangers mean no harm (ways.guests), may carry some of it
  // to the nearest place and leave it there. It is told, and it makes them more welcome and more welcoming; so the next time comes sooner (ways.gives: how
  // often, b.to: the place they have taken to). With the third time they are known for it, and they make that place something that stays (N.gift).
  #plenty(b, day, season) {
    const n = b.men.length,
      { ways } = b,
      gave = ways.gives ?? 0;
    b.full = b.food >= n * 6 && season !== 3 ? (b.full ?? 0) + 1 : 0;
    if (
      b.full < 14 - Math.min(8, 4 * gave) ||
      (!gave && ways.guests < 0.2) ||
      this.held(b) ||
      this.r() > 0.1 + 0.1 * Math.min(3, gave)
    )
      return;
    const { trade } = this,
      at =
        (b.to && trade.node[b.to]) ||
        trade.set.nodes.filter(o => o.kind !== 'city' && D(o, b) < 2300 && !(b.shuns[o.id] > day) && !trade.near(o.x, o.z)).sort((p, q) => D(p, b) - D(q, b))[0], // prettier-ignore
      N = at && trade.s.nodes[at.id];
    if (!N) return;
    const k = Math.round(Math.min(n * 1.5, 10));
    b.food -= k;
    N.stock.food += k;
    b.full = 0;
    b.to = at.id;
    ways.gives = gave + 1;
    ways.guests = clamp(ways.guests + 0.15, -1, 1);
    const e = this.#note(b, 'left food', { by: b.id, to: at.id, n: k, w: gave > 1 ? 2 : 1 }, day);
    ways.because.gives = e?.id;
    if (ways.gives === 3 && !N.gift) {
      N.gift = { by: b.id, day: Math.floor(day), what: GIFTS[Math.floor(this.r() * GIFTS.length)] };
      this.#note(b, 'made a gift', { by: b.id, to: at.id, what: N.gift.what, why: [e?.id], w: 2 }, day);
    }
    this.onChange(b, 'ways');
  }
  // Whoever has done that has nothing left to be ashamed of, and no reason to go on creeping to a barn at night. Enough of them together, and hungry, walk
  // into a farm by day and stay: they put stakes round it, as tall as a house, and eat what is there (b.holds: { id, since, till }, and where they came
  // from in b.back). It is for a while only. The ring of stakes is left standing behind them (s.rings), and says for years what was here.
  #may(b, n) {
    return (
      (b.ways.ate ?? 0) > 0 &&
      !b.wet &&
      !b.holds &&
      n.kind === 'farm' &&
      b.men.length >= TAKE &&
      !this.s.rings?.some(g => g.id === n.id && !g.left)
    );
  }
  takes(b, n, day = this.day) {
    const N = this.trade.s.nodes[n.id],
      rings = (this.s.rings ??= []);
    b.back = [b.x, b.z];
    [b.x, b.z] = [n.x, n.z];
    b.holds = { id: n.id, since: day, till: day + 6 + Math.floor(9 * this.r()) };
    b.moved = day;
    b.food += Math.max(0, Math.min(N.stock.food - 1, b.men.length * 2));
    N.stock.food = Math.min(N.stock.food, 1);
    delete b.lean;
    rings.unshift({ id: n.id, x: n.x, z: n.z, by: b.id, since: day });
    rings.length = Math.min(rings.length, RINGS);
    const e = this.#note(b, 'took the place', { by: b.id, to: n.id, n: b.men.length, w: 3 }, day);
    b.ways.because.holds = e?.id;
    this.onChange(b, 'place');
    return e;
  }
  // What a place has taken from them lately, and they still talk about it: { day, e }.
  #sore(b, id) {
    const o = b.sore?.[id];
    return o && this.day - o.day < 60 ? o : null;
  }
  // Or they do not creep, and do not stay: they run at a place by day, take what there is, and go. Only those who have nothing left to be ashamed of. While they
  // are out they are a party on the land like any other (trade.js, p.wild), and b.raid stands for them as a gang would: { id, name, men, x, z, loot, to }.
  #sets(b) {
    const { trade } = this;
    if (!(b.ways.ate > 0) || b.wet || b.men.length < TAKE || this.day < (b.raided ?? -99) + 6) return false;
    const n = trade.set.nodes
      .filter(
        n =>
          n.kind !== 'city' && D(n, b) < 3200 && trade.s.nodes[n.id].stock.food > 6 && !trade.near(b.x, b.z),
      ) // prettier-ignore
      .sort((p, q) => D(p, b) - D(q, b) - 2500 * (!!this.#sore(b, p.id) - !!this.#sore(b, q.id)))[Math.floor(this.r() * 2.4)]; // prettier-ignore
    if (!n) return false;
    const go = b.men.filter(m => !m.out && m.hp > 0.4).slice(0, Math.max(4, b.men.length - 2));
    if (go.length < 4) return false;
    for (const m of go) m.out = 'raid'; // others may be out for something else: with an army (folkways.js), or lost (troubles.js)
    b.raided = this.day;
    b.raid = { id: b.id, name: b.name, boss: go[0].n, x: b.x, z: b.z, loot: 0, coin: 0, bold: 1, to: n.id, men: go.map(m => ({ i: m.i, n: m.n, tier: this.learning.can(b, 'smith') ? 3 : 2, hp: 1.1 })) }; // prettier-ignore
    const p = trade.out('gang', 'gang', { id: null, x: b.x, z: b.z }, { gang: b.id, wild: b.id, men: b.raid.men, goal: [n.x, n.z], pace: 38 }); // prettier-ignore
    p.from = null;
    p.why = this.#note(b, 'went raiding', {
      by: b.id,
      to: n.id,
      n: go.length,
      why: because(this.#sore(b, n.id)?.e),
      w: 1,
    })?.id;
    return true;
  }
  // For trade.js: those of a band who are out on a raid, where a gang is asked for by its name.
  raiders(id) {
    return this.trade.s.bands?.list.find(b => b.id === id)?.raid ?? undefined;
  }
  // Somebody comes in their way. They do not count them. Whether it is a cart or an army, they run at it, and none of them turns round.
  charges(g, o, d) {
    const { trade } = this;
    if (d > 90 || g.homeward || ['flight', 'helpers', 'left'].includes(o.kind) || o.down) return;
    const army = ['host', 'patrol', 'hunters', 'muster', 'levy'].includes(o.kind);
    if (!army && d > 45) return;
    if (army) {
      const odds = trade.might(o) / (trade.might(g) || 0.1),
        e = trade.note('charged', o, { by: g.wild, to: o.side, n: g.men.length, k: o.men.length, what: o.kind, why: because(g.why), w: odds > 1.5 ? 3 : 2 }); // prettier-ignore
      g.blames = e?.id;
    }
    trade.fight(g, o);
  }
  // They have come to the place. Whoever can runs; the barn is emptied, and what they cannot carry burns.
  raids(p) {
    const { trade } = this,
      b = this.of(p.wild),
      n = b?.raid && trade.node[b.raid.to],
      N = n && trade.s.nodes[n.id];
    if (N) {
      const k = Math.min(N.stock.food - 1, p.men.length * 4),
        died = N.folk > 4 && this.r() < 0.5 ? 1 + Math.floor(this.r() * 2) : 0;
      if (k > 0) N.stock.food -= p.load.food = k;
      if (died) {
        trade.dies(n.id, died, 'war');
      }
      const e = this.#note(b, 'raided', { by: b.id, to: n.id, n: Math.round(Math.max(0, k)), dead: died || undefined, why: because(p.why), w: 3 }); // prettier-ignore
      trade.crime(N.side, b.id, n.x, n.z, 0.8 + 0.4 * died, undefined, e);
      p.why = e?.id;
    }
    p.homeward = true;
    p.goal = [b?.x ?? p.x, b?.z ?? p.z];
  }
  // Whoever is left of them is back at the fire, with what they have.
  #returns(b) {
    const { trade } = this;
    if (trade.s.parties.some(p => p.wild === b.id || (p.kind === 'left' && p.band === b.id))) return;
    const back = new Set((b.raid.came ? b.raid.men : []).filter(m => m.hp > 0).map(m => m.i));
    b.food += b.raid.hoard?.food ?? 0;
    b.men = b.men.filter(m => m.out !== 'raid' || back.has(m.i));
    for (const m of b.men) if (m.out === 'raid') delete m.out;
    b.raid = null;
    if (!b.men.length) this.#end(b, null, b.ways.because.ate);
  }
  // Each day there: whatever comes into the place goes to them. When the time is up, or too few of them are left to hold it, they are gone before light.
  #keeps(b, day = this.day) {
    const { holds } = b,
      N = this.trade.s.nodes[holds.id];
    if (N && N.stock.food > 1) {
      const k = Math.min(N.stock.food - 1, b.men.length);
      N.stock.food -= k;
      b.food += k;
    }
    const { trade } = this,
      coming = trade.s.parties.some(q => q.rescue === b.id && !q.turned);
    // A feast, the third day or after: fires, noise that carries, and the gate left standing open. Somebody is let run, to say so where there are soldiers.
    // Whoever rules the farm sends men to fetch its people out, and the ring stays up until they have come.
    if (!holds.feast && day - holds.since >= 2 && b.men.length > 3 && this.r() < 0.5) {
      holds.feast = day;
      holds.till = Math.max(holds.till, day + 4);
      const e = this.#note(b, 'blood feast', { by: b.id, to: holds.id, n: b.men.length, w: 2 }, day),
        side = N?.side,
        seat = trade.set.sides?.[side]?.seat,
        p =
          seat &&
          trade.fitOut(side, 10 + Math.floor(12 * this.r()), 2, 'patrol', trade.node[seat], { to: holds.id });
      if (p) {
        p.rescue = b.id;
        p.why = trade.note('went to free', trade.node[seat], {
          by: side,
          to: holds.id,
          n: p.men.length,
          why: because(e?.id),
          w: 2,
        })?.id;
      }
      return;
    }
    if ((day >= holds.till && !coming) || day > holds.since + 40 || b.men.length < 3) this.gone(b, day);
  }
  // For trade.js: men who were sent to free a farm have come to it (p.rescue: the band). The gate stands open and they go in. It is shut behind them, and
  // from the roofs they are told what burns if they do not lay their arms down: the houses, with those who live in them. They lay them down. What is
  // done to them then is never seen; it is told, and it walks home (p.maimed, and `maimed` on each of them).
  arrives(p, day = this.day) {
    const b = this.of(p.rescue);
    if (!b?.holds || b.holds.id !== p.to || !b.holds.feast) return false;
    const { trade } = this,
      men = trade.alive(p);
    for (const m of men) {
      m.maimed = this.r() < 0.12 ? 'arms' : 'arm';
      m.hp = Math.min(m.hp, 0.4);
    }
    p.maimed = b.id;
    for (const k in p.load) p.load[k] = 0;
    b.ways.cruel = (b.ways.cruel ?? 0) + 1;
    b.ways.guests = -1;
    const e = this.#note(
      b,
      'gave themselves up',
      {
        by: b.id,
        to: b.holds.id,
        side: p.side,
        n: men.length,
        why: because(p.why, b.ways.because.holds),
        w: 3,
      },
      day,
    );
    b.ways.because.cruel = p.why = e?.id; // what they carry home is this
    b.holds.till = Math.min(b.holds.till, day + 2);
    p.turned = true;
    p.wait = 6;
    trade.back(p);
    this.onChange(b, 'ways');
    return true;
  }
  gone(b, day = this.day) {
    const { holds } = b;
    if (!holds) return;
    const g = this.s.rings?.find(g => g.id === holds.id && !g.left);
    if (g) g.left = day;
    this.#note(
      b,
      'left the place',
      { by: b.id, to: holds.id, n: Math.round(day - holds.since), why: because(b.ways.because.holds), w: 1 },
      day,
    );
    if (b.back) [b.x, b.z] = b.back;
    delete b.holds;
    delete b.back;
    b.moved = day;
    this.onChange(b, 'place');
  }
  // why: the deed that sent them, if there is one
  #home(b, m, what, quiet, why) {
    b.men = b.men.filter(o => o !== m);
    this.back(m);
    if (!quiet) return this.#note(b, 'came in from the wild', { to: m.from, name: m.n, soul: m.i, what, why: because(why?.id) }); // prettier-ignore
  }
  // Out of the wild for good, to where they came from: as the one who left, if they are known there, with everything they went through (residents.js).
  back(m, why = 'home again') {
    const n = this.trade.node[m.from];
    return this.trade.residents.enters(m.i, m.from, { name: m.n, why, ...(m.age !== undefined && { age: m.age }), ...(n && { from: m.from }) }); // prettier-ignore
  }
  // For conquest.js: they live in a city now, and the fire is out. Whoever they still held goes home; whoever is not grown comes with them.
  comesIn(b, node, e) {
    for (const c of b.young ?? []) this.trade.s.nodes[node].folk += 1 * !!c;
    b.young = [];
    this.#end(b, null, e, true);
  }
  // For folkways.js: nobody of them is left.
  ends(b, by, why, told) {
    this.#end(b, by, why, told);
  }
  // told: it has been said already
  #end(b, by, why, told) {
    if (b.holds) this.gone(b);
    for (const m of b.men) this.lives.forget(m.i);
    // whoever is not grown is taken in where people are
    for (const c of b.young ?? []) this.back({ ...c, from: b.from, age: Math.min(GROWN, c.age + (this.day - c.since) / YEAR) }, 'nobody left'); // prettier-ignore
    for (const m of b.folk?.kept ?? []) this.back(m); // nobody holds them any more
    this.s.list = this.list.filter(o => o !== b);
    if (!told)
      this.#note(b, 'scattered', { by: by ?? null, to: b.id, name: b.name, why: because(why?.id), w: 2 });
    this.onChange(b, 'end');
  }
  // On a night when they gather, with that noise, nobody who lives off the road wants to be next to them.
  #crowd(b) {
    const g = this.trade.s.gangs.find(g => !g.held && D(g, b) < 850 && g.men.length < b.men.length);
    if (g && this.trade.shift(g))
      this.#note(b, 'drove off', { to: g.id, why: because(b.ways.because?.night), w: 1 }); // the night they gather
  }
  // They pack up and make their fire in another glade. False if there is none, or somebody is with them.
  move(b) {
    if (this.held(b) || b.holds || b.raid || b.horde) return false;
    const at = site({
      near: [b.x, b.z],
      from: 300,
      to: 1900,
      seed: Math.floor(97 * this.r()),
      glades: b.wet ? (this.trade.set.wet ?? []) : this.trade.set.glades, // whoever lives off the water stays by water
      taken: [...this.list.filter(o => o !== b), ...this.trade.s.gangs],
    });
    b.moved = this.day;
    if (!at) return false;
    [b.x, b.z] = at;
    if (b.wet) b.wet = [at[2], at[3]];
    this.onChange(b, 'place');
    return true;
  }
  // Too few to go on by themselves: they go to whoever else is out there and will have them, with what they know; or home.
  #gives(b, day) {
    if (b.old || b.holds || b.away || b.horde || [...b.men, ...(b.young ?? [])].some(m => m.out)) return; // nobody goes while a child is missing
    const o = this.list.filter(o => o !== b && !o.holds && D(o, b) < FAR && o.men.length + b.men.length < FULL && !['nobody', 'even', 'beats'].includes(o.folk?.says.belong?.is)).sort((p, q) => D(p, b) - D(q, b))[0], // prettier-ignore
      e = o && this.#note(b, 'came together', { by: b.id, to: o.id, n: b.men.length, w: 1 }, day);
    if (o) {
      o.men.push(...b.men);
      this.folkways.brings(b, o, e, day);
      b.men = [];
    } else for (const m of [...b.men]) this.#home(b, m, 'scattered', true);
    this.#end(b, o?.id ?? null, e);
  }
  // For folkways.js: some of them have had enough of the others and go. men: who; the band they make, or null if there is nowhere to go.
  parts(b, men) {
    if (
      !men.length ||
      men.length === b.men.length ||
      (men.length < SMALL ? !this.hermits.room : this.#many >= OVER) ||
      b.holds ||
      b.horde ||
      this.held(b) ||
      b.men.some(m => m.out)
    )
      return null;
    const rest = b.men.filter(m => !men.includes(m));
    b.men = [...rest, ...men];
    return this.#split(b, men.length);
  }
  // Too many round one fire. Some go, and take what they believe with them; from then on it is theirs to change.
  #split(b, many = 6) {
    if (b.horde || b.men.some(m => m.out)) return null; // they wait for whoever is away
    const at = this.#free(b, null, b.wet ? 'hungry' : undefined);
    if (!at) return null;
    const { s } = this,
      men = b.men.splice(-many),
      o = {
        ...structuredClone(b),
        id: 'w' + s.next++,
        x: at[0],
        z: at[1],
        men,
        since: Math.floor(this.day),
        moved: this.day,
        food: b.food / 3,
        sure: b.sure * 0.6,
        own: b.own / 2,
        in: b.in,
        past: [b.name],
        young: [],
        racks: [],
        hides: 0,
        today: null,
      };
    b.food *= 2 / 3;
    // by water again, if there was room there; else in the wood, like anybody
    if (b.wet) {
      if (at[2] === undefined) delete o.wet;
      else o.wet = [at[2], at[3]];
      delete o.style;
    }
    if (!o.ways.own && this.r() < 0.5) {
      o.ways.night = this.#one(['full', 'new', 'every']);
      o.ways.rite = this.#one(['ring', 'stamp', 'still']);
    }
    // what belongs to one of them goes where that one goes, and what was about to be done is done where it was settled
    for (const k of ['due', 'away', 'seeks', 'first', 'birth', 'lone', 'raid', 'raided']) delete o[k];
    if (men.length === 1) o.first = { i: men[0].i, n: men[0].n, since: o.since };
    if (b.claw) delete (men.some(m => m.i === b.claw.i) ? b : o).claw;
    this.folkways.splits(o);
    o.name = this.trade.s.names[o.id] = `${men.length > 1 ? 'those' : 'the one'} who left ${b.name}`;
    if (men.length === 1) o.lone = true;
    s.list.push(o);
    const e = this.#note(b, 'split', { to: o.id, n: men.length, w: 1 });
    o.ways.because = { ...o.ways.because, night: e?.id };
    return { o, e };
  }

  // ---------------------------------------------------------------- whoever is playing
  // One of them was struck. True if it killed them.
  // near: where, if it was not at their fire
  hit(b, m, hurt, near) {
    m.hp -= hurt;
    b.own = -1;
    b.in = false;
    b.ways.guests = clamp(b.ways.guests - 0.12, -1, 1);
    if (m.hp > 0.05) return false;
    // the one who goes out at night, and near enough to where they know of it: then it is known what that was (prowls.js)
    const at =
      b.claw?.i === m.i && this.trade.set.nodes.reduce((a, n) => (D(n, near ?? b) < D(a, near ?? b) ? n : a));
    if (at && D(at, near ?? b) < 500) return !!(this.prowls.caught(b, at, 'you') || true);
    b.men = b.men.filter(o => o !== m);
    this.lives.forget(m.i);
    b.ways.because.guests = this.#note(b, 'wild one killed', {
      by: 'you',
      to: b.id,
      name: m.n,
      soul: m.i,
      w: 2,
    })?.id;
    if (!b.men.length) this.#end(b, 'you');
    return true;
  }
  fed(b, n) {
    b.food += n;
    b.own = clamp(b.own + 0.05 * n, -1, 1);
    b.ways.guests = clamp(b.ways.guests + 0.02 * n, -1, 1);
    this.#note(b, 'fed the wild', { by: 'you', to: b.id, n, w: 1 });
  }
  leaves(b) {
    b.in = false;
    b.own = -0.3;
    this.#note(b, 'left the wild', { by: 'you', to: b.id, w: 1 });
  }
  // Somebody from elsewhere goes to live with them: { i, n, why, from, since }, as in `men`. False if there is no room.
  joins(b, m) {
    if (b.men.length >= FULL) return false;
    b.men.push({ tier: 1, hp: 0.95, ...m, since: Math.floor(this.day) });
    this.#note(b, 'gone wild', {
      by: m.from ?? null,
      to: b.id,
      name: m.n,
      ...this.trade.residents.soul(m),
      n: 1,
      what: m.why ?? 'followed',
    });
    return true;
  }
  // Whoever is playing has brought them wood, or a kill.
  brought(b, what, n = 1) {
    if (what === 'wood') b.wood = clamp((b.wood ?? 0) + n, 0, 9);
    else {
      b.food += n;
      if ((b.racks ??= []).length < 3) b.racks.push({ kind: 'deer', since: Math.floor(this.day) });
    }
    b.own = clamp(b.own + (what === 'wood' ? 0.03 * n : 0.2), -1, 1);
  }
  takeIn(b) {
    b.in = true;
    b.own = Math.max(b.own, 0.9);
    this.#sure(b, 0.1);
    this.#note(b, 'taken in', { by: b.id, to: 'you', w: 2 });
  }
}
