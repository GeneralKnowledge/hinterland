// Several mountains, each a Warren with its own rock, people and past, and what goes on between them: a way dug through, trade, cheating, theft, refuge, demands, war
// and peace. A second mountain is only another Warren. Nobody is anybody's enemy to begin with; whatever turns them against each other is an event, and is kept as a claim.
import { draw } from 'base/random.js';
import { Warren, DAY } from './warren.js';
import { cell, W } from './rock.js';
import { mountain } from './names.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  ROAD = 0.3; // days it takes from one gate to the other

export class Peaks {
  constructor({ seed = 1, many = 2 } = {}, s) {
    this.list = [];
    if (s) {
      this.s = s.s;
      this.list = s.warrens.map(w => new Warren({}, w));
    } else {
      this.s = { seed, day: 0, luck: {}, away: [], roads: {} };
      const r = () => draw(this.s, 'names');
      for (let i = 0; i < many; i++) {
        let called = mountain(r);
        while (this.list.some(w => w.s.called === called)) called = mountain(r);
        // one is older than the other
        this.list.push(
          new Warren({
            id: 'AB'[i] ?? 'M' + i,
            seed: seed * 131 + i * 17,
            called,
            born: i ? Math.round(8 + 22 * r()) : 0,
          }),
        );
      }
    }
    for (const w of this.list) w.world = this;
  }
  save() {
    return { s: structuredClone(this.s), warrens: this.list.map(w => w.save()) };
  }
  #r(of) {
    return draw(this.s, of);
  }
  other = w => this.list.find(o => o !== w);
  by = id => this.list.find(w => w.id === id);
  who(id) {
    for (const w of this.list) for (const l of [w.s.people, w.s.gone]) { const p = l.find(p => p.id === id); if (p) return p; } // prettier-ignore
    for (const a of this.s.away) { const p = a.party.find(p => p.id === id); if (p) return p; } // prettier-ignore
    return null;
  }
  find(id) {
    for (const w of this.list) { const e = w.s.log.find(e => e.id === id); if (e) return e; } // prettier-ignore
    return null;
  }
  home = p => this.by(p.of);
  things = id => this.by(id)?.s.things;
  // Everybody who belongs to a mountain, wherever they are.
  folk = w =>
    [...this.list.flatMap(o => o.s.people), ...this.s.away.flatMap(a => a.party)].filter(p => p.of === w.id);
  to = (w, o) =>
    (w.s.others[o.id] ??= {
      regard: 0,
      claims: [],
      met: false,
      war: null,
      asked: -99,
      raid: -99,
      trade: -99,
      truce: -99,
    });

  // ---------------------------------------------------------------- time: always whoever has the next thing to do
  advance(day, budget = 0) {
    const t = budget && performance.now(),
      until = day * DAY;
    for (let n = 0; ; n++) {
      let w = null,
        at = until;
      for (const o of this.list) {
        const q = Math.max(o.soonest(), o.s.born * DAY);
        if (q <= at) {
          at = q;
          w = o;
        }
      }
      const dawn = (Math.floor(this.s.day) + 1) * DAY,
        a = this.s.away[0],
        come = a ? a.at * DAY : 1e15;
      if (Math.min(dawn, come) <= at) {
        if (come <= dawn) this.#come(this.s.away.shift());
        else {
          this.s.day = Math.floor(this.s.day) + 1;
          this.#dawn();
        }
        continue;
      }
      if (!w) break;
      w.step(at);
      if (budget && !(n & 7) && performance.now() - t > budget) return false;
    }
    for (const w of this.list) w.s.now = Math.max(w.s.now, until);
    return true;
  }
  get now() {
    return Math.max(...this.list.map(w => w.day));
  }
  #send(party, to, errand, at) {
    this.s.away.push({ party, to: to.id, errand, at });
    this.s.away.sort((a, b) => a.at - b.at);
  }
  #come(a) {
    const w = this.by(a.to);
    if (!a.errand) {
      // home again
      for (const p of a.party) {
        Object.assign(p, {
          at: w.rock.near(w.s.gate ?? w.s.door, 6),
          act: null,
          errand: null,
          armed: false,
          load: null,
        });
        w.s.people.push(p);
        for (const t of w.s.things) if (t.at === p.id && t.lent) ((t.at = 'hoard'), (t.lent = false));
      }
      return;
    }
    for (const p of a.party) p.act = null;
    w.s.now = Math.max(w.s.now, a.at * DAY);
    w.arrive(a.party, a.errand);
  }
  // What a warren tells and asks as it goes.
  homeward(w, p) {
    this.#send([p], this.home(p), null, w.day + ROAD);
  }
  gate = w => cell(w === this.list[0] ? W - 5 : 4, 15, 44);
  // Does whoever has the bell there want a way through to the other side? Only somebody curious, or a place that is doing well.
  wants(w, bell) {
    const o = this.other(w);
    if (!o || w.s.gate || !bell || w.s.works.length > 1) return false;
    const age = w.day - w.s.born;
    if (o.s.gate) return this.s.roads.from !== w.id && w.day > this.s.roads.day + 2;
    return age > 38 && o.own.length && bell.temper.curious + 0.004 * (age - 38) > 0.75;
  }
  road(w, q) {
    const o = this.other(w);
    w.s.gate = w.rock.near(q.at, 8);
    if (w.s.gate < 0) w.s.gate = w.s.door;
    if (!o.s.gate) {
      this.s.roads = { from: w.id, day: w.day };
      w.event('road', { by: q.by, other: o.id, w: 3 }, q.why);
      return;
    }
    const e = w.event('met', { other: o.id, w: 3 }, [this.#roadOf(o)]),
      f = o.event('met', { other: w.id, w: 3 }, [this.#roadOf(o)]);
    for (const [a, b, c] of [[w, o, e], [o, w, f]]) { const q = this.to(a, b); q.met = true; q.regard = 0.25 * (this.#r('peaks') - 0.25); q.e = c.id; } // prettier-ignore
  }
  #roadOf = w => w.s.log.find(e => e.kind === 'road')?.id;

  // ---------------------------------------------------------------- once a day: what each makes of the other
  #dawn() {
    for (const w of this.list) {
      const o = this.other(w);
      if (!o || w.day < w.s.born || !w.s.others[o.id]?.met) continue;
      const q = this.to(w, o),
        bell = w.who(w.s.bell),
        here = w.own.filter(p => w.grown(p) && p.hp > 0.6 && !p.obs);
      q.regard += (0 - q.regard) * 0.004;
      for (const c of q.claims) c.w *= 0.993; // very slowly it is less bad
      q.claims = q.claims.filter(c => c.w > 0.08);
      if (!bell || !here.length) continue;
      const sore = q.claims.reduce((n, c) => n + c.w, 0);
      if (q.war) this.#warDay(w, o, q, bell, here);
      else if (sore > 0.45 && w.day - q.asked > 10 && w.day > q.truce) this.#demand(w, o, q, bell, sore);
      else if (w.day - q.trade > 7 + 6 * this.#r('trade') && q.regard > -0.45) this.#trade(w, o, q, here);
    }
  }
  #trade(w, o, q, here) {
    // whoever is curious and doesn't mind the walk goes, with what they have too much of
    const h = w.s.have,
      p = here.sort((a, b) => b.temper.curious + b.temper.brave - a.temper.curious - a.temper.brave)[
        Math.floor(this.#r('trade') * Math.min(4, here.length))
      ],
      give = Object.entries({
        caps: h.caps - w.own.length * 2,
        iron: (h.bars.iron - 3) * 6,
        copper: (h.bars.copper - 3) * 6,
        blades: (h.blades - 3) * 5,
      }).sort((a, b) => b[1] - a[1])[0];
    q.trade = w.day;
    if (give[1] < 6) return;
    const what = give[0],
      n = what === 'caps' ? 12 : 2;
    if (what === 'iron' || what === 'copper') h.bars[what] -= n;
    else h[what] -= n;
    w.stop(p);
    w.s.people = w.s.people.filter(x => x !== p);
    p.load = 'sack';
    // a greedy one fills the bars with slag
    const false_ =
      what !== 'caps' && p.temper.greedy > 0.55 && this.#r('trade') < 0.5 * p.temper.greedy - 0.25 * q.regard;
    this.#send([p], o, { kind: 'trade', from: w.id, what, n, bad: false_ }, w.day + ROAD);
  }
  // The one who came has seen everything and stands before whoever has the bell.
  deal(w, p) {
    const o = this.by(p.of),
      q = p.errand,
      mine = this.to(w, o),
      its = this.to(o, w),
      h = w.s.have,
      e = w.event('trade', { by: p.id, other: o.id, what: q.what, n: q.n, w: 1 }, [mine.e]);
    if (q.what === 'iron' || q.what === 'copper') h.bars[q.what] += q.bad ? 0 : q.n;
    else h[q.what] += q.n;
    const pay = h.caps > 20 ? 'caps' : 'coal';
    if (h[pay] >= 6) {
      h[pay] -= 6;
      o.s.have[pay] += 6;
    }
    const seen = w.s.things.filter(t => t.at === 'hoard').sort((a, b) => b.good - a.good)[0];
    if (q.bad) {
      const f = w.event('cheated', { by: p.id, other: o.id, what: q.what, n: q.n, w: 2 }, [e.id]);
      this.#claim(w, o, f, 0.4);
    } else {
      mine.regard = clamp(mine.regard + 0.07, -1, 1);
      its.regard = clamp(its.regard + 0.05, -1, 1);
    }
    if (seen && p.temper.greedy * p.temper.brave > 0.3 && this.#r('trade') < 0.3 * p.temper.greedy) {
      // it was only going to look
      seen.at = 'at ' + o.id;
      seen.took = p.id;
      const f = w.event('stolen', { by: p.id, other: o.id, what: seen.name, thing: seen.id, w: 3 }, [
        seen.e,
        e.id,
      ]);
      for (const x of w.own) w.feel(x, x.id === seen.by ? -0.9 : -0.2, f);
      this.#claim(w, o, f, 0.95, seen.id);
      return;
    }
    // makers laugh at the work of other makers
    const bell = w.who(w.s.bell);
    if (seen && bell && p.temper.proud > 0.6 && this.#r('trade') < 0.16) {
      const f = w.event('mocked', { by: p.id, other: o.id, what: seen.name, thing: seen.id, w: 2 }, [seen.e]);
      this.#claim(w, o, f, 0.2 + 0.35 * bell.temper.proud);
    }
  }
  #claim(w, o, e, n, thing) {
    const q = this.to(w, o);
    q.claims.push({ e: e.id, w: n, thing });
    q.regard = clamp(q.regard - 0.55 * n, -1, 1);
  }
  // Somebody has been cast out and goes to the other mountain, with what they know.
  refuge(w, p, e) {
    const o = this.other(w);
    if (!o || !w.s.others[o.id]?.met || p.of !== w.id) return false;
    p.was = w.id;
    p.of = o.id;
    p.crew = Math.floor(this.#r('peaks') * o.s.crews.length);
    p.cast = e.id;
    this.#send([p], o, null, w.day + ROAD);
    const f = o.event('taken in', { by: p.id, other: w.id, w: 2 }, [e.id]);
    if (e.kind === 'cast out' && this.#r('peaks') < 0.6)
      this.#claim(w, o, w.event('sheltered', { by: p.id, other: o.id, w: 2 }, [e.id, f.id]), 0.3);
    return true;
  }
  // They ask for it back, or for something in its place, before anybody takes up a blade.
  #demand(w, o, q, bell, sore) {
    const c = [...q.claims].sort((a, b) => b.w - a.w)[0],
      their = o.who(o.s.bell),
      t = c.thing && w.s.things.find(t => t.id === c.thing),
      e = w.event('demand', { by: bell.id, other: o.id, thing: t?.id, what: t?.name, w: 2 }, [c.e]);
    q.asked = w.day;
    const strong = this.might(o) / Math.max(1, this.might(w)),
      no =
        (their ? 0.5 * their.temper.proud + 0.35 * their.temper.greedy - 0.45 * their.temper.kind : 0) +
        0.35 * (strong - 1) -
        0.3 * this.to(o, w).regard +
        0.35 * (this.#r('peaks') - 0.5) +
        (t ? 0.15 * t.good : 0);
    if (no < 0.28) {
      o.event('paid', { by: their?.id, other: w.id, thing: t?.id, what: t?.name, w: 2 }, [e.id]);
      const f = w.event('settled', { other: o.id, thing: t?.id, what: t?.name, w: 2 }, [e.id]);
      if (t) t.at = 'hoard';
      else {
        o.s.have.caps = Math.max(0, o.s.have.caps - 15);
        w.s.have.caps += 15;
      }
      q.claims = q.claims.filter(x => x !== c);
      q.regard = clamp(q.regard + 0.2, -1, 1);
      for (const p of w.own) w.feel(p, 0.15, f);
      return;
    }
    const f = o.event('refused', { by: their?.id, other: w.id, thing: t?.id, what: t?.name, w: 2 }, [e.id]);
    q.regard = clamp(q.regard - 0.25, -1, 1);
    // is it worth dying for? The one who has the bell decides, and how sore they all are
    const go =
      0.5 * bell.temper.hot +
      0.45 * bell.temper.proud +
      0.25 * bell.temper.brave -
      0.35 * bell.temper.kind +
      0.35 * sore +
      0.25 * Math.min(1.5, 1 / strong) -
      0.45 * this.#r('peaks');
    if (go > 0.52) {
      const g = w.event('war', { by: bell.id, other: o.id, thing: t?.id, what: t?.name, w: 3 }, [c.e, f.id]);
      o.event('war came', { by: bell.id, other: w.id, thing: t?.id, what: t?.name, w: 3 }, [f.id]);
      q.war = { e: g.id, since: w.day, thing: t?.id, claim: c.e, raids: 0, dead: 0, killed: 0 };
      const r = this.to(o, w);
      r.regard = -0.8;
      r.war ??= { e: g.id, since: w.day, raids: 0, dead: 0, killed: 0, answer: true };
    } else {
      const g = w.event('swallowed', { by: bell.id, other: o.id, w: 2 }, [f.id]);
      for (const p of w.own) if (p.temper.proud > 0.6) (w.like(p, bell, -0.25), w.feel(p, -0.15, g));
    }
  }
  might(w) {
    let n = 0;
    for (const p of this.folk(w)) if (w.grown(p) && p.hp > 0.5) n += 0.4 + p.temper.brave;
    return (
      n +
      0.5 * w.s.have.blades +
      w.s.things.filter(t => t.at === 'hoard').reduce((a, t) => a + t.bite * 0.6, 0)
    );
  }
  #warDay(w, o, q, bell, here) {
    const r = q.war,
      their = this.to(o, w),
      grown = this.folk(w).filter(p => w.grown(p)).length,
      tired = r.dead / Math.max(4, grown) + 0.012 * (w.day - r.since) - 0.15 * bell.temper.hot;
    if (
      tired > 0.42 ||
      w.day - r.since > 45 ||
      (r.done && their.war?.answer && this.#r('peaks') < 0.35 + 0.3 * bell.temper.kind)
    )
      return this.peace(
        w,
        o,
        r.done ? 'had what it came for' : tired > 0.42 ? 'tired' : 'nobody could say what for',
      );
    if (
      w.day - q.raid < 2.5 + 3 * this.#r('peaks') ||
      this.s.away.some(a => a.errand?.kind === 'raid') ||
      w.s.battle ||
      o.s.battle
    )
      return;
    const l = here.filter(p => p.temper.brave > 0.35).sort((a, b) => b.temper.brave + b.temper.hot - a.temper.brave - a.temper.hot).slice(0, Math.min(9, Math.max(3, Math.floor(here.length * 0.4)))); // prettier-ignore
    if (l.length < 3) return;
    q.raid = w.day;
    r.raids++;
    const goal =
        r.thing && !r.done
          ? 'thing'
          : o.s.spots.some(q => q.sprout) && this.#r('peaks') < 0.45
            ? 'cradle'
            : this.#r('peaks') < 0.6
              ? 'anvil'
              : 'kettle',
      e = w.event(
        'raid',
        {
          by: l[0].id,
          who: l.map(p => p.id),
          other: o.id,
          what: goal,
          thing: goal === 'thing' ? r.thing : undefined,
          w: 2,
        },
        [r.e],
      );
    // the best things go to the bravest
    const arms = w.s.things.filter(t => t.at === 'hoard' && t.bite > 1.8);
    for (const p of l) {
      const t = arms.shift();
      if (t) ((t.at = p.id), (t.lent = true));
      else if (w.s.have.blades > 0) {
        w.s.have.blades--;
        p.armed = true;
      }
      w.stop(p);
      w.s.people = w.s.people.filter(x => x !== p);
    }
    this.#send(l, o, { kind: 'raid', from: w.id, goal, claim: r.claim, e: e.id }, w.day + ROAD);
  }
  // Raiders have got where they were going.
  reached(w, p, b) {
    const o = this.by(p.of),
      q = this.to(o, w);
    b.won = true;
    if (b.goal === 'thing') {
      const t = o.s.things.find(t => t.id === q.war?.thing);
      if (t) {
        t.at = 'hoard';
        const e = o.event('won back', { by: p.id, other: w.id, thing: t.id, what: t.name, w: 3 }, [b.e]);
        p.because = e.id;
        p.by ??= e.id;
        for (const x of this.folk(o)) o.feel(x, 0.4, e);
        if (q.war) q.war.done = true;
        q.claims = q.claims.filter(c => c.thing !== t.id);
      }
    } else if (b.goal === 'cradle' && w.s.spots.some(q => q.sprout)) {
      // what is in the bed is carried off, and grows up on the other side
      const s = w.s.spots.find(q => q.sprout),
        c = s.sprout,
        to = o.s.spots.find(q => q.kind === 'cradle' && !q.sprout),
        e = w.event('bed robbed', { by: p.id, other: o.id, w: 3 }, [b.e]);
      s.sprout = null;
      s.rich = 0.5;
      if (to) to.sprout = { ...c, care: {}, last: o.day, stolen: w.id, e: e.id };
      for (const x of w.own) w.feel(x, -0.35, e);
      this.#claim(w, o, e, 0.6);
      if (q.war && !q.war.thing) q.war.done = true;
    } else {
      const s = w.spots(b.goal)[0];
      if (s) s.broken = true;
      const n = Math.min(3, w.s.have.bars.iron);
      w.s.have.bars.iron -= n;
      o.s.have.bars.iron += n;
      const e = w.event('sacked', { by: p.id, other: o.id, what: b.goal, w: 2 }, [b.e]);
      for (const x of w.own) w.feel(x, -0.2, e);
      if (q.war && !q.war.thing) q.war.done = true;
    }
  }
  slain(w, p, by, e) {
    // one more thing that has to be paid for
    const home = this.by(p.of),
      o = p.of === w.id ? this.by(by.of) : w,
      mine = this.to(home, o),
      its = this.to(o, home);
    if (mine.war) mine.war.dead++;
    if (its.war) its.war.killed++;
    const f =
      home === w
        ? e
        : home.event('died', { by: p.id, how: 'slain', to: by.id, other: o.id, w: 3, there: true }, [e.id]);
    this.#claim(home, o, f, 0.16);
    for (const x of this.folk(home))
      if (home.tie(x, p) > 0.4) x.temper.hot = Math.min(1, x.temper.hot + 0.05);
    by.because ??= e.id;
  }
  fought(w, b) {
    const o = this.by(b.other);
    w.event(
      'fought off',
      {
        other: o.id,
        n: b.slain,
        what: b.won ? 'they had what they came for' : 'they got nothing',
        won: !!b.won,
        lost: b.lost,
        w: 2,
      },
      [b.e],
    );
  }
  peace(w, o, why) {
    const q = this.to(w, o),
      r = this.to(o, w),
      dead = (q.war?.dead ?? 0) + (r.war?.dead ?? 0);
    for (const [a, b, c] of [
      [w, o, q],
      [o, w, r],
    ]) {
      // prettier-ignore
      const e = a.event('peace', { other: b.id, what: why, n: dead, days: Math.round(w.day - (c.war?.since ?? w.day)), w: 3 }, [c.war?.e]);
      c.war = null;
      c.truce = w.day + 30;
      c.regard = clamp(c.regard + 0.35, -0.5, 1);
      for (const x of c.claims) x.w *= 0.45;
      for (const p of a.own) a.feel(p, 0.25, e);
    }
  }
}
