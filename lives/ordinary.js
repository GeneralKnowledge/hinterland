// The ordinary days of the villagers: what each of them does between the well, the field and the pot, and why. What there is to do and how it is told is in base/ordinary.js;
// here is who of a village does which of it today. Every morning the needs of each house are looked at (the floor, the washing, a chair that broke, a small child, words that
// were said), what each of them feels for the others, who is ill and what has happened; then everybody gets as much of it as goes into their day. What they did is done the
// morning after: only then is the floor clean, unless they fell ill or went away in between, and then it is not.
//
//   L.ordinary.begin()    from now on. Kept in rest.ordinary { day, due: { household: { dirt, wash, worn, broke, words } }, been: { 'p1 p2': day }, plan }
//   L.ordinary.step()     a day
//   L.ordinary.of(p)      what somebody is at today besides their work: [{ p, from, to, task, why, of, it, at: a household, with: who is there too }]
// from, to: parts of the day as base/world.js has them, 0 at sunrise and night at 0.63. hinterland/js/customs/household.js shows it. Nothing of it is written in the book.
// Only where it was begun: the sixty of lives/ were measured without it. Chance comes from a stream of its own.
import { best, DOES } from '../base/ordinary.js';
import { hash } from '../base/random.js';

// Between water and noon, and between noon and the evening's water: the work stands still for as long as one of these lasts.
const MORNING = [0.11, 0.262],
  LATER = [0.36, 0.54],
  DUSK = [0.581, 0.6],
  BREAKS = ['the gate', 'a chair', 'the door', 'a bench', 'the ladder', 'a bucket', 'the chicken coop'],
  TASKS = Object.keys(DOES),
  // who is at home all day, and who only has an hour between two pieces of work
  AWAY = new Set(['farmer', 'woodcutter', 'miner', 'guard', 'hunter', 'fisher', 'smith', 'miller', 'merchant']),
  { min, max, round } = Math,
  part = v => round(v * 1e4) / 1e4;

export class Ordinary {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get s() {
    return this.L.rest?.ordinary ?? null;
  }
  begin() {
    if (!this.s) this.L.rest.ordinary = { day: this.b.day, due: {}, been: {}, plan: [] };
  }
  r() {
    return this.L.chance('ordinary');
  }
  of(p) {
    return this.s?.day === this.b.day ? this.s.plan.filter(x => x.p === p) : [];
  }
  name(p) {
    return this.b.get(p).name;
  }
  leans(p, task) {
    return hash(+p.slice(1), TASKS.indexOf(task), 2311);
  }
  since(p, q, never = 20) {
    return this.b.day - (this.s.been[p + ' ' + q] ?? this.b.day - never);
  }
  step() {
    if (!this.s) return;
    for (const x of this.s.plan) this.#done(x);
    this.s.plan = [];
    this.s.day = this.b.day;
    this.#gathers();
    this.#plan();
  }
  #well(p) {
    return this.b.is(p) && !this.b.get(p).ill && !this.L.marked.low(p);
  }

  // ---- what comes of yesterday
  #done({ p, task, of, with: q, x }) {
    const { L, s, b } = this,
      h = b.is(p) && L.home(p);
    if (!h || !this.#well(p)) return;
    const d = s.due[h];
    switch (task) {
      case 'sweeps':
        if (d) d.dirt = 0;
        break;
      case 'washes':
        if (d) d.wash = 0;
        break;
      case 'mends':
        if (d) d.worn = 0;
        break;
      case 'repairs':
        if (d) delete d.broke;
        break;
      case 'visits':
        s.been[p + ' ' + q] = b.day;
        if (b.is(q)) (L.shift(p, q, 0.01), L.shift(q, p, 0.01)); // prettier-ignore
        // whoever goes to somebody who is ill does not go with empty hands, if there is anything at home
        if (x === 'food' && b.is(q)) this.#brings(h, L.home(q));
        break;
      case 'gossips':
      case 'listens':
        s.been[p + ' ' + x] = b.day;
        break;
      case 'quarrels':
        if (d) d.words = b.day;
        if (b.is(q)) L.shift(p, q, -0.02);
        break;
      case 'makesup':
        if (d) delete d.words;
        if (b.is(q)) L.shift(p, q, 0.025);
    }
    void of;
  }
  #brings(from, to) {
    const { L, b } = this;
    if (!to || from === to || L.lasts(from) < 4) return;
    const what = ['bread', 'cheese', 'eggs', 'flour', 'grain'].find(k => L.has(from, k) > 1);
    if (what) b.take(from, to, what, 1);
  }

  // ---- what gathers
  #gathers() {
    const { L, s, b } = this;
    for (const h of this.homes()) {
      const n = b.members(h).length,
        d = (s.due[h] ??= { dirt: round(hash(+h.slice(1), 1, 2312) * 4), wash: round(hash(+h.slice(1), 2, 2312) * 7), worn: round(hash(+h.slice(1), 3, 2312) * 10) }); // prettier-ignore
      d.dirt++;
      d.wash = part(d.wash + 0.5 + 0.2 * n);
      d.worn = part(d.worn + 0.3 + 0.25 * n);
      if (!d.broke && this.r() < 0.03) d.broke = BREAKS[Math.floor(this.r() * BREAKS.length)];
    }
    for (const h in s.due) if (!b.is(h) || !b.members(h).length) delete s.due[h];
    for (const k in s.been) if (b.day - s.been[k] > 50) delete s.been[k];
    void L;
  }
  homes() {
    const { L, b } = this;
    return [L.at.town, L.at.village].flatMap(s => b.members(s)).filter(h => !L.poor.is(h) && b.members(h).length);
  }

  // ---- who does what today
  #plan() {
    const { L, b, s } = this;
    if (L.feasts.today(L.at.town) || L.feasts.today(L.at.village)) return; // nobody mends a shirt on a feast day
    const people = this.homes().flatMap(h => b.members(h)),
      ill = people.filter(p => b.get(p).ill),
      well = people.filter(p => this.#well(p) && p !== L.rest.you && L.age(p) >= 14),
      // what one can talk about: whatever has become of somebody these last days
      news = b.w.events.slice(-120).filter(e => e.w > 1 && b.day - e.day < 4 && !e.secret && b.is(e.to ?? e.by)).slice(-8); // prettier-ignore
    this.open = new Map(well.map(p => [p, []]));
    this.did = new Set();
    for (const p of well.sort((p, q) => hash(+p.slice(1), b.day, 2313) - hash(+q.slice(1), b.day, 2313))) {
      const job = L.job(p)?.what ?? b.get(L.home(p)).trade,
        out = !!L.job(p) || AWAY.has(job === 'farm' ? 'farmer' : job),
        old = L.age(p) > 62,
        done = new Set();
      let n = old ? 3 : out ? 1 + (this.r() < 0.4 ? 1 : 0) : 4;
      // whoever works away from the house has the time before the evening for it; the others the whole day
      for (const [from, to] of out && !old ? [[LATER[0] + 0.08, LATER[1]], DUSK] : [MORNING, LATER, DUSK]) {
        let t = part(from + 0.02 * this.r());
        for (let k = 0; k < 5 && n > 0 && t < to - 0.008; k++) {
          const busy = this.open.get(p).find(x => x.to > t - 0.004 && x.from < to),
            gap = (busy ? busy.from : to) - t,
            o = best(this.#wants(p, t, { out, old, done, ill, news }), gap);
          if (!o) {
            if (!busy) break;
            t = part(busy.to + 0.006);
            continue;
          }
          done.add(o.task);
          n--;
          this.#lay({ p, from: t, to: part(t + o.long), ...o });
          t = part(t + o.long + 0.006 + 0.02 * this.r());
        }
      }
    }
    s.plan.sort((a, b) => a.from - b.from || (a.p < b.p ? -1 : 1));
    this.open = this.did = null;
  }
  #lay({ p, from, to, task, why, of, it, at, with: q, x, they }) {
    const put = o => {
      for (const k in o) if (o[k] === undefined) delete o[k];
      this.s.plan.push(o);
      this.open.get(o.p).push(o);
    };
    put({ p, from, to, task, why, of, it, at, with: q, x });
    if (they) put({ p: q, from, to, task: they, why: { visits: 'visit', gossips: 'news' }[task] ?? why, of: task === 'gossips' ? of : this.name(p), at: at ?? this.L.home(q), with: p, x }); // prettier-ignore
    if (!['visits', 'gossips', 'quarrels', 'makesup', 'dice', 'minds', 'rests'].includes(task)) this.did.add(this.L.home(p) + task); // one of a house is enough
  }
  #free(p, t, long) {
    const l = this.open.get(p);
    return !!l && l.length < 6 && l.every(x => x.to < t - 0.004 || x.from > t + long + 0.004);
  }
  #wants(p, t, { out, old, done, ill, news }) {
    const { L, b, s } = this,
      h = L.home(p),
      d = s.due[h],
      l = [],
      { kind } = L.temper(p),
      want = (task, why, urge, long, more) => {
        if (urge > 0 && !done.has(task) && !this.did.has(h + task)) l.push({ task, why, urge: urge * (0.8 + 0.4 * this.leans(p, task)), long, ...more }); // prettier-ignore
      },
      own = out ? 0.75 : 1,
      wet = L.rest.rain > 0.5;
    if (!d) return l;
    // ---- the house
    if (d.dirt > 1) want('sweeps', 'dirt', min(0.9, 0.24 * d.dirt) * own, 0.016);
    if (d.wash > 6 && t < 0.5 && !wet) want('washes', 'dirty', min(0.85, 0.075 * d.wash) * own, 0.036);
    if (d.worn > 7) want('mends', 'worn', min(0.75, 0.05 * d.worn) * own, 0.036);
    if (d.broke) want('repairs', 'broken', 0.55, 0.026, { it: d.broke });
    // ---- a small child, and whoever lies ill at home
    const small = b.members(h).find(q => L.age(q) < 3 && !b.get(q).ill);
    if (small && L.kin.parents(small).includes(p)) want('minds', 'small', 0.5, 0.03, { of: this.name(small), with: small }); // prettier-ignore
    const lies = ill.find(q => q !== p && L.home(q) === h);
    if (lies) want('tends', 'ill', 0.85, 0.05, { of: this.name(lies), with: lies });
    // ---- the others
    const place = b.place(h),
      near = q => b.place(L.home(q)) === place && L.home(q) !== h;
    for (const q of ill)
      if (near(q) && L.feel(p, q) > 0.25 && this.since(p, q) > 2) want('visits', 'ill', 0.35 + 0.5 * L.feel(p, q), 0.03, { of: this.name(q), with: q, at: L.home(q), x: 'food' }); // prettier-ignore
    let who = null,
      much = 0.32;
    for (const q of this.open.keys()) {
      if (!near(q) || !this.#free(q, t, 0.032)) continue;
      const f = L.feel(p, q),
        v = f > 0.2 ? f * 0.45 + 0.025 * min(14, this.since(p, q)) - 0.05 : 0;
      if (v > much && this.since(p, q) > 3) (much = v), (who = q); // prettier-ignore
    }
    if (who) {
      const kin = L.kin.parents(p).includes(who) ? 'parent' : L.kin.parents(who).includes(p) ? 'child' : 'friend'; // prettier-ignore
      want('visits', kin, much * own, kin === 'friend' ? 0.024 : 0.032, { of: this.name(who), with: who, at: L.home(who), they: 'hosts' }); // prettier-ignore
    }
    for (const e of news) {
      const of = e.to?.[0] === 'p' ? e.to : e.by;
      if (of?.[0] !== 'p' || of === p || L.home(of) === h || !b.is(of) || this.since(p, e.id) < 19 || !L.known(p).some(k => k.of === e.id)) continue; // prettier-ignore
      const q = [...this.open.keys()].find(q => near(q) && q !== of && L.home(q) !== L.home(of) && L.feel(p, q) > 0 && this.since(q, e.id) > 19 && this.#free(q, t, 0.018)); // prettier-ignore
      if (q) want('gossips', 'news', 0.3 + 0.25 * this.leans(p, 'gossips'), 0.018, { of: this.name(of), with: q, at: L.home(q), x: e.id, they: 'listens' }); // prettier-ignore
      break;
    }
    const mate = b.members(h).find(q => q !== p && this.open.has(q) && L.age(q) > 17 && !L.kin.parents(q).includes(p) && !L.kin.parents(p).includes(q)); // prettier-ignore
    if (mate && this.#free(mate, t, 0.014)) {
      const hungry = L.rest.hungry[h] ?? 0,
        poor = L.has(h, 'coin') < 2 || hungry > 1;
      if (d.words !== undefined) want('makesup', 'words', 0.2 + 0.3 * kind + 0.08 * (b.day - d.words), 0.012, { of: this.name(mate), with: mate, they: 'makesup' }); // prettier-ignore
      else if (poor || kind < 0.25) want('quarrels', poor ? 'money' : 'temper', (poor ? 0.25 + 0.1 * min(3, hungry) : 0.15) + 0.3 * (1 - kind) * this.r(), 0.01, { of: this.name(mate), with: mate, they: 'quarrels' }); // prettier-ignore
    }
    if (t > 0.45 && L.age(p) > 15 && this.leans(p, 'dice') > 0.6) {
      const q = [...this.open.keys()].find(q => near(q) && L.age(q) > 15 && this.leans(q, 'dice') > 0.6 && L.feel(p, q) > -0.1 && this.#free(q, t, 0.02)); // prettier-ignore
      if (q) want('dice', 'done', 0.25 + 0.3 * this.r(), 0.02, { of: this.name(q), with: q, at: L.home(q), they: 'dice' }); // prettier-ignore
    }
    if (old) want('rests', 'old', 0.34, 0.05);
    else if (!out) want('rests', 'done', 0.12 + 0.2 * this.r(), 0.025);
    return l;
  }
}
void max;
