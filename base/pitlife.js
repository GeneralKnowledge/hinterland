// Life behind the fighting pit, where some of those who box also sleep, eat and train, because they owe the house, were brought, or have nowhere better: rules only.
// Who likes whom, who comes to whom at night, who takes bets and at what odds, who pays for whose bread, and what is left of whoever plays the morning after.
// Everything here holds for everybody: a rival comes to somebody else's straw as well as to that of whoever plays, and an ally keeps awake for either.
//   likes(a, b)            what a thinks of b, -1 to 1, for any two who box, 'you' too. turns(a, b, by): and now they think otherwise
//   lives                  who sleeps there. plans: who means to come to whom in the coming night, and to do what: [{ by, to, what: 'food' | 'purse' | 'hand' }]
//   goes(to, what)         whoever plays does it. bars(): puts a bench before their own door. swears(id): the two of them look out for each other from now on
//   takers                 [{ id, kind: 'fair' | 'sure', cut, most, man }] who takes bets beside the house, out of their own purse. offers(T, b): what they give for either
//   bets(T, b, side, n, purse), pays(b): when it is over
//   keeps(id) / drops()    whoever plays pays for somebody's bread and lessons, and has a share of what they win
//   you                    { worn, hurt, sick, skill, strong, tough, quick, today: how much training there has been }: rests over night. trains(what, with), eats(purse), bathes()
//   knows, used            what their body has learnt and when it last did it (practice.js); does(did, well): an hour of something that taught it
//   spars(id, did, how)    they have boxed with somebody for practice, 'light', 'hard', 'feet' or what was shown: who has done that with them is remembered (s.with)
//   partner(id)            { n: how often, last: day, off: how often they said no }; teaches(id): what can be learnt from that one; lacks: what they want most
//   clears(n)              so much of s.you.debt is paid
//   news                   what whoever plays wakes up to: [{ what, by, to, stopped }], until it is read
//   keep                  the house and the others, besides boxing: loans, things, whoever lies there, the evening's work (pitkeep.js)
//   name                   what is said of each of them, who has called whom out, who pays for whoever wins (pitname.js)
//   work                   what there is to do there every day, and who does it (pitday.js). washes(), eats(hour), tidies(): a morning, as far as it is worth anything
// In s.back (Pit), plain data.
import { hash } from './random.js';
import { Chores, FOUL } from './pitday.js';
import { Keep } from './pitkeep.js';
import { Name } from './pitname.js';
import { ENOUGH, OTHER, fades, learns, shows, strains, wants } from './practice.js';

const { min, max, floor, exp, round } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7);
export const ROOMS = 6, // so many have a room of their own there, no larger than a bed
  ALLY = 0.35, // from here on they swear to look out for each other
  FOE = -0.5, // and from here on they come at night
  BOARD = 1, // for a day's bread and the straw
  KEEP = 2, // for somebody else's bread, and somebody who shows them how it is done
  SHARE = 1 / 3; // of the prize, for whoever pays for it
const HOUSE = 0.08, // what the house keeps (CUT in pit.js)
  DOES = ['food', 'purse', 'hand'],
  LEARNS = { sack: ['skill', 0.012], stones: ['strong', 0.014], sand: ['tough', 0.014], rope: ['quick', 0.014], spars: ['skill', 0.022] }, // prettier-ignore
  TOPS = { skill: 0.88, strong: 0.85, tough: 0.85, quick: 0.85 };

const pitfit = (pit, id) => pit.fit(pit.man(id));
export class Back {
  constructor(pit) {
    this.pit = pit;
    this.s = pit.s.back ??= {
      likes: {},
      takers: [],
      plans: [],
      sworn: null,
      kept: null,
      news: [],
      you: null,
    };
    this.work = new Chores(this);
    this.keep = new Keep(this);
    this.name = new Name(this);
  }
  r() {
    return this.pit.r();
  }
  // ---------------------------------------------------------------- who likes whom
  // Before anything has happened between them: some take to each other, and nobody knows why.
  #born(a, b) {
    if (a === 'you' || b === 'you') return 0;
    const [x, y] = [num(a), num(b)].sort((p, q) => p - q);
    return 0.9 * hash(x, y, 3311) - 0.4;
  }
  likes(a, b) {
    return this.s.likes[a + '>' + b] ?? this.#born(a, b);
  }
  turns(a, b, by) {
    if (a === b || !a || !b) return;
    this.s.likes[a + '>' + b] = round(clamp(this.likes(a, b) + by, -1, 1) * 100) / 100;
  }
  // Those who think the same of each other.
  allies(a) {
    return this.lives.filter(id => id !== a && min(this.likes(id, a), a === 'you' ? 1 : this.likes(a, id)) > ALLY); // prettier-ignore
  }
  get lives() {
    const { s } = this.pit,
      l = s.men.filter(m => !m.guest && (/debt|pushed|glory/.test(m.why) || m.won > 2 || m.id === this.s.kept?.id)).slice(0, ROOMS - !!s.you.lives).map(m => m.id); // prettier-ignore
    return s.you.lives ? [...l, 'you'] : l;
  }
  // Two have boxed. Whoever lost does not like it, and likes it less if it was not fair. foul: who was found out, or helped by somebody's knife.
  after(won, lost, foul) {
    this.turns(lost, won, foul === won ? -0.4 : -0.14);
    this.turns(won, lost, foul === lost ? -0.45 : 0.05);
  }

  // ---------------------------------------------------------------- the night, and the morning after
  dawn(day) {
    const { s, pit } = this,
      { men } = pit.s,
      known = new Set([...men.map(m => m.id), 'you']);
    for (const k in s.likes) {
      const [a, b] = k.split('>');
      if (!known.has(a) || !known.has(b)) delete s.likes[k];
      else {
        // what was, fades
        const to = this.#born(a, b);
        s.likes[k] = round((s.likes[k] + 0.03 * (to - s.likes[k])) * 1000) / 1000;
      }
    }
    for (const id in s.with) if (!known.has(id)) delete s.with[id];
    if (s.sworn && !(known.has(s.sworn) && this.likes(s.sworn, 'you') > 0)) s.sworn = null;
    for (const p of s.plans) this.#comes(p, day);
    s.barred = false;
    this.#body();
    this.work.dawn(day, pit.s.night?.bouts.length ?? 2);
    this.keep.dawn(day);
    this.name.dawn(day);
    this.#kept(day);
    this.#takers();
    // and what somebody lies awake over tonight
    const l = this.lives;
    s.plans = [];
    for (const a of l)
      for (const b of l) {
        if (a === b || a === 'you' || this.likes(a, b) > FOE || s.plans.some(p => p.by === a)) continue;
        if (this.r() < 0.1 + 0.25 * (FOE - this.likes(a, b))) s.plans.push({ by: a, to: b, what: DOES[floor(3 * this.r())] }); // prettier-ignore
      }
  }
  // Somebody stands over somebody's straw. An ally who is awake, or a bench before the door, and nothing comes of it but that everybody knows.
  // The same, as soon as whoever plays has woken and done something about it (pitcalls.js): then that is how it went, and not once more at dawn.
  met(p) {
    this.s.plans = this.s.plans.filter(q => q !== p);
    this.#comes(p, floor(this.pit.day));
  }
  #comes({ by, to, what, met }, day) {
    const { s, pit } = this;
    if (!this.lives.includes(to) || (by !== 'you' && !pit.man(by))) return;
    const wakes = met
        ? met.stopped
        : this.allies(to).find(id => id !== by && (id === s.sworn ? this.r() < 0.8 : this.r() < 0.4)),
      stopped = (to === 'you' && s.barred && 'door') || wakes || null,
      seen = !!stopped || !!met || this.r() < 0.35;
    if (!stopped) this.#done(by, to, what, day);
    if (seen) {
      this.turns(to, by, -0.3);
      for (const id of this.allies(to)) this.turns(id, by, -0.12);
      if (stopped && by !== 'you') pit.hurts(by, 1 + floor(2 * this.r()), to === 'you' ? 'you' : undefined);
    }
    if (to === 'you' || by === 'you') s.news.push({ what, by: seen || by === 'you' ? by : null, to, stopped, seen }); // prettier-ignore
    if (s.news.length > 6) s.news.shift();
    pit.note('pit night', { who: pit.name(to), by: seen ? pit.name(by) : undefined, what, w: 0 });
  }
  #done(by, to, what, day) {
    const { you } = this,
      m = this.pit.man(to);
    if (what === 'purse') {
      const from = to === 'you' ? this.purse : this.pit.person(to),
        into = by === 'you' ? this.purse : this.pit.person(by),
        n = min(6, floor((from?.coin ?? 0) / 3));
      if (from && into && n > 0) ((from.coin -= n), (into.coin += n));
      return n;
    }
    if (to === 'you') {
      if (what === 'food') you.sick = 1;
      else you.hurt.handR = max(you.hurt.handR ?? 0, 0.82);
    } else if (m) m.hurt = max(m.hurt, day + (what === 'food' ? 1 : 4));
  }
  // Whoever plays goes there tonight. Returns false if they have already said they would.
  goes(to, what) {
    const { s } = this;
    if (s.plans.some(p => p.by === 'you')) return false;
    s.plans.push({ by: 'you', to, what });
    return true;
  }
  bars() {
    this.s.barred = true;
  }
  // Who means to come to whoever plays, if somebody who likes them has heard of it: { by, from }
  get warned() {
    const p = this.s.plans.find(p => p.to === 'you' && p.by !== 'you'),
      from = p && this.lives.find(id => id !== 'you' && id !== p.by && this.likes(id, 'you') > 0.3);
    return from ? { by: p.by, from } : null;
  }
  swears(id) {
    if (this.likes(id, 'you') < ALLY) return false;
    this.s.sworn = id;
    this.turns(id, 'you', 0.1);
    return true;
  }
  // Somebody is asked to go down for whoever plays: only a friend does, and it costs something of that.
  lies(id, b) {
    if (this.likes(id, 'you') < 0.55 || b.throws || ![b.a, b.b].includes(id)) return false;
    b.throws = { who: [b.a, b.b].indexOf(id), round: 2 };
    this.turns(id, 'you', -0.25);
    return true;
  }
  // A crust, a mug, an hour: once a day with anybody.
  shares(id, purse) {
    const { you } = this;
    if (purse.coin < 1 || you.gave.includes(id)) return false;
    purse.coin--;
    this.pit.trade.purses.put(this.pit.node, 1);
    you.gave.push(id);
    this.turns(id, 'you', 0.12 + 0.1 * max(0, this.likes(id, 'you')));
    return true;
  }

  // ---------------------------------------------------------------- whoever plays, as a body
  get you() {
    return (this.s.you ??= { worn: 0, hurt: {}, sick: 0, skill: 0.24, strong: 0.5, tough: 0.5, quick: 0.55, today: 0, gave: [], ate: true, bathed: false }); // prettier-ignore
  }
  // For boxing.js.
  get dials() {
    const { you: y } = this,
      // bread that is paid for and has not been eaten is of no use to anybody
      fed = this.keep.has('meat') ? -0.05 : !y.ate || (y.had && !y.had.length) ? 0.12 : 0;
    return { skill: y.skill, strong: y.strong, tough: y.tough, quick: y.quick, heart: 0.75, bold: 0.6, tall: 1, worn: max(0, min(0.9, y.worn + 0.25 * y.sick + fed)), wind: clamp(1 - 0.35 * y.sick - 0.1 * y.today - fed), hurt: { ...y.hurt }, knows: { ...y.knows } }; // prettier-ignore
  }
  // What a bout has left of them. m: one of Bout.men
  comes(m) {
    const { you: y } = this;
    y.worn = min(1.2, m.worn);
    // whoever had something decent wound round them has more of their hands left
    const had = { ...y.hurt },
      rags = this.keep.uses('rags'),
      kept = (k, v) =>
        rags && /hand/.test(k) && v > (had[k] ?? 0) ? (had[k] ?? 0) + 0.55 * (v - (had[k] ?? 0)) : v;
    y.hurt = Object.fromEntries(Object.entries(m.hurt).filter(e => e[1] > 0.05).map(([k, v]) => [k, round(kept(k, v) * 100) / 100])); // prettier-ignore
    y.skill = min(TOPS.skill, y.skill + 0.012); // nothing teaches as that does
    if (m.did) this.does(m.did, 1.3);
  }
  #body() {
    const { you: y, s } = this,
      well = y.ate ? 1 : 0.5,
      // what is open closes sooner on whoever has washed, and later where the sand is foul. had: undefined on a day that nobody has lived through
      friend = Object.values(y.hurt).some(v => v > 0.35) && this.allies('you').find(id => pitfit(this.pit, id)), // prettier-ignore
      salve = Object.keys(y.hurt).some(k => /cut|brow|cheek/.test(k)) && this.keep.uses('salve') ? 1.5 : 1, // prettier-ignore
      clean = !y.had || (y.washed ? 1.15 : 0.75) * (this.work.sand > FOUL ? 0.75 : 1);
    y.worn =
      round(100 * y.worn * (1 - ((y.tidy ? 0.68 : 0.6) + (this.keep.has('blanket') ? 0.07 : 0)) * well)) /
      100;
    if (friend) s.news.push({ what: 'nursed', by: friend, to: 'you' });
    for (const k in y.hurt)
      if (
        (y.hurt[k] -=
          (/hand/.test(k) ? 0.13 : /eye/.test(k) ? 0.35 : 0.24) *
            well *
            (/cut|brow|cheek/.test(k) ? clean * salve : 1) +
          (friend ? 0.05 : 0)) < 0.05
      )
        delete y.hurt[k];
    y.sick = max(0, y.sick - 0.6);
    fades(this.knows, this.used, floor(this.pit.day));
    // what they paid for yesterday; without coin there is bread anyway, and it is written down
    if (this.pit.s.you.lives) {
      y.ate = this.purse?.coin >= BOARD;
      if (y.ate) ((this.purse.coin -= BOARD), (this.pit.s.house.coin += BOARD));
      else this.pit.s.you.debt = (this.pit.s.you.debt ?? 0) + BOARD;
    }
    Object.assign(y, { today: 0, gave: [], bathed: false, washed: false, tidy: false, had: [] });
    s.news = s.news.slice(-6);
  }
  // Whether there is anything in them for today: what trains() would say no to.
  get spent() {
    const { you: y } = this;
    return y.sick > 0.5 ? 'sick' : y.worn > 0.8 ? 'worn' : null;
  }
  // They have done as much as helps. More can be done, and is paid for.
  get enough() {
    return this.you.today >= ENOUGH;
  }
  get knows() {
    return (this.you.knows ??= {});
  }
  get used() {
    return (this.you.used ??= {});
  }
  // An hour in which something was done that the body keeps. Gives what has come to be theirs by it: [{ what, step }]
  does(did, well = 1) {
    const { you: y, used } = this;
    for (const k in did) if (did[k] > 1) used[k] = floor(this.pit.day);
    return (this.grown = learns(this.knows, did, { well, fed: y.ate, worn: y.worn, over: y.today - ENOUGH }));
  }
  get lacks() {
    return wants(this.knows, this.knows);
  }
  teaches(id) {
    return shows(this.pit.dials(id));
  }
  partner(id) {
    return ((this.s.with ??= {})[id] ??= { n: 0, last: -99, off: 0 });
  }
  // how: 'light', 'hard', 'feet', or 'shown' for what they are good at. Returns { by, grown }, by: 0 if nothing came of it
  spars(id, did, how = 'light', well = 1) {
    const q = this.partner(id),
      day = floor(this.pit.day),
      by = this.trains('spars', id, well * ({ hard: 1.35, feet: 0.5, shown: 0.7 }[how] ?? 1)),
      // whoever knows somebody sees what they do wrong
      grown = by ? this.does(did, (how === 'hard' ? 1.25 : 1) * (1 + 0.05 * min(6, q.n))) : [];
    if (by) Object.assign(q, { n: q.n + 1, last: day, off: 0 });
    return { by, grown };
  }
  // They were asked, and said no. Somebody who is told so again and again stops asking.
  puts(id) {
    this.partner(id).off++;
    this.turns(id, 'you', -0.02);
  }
  // An hour or two of it. what: one of LEARNS; with: somebody to spar with; well: how it went, 1 as it does for most, 0 as if they had not been there.
  // Returns how much came of it, 0 if they have had enough for today.
  trains(what, id, well = 1) {
    const { you: y } = this,
      [k, n] = LEARNS[what];
    if (this.spent) return 0;
    const much = strains(y.today, y.worn),
      over = this.enough;
    y.today++;
    // whoever does not stop pays for it: tired into the next day, and sooner or later something gives
    y.strained = null;
    if (much) {
      y.worn = round(100 * (y.worn + 0.5 * much)) / 100;
      if (much > 0.25) {
        const where = { sack: 'handR', stones: 'ribL', rope: 'handL', sand: 'legL', spars: 'ribR' }[what];
        y.hurt[where] = round(100 * min(0.7, (y.hurt[where] ?? 0) + much)) / 100;
        y.strained = where;
      }
    }
    const by =
      n *
      (y.ate ? 1 : 0.5) *
      (over ? 0.25 : 1) *
      (1 - y[k] / TOPS[k]) *
      1.8 *
      (id ? 0.7 + 0.6 * this.pit.dials(id).skill : 1) *
      clamp(well, 0, 1.5);
    y[k] = round(min(TOPS[k], y[k] + by) * 1000) / 1000;
    this.grown = [];
    if (OTHER[what]) this.does(OTHER[what](well));
    if (id) {
      this.turns(id, 'you', 0.04);
      const m = this.pit.man(id);
      if (m) m.fed = (m.fed ?? 0) + 0.3;
    }
    return by;
  }
  // Gives false if they have, or 'dry' if there is no water for it.
  bathes() {
    const { you: y } = this;
    if (y.bathed) return false;
    if (!this.work.draws(0.25)) return 'dry';
    y.bathed = y.washed = true;
    y.worn = round(75 * y.worn) / 100;
    return true;
  }
  // Face, arms, and what is open. Gives the same.
  washes() {
    const { you: y } = this;
    if (y.washed) return false;
    if (!this.work.draws(0.06)) return 'dry';
    return (y.washed = true);
  }
  // They sit down to eat. Once in the morning, out of what there was yesterday, and once from noon on. Gives null if they have, or what it was:
  //   'bread' in the morning, 'hot', 'cold' when nobody has cooked, or 'thin' for whoever has not paid
  eats(hour) {
    const { you: y } = this,
      when = hour < 0.24 ? 'morning' : 'noon';
    y.had ??= [];
    if (y.had.includes(when)) return null;
    y.had.push(when);
    return !y.ate ? 'thin' : when === 'morning' ? 'bread' : this.work.cooked ? 'hot' : 'cold';
  }
  // Their own straw shaken up, and what is under it put back.
  tidies() {
    const { you: y } = this;
    return !y.tidy && (y.tidy = true);
  }

  // Of what whoever plays owes the house (s.you.debt), so much is paid. Returns what is left of it; at nothing the door to the street is a door.
  clears(n) {
    const { you, house } = this.pit.s,
      k = min(n, you.debt ?? 0, floor(this.purse?.coin ?? 0));
    if (k > 0) ((this.purse.coin -= k), (house.coin += k), (you.debt -= k));
    return you.debt ?? 0;
  }

  // ---------------------------------------------------------------- somebody's bread
  keeps(id) {
    const m = this.pit.man(id);
    if (!m || this.s.kept || !(this.purse?.coin >= KEEP)) return false;
    this.s.kept = { id, since: floor(this.pit.day), got: 0, paid: 0 };
    this.turns(id, 'you', 0.3);
    return true;
  }
  drops() {
    const K = this.s.kept;
    if (K) this.turns(K.id, 'you', -0.3);
    this.s.kept = null;
  }
  #kept() {
    const K = this.s.kept,
      m = K && this.pit.man(K.id);
    if (!K) return;
    if (!m) return void (this.s.kept = null);
    if (!(this.purse?.coin >= KEEP)) {
      this.s.news.push({ what: 'unpaid', by: K.id, to: 'you' });
      return this.drops();
    }
    this.purse.coin -= KEEP;
    this.pit.s.house.coin += KEEP;
    K.paid += KEEP;
    m.fed = (m.fed ?? 0) + 1;
    if (m.hurt > this.pit.day) m.hurt = max(0, m.hurt - 0.5);
  }
  // Of what somebody has won: the share of whoever pays for them.
  share(id, n) {
    const K = this.s.kept;
    if (K?.id !== id) return 0;
    const get = floor(n * SHARE);
    K.got += get;
    return get;
  }

  // ---------------------------------------------------------------- who else takes bets
  // Two of those who come there every evening: one who gives a little more than the house, and not for much; and one with whom nobody bets twice, who has a man in the
  // ring himself. What he is for is said nowhere.
  #takers() {
    const { pit, s } = this,
      { regs, men } = pit.s,
      fit = id => !!pit.person(id) && !pit.person(id).gone && regs.some(q => q.id === id);
    s.takers = s.takers.filter(T => fit(T.id));
    for (const kind of ['fair', 'sure']) {
      if (s.takers.some(T => T.kind === kind)) continue;
      const q = regs.filter(q => q.owes < 2 && !s.takers.some(T => T.id === q.id) && (pit.person(q.id)?.coin ?? 0) > (kind === 'fair' ? 14 : 8)).sort((a, b) => b.eye - a.eye)[0]; // prettier-ignore
      if (q) s.takers.push({ id: q.id, kind, cut: kind === 'fair' ? 0.03 : 0, most: kind === 'fair' ? 5 : 100, man: null }); // prettier-ignore
    }
    const T = s.takers.find(T => T.kind === 'sure');
    if (T && !men.some(m => m.id === T.man)) T.man = men.filter(m => m.won > 0 && m.id !== s.kept?.id).sort((a, b) => b.won - a.won)[0]?.id ?? null; // prettier-ignore
  }
  offers(T, b) {
    if (T.kind === 'sure') return [1.01, 1.01];
    return b.price.map(p => round((p / (1 - HOUSE) - (p / (1 - HOUSE)) * T.cut) * 10) / 10);
  }
  // Null if it is taken, or why not. For whoever plays; the others keep to the house.
  bets(T, b, side, n, purse) {
    const { you } = this.pit.s,
      p = this.pit.person(T.id),
      mine = [b.a, b.b].indexOf('you'),
      price = this.offers(T, b)[side];
    if (b.won !== undefined || b.begun) return 'late';
    if (mine >= 0 && mine !== side && T.kind !== 'sure') return 'own';
    if (purse.coin < n) return 'broke';
    if (n > T.most || !p || n * (price - 1) > p.coin) return 'house';
    purse.coin -= n;
    p.coin += n;
    you.bets.push({ day: this.pit.s.night.day, k: b.k, side, n, price, with: T.id });
    // coin on his own man, from somebody who cannot want it back with a hundredth more: he has understood
    if (T.kind === 'sure' && !b.run && [b.a, b.b][side] === T.man && n >= 5 && !b.throws) {
      b.throws = { who: side, round: 2 + floor(2 * hash(b.seed % 65521, 11, 2334)), for: 'you' };
      if (b.hides) b.hides[side] = null;
    }
    return null;
  }
  // One of those bets is over. Returns what whoever plays gets of it.
  pays(o, won) {
    const p = this.pit.person(o.with);
    if (!won || !p) return 0;
    const get = min(floor(o.n * o.price), floor(p.coin));
    p.coin -= get;
    return get;
  }
}
export const fedTo = (d, fed = 0) => (fed ? { ...d, skill: clamp(d.skill + 0.16 * (1 - exp(-fed / 9)), 0, 0.95), tough: clamp(d.tough + 0.12 * (1 - exp(-fed / 9))), strong: clamp(d.strong + 0.08 * (1 - exp(-fed / 9))) } : d); // prettier-ignore
