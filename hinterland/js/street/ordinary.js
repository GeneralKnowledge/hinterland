// The ordinary part of a street's day: what those do who are not sent anywhere. They open and sweep and count, eat, mend, look in on each other, go out to a grave; each for a
// reason that is so that morning (base/ordinary.js says what there is to do and how it is told). One person has one day, and what does not go into it is not done: whoever sits
// with somebody who is ill does not sweep, and tomorrow there is twice as much to sweep.
//
//   lay(l, { go, in, at, long })   the day of everybody in l who keeps no workshop first, then of those who do, who know by then who is coming
//   did(id, task, x)               it is done, if they really were at it: only now is the floor clean and the penny spent
//   night()                        what gathers in a day: dirt, washing, a chair that breaks
//   born(p, h), died(p, h), tells(p, more)
// Kept: with a household `due` { dirt, wash, worn: days; made: what has been finished and not set out; broke: a thing; need: { it, from: trade, day }; words: when they last quarrelled };
// with a person `kin`: [parents], `lost`: [{ who, name, day }], `been`: { who or what: the day they last saw to it }.
// Little of it is written down: that somebody swept is no story. What is given is, as elsewhere on the street.
import { hash } from 'base/random.js';
import { atWork } from 'base/trades.js';
import { best, DOES, nth, tells } from 'base/ordinary.js';

const { min, max, floor } = Math,
  YEAR = 96,
  NOON = 0.46,
  HOME = 0.77, // the sun goes down then
  EAT = 0.022,
  FORGETS = 0.06, // on so many days what was to be taken along is still on the table
  // what wears out in a house, and who on a street makes another
  NEEDS = { weaver: 'cloth for a shirt', cobbler: 'new shoes', potter: 'a new pot', chandler: 'candles', cooper: 'a new bucket' }, // prettier-ignore
  GREETS = 0.0022, // not five seconds
  PAYS = 3, // pence, for any of them
  BREAKS = ['a chair', 'a stool', 'the door', 'a shutter', 'the table', 'the bed', 'a shelf'],
  ill = p => p.ill > 0;

export class Daily {
  constructor(street) {
    this.S = street;
  }
  get s() {
    return this.S.s;
  }
  r() {
    return this.S.r('ordinary');
  }
  due(h) {
    return (h.due ??= { dirt: floor(hash(+h.id.slice(1), 1, 6101) * 4), wash: floor(hash(+h.id.slice(1), 2, 6101) * 8), worn: floor(hash(+h.id.slice(1), 3, 6101) * 12) }); // prettier-ignore
  }
  tells(p, more) {
    return tells(more);
  }
  // How many days it is since somebody last saw to it.
  since(p, what, never = 30) {
    return this.s.d - (p.been?.[what] ?? this.s.d - never);
  }
  name(id) {
    return this.s.people[id]?.name;
  }

  // ---- who belongs to whom
  born(p, h) {
    if (this.S.age(p) < 14) p.kin = this.S.grown(h).filter(q => q !== p && !q.learns).slice(0, 2).map(q => q.id); // prettier-ignore
  }
  // Called while they are still in the book: whoever lived with them, or is their parent or child, misses them.
  died(p, h) {
    for (const q of Object.values(this.s.people))
      if (q !== p && (q.home === h.id || q.kin?.includes(p.id) || p.kin?.includes(q.id))) q.lost = [...(q.lost ?? []), { who: p.id, name: p.name, day: this.s.d }].slice(-3); // prettier-ignore
  }

  // ---- what gathers
  night() {
    const { S, s } = this;
    if (S.set.past?.()) return;
    for (const h of S.houses) {
      if (h.home === null) continue;
      const d = this.due(h);
      d.dirt += S.foul > 0.6 ? 2 : 1;
      d.wash += 0.4 + 0.25 * h.folk.length;
      d.worn += 0.3 + 0.25 * h.folk.length;
      if (!d.broke && this.r() < 0.03) d.broke = BREAKS[floor(this.r() * BREAKS.length)];
      if (!d.need && this.r() < 0.06) {
        const l = Object.keys(NEEDS).filter(k => k !== h.trade);
        d.need = { from: l[floor(this.r() * l.length)], day: s.d };
      }
    }
    for (const p of Object.values(s.people)) {
      if (p.been) for (const k in p.been) if (s.d - p.been[k] > 60) delete p.been[k];
      if (p.lost) p.lost = p.lost.filter(q => s.d - q.day <= 6 * YEAR);
      if (p.lost && !p.lost.length) delete p.lost;
    }
  }

  // ---- laying out
  lay(l, put) {
    const { S, s } = this;
    if (S.set.past?.()) return; // nobody will ever ask what those of the years before the game had for lunch
    // a whole day with the shutters down: bread is baked all the same, and the others are people who have a day to themselves
    if (s.shut) for (const q of l) q.works &&= q.h.trade === 'baker';
    this.put = put;
    this.meets = {}; // who has somebody coming, or something that has to be at its time: [{ u, long, far, task, why, of }]
    this.open = new Map(l.map(q => [q.p.id, q])); // whose day is not laid out yet
    this.asked = new Set(); // about which theft somebody is going to ask today
    this.called = new Set(); // children who have been called in
    for (const t of s.todo) {
      if (t[1] === 'asks') {
        const p = this.#in(s.houses[t[3]]),
          lord = s.houses[t[2]] && S.head(s.houses[t[2]]);
        if (p && lord) this.#meet(p, t[0], 0.014, p.bold > 0.4 ? 'answers' : 'hides', 'rent', lord.name);
      } else if (t[1] === 'bring') {
        const o = s.orders.find(o => o.id === t[3]),
          h = o && s.houses[o.to],
          p = h && this.#in(h);
        if (p && t[2] !== p.id) this.#meet(p, t[0] - 0.003, 0.012, 'unloads', 'delivery', this.name(t[2]));
      }
    }
    this.letters = s.log.filter(
      e => (e.kind === 'a letter came' || e.kind === 'a letter went') && s.d - floor(e.day) === 1,
    );
    this.stolen = s.log.filter(e => e.kind === 'something is missing' && s.d - e.day < 4 && s.people[e.by]);
    this.sick = Object.values(s.people).filter(ill);
    this.stalls = S.spots().filter((q, i) => s.todo.some(t => t[1] === 'up' && t[3] === i));
    // what one can talk about: whatever has become of somebody since the day before yesterday, and whose house had a part in it
    this.news = s.log.filter(e => e.w > 1 && s.d - e.day < 4).map(e => {
      const l = [e.who, e.by, e.to].map(i => s.people[i]).filter(Boolean);
      return { id: e.id, name: e.name ?? l[0]?.name, in: l.map(q => q.home) };
    }).filter(e => e.name); // prettier-ignore
    // whoever goes from door to door is asked first, so that the others know who is coming
    const calls = q => S.head(q.h) === q.p && (q.h.trade === 'guard' || S.rank(q.h) === 'seat'),
      order = q => (q.works ? 1 : calls(q) ? -1 : 0) + hash(q.p.id, s.d, 6102);
    for (const q of l.sort((a, b) => order(a) - order(b))) {
      this.open.delete(q.p.id);
      this.#day(q);
    }
    this.put = this.meets = this.open = null;
  }
  // Who of a house answers the door today, of those whose day can still be changed: whoever keeps the shop first.
  #in(h) {
    if (!h) return null;
    const l = h.folk.map(i => this.open.get(i)).filter(Boolean);
    return (l.find(q => q.works) ?? l[0])?.p ?? null;
  }
  // The moment two meet who know each other: a hand, or arms round each other, both at once; then they talk.
  // w: the last stretch of whoever has come, who stands `near` before them; talks: where they step back to
  #greets(w, how, back) {
    this.greet = { w, how };
    const { p, at } = back,
      [, v, x, z, act, more] = w;
    w[4] = how;
    w[5] = { ...more, greets: true };
    at ? this.put.go(p, v + GREETS, at, act, more) : this.s.way[p.id].push([...[v + GREETS, v + GREETS].map(q => Math.round(q * 1e5) / 1e5), x, z, act, more]); // prettier-ignore
  }
  #meet(p, u, long, task, why, of, more) {
    const l = (this.meets[p.id] ??= []);
    if (u < this.s.way[p.id].at(-1)[1] + 0.012 || u < 0.17) return false;
    if (l.some(m => u < m.u + m.long + 0.02 && u + long > m.u - 0.02)) return false;
    l.push({ u, long, task, why, of, ...more });
    l.sort((a, b) => a.u - b.u);
    return true;
  }
  // One stretch: where, how it looks there, and that it is done at its end.
  #does(p, u, at, long, task, why, more = {}, x) {
    const { in: inside, act = DOES[task].act ?? 'idle-subtle', ...o } = more;
    if (!inside && DOES[task].seat) o.seat = DOES[task].seat;
    if (this.carry) o.carries = this.carry; // what they have bought goes home with them, or wherever they go first
    this.carry = null;
    u = this.put.go(p, u, at, inside ? 'in' : act, { ...(inside ? { in: true } : {}), ...o, task, why });
    this.put.at(min(u + long, 0.92), 'did', p.id, task, x);
    return u + long;
  }
  #day({ p, h, u, works }) {
    let stuff = works && (h.trade === 'baker' || h.stuff > 0);
    const { S, s } = this,
      { put } = this,
      meets = this.meets[p.id] ?? [],
      done = new Set(),
      baker = h.trade === 'baker' && works,
      late = S.bawdy.works(p.id), // whoever works under the red lantern has eaten before it is lit
      last = late ? 0.6 : baker ? 0.795 : min(HOME, 0.66 + 0.07 * hash(p.id, 5, 6103) + 0.03 * this.r()), // who works long hours does so every day
      pos = () => s.way[p.id].at(-1),
      home = (u, long, task, why) => this.#does(p, u, S.door(h), long, task, why, { in: true, room: { supper: 'table', sleeps: 'sleep' }[task] ?? 'hearth' }); // prettier-ignore
    s.busy[p.id] = 1;
    u = max(u, pos()[1] + 0.008);
    if (works) {
      u = this.#does(p, u, S.front(h, 0.9, 0.4), 0.007, 'opens', 'morning', { yaw: S.face(h, true) });
    }
    // whoever had the lantern last night goes to bed when the others get up
    if (S.nights?.includes(p)) u = home(u, max(0.1, 0.33 + 0.05 * this.r() - u), 'sleeps', 'watch');
    for (let k = 0; k < 26 && u < last; k++) {
      const m = meets[0];
      if (m && m.u - u < 0.02) {
        meets.shift();
        if (m.u + m.long > u) u = this.#kept(p, h, max(u, m.u - 0.004), m);
        continue;
      }
      const gap = (m ? m.u : works || late ? last + 0.02 : 0.84) - u,
        l = this.#wants(p, h, u, { works, stuff, baker, done, expects: m, last }),
        o = best(l, gap);
      if (!o) {
        // nothing that has to be done goes into what is left of the time
        u = works ? this.#does(p, u, S.front(h, 1, 1.2), max(0.006, min(gap - 0.012, 0.05)), 'rests', m ? 'waits' : 'done', { yaw: S.face(h) }) : home(u, max(0.01, min(gap - 0.012, 0.09)), 'hearth', 'nothing'); // prettier-ignore
        continue;
      }
      if (!o.again) done.add(o.task);
      if (works && o.task === 'tends' && u > 0.5) {
        // the shop is shut for today, and what is left of it goes as it would for anybody
        u = this.#does(p, u, S.front(h, 0.9, 0.4), 0.007, 'closes', 'ill', {
          yaw: S.face(h, true),
          of: o.of,
        });
        works = stuff = false;
      }
      u = o.does(u, o);
    }
    if (works && u < HOME + 0.03)
      u = this.#does(p, u, S.front(h, 0.9, 0.4), 0.007, 'closes', 'evening', { yaw: S.face(h, true) });
    this.carry = null;
    this.knows = null;
    // the evening
    if (u < HOME && !baker && !late) {
      const o = this.#evening(p, h, u);
      if (o) u = o;
    }
    void put;
    if (pos()[5]?.in && pos()[5].task === 'supper') return;
    home(max(u, pos()[1] + 0.004), 0.05, 'supper', 'hungry');
  }
  // What was agreed for an hour, or simply happens then.
  #kept(p, h, u, m) {
    const { S, s, put } = this,
      of = m.of && { of: m.of };
    if (m.task === 'hides')
      return this.#does(p, u, S.door(h), m.long + 0.01, 'hides', m.why, { in: true, room: 'does', ...of });
    if (m.at) {
      // something has to be taken to somebody who cannot come for it
      this.carry = m.carry;
      const far = this.put.long(p.id, s.way[p.id].at(-1), m.at) / (1.25 * S.set.secs); // they may be nearer by now than the door is
      return this.#does(p, max(u, m.by - far - 0.002), m.at, 0.006, m.task, m.why, { yaw: 'any', ...of });
    }
    const w = m.with; // whoever has come, if they greet each other
    if (w) {
      const at = S.front(h, 1, 0.9),
        v = this.put.go(p, max(u, m.u - 0.008), at, 'idle-listening', {
          yaw: S.face(h),
          task: m.task,
          why: m.why,
          ...of,
        });
      if (v <= w.w[1]) {
        const l = s.way[p.id],
          [, , x, z, act, more] = l.at(-1),
          at = w.w[1];
        l.push([at, at, x, z, w.how, { ...more, greets: true }]);
        l.push(
          [at + GREETS, at + GREETS, x, z, act, more].map((q, i) => (i < 2 ? Math.round(q * 1e5) / 1e5 : q)),
        );
      } else w.w[4] = 'idle-talking'; // they stand there and knock
      const e = max(v, m.u) + m.long;
      put.at(e, 'did', p.id, m.task, m.x);
      return e;
    }
    const at = { unloads: [1.4, -1.9], serves: [1.1, -1.2], refuses: [1.1, -1.2] }[m.task] ?? [1, 0.9];
    return this.#does(p, u, S.front(h, ...at), m.long, m.task, m.why, { yaw: S.face(h), ...of }, m.x); // whoever listened has heard it
  }
  // Everything somebody could do now, and how much it presses. Nobody is the same: each has a leaning for some of it and against some, and keeps it.
  #wants(p, h, u, { works, stuff, baker, done, expects, last }) {
    const { S, s } = this,
      d = this.due(h),
      age = S.age(p),
      l = [],
      { home: door } = h,
      others = S.grown(h).filter(q => q !== p),
      front = (out, aside) => S.front(h, out, aside),
      face = S.face(h),
      rainy = this.rainy,
      // a thing done before the own door or behind it
      here = (task, why, urge, long, more, x) => l.push({ task, why, urge, long, does: v => this.#does(p, v, more?.in ? S.door(h) : front(...(more?.at ?? [1.2, 0.8])), long, task, why, { yaw: face, ...strip(more) }, x) }), // prettier-ignore
      // and one for which one goes somewhere
      there = (task, why, urge, at, long, more, x, after) => {
        if (urge <= 0) return;
        const w = s.way[p.id].at(-1),
          far = (this.put.long(p.id, w, at) * 1.05) / (1.25 * S.set.secs) + 0.004;
        l.push({ task, why, urge, long, far, does: v => {
          const e = this.#does(p, v, at, long, task, why, more, x);
          after?.(e - long);
          return e;
        } }); // prettier-ignore
      };
    void door;
    // ---- somebody at home is ill
    const sick = h.folk.map(i => s.people[i]).find(q => q !== p && ill(q));
    if (sick && !done.has('tends')) here('tends', 'ill', works ? (baker ? 0 : u > 0.5 ? 0.8 : 0.3) : 0.85, 0.07 + 0.04 * this.r(), { in: true, of: sick.name, room: 'hearth' }), (l.at(-1).of = sick.name); // prettier-ignore
    else if (sick && !works && u > 0.5 && !done.has('tends again')) l.push({ task: 'tends again', urge: 0.5, long: 0.06, does: v => this.#does(p, v, S.door(h), 0.06, 'tends', 'ill', { in: true, of: sick.name, room: 'sleep' }) }); // prettier-ignore
    // the morning after
    if (u < 0.3 && !done.has('sick') && this.since(p, 'tavern') === 1 && hash(p.id, s.d, 6105) < 0.3) here('sick', 'ale', 1, 0.006, { at: [1.1, 1.5] }); // prettier-ignore
    // ---- noon
    if (u > NOON - 0.035 && u < NOON + 0.1 && !done.has('ate')) {
      const post = s.way[p.id].at(-1)[5]?.task === 'guards' && (done.has('lunch') || done.has('forgot')), // whoever is at home by then eats there
        poor = h.bread < h.folk.length * 0.5 && h.coin < 1.5,
        stalls = s.market && !s.shut && !works && h.coin > 8 && this.stalls.length,
        urge = 0.9,
        ate = o => l.push({ ...o, task: 'ate', urge });
      if (poor) ate({ long: 0.015, does: v => this.#does(p, v, front(1, 1.6), 0.015, 'fasts', 'poor', { yaw: face }) }); // prettier-ignore
      else if (post) ate({ long: EAT, far: 0.01, does: v => this.#packed(p, h, v, done.has('forgot')) }); // prettier-ignore
      else if (works && (baker || !others.some(q => !ill(q)) || (expects && expects.u - u < 0.06))) ate({ long: EAT, does: v => this.#does(p, v, front(0.8, -0.6), EAT, 'counter', expects && !baker ? 'customer' : 'alone', { yaw: face }) }); // prettier-ignore
      else if (stalls && this.r() < 0.4 + (h.bread < h.folk.length ? 0.3 : 0)) {
        const at = this.stalls[floor(this.r() * this.stalls.length)];
        ate({ long: EAT, far: 0.03, does: v => this.#does(p, v, near(at, 1.5, p.id), EAT, 'stall', h.bread < h.folk.length ? 'bread' : 'market', { yaw: look(at) }, 1) }); // prettier-ignore
      } else ate({ long: EAT + 0.01, does: v => this.#does(p, v, S.door(h), EAT + 0.01, 'lunch', 'hungry', { in: true, room: 'table' }) }); // prettier-ignore
    }
    // ---- the work
    if (S.nights?.includes(p) || (h.trade === 'guard' && S.head(h) === p))
      this.#guards(p, h, u, { l, done, there, here });
    if (S.rank(h) === 'seat' && S.head(h) === p) this.#lets(p, h, { done, there, here });
    if (h.trade === 'weaver' && (d.made ?? 0) >= 2 && !done.has('treads'))
      here('treads', 'trade', 0.46, 0.03, { at: [1.2, -1.6] }); // what has come off the loom
    if (stuff && !baker) {
      const long = 0.055 + 0.06 * this.r();
      l.push({ task: 'works', again: true, urge: 0.42, long: 0.03, does: v => this.#does(p, v, front(1.1, -2.2), max(0.02, min(long, last - v, expects ? expects.u - v - 0.012 : 1)), 'works', 'trade', { yaw: face, act: atWork(h.trade, hash(p.id, s.d, 6031 + floor(v * 20))) }) }); // prettier-ignore
      if ((d.made ?? 0) >= 4 && !done.has('arranges'))
        here('arranges', 'made', 0.5, 0.012, { at: [1.3, -1] });
    }
    if (works && !done.has('counts')) {
      const low = baker ? s.shop.sacks < 2 : h.stuff <= 1,
        rent = S.rank(h) === 'tenant' && (((s.d + 1) % 8) + 8) % 8 === S.RENTDAY && h.coin < 3 * S.rent;
      if (low || rent) here('counts', rent ? 'rent' : 'low', 0.55, 0.012, { at: [0.8, -1.4] });
    }
    if (works && !done.has('accounts')) {
      const owes = s.debts.find(q => q.owed === h.id && s.houses[q.owes]);
      if (owes && this.since(p, 'accounts') > 5) here('accounts', 'owed', 0.5, 0.016, { at: [0.8, -1.4], of: S.head(s.houses[owes.owes]).name }, 'accounts'); // prettier-ignore
    }
    if (baker) {
      if (!done.has('cleans') && u > 0.28) here('cleans', 'baked', 0.6, 0.02, { at: [1, 3] });
      if (!done.has('kneads') && u > 0.69) here('kneads', 'tomorrow', 0.9, 0.05, { in: true });
      l.push({ task: 'sells', again: true, urge: 0.42, long: 0.02, does: v => this.#does(p, v, front(0.6, 1.9), max(0.02, min(0.07 + 0.05 * this.r(), last - v, expects ? expects.u - v - 0.012 : 1)), 'sells', v < 0.55 ? 'bread' : 'waits', { yaw: face }) }); // prettier-ignore
    } else if (works && !stuff && !done.has('asks'))
      there('asks', 'out', 0.8, S.set.store, 0.012, { yaw: 'any' });
    // whoever lives by something else and has a pair of hands
    if (!works && !done.has('works')) {
      if (h.trade === 'spinner') l.push({ task: 'works', again: true, urge: 0.4, long: 0.04, does: v => this.#does(p, v, front(0.8, 1.9), 0.06 + 0.07 * this.r(), 'works', 'trade', { yaw: face, act: 'sit-ground-idle' }) }); // prettier-ignore
      else if ((h.trade in S.crafts && h.stuff > 0) || h.trade === 'baker') here('works', 'helps', 0.36 + 0.1 * this.#leans(p, 'works'), 0.09 + 0.06 * this.r(), { in: true }); // prettier-ignore
    }
    // ---- the house
    const own = works ? 0.72 : 1; // whoever keeps a shop leaves more of it to the others
    const house = (task, why, urge, long, more, x) => !done.has(task) && here(task, why, urge * own * (0.85 + 0.35 * this.#leans(p, task)), long, more, x); // prettier-ignore
    if (d.bed !== s.d && u < 0.3) house('bed', 'morning', 0.62, 0.008, { in: true, room: 'does' });
    const small = h.folk.map(i => s.people[i]).find(q => S.age(q) < 4 && !ill(q));
    if (small && (p.kin?.[0] === undefined || !small.kin || small.kin.includes(p.id))) house('minds', 'small', u > 0.3 ? 0.5 : 0.3, 0.035, { in: true, room: 'does', of: small.name }); // prettier-ignore
    if (d.dirt >= 2) house('sweeps', S.foul > 0.6 ? 'street' : works && u > 0.5 ? 'closing' : 'dirt', min(0.9, 0.22 * d.dirt) * (works ? 1.3 : 1), 0.012, { at: [1.4, -0.4] }); // prettier-ignore
    if (d.wash > 7 && !rainy) house('washes', 'dirty', min(0.8, 0.065 * d.wash), 0.05, { at: [1.5, 1.9] });
    if (d.worn > 9) house('mends', 'worn', min(0.7, 0.045 * d.worn), 0.05, { at: [0.8, 1.9] });
    if (d.broke && !rainy) house('repairs', 'broken', 0.5, 0.035, { at: [1.3, 1.6], it: d.broke });
    if (!works && u > 0.58 && others.length + h.folk.length > 2 && !done.has('cooks')) here('cooks', 'supper', 0.55 + 0.2 * this.#leans(p, 'cooks'), 0.05, { in: true, room: 'cook' }); // prettier-ignore
    // ---- the others
    this.#people(p, h, u, { done, own, there, works, others });
    // ---- and if there is nothing
    if (age > 58 && !works) here('rests', 'old', 0.38, 0.06 + 0.04 * this.r(), { at: [0.9, 1.7] });
    else if (!works && !done.has('rests') && !rainy) here('rests', 'done', 0.2 + 0.15 * this.#leans(p, 'rests'), 0.03 + 0.03 * this.r(), { at: [1.2, 1.7] }); // prettier-ignore
    if (!works && s.market && !s.shut && !done.has('browses') && this.stalls.length) {
      const at = this.stalls[floor(this.r() * this.stalls.length)];
      there('browses', 'market', 0.25 + 0.25 * this.#leans(p, 'browses'), near(at, 1.7, p.id + 1), 0.015, { yaw: look(at) }); // prettier-ignore
    }
    return l;
  }
  // Where the guard of a street stands by day: inside the gate, where everybody comes past.
  #post() {
    return this.S.within(7, 3);
  }
  // What somebody eats who may not go home for it. If it was forgotten, whoever of the house is free brings it; if nobody is, they go without.
  #packed(p, h, v, forgot) {
    const { S } = this,
      at = this.#post(),
      eats = (v, why) => this.#does(p, v, at, EAT, 'packed', why, { yaw: 'gutter', gear: 'none' });
    if (!forgot) return eats(v, 'post');
    const goes = (this.put.long(p.id, [0, 0, ...S.door(h)], at) * 1.05) / (1.25 * S.set.secs) + 0.004,
      q = [...this.open.values()].find(o => o.h === h && !o.works && S.age(o.p) >= 8 && !ill(o.p) && !S.nights?.includes(o.p) && this.#meet(o.p, v + 0.006 - goes, goes + 0.008, 'brings', 'forgot', p.name, { at: [at[0] + 0.9, at[1] + 0.5], carry: 'dinner', by: v + 0.006 })); // prettier-ignore
    if (!q) return this.#does(p, v, at, EAT, 'fasts', 'forgot', { yaw: 'gutter', gear: 'spear' });
    return eats(this.#does(p, v, at, 0.01, 'awaits', 'lunch', { yaw: 'gutter', gear: 'spear', of: q.p.name }), 'forgot'); // prettier-ignore
  }
  // Whoever has their dinner beside them and has not eaten it yet: that stretch of their day, or nothing.
  lunch(id) {
    const { s } = this,
      w = s.way[id]?.find(w => w[5]?.task === 'packed');
    return w && w[5].why === 'post' && w[0] > s.u && s.way[id].findLast(w => w[1] <= s.u)?.[5]?.task === 'guards' ? w : null; // prettier-ignore
  }
  // Somebody has taken it.
  robs(id) {
    const w = this.lunch(id);
    if (!w) return false;
    w[4] = DOES.fasts.act;
    Object.assign(w[5], { task: 'fasts', why: 'gone' });
    return true;
  }
  // Somebody of the guard by day. Whoever was out all night stands there for an hour or two, the others until it gets dark; what has happened on the street comes before that.
  #guards(p, h, u, { l, done, there, here }) {
    const { S, s } = this,
      spear = { gear: 'spear', yaw: 'any' },
      tired = S.nights?.includes(p);
    // one of them asks, and not every one who carries a spear
    const asked = e => this.asked.has(e.id) || Object.values(s.people).some(o => o.been?.['t' + e.id]),
      e = this.stolen.find(e => s.people[e.by].home !== h.id && !asked(e)),
      q = e && S.of(s.people[e.by]);
    if (tired && !done.has('reports') && this.stolen.some(e => s.d - e.day < 1.5)) there('reports', 'theft', 0.72, S.town(0.4), 0.014, spear); // prettier-ignore
    if (q && q.home !== null && !done.has('inquires')) there('inquires', 'theft', 0.7, S.front(q, 1.9, 0.9), 0.016, { gear: 'spear', yaw: S.face(q, true), of: s.people[e.by].name }, 't' + e.id, v => this.asked.add(e.id) && this.#in(q) && this.#meet(this.#in(q), v, 0.016, 'answers', 'theft', p.name)); // prettier-ignore
    const loud =
      !done.has('warns') &&
      S.houses.find(
        q => q !== h && q.home !== null && q.due?.words === s.d - 1 && this.since(p, 'w' + q.id) > 20,
      );
    if (loud) there('warns', 'words', 0.5, S.front(loud, 1.9, 0.9), 0.01, { gear: 'spear', yaw: S.face(loud, true), of: S.head(loud).name }, 'w' + loud.id, v => this.#in(loud) && this.#meet(this.#in(loud), v, 0.01, 'answers', 'words', p.name)); // prettier-ignore
    if (!done.has('oils') && this.since(p, 'oils') > 5) here('oils', 'rust', 0.48, 0.02, { at: [1, 1.5] }, 'oils'); // prettier-ignore
    if (u > 0.72) return;
    if (!done.has('patrols')) {
      const why = this.stolen.length ? 'theft' : s.market && !s.shut ? 'market' : 'day',
        side = hash(p.id, s.d, 6106) < 0.5 ? -1.7 : 1.7,
        { long } = S.set.along;
      l.push({ task: 'patrols', why, urge: why === 'day' ? 0.4 : 0.55, long: 0.03, far: 0.03, does: v => {
        for (const k of [0.3, 0.6, 0.9, 0.5]) v = this.#does(p, v, S.on(side, long * k), 0.005, 'patrols', why, { ...spear, slow: 1 });
        return v;
      } }); // prettier-ignore
    }
    const n = tired ? 1 : 4;
    if (!done.has('gate' + n)) {
      const long = 0.06 + 0.05 * this.r();
      l.push({ task: 'guards', again: true, urge: done.has('gate') ? 0.47 : 0.62, long: 0.03, far: 0.01, does: v => {
        // whoever stands there at noon has to take something along, and sometimes leaves it on the table
        if (v < NOON - 0.05 && h.bread >= 1 && !done.has('gate')) hash(p.id, s.d, 6108) < FORGETS ? done.add('forgot') : (done.add('lunch'), this.carry = 'dinner');
        for (let i = 1; i <= n; i++) if (!done.has('gate' + i)) { done.add('gate' + i).add('gate'); break; }
        return this.#does(p, v, this.#post(), max(0.03, min(long, v < NOON - 0.03 ? NOON - v : 1, 0.78 - v)), 'guards', s.market ? 'market' : 'gate', { gear: 'spear', yaw: 'gutter' });
      } }); // prettier-ignore
    }
  }
  // Whoever has houses to let, and the reckoner.
  #lets(p, h, { done, there, here }) {
    const { S, s } = this,
      day = ((s.d % 8) + 8) % 8,
      own = S.owns(h),
      let_ = own.map(o => S.houses.find(q => q.home === o.i)).filter(q => q && q !== h);
    if (h.trade === 'reckoner') {
      if (!done.has('reports') && s.log.some(e => e.kind === 'counted' && floor(e.day) === s.d - 1)) there('reports', 'counted', 0.7, S.town(0.6), 0.03, { yaw: 'any' }); // prettier-ignore
      if (!done.has('accounts') && this.since(p, 'accounts') > 1) here('accounts', 'wall', 0.58, 0.05, { in: true }, 'accounts'); // prettier-ignore
    }
    if (!let_.length) return;
    // the day on which everybody who rents pays; what each owes is reckoned at night
    if (day === S.RENTDAY) {
      const q = let_.find(q => !(q.late > 0) && !done.has('rent' + q.id));
      if (q && [...done].filter(k => k.startsWith('renth')).length < 6) there('collects', 'rent', 0.75, S.front(q, 1.9, 0.9), 0.007, { yaw: S.face(q, true), of: S.head(q).name }, null, v => { done.add('rent' + q.id).delete('collects'); const o = this.#in(q); if (o) this.#meet(o, v, 0.007, q.coin >= S.rent ? 'pays' : 'answers', 'rent', p.name); }); // prettier-ignore
    } else if (!done.has('accounts') && day === (S.RENTDAY + 1) % 8) here('accounts', 'rents', 0.6, 0.03, { in: true }, 'accounts'); // prettier-ignore
    // something is broken in one of them
    const b = !done.has('looksat') && let_.find(q => q.due?.broke && this.since(p, 'b' + q.id) > 8);
    if (b) there('looksat', 'broken', 0.56, S.front(b, 1.7, 1.5), 0.014, { yaw: S.face(b, true), of: S.head(b).name, it: b.due.broke }, 'b' + b.id, v => { const o = this.#in(b); if (o) this.#meet(o, v, 0.014, 'shows', 'broken', p.name, { x: null }); }); // prettier-ignore
    // and one stands empty
    const e = !done.has('views') && own.find(o => !S.sealed(o.i) && !S.houses.some(q => q.home === o.i) && this.since(p, 'e' + o.i) > 7); // prettier-ignore
    if (e) there('views', 'empty', 0.52, S.front({ home: e.i }, 2, 0.5), 0.012, { yaw: S.face({ home: e.i }, true) }, 'e' + e.i); // prettier-ignore
    if (!done.has('strolls') && hash(p.id, s.d, 6107) < 0.35) there('strolls', 'houses', 0.4, S.on(-1.3, S.set.along.long * (0.2 + 0.6 * this.r())), 0.02, { slow: 0.95, yaw: 'gutter' }); // prettier-ignore
  }
  #people(p, h, u, { done, own, there, works, others }) {
    const { S, s } = this,
      d = this.due(h),
      g = this.#grave(p);
    if (g && !done.has('grave')) {
      const q = S.set.grave;
      there('grave', g.why, g.urge, q ?? S.beyond, 0.03, { ...(q ? { act: 'idle-subtle', yaw: 'any' } : { in: true }), of: g.of.name, slow: 1 }, g.of.who); // prettier-ignore
    }
    // a letter of yesterday
    const e = this.letters.find(e => (e.kind === 'a letter came' ? e.to : e.by) === p.id);
    if (e?.kind === 'a letter came' && !done.has('reads')) there('reads', 'letter', 0.75, S.front(h, 0.9, 1.4), 0.015, { yaw: S.face(h), of: e.name }); // prettier-ignore
    if (e?.kind === 'a letter went' && !done.has('posts')) there('posts', 'letter', 0.6, S.set.post?.() ?? S.town(0.5), 0.008, { yaw: 'any', of: e.name }); // prettier-ignore
    if (!done.has('visits')) {
      const o = this.#visit(p, h, u);
      if (o) there('visits', o.why, o.urge * own, o.at, o.long, { yaw: o.yaw, of: o.q.name, ...o.more }, o.q.id, v => {
        if (o.why === 'ill') return;
        const w = s.way[p.id].at(-1),
          how = o.why === 'friend' ? 'shakeshands' : 'hugs';
        if (this.#meet(o.q, v, o.long, 'hosts', 'visit', p.name, { with: { w, how } })) this.#greets(w, how, { p, at: how === 'hugs' && o.talks }); // prettier-ignore
      }); // prettier-ignore
    }
    // something has happened, and there is somebody who may not have heard of it
    const n =
      !done.has('gossips') && this.news.find(e => !e.in.includes(h.id) && this.since(p, 'e' + e.id) > 20);
    if (n) {
      const q = this.#near(p, h, o => !n.in.includes(o.h.id) && this.since(o.p, 'e' + n.id) > 20);
      if (q) there('gossips', 'news', (0.3 + 0.35 * this.#leans(p, 'gossips')) * own, S.front(q.h, 1.5, 0.9), 0.014, { yaw: S.face(q.h, true), of: n.name }, 'e' + n.id, v => this.#meet(q.p, v, 0.014, 'listens', 'news', n.name, { x: 'e' + n.id })); // prettier-ignore
    }
    if (
      u > 0.55 &&
      !done.has('dice') &&
      h.coin > 6 &&
      S.age(p) > 15 &&
      !this.rainy &&
      this.#leans(p, 'dice') > 0.68
    ) {
      const q = this.#near(p, h, o => o.h.coin > 6 && S.age(o.p) > 15 && this.#leans(o.p, 'dice') > 0.6);
      if (q) there('dice', 'done', 0.3 + 0.2 * this.r(), S.front(q.h, 2, 0.9), 0.03, { yaw: S.face(q.h, true), of: q.p.name }, q.h.id, v => this.#meet(q.p, v, 0.03, 'dice', 'done', p.name)); // prettier-ignore
    }
    // bread for those who have none
    if (!done.has('shares') && h.bread > h.folk.length + 1.5 && p.kind > 0.45) {
      const q = S.houses.find(q => q !== h && q.hungry > 1 && q.home !== null && (q.likes[h.id] ?? 0) > -0.3 && (h.likes[q.id] ?? 0) > -0.2); // prettier-ignore
      if (q) there('shares', 'hungry', 0.3 + 0.4 * p.kind, S.front(q, 1.3, 0.7), 0.01, { yaw: S.face(q, true), of: S.head(q).name }, q.id); // prettier-ignore
    }
    // something that has to be bought, of somebody who makes it here
    if (d.need && !done.has('buys') && h.coin > PAYS * 2.5) {
      const l = S.houses.filter(q => q.trade === d.need.from && q.home !== null && q !== h),
        from = S.door(h),
        q = l.toSorted((a, b) => S.far(S.door(a), from) - 60 * (h.likes[a.id] ?? 0) - S.far(S.door(b), from) + 60 * (h.likes[b.id] ?? 0))[0], // prettier-ignore
        m = q && [...this.open.values()].find(o => o.h === q && o.works),
        nearer = l.some(o => S.far(S.door(o), from) < S.far(S.door(q), from) - 1);
      if (m) there('buys', nearer ? 'avoids' : 'worn', min(0.8, 0.35 + 0.05 * (s.d - d.need.day)) * own, S.front(q, 2.2, -1), 0.014, { yaw: S.face(q, true), it: NEEDS[d.need.from], of: S.head(q).name }, q.id, v => (this.#meet(m.p, v, 0.014, q.stuff > 0 ? 'serves' : 'refuses', q.stuff > 0 ? 'customer' : 'soldout', p.name), q.stuff > 0 && (this.carry = d.need.from === 'weaver' ? 'bale' : 'onhead'))); // prettier-ignore
    }
    // the two of a house, when there is not enough of anything
    const t = (h.hungry > 0) + (h.late > 0) + (h.coin < 3),
      q = others.find(q => this.open.has(q.id) && !q.learns && !q.kin?.includes(p.id) && !p.kin?.includes(q.id) && S.age(q) > 17); // prettier-ignore
    if (q && S.age(p) > 17 && !done.has('quarrels') && s.d - (d.words ?? -9) > 5) {
      const urge = t ? 0.3 + 0.12 * t + 0.3 * (1 - p.kind) : p.kind < 0.2 ? 0.3 : 0;
      there('quarrels', t ? 'money' : 'temper', urge, S.front(h, 1.5, 0.2), 0.01, { yaw: S.face(h), of: q.name }, null, v => this.#meet(q, v, 0.01, 'quarrels', t ? 'money' : 'temper', p.name)); // prettier-ignore
    }
    if (q && d.words !== undefined && s.d > d.words && !done.has('makesup')) {
      const m = S.front(h, 1.36, 0.9);
      there(
        'makesup',
        'words',
        0.15 + 0.25 * p.kind + 0.06 * (s.d - d.words),
        m,
        0.008,
        { yaw: S.face(h, true), of: q.name },
        null,
        v => {
          // prettier-ignore
          const w = s.way[p.id].at(-1);
          if (this.#meet(q, v, 0.008, 'makesup', 'words', p.name, { with: { w, how: 'hugs' } })) this.#greets(w, 'hugs', { p, at: S.front(h, 2, 0.9) }); // prettier-ignore
        },
      );
    }
  }
  // Somebody near by whose day still has room, for whom `test` holds.
  #near(p, h, test) {
    const { S } = this,
      from = S.door(h);
    let b = null,
      far = 60;
    for (const o of this.open.values()) {
      if (o.h === h || o.h.home === null || this.meets[o.p.id]?.length || !test(o)) continue;
      const d = S.far(S.door(o.h), from);
      if (d < far) (far = d), (b = o); // prettier-ignore
    }
    return b;
  }
  // Whose grave it is time to go to. At first often, then seldom, and on the day itself every year; after three years only then.
  #grave(p) {
    let b = null;
    for (const of of p.lost ?? []) {
      const n = this.s.d - of.day,
        v = min(n, this.since(p, of.who, 90)),
        o = n > 0 && n % YEAR === 0 ? { why: 'day', urge: 0.95 } : n < 24 ? { why: 'lately', urge: n > 1 && v > 3 ? 0.35 + 0.05 * v : 0 } : n < 3 * YEAR ? { why: 'misses', urge: v > 20 ? 0.02 * v : 0 } : null; // prettier-ignore
      if (o && o.urge > (b?.urge ?? 0)) b = { ...o, of };
    }
    return b;
  }
  // Whom one could look in on now: a parent, a child with a door of its own, somebody one likes. Only who is there: whose own day still has room for it.
  #visit(p, h, u) {
    const { S } = this;
    let b = null;
    for (const c of (this.knows ??= this.#friends(p, h))) {
      const { q, k, kin, urge } = c;
      if (urge <= (b?.c.urge ?? 0.2) || !this.open.has(q.id)) continue;
      if (this.meets[q.id]?.some(m => Math.abs(m.u - u - 0.03) < 0.06)) continue;
      b = { c, q, k, kin };
    }
    // somebody of the family who is ill comes before all of them, and lies indoors
    for (const q of this.sick)
      if (q.home !== h.id && (p.kin?.includes(q.id) || q.kin?.includes(p.id)) && S.of(q).home !== null && this.since(p, q.id, 9) > 1) return { q, at: S.door(S.of(q)), urge: 0.85, more: { in: true, room: 'sleep' }, yaw: 0, long: 0.04, why: 'ill' }; // prettier-ignore
    if (!b) return null;
    const { q, k, kin } = b;
    return { q, at: S.front(k, kin ? 1.36 : 1.95, 0.9), urge: min(0.8, b.c.urge), yaw: S.face(k, true), long: kin ? 0.035 : 0.022, why: kin ?? 'friend', talks: S.front(k, 2, 0.9) }; // prettier-ignore
  }
  // Everybody one could look in on today, and how much one would like to.
  #friends(p, h) {
    const l = [],
      lean = 0.2 * (this.#leans(p, 'visits') - 0.5);
    for (const { p: q, h: k } of this.open.values()) {
      if (k === h || k.home === null) continue;
      const kin = p.kin?.includes(q.id) ? 'parent' : q.kin?.includes(p.id) ? 'child' : null,
        like = h.likes[k.id] ?? 0;
      if (!kin && like < 0.15) continue;
      const v = this.since(p, q.id, 9);
      if (v < (kin ? 4 : 8)) continue;
      l.push({ q, k, kin, urge: (kin ? 0.3 + 0.03 * v : 0.18 + 0.3 * min(1, like) + 0.008 * v) + lean });
    }
    return l;
  }
  #evening(p, h, u) {
    const { S, s } = this,
      { put } = this;
    // a small child that is still out
    const c = h.folk
        .map(i => s.people[i])
        .find(q => S.age(q) >= 4 && S.age(q) < 10 && !ill(q) && !this.called.has(q.id)),
      w = c && s.way[c.id],
      out = w?.at(-2);
    if (out && !out[5]?.in && w.at(-1)[5]?.in && w.at(-1)[0] > u + 0.01) {
      const at = [out[2] + 0.9, out[3]],
        v = this.#does(p, max(u, w.at(-1)[0] - 0.02), at, 0.006, 'fetches', 'evening', {
          of: c.name,
          yaw: 'any',
        });
      this.called.add(c.id);
      w.pop();
      put.in(c, v);
      return v;
    }
    // and whoever has nobody at home
    if (S.grown(h).length > 1 || h.coin < 1.5) return 0;
    const poor = h.coin < 6;
    if (this.#leans(p, 'tavern') * (poor ? 0.55 : 1) < 0.3 + 0.5 * this.r()) return 0;
    return this.#does(p, max(u, 0.7), S.set.tavern?.() ?? S.town(0.77), 0.08, 'tavern', poor ? 'poor' : 'alone', { yaw: 'any', act: 'idle-listening' }, 1); // prettier-ignore
  }
  #leans(p, task) {
    return hash(p.id, nth(task), 6104);
  }
  get rainy() {
    return !!this.S.set.rain?.();
  }

  // ---- what comes of it
  did(id, task, x) {
    const { S, s } = this,
      p = s.people[id],
      h = p && S.of(p),
      w = s.way[id]?.findLast(w => w[1] <= s.u);
    if (!h || !S.able(id) || w?.[5]?.task !== task) return;
    const d = this.due(h),
      saw = () => x != null && ((p.been ??= {})[x] = s.d); // nobody in particular is not kept: it would be another key once it has been saved
    switch (task) {
      case 'sweeps':
        d.dirt = 0;
        break;
      case 'washes':
        d.wash = 0;
        break;
      case 'mends':
        d.worn = 0;
        break;
      case 'repairs':
        delete d.broke;
        break;
      case 'works':
        d.made = min(9, (d.made ?? 0) + 1);
        break;
      case 'arranges':
        d.made = 0;
        break;
      case 'bed':
        d.bed = s.d;
        break;
      case 'quarrels':
        d.words = s.d;
        break;
      case 'makesup':
        delete d.words;
        break;
      case 'dice': {
        // whoever came throws, and one of them is a penny poorer
        const q = s.houses[x];
        if (!q || q.coin < 1 || h.coin < 1) break;
        const n = this.r() < 0.5 ? 1 : -1;
        h.coin += n;
        q.coin -= n;
        break;
      }
      // whoever is that sort has it mended, and pays for it
      case 'looksat': {
        const q = s.houses[x.slice(1)];
        saw();
        if (!q?.due?.broke) break;
        const pays = p.kind > 0.45 && h.coin >= 6;
        if (pays) S.spends(h, 1), delete q.due.broke; // prettier-ignore
        q.likes[h.id] = max(-1, min(1, (q.likes[h.id] ?? 0) + (pays ? 0.06 : -0.03)));
        break;
      }
      case 'inquires':
      case 'warns':
      case 'oils':
      case 'views':
      case 'gossips':
      case 'listens':
        saw();
        break;
      case 'grave':
      case 'visits':
      case 'accounts':
        saw();
        break;
      case 'stall':
        if (h.coin >= x) S.spends(h, x), (h.bread = Math.round((h.bread + 1) * 100) / 100); // prettier-ignore
        break;
      case 'tavern':
        if (h.coin >= x) (S.spends(h, x), ((p.been ??= {}).tavern = s.d));
        break;
      case 'shares': {
        const q = s.houses[x],
          n = q && min(floor(h.bread - h.folk.length), q.folk.length, 3);
        if (!(n > 0)) break;
        h.bread -= n;
        q.bread += n;
        q.likes[h.id] = min(1, (q.likes[h.id] ?? 0) + 0.08);
        S.tell('gave', { by: p.id, to: S.head(q).id, what: 'bread', n, w: 0 });
        break;
      }
      case 'buys': {
        const q = s.houses[x];
        if (!q || !d.need || q.stuff <= 0 || h.coin < PAYS) break; // sold out: one comes back another day
        h.coin -= PAYS;
        q.coin += PAYS;
        q.stuff = max(0, q.stuff - 0.25);
        h.likes[q.id] = min(1, (h.likes[q.id] ?? 0) + 0.04);
        q.likes[h.id] = min(1, (q.likes[h.id] ?? 0) + 0.04);
        delete d.need;
      }
    }
  }
}
const strip = ({ at, ...more } = {}) => (void at, more),
  // before a stall, on the side of those who buy
  near = ([x, z, yaw], out, n) => [x + Math.sin(yaw) * out + Math.cos(yaw) * 1.2 * (hash(n, 1, 6105) - 0.5), z + Math.cos(yaw) * out - Math.sin(yaw) * 1.2 * (hash(n, 1, 6105) - 0.5)], // prettier-ignore
  look = ([, , yaw]) => Math.round((yaw + Math.PI) * 100) / 100;
