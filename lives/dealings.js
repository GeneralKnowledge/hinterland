// A trial, beside the game: what people want of each other when it is not food, a post or justice, and how they go about getting it.
// There is no story in here and no list of stories. There is one question, asked of whoever has something on their mind: which way out of it suits me?
// It is made of eight threads, each of which can be left out (rest.deal.off), so that one can see what it was good for:
//   want    something needs doing, somebody longs for a taste, is alone, is sorry for what they did, feels for somebody
//   differ  what one is good at, what one likes; tools and dear things that are somebody's and have been somebody else's
//   swap    this for that: a job, a thing, food, a place in the line, against any other of these
//   later   one half now and the other half another day, kept, late or forgotten
//   cover   what somebody lets the others believe, because the truth would cost them something, or somebody else
//   slip    small things that go wrong, sooner for whoever is tired or bad at it
//   mark    what a life leaves behind (base/lived.js): it says what they fear and long for
//   among   several of them at one thing
// How anybody comes to know, tell, take it badly or guess wrong is days.js, as for everything else.
import { now } from '../record/form.js';
import { hash } from '../base/random.js';
import { marks } from '../base/lived.js';
import { DEEDS, YEAR } from './days.js';

const { max, min, round, floor } = Math,
  cap = (v, a = 0, b = 1) => min(b, max(a, v)),
  num = x => +x.slice(1),
  id = (x, y) => num(x) - num(y);
// What somebody can be sorry for, and how old whoever takes the blame for it has to be.
export const SORRY = { broke: 9, spoiled: 9, theft: 9, keptit: 9 };
export const THREADS = ['want', 'differ', 'swap', 'later', 'cover', 'slip', 'mark', 'among'];
// What can need doing in a house: the hand it takes, a tool, how much work, and what comes of leaving it.
const JOBS = {
  roof: { hand: 'thatching', tool: 'ladder', much: 3 },
  fence: { hand: 'carpentry', tool: 'saw', much: 2 },
  wood: { hand: 'chopping', tool: 'axe', much: 2 },
  water: { hand: 'carrying', tool: null, much: 1 },
  baking: { hand: 'baking', tool: null, much: 1 },
  mending: { hand: 'sewing', tool: null, much: 1 },
  harvest: { hand: 'reaping', tool: 'scythe', much: 3 },
  digging: { hand: 'digging', tool: 'spade', much: 3 },
  watch: { hand: 'watching', tool: null, much: 2 }, // a night at the gate
};
const TOOLS = [
    ...new Set(
      Object.values(JOBS)
        .map(j => j.tool)
        .filter(Boolean),
    ),
  ],
  OWN = {
    smith: 'mending',
    woodcutter: 'chopping',
    farmer: 'reaping',
    baker: 'baking',
    innkeeper: 'baking',
    fisher: 'carrying',
  },
  TASTES = ['milk', 'eggs', 'bread', 'meat', 'cheese'],
  // what one house has and the next has not: a hive, a cherry tree, a way with candles
  SMALL = [
    'honey',
    'cherries',
    'ale',
    'salt',
    'firewood',
    'onions',
    'candles',
    'smoked fish',
    'nuts',
    'herbs',
  ],
  LIKED = [...TASTES, ...SMALL.filter(k => k !== 'firewood' && k !== 'candles')],
  DEAR = ['ring', 'cup', 'knife', 'pipe', 'shawl', 'spoon', 'button', 'comb'];
Object.assign(DEEDS, { did: 0.25, dealt: 0.12, kept: 0.15, keptlate: 0.05, forgot: -0.3, broke: -0.25, spoiled: -0.2, left: 0.35, owned: 0.1, pretended: -0.35, found: 0.2, sat: 0.25, together: 0.12, declined: -0.05 }); // prettier-ignore

export class Dealings {
  constructor(L) {
    this.L = L;
    this.b = L.b;
    if (this.r) this.#listens();
  }
  begin({ off = [] } = {}) {
    const { L, b } = this;
    L.rest.deal = { off, jobs: [], lame: {}, lived: {}, asked: {}, done: {}, alike: {}, seen: {}, only: {} };
    // whoever has a tool or something dear has it from somebody
    for (const h of L.rest.homes) {
      const c = i => hash(num(h), i, 4101);
      TOOLS.forEach((k, i) => c(i) < 0.45 && this.#thing(k, h));
      const p = L.head(h);
      if (p && c(40) < 0.8) this.#thing(DEAR[floor(c(41) * DEAR.length)], p);
    }
    this.#listens();
  }
  #listens() {
    const { L, b } = this;
    // What is done in secret is told by nobody who did it, or only to somebody very close; and what comes out changes what was thought before.
    const silent = L.silent.bind(L),
      hear = L.hear.bind(L);
    L.silent = (p, k, q) => {
      const e = b.get(k.of);
      if (e.more?.quiet && [e.by, ...(e.more.with ?? [])].includes(p))
        return L.feel(p, q) < 0.7 || L.temper(p).open < 0.6;
      if (e.more?.quiet && q === e.to && !k.as && L.feel(p, e.by) > 0.3) return true; // for the sake of whoever did it
      return silent(p, k, q);
    };
    L.hear = (p, e, how = {}) => {
      const old = b.knows(p, e),
        was = old && L.believed(old).by,
        k = hear(p, e, how),
        ev = b.get(e);
      if (ev.more?.quiet && p === ev.to && was !== undefined && was !== ev.by && L.believed(k).by === ev.by)
        this.#out(p, ev, was);
      return k;
    };
  }
  get r() {
    return this.L.rest?.deal;
  }
  on(thread) {
    return !this.r.off.includes(thread);
  }
  c(of = '') {
    return this.L.chance('deal ' + of);
  }

  // ---- what they are like
  // How good somebody is at something, 0 to 1: born with a little, taught by their trade, and better for every time.
  skill(p, hand) {
    if (!this.on('differ')) return 0.5;
    const h = this.L.home(p),
      own = h && OWN[this.b.get(h).trade] === hand ? 0.35 : 0,
      n = [...hand].reduce((a, x) => a * 31 + x.charCodeAt(0), 7) % 9973;
    return cap(hash(num(p), n, 4102) * 0.75 + own + 0.03 * min(8, this.r.done[p + ' ' + hand] ?? 0));
  }
  // The one thing they would go out of their way for, and one they can't stand.
  likes(p) {
    if (!this.on('differ')) return null;
    const pull = this.marked(p).find(m => TASTES.includes(m.about) && m.pull > m.fear);
    return pull?.about ?? LIKED[floor(hash(num(p), 1, 4103) * LIKED.length)];
  }
  loathes(p) {
    return this.marked(p).find(m => m.fear > 0.15 && m.fear > m.pull)?.about ?? null;
  }
  proud(p) {
    const t = this.L.temper(p);
    return cap(0.25 + 0.45 * t.bold + 0.25 * t.dutiful - 0.35 * t.open + (this.L.job(p) ? 0.2 : 0));
  }
  tired(p) {
    const { L, b } = this,
      h = L.home(p),
      home = h ? b.members(h) : [];
    return cap(0.5 * home.some(q => L.age(q) < 1) + 0.35 * home.some(q => q !== p && b.get(q).ill) + 0.4 * this.marked(p).some(m => m.grief > 0.3)); // prettier-ignore
  }
  marked(p) {
    const { L } = this;
    if (!this.on('mark')) return [];
    if (this.r.seen[p]?.day !== L.b.day) {
      const t = L.temper(p),
        life = {
          id: num(p),
          temper: { broods: 1 - t.open, bold: t.bold, open: t.open },
          ...(this.r.lived[p] ?? {}),
        };
      this.r.seen[p] = { day: L.b.day, l: marks(life, L.b.day) };
    }
    return this.r.seen[p].l;
  }
  #lived(p, kind, m) {
    const l = (this.r.lived[p] ??= { moments: [], spells: [] });
    l[kind].push({ id: l[kind].length, ...m });
    if (l[kind].length > 40) l[kind].shift();
  }
  // What happened to them today, put down plainly. What it does to them is for base/lived.js.
  #remember() {
    const { L, b } = this;
    for (const e of b.w.events.slice(-60)) {
      if (e.day !== b.day) continue;
      if (e.kind === 'died' && e.to) {
        for (const p of L.grown()) {
          const near = L.feel(p, e.to) || L.kin.of(p, e.to)?.near || 0;
          if (p !== e.to && near > 0.3) this.#lived(p, 'moments', { day: b.day, thing: e.to, did: 'held', loss: near, living: true });
        }
      } else if (e.kind === 'theft' && e.to?.[0] === 'h') for (const p of b.members(e.to)) this.#lived(p, 'moments', { day: b.day, thing: 'thieves', did: 'watched', danger: 0.3, loss: 0.25, came: true }); // prettier-ignore
      else if (e.kind === 'fell') this.#lived(e.by, 'moments', { day: b.day, thing: e.more.at, did: 'kept quiet', hurt: 0.55, danger: 0.5, seen: this.c('fell') < 0.5 ? 0.6 : 0, well: -0.7 }); // prettier-ignore
      if (e.to && ['theft', 'broke', 'spoiled', 'keptit', 'squeezed'].includes(e.kind) && e.by !== L.rest.you && L.home(e.by)) this.#lived(e.by, 'moments', { day: b.day, thing: e.id, did: 'kept quiet', wrong: { theft: 0.7, squeezed: 0.6, keptit: 0.5 }[e.kind] ?? 0.4, to: e.to }); // prettier-ignore
    }
    // what there was to eat when there was hardly anything else, and for how long
    for (const h of L.rest.homes) {
      if (!b.is(h)) continue;
      const all = L.meals(h),
        top =
          ['milk', 'eggs', 'bread', 'meat', 'cheese', 'grain', 'flour'].find(
            k => all > 0 && L.has(h, k) > 0.8 * all,
          ) ?? null,
        o = (this.r.only[h] ??= { k: top, from: b.day, hard: 0 });
      o.hard = max(o.hard, cap(0.25 * (L.rest.hungry[h] ?? 0)));
      if (o.k === top || (!all && o.k)) continue;
      if (o.k && b.day - o.from > 20 && o.hard > 0.4) for (const p of b.members(h)) if (L.age(p) > 5) this.#lived(p, 'spells', { thing: o.k, way: 'ate', from: o.from, until: b.day, share: 1, usual: 0.1, hard: o.hard }); // prettier-ignore
      this.r.only[h] = { k: top, from: b.day, hard: 0 };
    }
  }

  // ---- things
  #thing(kind, who) {
    const { b } = this,
      t = b.add('things', { kind, place: b.place(who) });
    b.pass(t.id, 'own', who);
    return t.id;
  }
  things(who, kind) {
    return this.b.w.things.filter(
      t => t.end === null && t.more?.lent === undefined && now(t.own) === who && (!kind || t.kind === kind),
    );
  }
  // Somebody else's tool that is in this house: a debt of the thing itself.
  borrowed(h) {
    return this.b.w.debts.filter(d => d.kind === 'thing' && d.end === null && now(d.owes) === h);
  }
  has(h, tool) {
    return !tool || this.things(h, tool).some(t => !this.b.w.debts.some(d => d.kind === 'thing' && d.end === null && d.what === t.id)) || this.borrowed(h).some(d => this.b.get(d.what).kind === tool); // prettier-ignore
  }

  // ---- a day
  step() {
    const { L, b } = this;
    if (!this.r) return;
    this.#remember();
    if (this.on('differ') && b.day % 6 === 0)
      for (const h of L.rest.homes) if (b.is(h) && b.members(h).length) for (const i of [0, 1]) { const k = SMALL[floor(hash(num(h), i, 4104) * SMALL.length)], x = b.get(h).holds; if ((x[k] ?? 0) < 12) x[k] = (x[k] ?? 0) + 2; } // prettier-ignore
    this.#needs();
    this.#watches();
    if (this.on('slip')) this.#slips();
    for (const p of L.grown()) {
      if (!b.is(p) || !L.home(p) || L.apart(p) || b.get(p).ill || this.c('day') > 0.35) continue;
      this.#minds(p);
    }
    this.r.jobs = this.r.jobs.filter(j => b.is(j.of) && b.members(j.of).length && b.day - j.day < 40);
  }
  #needs() {
    const { L, b } = this;
    if (!this.on('want')) return;
    for (const h of L.rest.homes) {
      if (!b.is(h) || !b.members(h).length || this.r.jobs.some(j => j.of === h)) continue;
      const when = (b.day % YEAR) / YEAR,
        odds = { roof: 0.004, fence: 0.004, wood: when > 0.2 && when < 0.5 ? 0.012 : 0.002, water: 0.004 + 0.03 * (L.hands(h) < 1), baking: 0.004, mending: 0.004, harvest: when > 0.9 && b.get(h).trade === 'farmer' ? 0.05 : 0, digging: 0.002 }; // prettier-ignore
      for (const k of Object.keys(odds)) if (this.c('needs') < odds[k]) return void this.r.jobs.push({ what: k, of: h, day: b.day, tries: 0 }); // prettier-ignore
    }
  }
  // Whoever has the watch tonight and can hardly stand.
  #watches() {
    const { L, b } = this;
    if (!this.on('want')) return;
    for (const p of L.holder('guard of the gate')) {
      const h = L.home(p);
      if (h && !b.get(p).ill && this.tired(p) + (this.r.lame[p] > b.day ? 0.5 : 0) > 0.3 && this.c('watch') < 0.05 && !this.r.jobs.some(j => j.of === h)) this.r.jobs.push({ what: 'watch', of: h, by: p, day: b.day }); // prettier-ignore
    }
  }
  // Small things go wrong at what somebody happens to be doing.
  #slips() {
    const { L, b } = this;
    for (const p of L.grown()) {
      const h = L.home(p);
      if (!h || L.apart(p) || b.get(p).ill || this.c('slip') > 0.0025 * (1 + 3 * this.tired(p))) continue;
      const roll = this.c('slip'),
        lent = this.borrowed(h)[0],
        near = L.rest.homes.filter(
          x => x !== h && b.is(x) && b.place(x) === b.place(h) && b.members(x).length,
        ),
        other = near[floor(this.c('slip') * near.length)];
      let e = null;
      if (lent && roll < 0.5) {
        const t = b.get(lent.what);
        e = b.tell('broke', { by: p, to: now(lent.owed), what: t.kind, place: b.place(p), why: [lent.why].filter(Boolean), more: { thing: t.id, quiet: true } }); // prettier-ignore
        b.forgive(lent.id, 'broken', e);
        b.end(t.id, e);
      } else if (roll < 0.65 && other) {
        // a gate left open, a fire not watched: it is somebody else's supper
        const what = TASTES.concat('grain').find(k => L.has(other, k) >= 5);
        if (!what) continue;
        const n = min(4, L.has(other, what));
        L.lose(other, what, n);
        e = b.tell('spoiled', { by: p, to: other, what, n, place: b.place(p), more: { quiet: true } });
      } else if (roll < 0.8) {
        e = b.tell('fell', { by: p, what: 'leg', place: b.place(p), more: { at: ['ladder', 'well', 'ice', 'dark'][floor(this.c('slip') * 4)] } }); // prettier-ignore
        this.r.lame[p] = b.day + 8 + floor(this.c('slip') * 12);
      } else {
        const t = this.things(p)[0];
        if (!t || !other) continue;
        e = b.tell('dropped', { by: p, to: other, what: t.kind, place: b.place(p), more: { thing: t.id } });
        L.hear(p, e);
        const q = L.head(other);
        // whoever finds it wonders what they were doing there
        if (this.c('slip') < 0.5) {
          const kind = L.temper(q).dutiful + L.feel(q, p) > 0.5,
            x = b.tell(kind ? 'found' : 'keptit', { by: q, to: p, what: t.kind, place: b.place(p), why: [e], more: { thing: t.id, quiet: !kind } }); // prettier-ignore
          L.hear(q, x);
          if (kind) L.hear(p, x);
          else b.pass(t.id, 'own', q, x);
        }
        continue;
      }
      L.hear(p, e);
      if (e && b.get(e).to) {
        const home = b.get(e).to;
        for (const q of L.grown()) if (q !== p && L.home(q) !== home && b.place(q) === b.place(p) && this.c('slip') < 0.06) L.hear(q, e, { sure: 0.8 }); // prettier-ignore
        // it is missed, and they think of somebody
        const head = L.head(home),
          guess = near.filter(x => x !== home).map(x => L.head(x)).sort((x, y) => L.feel(head, x) - L.feel(head, y) || id(x, y))[0]; // prettier-ignore
        if (b.get(e).kind === 'broke')
          L.hear(head, e); // they know to whom they lent it
        else if (guess)
          L.hear(head, e, {
            how: 'worked out',
            sure: 0.35,
            as: { by: L.feel(head, guess) < 0 ? guess : null },
          });
      }
    }
  }

  // ---- what is on somebody's mind, and the ways out of it
  #minds(p) {
    const { L, b } = this,
      h = L.home(p),
      t = L.temper(p),
      l = [],
      way = (v, name, go) => l.push([v + 0.12 * this.c('ways'), name, go]);
    if (this.on('later') || this.borrowed(h).length) if (this.#promised(p)) return;
    if (this.on('want')) {
      if (this.#sorry(p, t)) return;
      const job = this.r.jobs.find(j => j.of === h && (j.by ?? L.head(h)) === p);
      if (job) this.#job(p, h, t, job, way);
      else if (this.on('swap')) this.#craving(p, h, t, way);
      this.#feels(p, h, t, way);
      this.#lonely(p, h, t, way);
      if (this.on('among')) this.#between(p, t, way);
    }
    l.sort((x, y) => y[0] - x[0]);
    for (const [v, , go] of l) if (v > 0.3 && go()) return;
  }
  // Whom one could go to: near, not disliked, not asked just now.
  #whom(p, days = 6) {
    const { L, b } = this;
    return L.rest.homes
      .filter(x => x !== L.home(p) && b.is(x) && b.members(x).length)
      .map(x => L.head(x))
      .filter(
        q =>
          q &&
          b.place(q) === b.place(p) &&
          !b.get(q).ill &&
          L.feel(p, q) > -0.2 &&
          b.day - (this.r.asked[p + q] ?? -99) > days,
      );
  }
  can(q, job) {
    const { hand, tool, much } = JOBS[job.what],
      { L } = this,
      afraid = tool && this.marked(q).some(m => m.about === tool && m.fear > 0.25);
    if (afraid)
      (this.r.shy ??= []).length < 50 && !this.r.shy.some(x => x[0] === q) && this.r.shy.push([q, tool]);
    if (this.r.lame[q] > L.b.day || L.age(q) > 70 || afraid) return 0;
    return cap(this.skill(q, hand) * (this.has(L.home(q), tool) || this.has(job.of, tool) ? 1 : 0.3) - 0.1 * (much - 1) - 0.3 * this.tired(q)); // prettier-ignore
  }
  #job(p, h, t, job, way) {
    const { L, b } = this,
      { much, tool } = JOBS[job.what],
      push = 0.25 + 0.1 * much + 0.012 * (b.day - job.day),
      proud = this.proud(p),
      me = this.can(p, job);
    way(push + 0.9 * me - 0.55, 'self', () => {
      if (me < 0.3) return false;
      this.#done(p, job);
      return true;
    });
    if (me < 0.3 && proud > 0.55) way(push * proud + 0.3 * this.marked(p).some(m => m.shame > 0.3), 'hide', () => {
        // they manage, thank you
        if (job.hid) return false;
        job.hid = b.tell('managed', { by: p, what: job.what, place: b.place(p), why: this.#why(p) });
        L.hear(p, job.hid);
        return true;
      }); // prettier-ignore
    const near = this.#whom(p);
    if (tool && !this.has(h, tool)) {
      const q = near.find(q => this.things(L.home(q), tool).length && this.has(L.home(q), tool));
      if (q) way(push + 0.3 * L.feel(p, q) - 0.2 * proud, 'borrow', () => this.#borrows(p, q, tool, job));
    }
    const best = near.map(q => [this.can(q, job) + 0.5 * L.feel(p, q), q]).sort((x, y) => y[0] - x[0] || id(x[1], y[1])).filter(([, q]) => this.can(q, job) > 0.35).slice(0, 3); // prettier-ignore
    for (const [v, q] of best) {
      way(push + 0.35 * v - 0.35 * proud, 'ask', () => this.#asks(p, q, job));
      if (this.on('swap'))
        way(push + 0.3 * v - 0.08 * proud, 'swap', () => this.#swap(p, q, { kind: 'job', job }));
    }
    if (much > 2 && this.on('among') && near.length > 2)
      way(push + 0.15 * t.open + 0.1, 'together', () => this.#gather(p, near, job));
  }
  #why(p) {
    const e = this.b.w.events.findLast(e => e.kind === 'fell' && e.by === p && this.b.day - e.day < 25);
    return e ? [e.id] : [];
  }
  #done(q, job, tell = null) {
    const { hand } = JOBS[job.what];
    this.r.jobs = this.r.jobs.filter(j => j !== job);
    this.r.done[q + ' ' + hand] = (this.r.done[q + ' ' + hand] ?? 0) + 1;
    return tell && this.b.tell(...tell);
  }
  #both(p, q, e) {
    for (const x of [p, q]) this.L.hear(x, e);
    this.L.trips.push({ who: p, to: this.L.home(q) });
    this.r.asked[p + q] = this.b.day;
  }
  #borrows(p, q, tool, job) {
    const { L, b } = this;
    if (L.feel(q, p) + 0.4 * L.temper(q).kind + (this.r.alike[p + q] ?? 0) < 0.2)
      return ((this.r.asked[p + q] = b.day), false);
    const t = this.things(L.home(q), tool)[0],
      e = b.tell('lent', { by: q, to: p, what: tool, n: 1, place: b.place(p), w: 1, more: { thing: t.id } });
    b.owe(L.home(p), L.home(q), t.id, 1, { kind: 'thing', why: e });
    this.#both(p, q, e);
    return true;
  }
  // Asked for nothing but the asking.
  #asks(p, q, job) {
    const { L, b } = this,
      t = L.temper(q),
      yes =
        0.8 * L.feel(q, p) + 0.5 * t.kind - 0.12 * JOBS[job.what].much - 0.3 * this.tired(q) - 0.2 * t.greedy;
    if (yes < 0.15) {
      // a reason one can say aloud, when the true one is that they don't care to
      const e = b.tell('declined', { by: q, to: p, what: job.what, place: b.place(q), w: 1, more: { says: this.on('cover') && L.feel(q, p) > -0.1 && t.open < 0.6 ? 'a bad back' : null } }); // prettier-ignore
      this.#both(p, q, e);
      return true;
    }
    const e = this.#done(q, job, ['did', { by: q, to: p, what: job.what, place: b.place(p), w: 1, more: { skill: round(this.skill(q, JOBS[job.what].hand) * 100) / 100 } }]); // prettier-ignore
    b.owe(p, q, null, 1, { kind: 'favour', why: e });
    this.#both(p, q, e);
    const { hand } = JOBS[job.what];
    // whoever is good at it, and has patience, shows how
    if (
      this.on('differ') &&
      this.skill(q, hand) > 0.6 &&
      this.skill(p, hand) < 0.4 &&
      t.kind + t.open > 1.1
    ) {
      this.r.done[p + ' ' + hand] = (this.r.done[p + ' ' + hand] ?? 0) + 5;
      this.#both(p, q, b.tell('taught', { by: q, to: p, what: hand, place: b.place(p), why: [e], w: 1 }));
    }
    return true;
  }

  // ---- this for that
  // Everything q would be glad of that p could give, the most welcome first: { kind, v, ... }. cost: what it is to p.
  offers(p, q) {
    const { L, b } = this,
      h = L.home(p),
      o = L.home(q),
      l = [],
      job = this.r.jobs.find(j => j.of === o),
      like = this.likes(q);
    if (job && this.can(p, job) > 0.35) l.push({ kind: 'job', job, v: 0.3 + 0.1 * JOBS[job.what].much, cost: 0.1 * JOBS[job.what].much + 0.3 * this.tired(p) }); // prettier-ignore
    if (job && JOBS[job.what].tool && !this.has(o, JOBS[job.what].tool)) {
      const t = this.things(h, JOBS[job.what].tool)[0];
      if (t && this.has(h, t.kind)) l.push({ kind: 'loan', thing: t.id, v: 0.35, cost: 0.1 });
    }
    if (like && L.has(h, like) >= 5 && L.has(o, like) < 3) l.push({ kind: 'food', what: like, n: 3, v: 0.4 + 0.2 * (like === 'bread' ? this.skill(p, 'baking') : 0.4), cost: 0.12 }); // prettier-ignore
    if (this.on('differ')) for (const k of SMALL) if (L.has(h, k) >= 5 && !L.has(o, k) && k !== like) { l.push({ kind: 'food', what: k, n: 3, v: 0.24, cost: 0.06 }); break; } // prettier-ignore
    if (L.lasts(o) < 5) for (const k of ['bread', 'flour', 'grain', 'meat']) if (L.has(h, k) > 12 + 4 * L.mouths(h)) { l.push({ kind: 'food', what: k, n: 6, v: 0.55, cost: 0.15 }); break; } // prettier-ignore
    // something that was once somebody's whom they miss
    for (const t of [...this.things(p), ...this.things(h)]) if (t.own.some(s => s.until !== null && s.who[0] === 'p' && this.marked(q).some(m => m.about === s.who && m.grief > 0.2))) l.push({ kind: 'thing', thing: t.id, v: 0.6, cost: 0.2 + 0.2 * L.temper(p).greedy }); // prettier-ignore
    for (const k of b.w.knows) if (k.who === p && !k.as) { const e = b.get(k.of); if (e.by === q && e.more?.quiet && ['broke', 'spoiled', 'keptit', 'theft'].includes(e.kind) && b.day - e.day < 60) { l.push({ kind: 'silence', of: e.id, v: 0.35 + 0.3 * this.proud(q), cost: 0.1 + 0.4 * L.temper(p).dutiful }); break; } } // prettier-ignore
    return l.sort((x, y) => y.v - y.cost - (x.v - x.cost));
  }
  // p wants `get` of q. What p gives for it is whatever pleases q most for the least trouble.
  #swap(p, q, get) {
    const { L, b } = this,
      give = this.offers(p, q)[0];
    this.r.asked[p + q] = b.day;
    const cost = get.kind === 'job' ? 0.1 * JOBS[get.job.what].much + 0.3 * this.tired(q) : 0.15,
      later = this.on('later') && !give && L.trust(q, p) > 0.55 && L.feel(q, p) > 0.1;
    if (!give && this.#round(p, q, get)) return true;
    if (!give && !later) return false;
    if ((give?.v ?? 0.25) + 0.3 * L.feel(q, p) + 0.1 * L.temper(q).kind < cost + 0.12) return false;
    const say = g => ({ kind: g.kind, what: g.job?.what ?? g.what ?? (g.thing && b.get(g.thing).kind) ?? null, thing: g.thing, of: g.of }),
      e = b.tell('dealt', { by: p, to: q, what: get.job?.what ?? get.what, place: b.place(q), w: 1, more: { gives: give ? say(give) : { kind: 'word' }, gets: say(get), taste: give?.kind === 'food' && give.what === this.likes(q) } }); // prettier-ignore
    this.#hand(q, p, get, e);
    if (give) this.#hand(p, q, give, e);
    else b.owe(p, q, null, 1, { kind: 'promise', why: e });
    this.#both(p, q, e);
    for (const [x, y] of [
      [p, q],
      [q, p],
    ])
      L.shift(x, y, 0.05, e, 0.03);
    return true;
  }
  // What q wants p hasn't got, but somebody has, who wants something that p does have.
  #round(p, q, get) {
    const { b } = this;
    if (!this.on('among')) return false;
    for (const r of this.#whom(p, 0)) {
      if (r === q) continue;
      const theirs = this.offers(r, q)[0],
        mine = theirs && this.offers(p, r)[0];
      if (!mine || mine.kind === 'silence' || theirs.kind === 'silence') continue;
      const say = g => g.job?.what ?? g.what ?? b.get(g.thing).kind,
        e = b.tell('round', { by: p, to: q, who: [r], what: get.job?.what ?? get.what, place: b.place(p), w: 1, more: { gets: say(get), gives: say(mine), theirs: say(theirs) } }); // prettier-ignore
      this.#hand(q, p, get, e);
      this.#hand(p, r, mine, e);
      this.#hand(r, q, theirs, e);
      for (const x of [p, q, r]) this.L.hear(x, e);
      return true;
    }
    return false;
  }
  #hand(from, to, g, e) {
    const { L, b } = this;
    if (g.kind === 'job') this.#done(from, g.job);
    else if (g.kind === 'food')
      b.take(L.home(from), L.home(to), g.what, min(g.n, L.has(L.home(from), g.what)));
    else if (g.kind === 'loan') b.owe(L.home(to), L.home(from), g.thing, 1, { kind: 'thing', why: e });
    else if (g.kind === 'thing') b.pass(g.thing, 'own', to, e);
    else if (g.kind === 'silence') b.owe(from, to, null, 1, { kind: 'silence', why: g.of });
  }
  #craving(p, h, t, way) {
    const { L } = this,
      k = this.likes(p);
    if (!k || k === this.loathes(p) || L.has(h, k) > 0 || this.c('craving') > 0.12) return;
    const q = this.#whom(p, 12)
      .filter(q => L.has(L.home(q), k) >= 6)
      .sort((x, y) => L.feel(p, y) - L.feel(p, x) || id(x, y))[0];
    if (q) way(0.4 + 0.1 * t.open, 'treat', () => this.#swap(p, q, { kind: 'food', what: k, n: 3 }));
  }

  // ---- what was promised, and what was lent
  #promised(p) {
    const { L, b } = this,
      h = L.home(p),
      t = L.temper(p),
      d = b.w.debts.find(d => d.end === null && (d.kind === 'promise' || d.kind === 'thing') && b.day - d.day > 6 && [p, L.head(h) === p ? h : 0].includes(now(d.owes))); // prettier-ignore
    if (!d) return false;
    const to = now(d.owed),
      q = to?.[0] === 'h' ? L.head(to) : to;
    if (!q || !b.is(q) || !L.home(q)) return (b.forgive(d.id, 'nobody left'), true);
    const late = b.day - d.day,
      will = 0.35 * t.dutiful + 0.25 * L.feel(p, q) + 0.1,
      tell = { by: p, to: q, place: b.place(q), why: [d.why].filter(Boolean), w: 1 };
    if (this.c('promise') < will * 0.5) {
      let more = null;
      if (d.kind === 'thing') {
        const thing = b.get(d.what);
        // brought back late, by somebody who minds: with something
        const cake = late > 20 && this.on('differ') && L.temper(p).kind > 0.45 && L.has(h, this.likes(q) ?? 'bread') > 4 ? (this.likes(q) ?? 'bread') : null; // prettier-ignore
        if (cake) b.take(h, L.home(q), cake, 2);
        more = { thing: thing.id, cake, late };
        this.r.alike[p + q] = (this.r.alike[p + q] ?? 0) + (cake ? 0.25 : 0.1); // next time they are given it sooner
      } else {
        const give = this.offers(p, q)[0];
        if (!give && late < 70) return false;
        if (give) this.#hand(p, q, give, d.why);
        more = { late, gives: give?.kind ?? null };
      }
      const e = b.tell(late > 25 ? 'keptlate' : 'kept', {
        ...tell,
        what: d.kind === 'thing' ? b.get(d.what).kind : 'promise',
        more,
      });
      b.forgive(d.id, 'kept', e);
      this.#both(p, q, e);
      L.shift(q, p, more.cake ? 0.12 : 0.05, e, 0.08);
      return true;
    }
    if (late > 60 && !this.r.asked['forgot' + d.id]) {
      this.r.asked['forgot' + d.id] = b.day;
      // whoever is alone doesn't ask for it back, as long as it is a reason to come by
      const alone = b.members(L.home(q)).length === 1 && L.feel(q, p) > 0.1,
        e = b.tell(
          alone ? 'letstand' : 'forgot',
          alone ? { ...tell, by: q, to: p } : { ...tell, more: { what: d.kind } },
        );
      this.#both(p, q, e);
      return true;
    }
    return false;
  }

  // ---- what somebody did and wishes they hadn't
  #sorry(p, t) {
    const { L, b } = this,
      e = L.known(p).map(k => b.get(k.of)).find(e => e.by === p && SORRY[e.kind] && b.day - e.day > 1 && b.day - e.day < 50 && !this.r.asked['sorry' + e.id]); // prettier-ignore
    if (!e) return false;
    const to = e.to?.[0] === 'h' ? L.head(e.to) : e.to;
    if (!to || !b.is(to) || !L.home(to)) return false;
    // whom they think it was, and whether that is somebody dear
    const k = b.w.knows.find(k => k.who === to && k.of === e.id),
      other = k?.as?.by && k.as.by !== p ? k.as.by : null,
      weighs = this.marked(p).find(m => m.about === e.id),
      guilt =
        0.35 * (weighs?.strength ?? 0) +
        0.45 * t.dutiful +
        0.35 * t.kind +
        0.4 * max(0, L.feel(p, to)) +
        (other ? 0.4 * max(0, L.feel(p, other)) + 0.1 : 0) -
        0.3,
      ways = [
        ['own', guilt + 0.35 * t.open + 0.2 * t.bold - 0.35 * this.proud(p)],
        [
          'quiet',
          this.on('cover')
            ? guilt + (weighs && !weighs.known ? 0.08 : 0) + 0.25 * this.proud(p) - 0.2 * t.open + 0.1
            : -1,
        ],
        ['nothing', 0.25 + 0.3 * t.greedy],
        ['other', this.on('cover') && other ? 0.35 + 0.3 * (1 - t.dutiful) - 0.5 * L.feel(p, other) : -1],
      ]
        .map(([w, v]) => [w, v + 0.15 * this.c('sorry')])
        .sort((x, y) => y[1] - x[1]);
    this.r.asked['sorry' + e.id] = b.day;
    // somebody at home who has less to fear from them says it was they, and wants something for it
    const mate = this.on('swap') && this.on('cover') && L.feel(to, p) < 0.25 && b.members(L.home(p)).find(q => q !== p && L.age(q) >= SORRY[e.kind] && L.feel(q, p) > 0.6 && L.feel(to, q) > L.feel(to, p) + 0.1); // prettier-ignore
    if (mate && this.proud(p) + 0.3 * this.c('sorry') > 0.55) {
      const x = b.tell('tookblame', {
        by: mate,
        to,
        who: [p],
        place: b.place(p),
        why: [e.id],
        w: 1,
        more: { quiet: true },
      });
      L.hear(mate, e.id, { how: 'told', from: p });
      for (const q of [p, mate]) L.hear(q, x);
      L.hear(to, e.id, { how: 'told', from: mate, sure: 0.7, as: { by: mate } });
      b.owe(p, mate, null, 1, { kind: 'promise', why: x });
      return true;
    }
    const way = ways[0][0],
      h = L.home(p),
      what = ['bread', 'grain', 'meat', 'flour', 'eggs', 'coin'].find(k => L.has(h, k) > 8),
      tell = { by: p, to, place: b.place(p), why: [e.id], w: 1 };
    if (way === 'nothing') return false;
    // the thing itself goes back, if they still have it
    if (way === 'quiet' && this.slots?.back(e, p)) return true;
    if (way === 'own') {
      this.slots?.back(e, p, true);
      const x = b.tell('owned', { ...tell, what: e.what });
      L.hear(to, e.id, { how: 'told', from: p, sure: 1 });
      this.#both(p, to, x);
      if (what) b.take(h, L.home(to), what, min(4, L.has(h, what)));
      L.shift(to, p, 0.12 + 0.2 * L.temper(to).kind, x, 0.12);
      if (other && L.feel(other, p) > -0.3) L.shift(other, p, 0.08, x);
    } else if (way === 'quiet' && what) this.#leaves(p, to, what, 4, e.id, 'made good');
    else if (way === 'other') {
      const x = b.tell('letblame', { ...tell, who: [other], more: { quiet: true } });
      L.hear(p, x);
    } else return false;
    return true;
  }
  // Left at the door, and nobody says by whom. They think of somebody.
  #leaves(p, to, what, n, why, how) {
    const { L, b } = this,
      e = b.tell('left', { by: p, to, what, n, place: b.place(to), why: why ? [why] : [], w: 1, more: { quiet: true, how } }),
      think = L.grown().filter(q => q !== p && q !== to && L.home(q) !== L.home(to) && b.place(q) === b.place(to)).sort((x, y) => L.feel(to, y) - L.feel(to, x) || id(x, y))[0]; // prettier-ignore
    b.take(L.home(p), L.home(to), what, min(n, L.has(L.home(p), what)));
    L.hear(p, e);
    L.hear(to, e, { how: 'worked out', sure: 0.4, as: { by: think ?? null } });
    this.r.asked[p + to] = b.day;
    for (const q of L.grown())
      if (q !== p && q !== to && b.place(q) === b.place(p) && this.c('left') < 0.04)
        L.hear(q, e, { sure: 0.85 });
    // whoever is thanked for what they never did
    if (think && this.c('left') < 0.35) {
      const t = L.temper(think),
        lies = this.on('cover') && t.greedy + (1 - t.dutiful) + 0.3 * this.c('left') > 1.15,
        x = b.tell(lies ? 'pretended' : 'notme', {
          by: think,
          to,
          place: b.place(to),
          why: [e],
          w: 1,
          more: { quiet: lies },
        });
      L.hear(think, x);
      if (!lies) {
        const k = b.knows(to, e);
        k.as = { by: null };
        L.hear(to, x);
        L.shift(to, think, 0.05, x, 0.08);
      } else L.hear(to, x, { sure: 0.4, as: { kind: 'did' } });
    }
    return e;
  }
  #out(p, ev, was) {
    const { L, b } = this;
    if (this.r.asked['out' + ev.id + p]) return;
    this.r.asked['out' + ev.id + p] = b.day;
    const good = DEEDS[ev.kind] > 0,
      e = b.tell('cameout', { by: ev.by, to: p, who: was && was !== ev.by && b.is(was) ? [was] : [], place: b.place(p) ?? ev.place, why: [ev.id], w: 2, more: { good } }); // prettier-ignore
    this.r.asked['cameout'] = b.day;
    for (const q of [p, ev.by]) if (b.is(q) && L.home(q)) L.hear(q, e);
    L.shift(p, ev.by, good ? 0.3 : -0.15, e, good ? 0.15 : -0.2);
  }

  // ---- for somebody else's sake
  #feels(p, h, t, way) {
    const { L, b } = this;
    let best = null;
    for (const q of L.grown()) {
      if (
        q === p ||
        !L.home(q) ||
        b.place(q) !== b.place(p) ||
        b.get(q).ill ||
        b.day - (this.r.asked['f' + p + q] ?? -99) < 14
      )
        continue;
      const o = L.home(q),
        f = L.feel(p, q),
        // what one can see of it, or has been told
        hungry = o !== h && L.head(o) === q && (L.rest.hungry[o] ?? 0) > 1 ? 0.5 : 0,
        lame = this.r.lame[q] > b.day && o !== h ? 0.35 : 0,
        lost =
          o !== h &&
          !this.r.asked['sat' + p + q + (b.day >> 6)] &&
          this.marked(q).some(m => m.grief > 0.5 && b.day - m.since < 30)
            ? 0.45
            : 0,
        v = max(hungry, lame, lost) + 0.35 * t.kind + 0.4 * f - 0.45;
      if (max(hungry, lame, lost) && v > (best?.v ?? 0.05))
        best = { v, q, o, f, for: hungry ? 'hungry' : lame ? 'lame' : 'lost' };
    }
    if (!best) return;
    const { v, q, o, f } = best;
    way(0.25 + v, 'kind', () => {
      this.r.asked['f' + p + q] = b.day;
      const what = ['bread', 'grain', 'meat', 'flour', 'cheese', 'eggs'].find(k => L.has(h, k) > 4 * L.mouths(h) + 6 && k !== this.loathes(q)) ?? ['bread', 'grain', 'flour'].find(k => L.has(h, k) > 4 * L.mouths(h) + 6), // prettier-ignore
        job = this.r.jobs.find(j => j.of === o),
        why = best.for === 'hungry' ? (b.w.events.findLast(e => e.kind === 'hungry' && e.who[0] === o)?.id ?? null) : best.for === 'lame' ? this.#why(q)[0] : (b.w.events.findLast(e => e.kind === 'died' && this.marked(q).some(m => m.about === e.to))?.id ?? null), // prettier-ignore
        // between them is something that doesn't let them say it, or the other would not take it
        shy = this.on('cover') && (f < -0.05 || this.proud(q) > 0.6 || t.open < 0.35),
        wrong = L.known(p).map(k => b.get(k.of)).find(e => e.by === q && ['theft', 'quarrel', 'broke', 'spoiled'].includes(e.kind) && [p, h].includes(e.to)); // prettier-ignore
      if (best.for === 'lost') {
        this.r.asked['sat' + p + q + (b.day >> 6)] = b.day; // once, not every other week
        const e = b.tell('sat', { by: p, to: q, place: b.place(q), why: [why].filter(Boolean), w: 1 });
        this.#both(p, q, e);
        L.shift(q, p, 0.1, e, 0.05);
      } else if (job && this.can(p, job) > 0.35) {
        const e = this.#done(p, job, ['did', { by: p, to: q, what: job.what, place: b.place(q), why: [why].filter(Boolean), w: 1, more: { unasked: true, says: shy ? 'I was going that way anyway' : null, hid: job.hid ?? null } }]); // prettier-ignore
        this.#both(p, q, e);
      } else if (what && best.for === 'hungry') {
        if (shy) this.#leaves(p, q, what, 5, wrong?.id ?? why, wrong ? 'all the same' : 'for nothing');
        else {
          const e = b.tell('gaveto', {
            by: p,
            to: q,
            what,
            n: 5,
            place: b.place(q),
            why: [why].filter(Boolean),
            w: 1,
          });
          b.take(h, o, what, min(5, L.has(h, what)));
          this.#both(p, q, e);
          L.shift(q, p, 0.12, e, 0.05);
          if (what === this.loathes(q)) {
            const x = b.tell('couldnot', {
              by: q,
              to: p,
              what,
              place: b.place(q),
              why: [e],
              w: 1,
              more: { quiet: true },
            });
            L.hear(q, x);
          }
        }
      } else return false;
      return true;
    });
    // at one's own table: going without, and saying one has eaten
    if (this.on('cover') && (L.rest.hungry[h] ?? 0) > 2 && b.members(h).length > 1) {
      const dear = b
        .members(h)
        .filter(x => x !== p)
        .sort((x, y) => L.feel(p, y) - L.feel(p, x))[0];
      if (L.feel(p, dear) > 0.6 && t.kind > 0.4) way(0.6, 'without', () => {
          if (b.day - (this.r.asked['w' + p] ?? -99) < 30) return false;
          this.r.asked['w' + p] = b.day;
          L.hear(p, b.tell('without', { by: p, to: dear, place: b.place(p), w: 1, more: { quiet: true, says: 'I have eaten' } }));
          return true;
        }); // prettier-ignore
    }
  }
  #lonely(p, h, t, way) {
    const { L, b } = this;
    if (b.members(h).length > 1 || this.c('lonely') > 0.1) return;
    const q = this.#whom(p, 5).sort((x, y) => L.feel(p, y) - L.feel(p, x) || id(x, y))[0];
    if (!q || L.feel(p, q) < 0) return;
    way(0.45, 'company', () => {
      const own = this.on('cover') && this.proud(p) > 0.5, // one has to have a reason
        e = b.tell('cameby', {
          by: p,
          to: q,
          place: b.place(q),
          w: 1,
          more: { says: own ? 'to borrow something' : null },
        });
      this.#both(p, q, e);
      for (const [x, y] of [
        [p, q],
        [q, p],
      ])
        L.shift(x, y, 0.03, e);
      return true;
    });
  }
  // Two who don't speak, and somebody both of them like.
  #between(p, t, way) {
    const { L, b } = this;
    if (this.c('between') > 0.04) return;
    const e = b.w.events.findLast(e => e.kind === 'quarrel' && (e.by === p || e.to === p) && b.day - e.day > 6 && b.day - e.day < 60 && !this.r.asked['b' + e.id]), // prettier-ignore
      q = e && (e.by === p ? e.to : e.by);
    if (!q || !b.is(q) || !L.home(q) || L.feel(p, q) < -0.6) return;
    const r = this.#whom(p, 0).find(r => r !== q && L.feel(p, r) > 0.2 && L.feel(r, q) > 0.1);
    if (r) way(0.3 + 0.2 * t.kind + 0.2 * this.proud(p), 'between', () => {
        this.r.asked['b' + e.id] = b.day;
        const x = b.tell('sentword', { by: p, to: q, who: [r], place: b.place(p), why: [e.id], w: 1 }),
          both = L.feel(q, p) + 0.5 * L.temper(q).kind + 0.5 * L.feel(q, r) > 0.1;
        for (const y of [p, q, r]) L.hear(y, x);
        for (const [y, z] of [[p, q], [q, p]]) L.shift(y, z, both ? 0.15 : -0.05, x);
        if (both) b.tell('madeup', { by: p, to: q, who: [r], place: b.place(p), why: [x], w: 1 });
        return true;
      }); // prettier-ignore
  }
  #gather(p, near, job) {
    const { L, b } = this,
      yes = near.filter(q => 0.7 * L.feel(q, p) + 0.5 * L.temper(q).kind + 0.2 * (this.offers(p, q).length > 0) > 0.33 && !(this.r.lame[q] > b.day)).slice(0, 5); // prettier-ignore
    for (const q of near) this.r.asked[p + q] = b.day;
    if (yes.length < 2) return false;
    // two of them who are not speaking, at one job
    const foes =
        yes.flatMap((x, i) =>
          yes
            .slice(i + 1)
            .filter(y => L.feel(x, y) < -0.12 || L.feel(y, x) < -0.12)
            .map(y => [x, y]),
        )[0] ?? null,
      e = this.#done(p, job, [
        'together',
        { by: p, to: L.home(p), who: yes, what: job.what, place: b.place(p), w: 1, more: { foes } },
      ]);
    for (const q of [p, ...yes]) L.hear(q, e);
    for (const x of yes)
      for (const y of yes) if (x !== y) L.shift(x, y, foes?.includes(x) && foes.includes(y) ? 0.1 : 0.03, e);
    return true;
  }
}
