// Those who live out there by themselves, and what becomes of that. Nobody has to be many to have ways of their own: somebody may walk out alone, stay alone and be found
// dead one spring; or somebody follows them, there are children, and what one person began to do because of one night is what a whole people does, a hundred years later,
// and could not say why. None of it is certain, at any step. A band like any other (bands.js), only small; b.first says whom it began with: { i, n, since }.
import { YEAR } from './world.js';
import { because } from './ledger.js';

const { min, max, floor } = Math,
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  clamp = (v, a = -1, b = 1) => max(a, min(b, v));
export const SMALL = 4, // fewer than this is no band yet: somebody and their own
  PLACES = 4, // so many of those on the whole map, beside the bands
  GROWN = 18; // years: only then is somebody one of them

export class Hermits {
  constructor(bands) {
    this.bands = bands;
  }
  get trade() {
    return this.bands.trade;
  }
  r() {
    return this.trade.r('hermits');
  }
  #note(kind, b, o, day) {
    return this.trade.ledger?.note(kind, floor(day), b.x, b.z, { by: b.id, w: 1, ...o });
  }
  // Is there room for one more of them?
  get room() {
    return this.bands.list.filter(b => b.men.length < SMALL).length < PLACES;
  }
  partner(b, m) {
    return m.with === undefined ? null : (b.men.find(o => o.i === m.with) ?? null);
  }
  // Once a day. before: long ago, before anybody could have been there
  day(b, day, before) {
    const small = b.men.length < SMALL;
    if (!b.men.length || (!b.first && !small) || b.men.some(m => m.out) || this.bands.held(b)) return;
    const winter = floor((((day % YEAR) + YEAR) % YEAR) / (YEAR / 4)) === 3;
    if (small && this.r() < 0.0004 * (winter ? 2.5 : 1) * (b.men.length === 1 ? 1.4 : 1))
      return void this.dies(b, b.men[floor(this.r() * b.men.length)], winter ? 'cold' : 'age', day);
    if (b.holds || b.old?.quiet) return;
    // whoever was born there may look for somebody once they have been grown for a while
    const free = b.men.filter(m => !this.partner(b, m) && !(m.why === 'born' && day - m.since < 2 * YEAR));
    if (free.length) this.#finds(b, free, day);
    if (b.men.length > 11 || (b.young?.length ?? 0) > 3 || day - (b.birth ?? -99) < 70) return;
    const m = b.men.find(m => this.partner(b, m));
    if (m && this.r() < 0.007) this.#child(b, m, day, before);
  }
  // Somebody comes to live with one of them: another of those who are there, somebody from another band, or from the nearest place, who may bring children along.
  #finds(b, free, day) {
    const own =
      free.length > 1 && free.find(o => o !== free[0] && !(o.why === 'born' && free[0].why === 'born')); // those who grew up together do not
    if (own && this.r() < 0.004) return this.#joins(b, free[0], own, null, day);
    if (b.men.length > 11 || b.ways.ate || b.ways.cruel) return;
    const known = (b.folk?.known ? 2 : 1) * (1 + 0.8 * (b.ways.guests ?? 0));
    if (this.r() > 0.0022 * max(0.1, known)) return;
    const { trade } = this,
      one = free[floor(this.r() * free.length)],
      o = this.r() < 0.35 && this.bands.list.filter(o => o !== b && o.men.length > SMALL && D(o, b) < 1900 && !this.bands.held(o) && !o.holds && !o.men.some(m => m.out)).sort((p, q) => D(p, b) - D(q, b))[0], // prettier-ignore
      n = trade.set.nodes.filter(n => n.kind !== 'city' && D(n, b) < 2300 && !(b.shuns[n.id] > day) && trade.s.nodes[n.id].folk > 5).sort((p, q) => D(p, b) - D(q, b))[0]; // prettier-ignore
    if (o) {
      const m = o.men.findLast(m => m !== o.men[0] && !this.partner(o, m) && m.i !== o.claw?.i && !(m.why === 'born' && day - m.since < 2 * YEAR)); // prettier-ignore
      if (!m) return;
      o.men = o.men.filter(q => q !== m);
      b.men.push(m);
      return this.#joins(b, one, m, o, day);
    }
    const m = n && this.bands.taken(n.id, 'wed', day);
    if (!m) return;
    b.men.push(m);
    this.#joins(b, one, m, n, day);
  }
  // m lives with one from now on. from: the band or the place they come from, or nothing if they were there already.
  #joins(b, one, m, from, day) {
    one.with = m.i;
    m.with = one.i;
    const kids = from && from.kind && this.r() < 0.35 ? 1 + floor(2 * this.r()) : 0;
    b.young ??= [];
    for (let k = 0; k < kids && b.young.length < 5; k++)
      b.young.push({ i: this.#number(b, day + k), n: this.trade.name('bands'), age: 5 + floor(12 * this.r()), since: floor(day) }); // prettier-ignore
    const e = this.#note('lives with', b, { to: from?.id, name: m.n, other: one.n, ...(kids && { n: kids }), w: b.men.length < 4 ? 2 : 1, why: because(b.folk?.known?.why ?? b.ways.because.guests) }, day); // prettier-ignore
    this.trade.lives.happened({ day, id: e?.id, who: [one.i, m.i], thing: 'company', did: 'shared', good: 0.8, relief: 0.4, place: 'the camp' }); // prettier-ignore
    // two have to agree now about what one alone has settled; and whoever comes from people with ways of their own brings some of those
    this.bands.folkways.weds(b, from && !from.kind ? from : null, e, day);
    this.bands.onChange(b, 'ways');
    return e;
  }
  #number(b, day) {
    return 9e4 + ((Number(String(b.id).replace(/\D/g, '')) * 8 + 50 + floor(day)) % 9000);
  }
  #child(b, m, day, before) {
    b.birth = floor(day);
    (b.young ??= []).push({
      i: this.#number(b, day),
      n: this.trade.name('bands'),
      age: 0,
      since: floor(day),
    });
    const e = this.#note('a child was born', b, { name: b.young.at(-1).n, w: before ? 0 : 1 }, day);
    this.bands.folkways.hands(b, 'teach', { thing: 'a birth', did: 'held' }, e, day);
  }
  // Somebody who grew up out there is grown. They may do as they were taught, or want nothing of it; c: { n, age, since }.
  grown(b, c, m, day) {
    const v = this.r(),
      warm = clamp(0.5 * (b.folk?.admire.mercy ?? 0) + 0.3 * (b.folk?.says.teach?.sure ?? 0)),
      stays = v < 0.62 + 0.2 * warm;
    if (stays || b.holds) {
      b.men.push(m);
      return void this.#note('grew up', b, { name: c.n, how: 'stays', w: b.men.length < 6 ? 1 : 0 }, day);
    }
    // the same life, but not like that: alone, and the other way round where it mattered most
    if (v > 0.9 && this.room) {
      b.men.push(m);
      if (this.bands.folkways.leaves(b, m, day, 'grown')) return;
      b.men = b.men.filter(o => o !== m);
    }
    this.bands.back(m);
    this.#note('grew up', b, { name: c.n, to: b.from, how: 'home' }, day);
  }
  // One of a few is dead. If it was the one it all began with, the others either hold to it all the more, or it is over with that.
  dies(b, m, what, day = this.trade.day) {
    const first = b.first?.i === m.i;
    b.men = b.men.filter(o => o !== m);
    this.trade.lives.forget(m.i);
    const left = b.men.length,
      kids = left ? 0 : (b.young?.length ?? 0),
      e = this.#note(left ? 'the first is dead' : 'died alone', b, { to: b.from, name: m.n, what, n: left || kids, how: first ? 'first' : 'one', ago: floor((day - m.since) / YEAR), w: first || !left ? 2 : 1, why: because(b.ways.because.guests) }, day); // prettier-ignore
    if (!left) {
      // whoever is not grown is taken in where people are
      const N = this.trade.s.nodes[b.from];
      if (N && kids) N.folk += kids;
      this.bands.ends(b, null, e, true);
      return e;
    }
    if (b.folk) b.folk.lost = (b.folk.lost ?? 0) + 1;
    if (first && b.folk) {
      const more = this.r() < 0.6;
      for (const q in b.folk.says) b.folk.says[q].sure = clamp(b.folk.says[q].sure * (more ? 1.5 : 0.5), 0, 1); // prettier-ignore
      b.sure = more ? max(b.sure, 0.6) : b.sure * 0.5;
      b.first.dead = floor(day);
      this.#note(more ? 'hold to it' : 'no longer sure', b, { other: m.n, w: 1, why: because(e?.id) }, day);
    }
    this.bands.folkways.hands(b, 'dead', { thing: 'the dead', did: 'held' }, e, day);
    return e;
  }
  // How many there are of them a lifetime later, of one person who went out there: nobody, or a few, or a people. n: how many there are now.
  generation(n) {
    let to = 0;
    for (let k = 0; k < n; k++) {
      // somebody may never have had anybody with them, and of the children not all stay
      if (this.r() < (n === 1 ? 0.25 : 0.4)) continue;
      to += floor(3.4 * this.r()) + (n < 3 ? 1 : 0);
    }
    return min(13, to);
  }
  // What one, or a few, are called by those who see them now and then. says: what is settled there, S: how sure they are of it.
  called(b, r) {
    const { first, men, ways, folk } = b,
      says = folk?.says ?? {},
      l = [],
      of = folk?.badge?.of ?? (says.days && says.days.of),
      thing = of && !/dead|camp/.test(of) ? of.replace(/^(a|an|the|one|their own|their) /, '') : null,
      T =
        thing &&
        thing.length < 22 &&
        !/\bthey\b/.test(thing) &&
        thing.replace(/(^| )([a-z])/g, (_, a, c) => a + c.toUpperCase());
    if (men.length > 1) {
      if (first) l.push(`${first.n}’s People`, `the House of ${first.n}`);
      if (first && men.some(m => m.why === 'born')) l.push(`the Children of ${first.n}`);
    } else {
      const m = men[0];
      if (says.days) l.push({ counts: 'the Notch Cutter', walks: 'the Ring Walker', silent: 'the Silent One', piles: 'the Stone Piler', sits: 'the Night Sitter', digs: 'the Digger', talks: T ? `the ${T} Talker` : 'the Talker', sweeps: 'the Sweeper', sings: 'the Singer in the Wood', waits: 'the Waiting One' }[says.days.is]); // prettier-ignore
      if (folk?.known) l.push({ heal: 'the Healer in the Wood', foretell: 'the Asker', judge: 'the Judge in the Wood', bury: 'the Gravedigger' }[folk.known.as]); // prettier-ignore
      if (T) l.push(`the ${T} Hermit`, `the Hermit of ${/^(a|an|the) /.test(of) ? 'the ' : ''}${T}`);
      if (ways.ate) l.push('the Eater');
      if (ways.gives >= 3) l.push('the Giver');
      if (['wolf', 'stag', 'bear', 'raven'].includes(ways.sign) && ways.skins > 0.3) l.push(`the ${ways.sign[0].toUpperCase()}${ways.sign.slice(1)} Hermit`); // prettier-ignore
      if (folk?.wear === 'masked') l.push('the One in the Mask');
      if (l.filter(Boolean).length < 2) l.push(`Old ${m.n}`);
    }
    const f = l.filter(Boolean);
    return f.length ? f[floor(f.length * r())] : null;
  }
}
