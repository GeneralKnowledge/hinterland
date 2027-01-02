// What is worn at a court, and why. A taste is somebody's own: it comes from who they are, from the house they grew up in and from what happened to them
// (whoever threw out a bearded ruler does not grow a beard). It spreads from whoever is looked at most, which is mostly the ruler and sometimes somebody richer and
// bolder: a little of it, one thing at a time, to those who want something, are fond of them or are afraid; and those who cannot stand them wear the opposite.
// Finery has to be paid for. A new ruler with an empty chest wears what everybody wears; a crown, a mantle and a court in brocade take years of full ones,
// and are sold again when it is empty. Most courts are modest. A ruler with a strong opinion may make it an order, and some do not follow it.
//
// One Fashion for each Court (court.js), plain data in c.style, made when it is first asked for:
//   of     { person: { beard, hair, show: what they wear now; hue, two, motif, form, metal, cares; from: { what: whose it was }, turn: { beard, hue, from, why } } }
//   pomp   0..1, how grand whoever rules can afford to be      crown  { form, day, by }: it goes from one ruler to the next, unless it is sold or made anew
//   lead   { id, since }: whom the others look at              ruler  whom all of this was last worked out for
//   city   { beard, hair, guard, hues: { hue: 0..1 }, forms: { form: 0..1 }, suits }: how far it has got in the streets. Slow, and never everybody.
//          suits: how many of those who live by money have had a suit made (clothes.js). No ruler's taste, only how much coin goes round in the city
//   law    { beard: { kind, by, name, since, firm }, hue: { ... } }: kind is 'shaven', 'bearded guard' ... as LAWS has them
// Chance comes from the stream 'style', so that nothing else in the world falls differently for it.
import { YEAR } from './world.js';
import { hash } from './random.js';
import { sexOf } from './clothes.js';
import { DYES, FINERY, FORMS, MOTIFS, bearded, BEARD } from './looks.js';

export const LAWS = {
  shaven: 'nobody may wear a beard',
  'guard bearded': 'every guard is to have a beard',
  'guard only': 'only the ruler’s own guard may wear a beard',
  colour: 'nobody else may wear the ruler’s colour',
};
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  tidy = v => Math.round(v * 1000) / 1000,
  step = (v, to, by) => tidy(v + clamp(to - v, -by, by)),
  num = id => +String(id).slice(1),
  THINGS = ['hue', 'two', 'motif', 'form', 'metal'], // each is either somebody's own or somebody else's
  KEPT = 0.5; // a law is kept while whoever rules thinks at least so strongly

export class Fashion {
  constructor(court) {
    this.court = court;
  }
  get s() {
    const { c } = this.court;
    if (!c.style) {
      c.style = { of: {}, pomp: 0, crown: null, lead: null, ruler: null, city: { beard: 0, hair: 0, guard: 0, hues: {}, forms: {} }, law: {} }; // prettier-ignore
      this.#past();
    }
    return c.style;
  }
  r() {
    return this.court.trade.r('style');
  }
  get day() {
    return Math.floor(this.court.trade.day);
  }

  // ---------------------------------------------------------------- what is one's own
  // By nature and by upbringing: half of it is their father's or mother's. Always the same for the same person.
  own(p) {
    const h = k => hash(num(p.id), k, 2320 + (Math.abs(p.born) % 9973)),
      up = p.of.map(i => this.court.who(i)).find(Boolean),
      as = up && this.s.of[up.id],
      half = (k, v) => (as && h(20 + k.length) < 0.5 ? as[k] : v),
      strong = v => Math.sign(v) * Math.abs(v) ** 0.7; // people have opinions
    const o = {
      beard: tidy(strong(2 * h(1) - 1) * 0.6 + 0.4 * (as?.beard ?? strong(2 * h(1) - 1))),
      hair: tidy(2 * h(2) - 1),
      show: tidy(
        clamp(0.5 * h(3) + 0.35 * (p.greed ?? 0.5) + 0.25 * (p.bold ?? 0.5) - 0.2 * (p.just ?? 0.5)),
      ),
      hue: half('hue', Math.floor(h(4) * DYES.length)),
      motif: half('motif', 1 + Math.floor(h(6) * (MOTIFS.length - 1))),
      form: Math.floor(h(7) * FORMS.length),
      metal: h(8) < 0.55 ? 0 : h(8) < 0.85 ? 1 : 2,
    };
    o.two = (o.hue + 1 + Math.floor(h(5) * (DYES.length - 1))) % DYES.length;
    const { turn } = this.s.of[p.id] ?? {};
    if (turn) {
      if (turn.beard !== undefined) o.beard = tidy(clamp(0.25 * o.beard + turn.beard, -1, 1));
      if (turn.hue !== undefined && o.hue === turn.hue) o.hue = (o.hue + 3) % DYES.length;
    }
    // a face that somebody has cut open is easier to live with behind a beard
    if (this.court.trade.lives.lost(this.court.mind(p)).some(l => l.what === 'scar'))
      o.beard = Math.max(o.beard, 0.6);
    return o;
  }
  // What somebody wears now.
  wears(p) {
    const { of } = this.s;
    return (of[p.id] ??= { ...this.own(p), cares: 0 });
  }
  // How much somebody goes by what q wears, -1 .. 1, and why most of all. Below 0 they would rather be seen in anything else.
  minds(p, q) {
    if (p === q) return { v: 0, why: 'own' };
    const { court } = this,
      h = court.house(p),
      rules = court.lord === q,
      felt = court.trade.lives.feels(court.mind(p), q.you ? 'you' : court.mind(q)),
      l = [
        ['hopes', 0.55 * p.greed * (rules ? 1 : 0.6)],
        ['likes', 0.5 * Math.max(0, rules ? h.mood : court.tie(p.house, q.house)) + 0.6 * Math.max(0, felt)],
        ['kin', court.kin(p, q) ? 0.25 : 0],
        ['fears', rules ? 0.5 * (court.c.dread ?? 0) * (1 - p.bold) : 0],
        ['cannot stand', 0.9 * Math.min(0, rules ? h.mood : court.tie(p.house, q.house)) + 0.6 * Math.min(0, felt)],
        ['stubborn', -0.3 * p.bold],
      ],
      v = clamp(l.reduce((n, x) => n + x[1], 0.12), -1, 1); // prettier-ignore
    return {
      v: v < 0 && p.bold < 0.45 ? 0 : v,
      why: l.reduce((a, b) => (b[1] * (v || 1) > a[1] * (v || 1) ? b : a))[0],
    };
  }
  // Those who have a place at court, whoever rules first.
  get seen() {
    const { court } = this,
      l = [
        court.ruler,
        court.regent,
        ...['guard', 'coin', 'grain', 'ear', 'judge', 'roads'].map(k => court.holder(k)),
      ];
    return [...new Set(l.filter(Boolean))];
  }
  // Whom they look at: whoever has the most to give, and shows it. A player who rules is looked at too, but nobody can tell them what to like.
  #leads() {
    const { court, s } = this,
      P = court.power(),
      by = p => {
        const W = this.wears(p),
          has = p === court.lord ? P.ruler + (P.houses[p.house] ?? 0) : (P.houses[p.house] ?? 0);
        return (0.25 + has) * (0.35 + W.show) * (0.6 + 0.4 * p.bold) * (s.lead?.id === p.id ? 1.15 : 1);
      },
      l = this.seen.filter(p => !p.you && court.age(p) >= 15);
    if (!l.length) return null;
    const p = l.reduce((a, b) => (by(b) > by(a) ? b : a));
    if (s.lead?.id !== p.id) {
      const first = !s.lead;
      s.lead = { id: p.id, since: this.day };
      if (!first && p !== court.ruler && this.wears(p).show > 0.55) this.#note('looked at', { by: p.name, name: court.ruler?.name, w: 1 }); // prettier-ignore
    }
    return p;
  }
  #note(kind, o) {
    const { court } = this;
    if (this.quiet) return null; // it was before anybody wrote it down
    return court.trade.note(kind, court.trade.node[court.seat], { to: court.side, ...o });
  }

  // ---------------------------------------------------------------- once a day
  dawn() {
    const { court, s } = this,
      R = court.ruler;
    for (const id in s.of) if (!court.who(id) && id !== s.ruler) delete s.of[id];
    if (R && s.ruler !== R.id) this.#begins(R);
    if (!R) return;
    this.#purse(R);
    const L = this.#leads();
    if (L) for (const p of this.seen) this.#follows(p, L);
    this.#laws(R);
    this.#streets(L);
    // Whoever has it on their mind that nobody loves them goes grey over it.
    const W = this.wears(court.lord);
    W.cares = tidy(clamp(W.cares + (0.6 * (0.45 - court.c.trust) + 0.3 * court.S.uproar) / YEAR));
  }
  // A court does not begin on the day somebody comes to look at it: some have had good years, most have not, and everybody has had time to look at everybody.
  #past() {
    const { court, s } = this,
      R = court.ruler;
    if (!R) return;
    s.ruler = R.id;
    const luck = this.r() ** 2.2;
    court.c.chest = tidy(court.c.chest + 70 * luck);
    s.pomp = tidy(this.#likes(R) * clamp(0.15 + 1.1 * luck));
    if (s.pomp >= 0.5)
      s.crown = { form: Math.floor(this.r() * 8), day: this.day - YEAR, by: this.r() < 0.6 ? R.name : court.trade.name('style') }; // prettier-ignore
    this.quiet = true;
    for (let i = 0; i < 1.5 * YEAR; i++) {
      const L = this.#leads();
      if (L) for (const p of this.seen) this.#follows(p, L);
      this.#laws(R, true);
      this.#streets(L);
    }
    this.quiet = false;
  }
  // Somebody new rules. What they make of the last one's looks depends on how they came by the seat.
  #begins(R) {
    const { court, s } = this,
      was = s.of[s.ruler],
      last = court.c.reigns.findLast(r => r.id === s.ruler);
    if (was && last && s.ruler !== R.id) {
      const W = this.wears(R),
        near = R.of.includes(s.ruler) || last.house === court.house(R)?.name,
        felt = court.trade.lives.feels(court.mind(R), `${court.side}:${s.ruler}`),
        hates = last.went === 'overthrown' || felt < -0.15,
        beard = bearded(was.beard);
      if (!R.you && (hates || (near && this.r() < 0.7))) {
        const as = beard >= BEARD.full ? 0.75 : beard === BEARD.none ? -0.75 : undefined;
        W.turn = { from: last.name, why: hates ? 'against' : 'after' };
        if (as !== undefined) W.turn.beard = hates ? -as : as;
        if (hates) W.turn.hue = was.hue;
        const o = this.own(R);
        if (hates && W.hue === was.hue) W.hue = o.hue;
        delete W.from;
      }
      if (hates && s.crown) {
        s.crown = null; // the gold is good enough, the shape is not
        s.pomp = tidy(s.pomp * 0.6);
      }
    }
    // Orders go with whoever gave them, unless the next one thinks the same
    for (const k in s.law) {
      const l = s.law[k];
      if (R.you) l.by = 'before';
      else if (!this.#wants(R)[k] || this.#wants(R)[k] !== l.kind) this.lifts(k, R);
      else Object.assign(l, { by: R.id, name: R.name });
    }
    s.ruler = R.id;
    // it is not the last one's any more, whatever is in the chest
    s.pomp = tidy(s.pomp * 0.75);
  }
  // What part of what they could they would like to show.
  #likes(R) {
    return clamp(1.8 * (R.you ? (this.s.you?.show ?? 0.5) : this.wears(R).show) - 0.25);
  }
  // How grand it can be: the chest, their own house, how long they have sat there and how much of the city really is theirs, and whether they care for it.
  #purse(R) {
    const { court, s } = this,
      { c } = court,
      years = (court.trade.day - (court.S.ruler.since ?? court.trade.day)) / YEAR,
      has = clamp(0.35 * clamp(c.chest / 100) + 0.3 * clamp((court.house(R)?.coin ?? 20) / 110) + 0.04 * Math.min(8, years) + 0.6 * (court.power().ruler - 0.6)), // prettier-ignore
      likes = this.#likes(R),
      was = s.pomp,
      poor = c.chest < 8;
    s.pomp = step(was, likes * has, poor ? 0.02 : 0.005);
    if (s.pomp > 0.35) {
      const n = Math.min(c.chest, 0.16 * s.pomp);
      c.chest -= n;
      court.trade.purses.put(court.seat, n);
      // brocade is a hard thing to look at on an empty stomach
      if (court.N.hunger > 0.3) {
        c.trust = tidy(clamp(c.trust - 0.002 * s.pomp));
        if (s.pomp > 0.5 && !(this.day - s.told < YEAR / 2)) {
          s.told = this.day;
          this.#note('dressed in bread', { by: R.name, name: R.name, w: 1 });
        }
      }
    }
    if (!s.crown && s.pomp >= 0.5) {
      s.crown = { form: Math.floor(this.r() * 8), day: this.day, by: R.name };
      this.#note('had a crown made', { by: R.name, name: R.name, w: 1 });
    } else if (s.crown && poor && s.pomp < 0.3) {
      s.crown = null;
      c.chest += court.trade.purses.take(court.seat, 18);
      this.#note('sold the crown', { by: R.name, name: R.name, w: 2 });
    }
  }
  // What somebody has the means to show, whatever they would like.
  means(p) {
    const { court, s } = this;
    if (p === court.ruler) return s.pomp;
    return clamp(0.32 * clamp((court.house(p)?.coin ?? 0) / 110) + (court.post(p) || p === court.regent ? 0.06 : 0) + 0.62 * s.pomp); // prettier-ignore
  }
  #follows(p, L) {
    if (p.you || this.court.age(p) < 12) return;
    const { court, s } = this,
      W = this.wears(p),
      o = this.own(p),
      A = this.wears(L),
      { v } = this.minds(p, L),
      law = s.law.beard;
    // the measures: some way towards the other's, or away from it
    const near = (k, a = v) => (a >= 0 ? o[k] + (A[k] - o[k]) * Math.min(0.85, 1.25 * a) : clamp(o[k] - A[k] * 1.4 * -a, -1, 1)); // prettier-ignore
    let beard = near('beard');
    if (law && p !== court.ruler && this.#obeys(p, law)) beard = law.kind === 'guard bearded' ? (court.post(p) === 'guard' ? 1 : beard) : -1; // prettier-ignore
    const was = bearded(W.beard) >= BEARD.full;
    W.beard = step(W.beard, beard, beard < W.beard ? 0.08 : 0.03); // it is cut sooner than it grows
    W.hair = step(W.hair, near('hair'), 0.02);
    W.show = step(W.show, clamp(near('show')), 0.01);
    if (law && was !== bearded(W.beard) >= BEARD.full) delete W.from?.beard;
    // the rest is taken up whole, one thing at a time and each on its own
    if (p !== L && this.r() < (this.quiet ? 0.12 : 0.05)) {
      const k = THINGS[Math.floor(this.r() * THINGS.length)],
        much = 0.18 + 0.6 * hash(num(p.id), THINGS.indexOf(k), 2321) - 0.35 * s.pomp, // how much it takes: not everybody who follows does so in the same things, and where there is gold on it more of them do
        may = k !== 'hue' || !s.law.hue || L !== court.ruler || !this.#obeys(p, s.law.hue);
      if (v > much && may && W[k] !== A[k]) {
        W[k] = A[k];
        (W.from ??= {})[k] = L.name;
      } else if (v < much - 0.2 && W.from?.[k]) {
        W[k] = o[k];
        delete W.from[k];
      } else if (v < -0.2 && W[k] === A[k] && k !== 'metal') {
        W[k] =
          (W[k] + 3) % { hue: DYES.length, two: DYES.length, motif: MOTIFS.length, form: FORMS.length }[k]; // anything but that
      }
      if (W.two === W.hue) W.two = (W.hue + 5) % DYES.length;
    }
    if (s.law.hue && p !== court.ruler && this.#obeys(p, s.law.hue) && W.hue === s.law.hue.what) W.hue = W.two === W.hue ? (W.hue + 4) % DYES.length : W.two; // prettier-ignore
  }

  // ---------------------------------------------------------------- orders
  // What a ruler thinks strongly enough about to make it an order, as kinds of LAWS.
  #wants(R) {
    if (R.you) return {};
    const { beard } = this.own(R),
      proud = this.wears(R).show;
    return {
      beard:
        beard < -KEPT ? 'shaven' : beard > KEPT ? (proud > 0.5 ? 'guard only' : 'guard bearded') : undefined,
      hue: proud > 0.62 && R.just < 0.55 ? 'colour' : undefined,
    };
  }
  #laws(R, before) {
    const { court, s } = this,
      force = (R.bold + (1 - R.just)) / 2;
    if (!R.you && !court.regent && (before || this.day - court.S.ruler.since > 12)) {
      const w = this.#wants(R);
      for (const k in w) if (w[k] && !s.law[k] && force > 0.45 && this.r() < 0.012 * force) this.decree(w[k]);
    }
    for (const k in s.law) {
      const l = s.law[k],
        firm = clamp(0.3 + 0.35 * (R.bold ?? 0.5) + 0.3 * (court.c.dread ?? 0) + 0.25 * (court.c.trust - 0.4) - 0.3 * court.hold('guard')); // prettier-ignore
      l.firm = step(l.firm, firm, 0.02);
      // One at court who will not, and is somebody: that is noticed
      if (before || l.known || this.day - l.since < 20) continue;
      const p = this.seen.find(p => p !== court.ruler && !p.you && this.breaks(p, k));
      if (!p) continue;
      l.known = p.name;
      l.e2 = this.#note('kept the beard', {
        by: p.name,
        name: R.name,
        what: l.kind,
        why: l.e ? [l.e] : [],
        w: 2,
      })?.id;
      if (!R.you && R.just < 0.35 && R.bold > 0.6 && court.post(p)) {
        if (!court.stays(court.post(p), l.e2)) court.dismiss(court.post(p), l.e2);
      } else court.c.dread = tidy(Math.max(0, (court.c.dread ?? 0) - 0.05));
    }
  }
  #obeys(p, l) {
    if (p.you) return false;
    const { v } = this.minds(p, this.court.lord ?? p);
    return v + l.firm > 0.35 + 0.55 * p.bold;
  }
  // Whether somebody at court goes about as an order says they should not.
  breaks(p, k = 'beard') {
    const l = this.s.law[k],
      W = this.wears(p);
    if (!l || p === this.court.ruler || sexOf(p) === 1) return false;
    if (k === 'hue') return W.hue === l.what && !this.#obeys(p, l);
    const has = bearded(W.beard) >= BEARD.full;
    return l.kind === 'guard bearded' ? this.court.post(p) === 'guard' && !has && !this.#obeys(p, l) : has && !this.#obeys(p, l); // prettier-ignore
  }
  // It is an order from now on. Whoever plays the ruler gives theirs through this too. Gives back the order.
  decree(kind) {
    const { court, s } = this,
      R = court.ruler,
      k = kind === 'colour' ? 'hue' : 'beard';
    if (!R || !LAWS[kind]) return null;
    const W = this.wears(R),
      turn = W.turn?.why === 'against' && k === 'beard' ? W.turn.from : undefined,
      e = this.#note('decreed', { by: R.you ? 'you' : R.name, name: R.name, what: kind, hue: k === 'hue' ? DYES[W.hue][0] : undefined, of: turn, w: 2 }); // prettier-ignore
    s.law[k] = { kind, by: R.id, name: R.name, since: this.day, firm: 0.3, e: e?.id };
    if (k === 'hue') s.law[k].what = W.hue;
    if (!this.quiet) court.c.trust = tidy(clamp(court.c.trust - 0.015));
    if (R.you && k === 'beard') s.you = { ...s.you, beard: kind === 'shaven' ? -1 : 1 };
    return s.law[k];
  }
  // Whoever plays the ruler decides for themselves how grand it is to be, show: 0 .. 1, and in which colour, a number of DYES.
  asks({ show, hue }) {
    const { s } = this,
      W = this.wears(this.court.ruler);
    s.you = { ...s.you, ...(show !== undefined && { show }) };
    if (hue === undefined) return;
    W.hue = hue;
    if (W.two === hue) W.two = (hue + 5) % DYES.length;
    if (s.law.hue) s.law.hue.what = hue;
  }
  // The crown on the ruler's head: its form, or null when there is none.
  get crown() {
    return this.s.crown && this.s.pomp >= 0.35 ? this.s.crown.form : null;
  }
  lifts(k, by = this.court.ruler) {
    const l = this.s.law[k];
    if (!l) return;
    delete this.s.law[k];
    if (by && by.id !== l.by) this.#note('order lifted', { by: by.you ? 'you' : by.name, name: l.name, what: l.kind, w: 1 }); // prettier-ignore
  }

  // ---------------------------------------------------------------- the streets
  // A little of it every day, faster under somebody whom people think well of; and when it is over, it goes as slowly as it came.
  #streets(L) {
    const { court, s } = this,
      C = s.city,
      A = L ? this.wears(L) : null,
      fond = L ? 0.35 + 0.65 * (L === court.lord ? court.c.trust : (court.house(L)?.trust ?? 0.3)) : 0,
      pull = fond * (A ? 0.4 + 0.6 * A.show : 0),
      rate = 0.004 + 0.012 * pull;
    C.beard = step(C.beard, (A?.beard ?? 0) * 0.85 * pull, rate);
    C.hair = step(C.hair, (A?.hair ?? 0) * 0.7 * pull, rate);
    C.suits = step(C.suits ?? 0, clamp((court.trade.purses.of(court.seat) / Math.max(1, court.N.folk) - 0.8) / 3.2), 0.006); // prettier-ignore
    const G = court.holder('guard');
    C.guard = step(C.guard, G ? this.wears(G).beard * 0.6 : 0, 0.02); // soldiers look at whoever leads them
    for (const [l, k] of [
      [C.hues, A?.hue],
      [C.forms, A?.form],
    ]) {
      if (k !== undefined) l[k] ??= 0;
      for (const i in l) if (!((l[i] = step(l[i], +i === k ? 0.75 * pull : 0, rate)) > 0)) delete l[i];
    }
  }
  // As looks.js and clothes.js want it for anybody in the street. The same object as long as nothing has changed.
  get mode() {
    const { s } = this,
      key = `${this.day}:${s.ruler}:${Object.values(s.law).map(l => l.kind + l.since).join()}`; // prettier-ignore
    if (this.key === key) return this.mode_;
    this.key = key;
    const C = s.city,
      forms = Object.entries(C.forms).sort((a, b) => b[1] - a[1])[0];
    const o = {
      beard: C.beard,
      hair: C.hair,
      guard: C.guard,
      suits: C.suits ?? 0,
      form: forms ? +forms[0] : 0,
      many: forms?.[1] ?? 0,
      hues: Object.entries(C.hues).map(([i, v]) => [DYES[i][1], v]).sort((a, b) => b[1] - a[1]), // prettier-ignore
      law: s.law.beard?.kind,
      firm: Math.round(20 * (s.law.beard?.firm ?? 0)) / 20,
      far: this.court.ways?.wear, // what is worn as in a far land, up there and in the streets (manners.js)
      only: s.law.hue ? DYES[s.law.hue.what][1] : undefined,
    };
    // nobody goes to the tailor for a hundredth
    const told = JSON.stringify(o, (k, v) => (typeof v === 'number' && v < 2 ? Math.round(v * 25) / 25 : v));
    if (told !== this.told_) {
      this.told_ = told;
      this.mode_ = Object.freeze(o);
    }
    return this.mode_;
  }

  // ---------------------------------------------------------------- how it looks
  // Somebody of the court from head to foot, as looks.js wants it in `set`; dye and two are the colours of cloth.
  set(p) {
    const { court, s } = this,
      W = this.wears(p),
      rules = p === court.ruler,
      post = court.post(p),
      rich = rules ? s.pomp : Math.min(this.means(p), 0.25 + W.show),
      h = k => hash(num(p.id), k, 2322),
      grown = court.age(p) >= 15;
    let pieces = 0;
    const on = (k, if_) => if_ && (pieces |= FINERY[k]);
    if (rules) {
      on('circlet', !s.crown && rich >= 0.18);
      on('crown', this.crown !== null);
      on('chain', rich > 0.45 && h(1) < 0.65);
      on('mantle', rich > 0.5);
      on('sabre', grown && rich > 0.42 && p.bold > 0.3);
      on('sash', rich > 0.55 && h(2) < 0.6);
      on('ruff', rich > 0.6 && h(3) < 0.5);
    } else {
      on('chain', !!post && post !== 'guard' && rich > 0.3);
      on('sash', rich > 0.34 && h(2) < (post === 'guard' ? 0.8 : 0.45));
      on('ruff', rich > 0.46 && h(3) < 0.55);
      on('plume', rich > 0.4 && h(4) < 0.45);
      on('mantle', rich > 0.72 && W.show > 0.7);
      on('sabre', grown && ((post === 'guard' && rich > 0.3) || (rich > 0.6 && p.bold > 0.6)));
    }
    const years = post === 'guard' ? (court.trade.day - (p.since ?? court.trade.day)) / YEAR : 0;
    on('badge', post === 'guard');
    on('braid', post === 'guard' && rich > 0.28);
    return {
      beard: W.beard,
      form: W.form,
      hair: W.hair,
      cares: W.cares,
      pieces,
      motif: rich > 0.24 ? W.motif : 0,
      metal: W.metal,
      thread: Math.round(7 * clamp((rich - 0.2) * 1.5)),
      marks: clamp(Math.floor(years / 2) + (p.skill > 0.65 ? 1 : 0) + (p.medals ?? 0), 0, 3),
      crown: s.crown?.form ?? 0,
      hue: DYES[W.hue][1],
      colour: DYES[W.two][1],
      rich,
      ...(post === 'judge' && { office: 'judge' }), // the wig and the robe belong to the post, not to them
      ...(court.ways?.wears(p) && { far: court.ways.wears(p) }),
    };
  }
  // Who has what from whom, for those who talk about it: [{ p, what, from }].
  get borrowed() {
    return this.seen.flatMap(p => Object.entries(this.s.of[p.id]?.from ?? {}).map(([what, from]) => ({ p, what, from }))); // prettier-ignore
  }
}
