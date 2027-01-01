// Somebody of a band who goes out alone at night. A band that has come to live like the animal it keeps to (bands.js) has everything of it but the claws, and now and
// then one of them makes some: nails out of a cart, the teeth of a harrow, driven through a strip of leather and ground until they cut hair. Mostly it is
// somebody who has been hurt, or who has heard what is told of another. They walk to where people sleep, and what happens there is over in a moment: the throat,
// or the face and the chest, as a bear does it. Or a dog barks, and somebody at a window has seen something go over the wall on hands and feet.
//
// Nobody in the places round about knows that this is a man. What they have is a wound and a glimpse, and that is all that is written down for them (a deed with
// `looks`, and no name to it); what it becomes in the telling is in legends.js and tales.js. They sit up for it, and may get it, and then somebody turns it over and
// sees who it was. The claws are still lying there, or somebody of the band has them: then it has come back from the dead.
//
// Kept with the band, plain data: b.claw = { i, n: who, from, of: made out of what, how: 'claw', since, last: day it was last out, kills, left: how many live to tell it,
//   e: the deed it was made with, hits: how often it was hit, died: how many have worn it before, tonight: { to: a node, day, done } }
// and with a place: N.wakes = until which day they sit up for it.
import { BEASTS } from './bands.js';
import { because } from './ledger.js';
import { heavens } from './moon.js';

const { floor, max, min, hypot } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  named = t => (/^(wolf|stag|bear|raven|pit|forest|village|road)$/.test(t) ? 'the ' + t : t),
  FAR = 2700, // how far one of them walks in a night, and is back before it is light
  OUT_OF = ['nails from a cart', 'the teeth of a harrow', 'three knives', 'the blades of old shears', 'fish hooks', 'horseshoe nails']; // prettier-ignore
export const PROWLS = ['clawed', 'mauled', 'glimpsed']; // the deeds of it, as the places know them

export class Prowls {
  constructor(bands) {
    this.bands = bands;
  }
  get trade() {
    return this.bands.trade;
  }
  r() {
    return this.trade.r('prowls');
  }
  one(l) {
    return l[floor(this.r() * l.length)];
  }
  #note(kind, at, o) {
    return this.trade.note(kind, at, o);
  }
  // Who of them it is, if there is anybody.
  of(b) {
    return b.claw && b.men.find(m => m.i === b.claw.i);
  }
  day(b, day) {
    if (!b.claw) return this.#makes(b, day);
    const c = b.claw;
    if (!this.of(b)) return this.#passes(b, day);
    if (c.tonight && c.tonight.day < floor(day)) {
      const { to, done } = c.tonight;
      delete c.tonight;
      if (!done) this.#night(b, to, day);
      if (!b.claw || !this.of(b)) return;
    }
    if (b.holds || c.rests > day) return;
    // a dark night is better than a bright one, and whoever has not eaten goes sooner
    const dark = 1 - heavens(this.bands.sky(floor(day)) + 0.8).bright,
      lean = b.food < b.men.length ? 0.1 : 0;
    if (this.r() > 0.02 + 0.06 * dark + lean / 2) return;
    const { trade } = this,
      l = trade.set.nodes.filter(n => n.kind !== 'city' && D(n, b) < FAR && trade.s.nodes[n.id].folk > 2 && !b.friends?.[n.id]); // prettier-ignore
    if (l.length) c.tonight = { to: this.one(l).id, day: floor(day) };
  }
  // Not every band, and not often.
  #makes(b, day) {
    const { ways, folk } = b,
      paws = { wolf: 1, bear: 1.3, raven: 0.5 }[ways.sign] ?? 0;
    if (!paws || b.sure < 0.35 || b.men.length === 2 || ways.gives > 2) return;
    const told = !!this.trade.tales?.around(b.x, b.z, { kind: 'figure' }, 6).some(f => f.looks || f.way === 'bloody' || f.way === 'kills'), // prettier-ignore
      a = folk?.admire ?? {},
      // whoever has been marked by a beast, or has a stripe of their own from one, and whoever can bear least
      who = m => (m.scar ? 3 : 1) + (m.pelt ? 1.5 : 0) + 2 * max(0, ...this.trade.lives.marks(m.i, day).map(k => (k.fear > 0.5 ? k.strength : 0))), // prettier-ignore
      l = b.men.filter(m => !m.out).map(m => [m, who(m)]),
      all = l.reduce((s, [, k]) => s + k, 0) / max(1, l.length);
    if (this.r() > 0.0024 * paws * all * (this.bands.list.some(o => o.claw) ? 0.25 : 1) * max(0.2, 1 + 1.5 * (a.force ?? 0) + 0.8 * (a.craft ?? 0) - (a.mercy ?? 0)) * (told ? 2 : 1)) return; // prettier-ignore
    let v = this.r() * l.reduce((s, [, k]) => s + k, 0);
    const m = (l.find(([, k]) => (v -= k) <= 0) ?? l[0])[0];
    this.starts(b, m, day);
  }
  // m puts it on. again: it was somebody else's, who is dead
  starts(b, m, day, again) {
    const of = again?.of ?? this.one(OUT_OF),
      fear = this.trade.lives.marks(m.i, day)[0],
      whom = fear && /^p\d+$/.test(fear.about) ? this.trade.residents.person(fear.about)?.name : fear && named(String(fear.about)), // somebody of a village: by name, or not at all
      e = this.#note(again ? 'took up the claw' : 'made a claw', b, { by: b.id, name: m.n, soul: m.i, what: of, ...(again && { other: again.n }), ...(whom && { how: whom }), why: because(again?.e, ...(fear?.from ?? []).filter(id => !String(id).startsWith('x')).slice(0, 2)), w: 1 }); // prettier-ignore
    b.claw = { i: m.i, n: m.n, from: m.from, of, how: 'claw', since: floor(day), kills: again?.kills ?? 0, left: again?.left ?? 0, hits: 0, died: (again?.died ?? 0) + +!!again?.known, e: e?.id }; // prettier-ignore
    this.bands.onChange(b, 'claw');
    return b.claw;
  }
  // Whoever wore it is dead, or has gone home. It lies there, and somebody looks at it for a while.
  #passes(b, day) {
    const c = b.claw,
      m = b.men.find(m => !m.out);
    delete b.claw;
    if (!m || c.known === 'lost' || this.r() > 0.35 + 0.4 * (b.folk?.admire.force ?? 0) + 0.2 * (b.folk?.admire.wonder ?? 0)) return; // prettier-ignore
    this.starts(b, this.one(b.men), day, c);
    b.claw.rests = day + 4 + floor(10 * this.r());
  }
  // What somebody who saw it could say. near: they stood before it.
  looks(b, near, wound) {
    const { ways, claw: c } = b,
      l = [];
    if (wound === 'throat') l.push('throat');
    if (near) l.push('claws');
    if (ways.fours > 0.3) l.push('fours');
    if (BEASTS.includes(ways.sign) && ways.skins > 0.3) l.push('hair');
    if (!near && this.r() < 0.4) l.push('quiet');
    if (wound === 'left' && this.r() < 0.4) l.push('left');
    if (c.hits && this.r() < 0.5) l.push('hit');
    if (c.died) l.push('back');
    return l.slice(0, 4);
  }
  // It was out last night, and nobody was there but those of the place.
  #night(b, to, day) {
    const { trade } = this,
      n = trade.node[to],
      N = trade.s.nodes[to];
    if (!N || N.folk < 2) return;
    const wakes = N.wakes > day,
      v = this.r();
    // they had somebody sitting up for it
    if (v < (wakes ? 0.3 : 0.02)) return this.r() < 0.35 ? this.caught(b, n) : this.hit(b, n);
    const u = this.r();
    if (u < 0.36) this.strikes(b, n, 'throat');
    else if (u < 0.66) this.strikes(b, n, 'left');
    else this.glimpsed(b, n);
  }
  // Somebody of a place: { id, name }, one of those who live there where the game knows them.
  somebody(n) {
    const { residents } = this.trade,
      any = residents.any(n.id, this.r()),
      p = !any || any.adult ? any : residents.at(n.id)?.find(q => q.adult);
    return p ? { id: p.id, name: p.name, p } : { name: this.trade.name('bands') };
  }
  #wakes(n, days) {
    const N = this.trade.s.nodes[n.id];
    N.wakes = floor(max(N.wakes ?? 0, this.trade.day + days));
  }
  // how: 'throat', and it is over; or 'left', across the face or the chest, and they live. who: { id, name, p }, if somebody has been seen to it already.
  strikes(b, n, how, who = this.somebody(n)) {
    const { trade } = this,
      c = b.claw,
      day = trade.day,
      dead = how === 'throat',
      N = trade.s.nodes[n.id],
      where = this.r() < 0.55 ? 'face' : 'chest';
    c.last = floor(day);
    c.rests = day + 3 + floor(6 * this.r());
    c[dead ? 'kills' : 'left']++;
    const e = this.#note(dead ? 'clawed' : 'mauled', n, { to: n.id, name: who.name, ...(who.id !== undefined && { mind: who.id }), ...(!dead && { what: where }), night: 1, looks: this.looks(b, true, how), band: b.id, w: dead ? 2 : 1 }); // prettier-ignore
    if (dead) {
      if (who.p) who.p.dies('something in the night');
      else N.folk = max(0, N.folk - 1);
    } else if (who.id !== undefined) trade.lives.maimed(who.id, { what: 'scar', how: 'claws', side: where === 'face' ? 1 : 2, place: n.name, day }); // prettier-ignore
    this.#wakes(n, 16);
    trade.lives.happened({ day, id: e?.id, who: [c.i], thing: 'the claw', did: 'struck', wrong: 0.5, relief: 0.4, wonder: 0.4, place: n.name }); // prettier-ignore
    this.#home(b, dead, e);
    return e;
  }
  glimpsed(b, n, who = this.somebody(n)) {
    b.claw.last = floor(this.trade.day);
    return this.#note('glimpsed', n, { to: n.id, name: who.name, ...(who.id !== undefined && { soul: who.id }), night: 1, looks: this.looks(b, false), band: b.id, w: 1 }); // prettier-ignore
  }
  // They had been waiting. It was hit, it went down, and it was gone.
  hit(b, n, by = this.somebody(n).name) {
    const { claw: c } = b,
      m = this.of(b);
    c.hits++;
    c.rests = this.trade.day + 9 + floor(12 * this.r());
    m.hp = min(m.hp, 0.35);
    m.scar = true;
    this.#wakes(n, 12);
    return this.#note('hit it', n, { by: n.id, to: n.id, name: by, night: 1, looks: ['hit', ...this.looks(b, false)].slice(0, 4), band: b.id, w: 1 }); // prettier-ignore
  }
  // And this time it did not get up. Somebody holds a lamp over it.
  caught(b, n, by) {
    const { trade } = this,
      c = b.claw,
      m = this.of(b),
      from = trade.node[m.from];
    b.men = b.men.filter(o => o !== m);
    c.known = by !== 'you' && this.r() < 0.5 ? 'lost' : 'dead'; // whether those of the place have kept the claws, or they were fetched
    b.ways.guests = max(-1, b.ways.guests - 0.2);
    delete trade.s.nodes[n.id].wakes;
    const e = this.#note('it was a man', n, { by: by ?? n.id, to: n.id, name: m.n, soul: m.i, ...(from && { from: from.id }), n: c.kills, what: c.of, band: b.id, why: because(c.e), w: 3 }); // prettier-ignore
    trade.lives.forget(m.i);
    if (!b.men.length) this.bands.ends(b, by ?? n.id, e);
    return e;
  }
  // What those round the fire make of it, when he comes back with it still wet: it may be the thing they swear by from then on, or what they put him out for.
  #home(b, dead, e) {
    if (this.r() > (b.claw.told ? 0.08 : 0.5)) return;
    b.claw.told = true;
    this.bands.folkways.befell(b, 'claw', { thing: 'the claw', did: ['watched', 'kept quiet', 'sang', 'shouted'], wonder: 0.5, danger: 0.4, wrong: dead ? 0.4 : 0.1, ends: this.r() < 0.6 ? 0.5 : -0.5, asks: ['lead', this.r() < 0.5 ? 'strangers' : 'belong'], why: e?.id, admire: { force: 0.06, mercy: -0.05, wonder: 0.04 } }, this.trade.day); // prettier-ignore
  }
}
