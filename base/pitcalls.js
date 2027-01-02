// Who comes up to whoever plays, behind a fighting pit, and what they want: rules only. Everybody who comes has a reason that is so already (who likes whom, who boxes whom
// tonight, who has coin to lose), and what is answered changes the same things: what they think, coin that goes from one purse to another, who comes in the night.
//   next(hour)            { kind, id, ... } whoever has something to say now, or null. Each of them comes once a day at the most
//     'shows'             somebody who likes them, and will show them how to box (js/lesson.js)
//     'place'             somebody who does not, and wants the place they have
//     'falls'             somebody with coin on the other one: { n } for going down tonight, half of it now
//     'knows'             a friend, about tonight's other one: { foe, of: [what is so about them] }
//     'back'              they did not go down: whoever paid them wants it back, { n }. 'pays': they did, and here is the rest
//     'turn'              whose turn it is with the water, the sand or the pot is known to everybody: { what } (pitday.js)
//     'loan'              somebody who likes them and has nothing left asks for { n } (pitkeep.js)
//     'corner'            somebody who boxes tonight would like to have them behind them
//     'dares'             somebody has chalked up their name beside that of whoever plays: { why: 'sore' | 'name' } (pitname.js)
//     'gift'              somebody had coin on them and has won by it: { n }. 'patron': somebody would pay for their bread as long as they win
//     'brass'             a friend has something for them that goes under the rag, because tonight's other one is so much better
//     'did'               it was theirs, and somebody else has done it: { what }
//     'again'             somebody with whom they have practised a few times wants to, again: { how: 'spars' | 'hard' | 'feet' | 'drill', what: for a drill (practice.js), n: how often they have }
//     'after'             whoever they have boxed tonight: { won: whether whoever plays has, how: 'hand' | 'spits' | 'laughs' }
//   settled(b)            their bout is over (pit.js)
//   had(kind)             it has been said. falls(yes), gives(), stays(), moves(), beat(id, won), hand(id, yes): and what was answered
//   lies down to sleep:   nightly(): whoever lost to them, or has heard the coin, makes up their mind. wakes(how): 'grabs' | 'shouts' | 'still': they have woken, and somebody stands there
// In pit.s.calls, plain data; no chance but by who it is and which day.
import { hash } from './random.js';
import { JOBS, WORK } from './pitday.js';

const { min, max, floor } = Math,
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  RICH = 8; // so much coin can be heard under straw

export class Calls {
  constructor(pit) {
    this.pit = pit;
    this.s = pit.s.calls ??= { had: {}, deal: null };
  }
  get day() {
    return floor(this.pit.day);
  }
  get back() {
    return this.pit.back;
  }
  #h(id, n) {
    return hash(num(id), this.day * 7 + n, 3351);
  }
  // Their own bout tonight, and whoever is on the other side of it.
  get bout() {
    const { night } = this.pit.s;
    return night?.day === this.day ? night.bouts.find(b => this.pit.stand(b).flat().includes('you')) : undefined; // prettier-ignore
  }
  foe(b = this.bout) {
    return b && !b.run ? this.pit.stand(b).find(l => !l.includes('you'))[0] : null;
  }
  #sorted(up) {
    const { back } = this;
    return back.lives.filter(id => id !== 'you').sort((a, b) => up * (back.likes(a, 'you') - back.likes(b, 'you'))); // prettier-ignore
  }
  // How whoever they have boxed comes up to them.
  #how(id) {
    if (!this.s.last?.won) return 'laughs';
    // nobody takes the hand of somebody who had brass in it
    if (this.back.name.of('you').fair < -0.2) return 'spits';
    return this.pit.dials(id).bold > 0.55 && this.back.likes(id, 'you') < 0 ? 'spits' : 'hand';
  }
  #since(kind) {
    return this.day - (this.s.had[kind] ?? -99);
  }
  settled(b) {
    const { pit } = this;
    if (b.run || !pit.stand(b).flat().includes('you')) return;
    this.s.last = { day: pit.s.night?.day ?? this.day, foe: this.foe(b), won: pit.stand(b)[b.won].includes('you'), how: b.how, said: b.how === 'did not come' }; // prettier-ignore
  }
  had(kind) {
    if (kind === 'after' && this.s.last) this.s.last.said = true;
    this.s.had[kind] = this.day;
  }
  next(hour) {
    const { pit, back, s } = this,
      { you } = pit.s;
    if (!you.lives || pit.order.on) return null;
    const b = this.bout,
      open = b && b.won === undefined && !b.begun,
      [best] = this.#sorted(-1),
      [worst] = this.#sorted(1),
      foe = this.foe(b),
      well = id => id && pit.fit(pit.man(id)),
      free = kind => this.#since(kind) > 0;
    // it may be past midnight by then
    const { last } = s;
    if (last && s.deal?.day === last.day) return { kind: last.won ? 'back' : 'pays', id: s.deal.by, n: last.won ? s.deal.got : s.deal.rest }; // prettier-ignore
    if (last && !last.said && this.day - last.day < 2 && pit.man(last.foe)) {
      return { kind: 'after', id: last.foe, won: last.won, how: this.#how(last.foe) };
    }
    const { name } = back;
    if (hour > 0.5 && name.gift && free('gift')) return { kind: 'gift', ...name.gift };
    if (hour > 0.5 && last?.won && this.day - last.day < 1 && this.#since('patron') > 3 && name.offers) return { kind: 'patron', id: name.offers }; // prettier-ignore
    if (hour > 0.47) return null;
    const { work } = back;
    if (work.s.missed && free('did')) {
      const id = work.s.who[work.s.missed];
      if (well(id)) return { kind: 'did', id, what: work.s.missed };
    }
    const mine = JOBS.find(j => work.who[j] === 'you' && work.left[j] > 0.5);
    if (mine && hour > 0.055 && hour < WORK[mine].due - 0.03 && !work.hands && !work.errand && free('turn') && best) return { kind: 'turn', id: this.#sorted(-1).find(well) ?? best, what: mine }; // prettier-ignore
    if (best && back.likes(best, 'you') > 0.25 && !s.had.shows && back.you.worn < 0.6 && hour < 0.44 && well(best)) return { kind: 'shows', id: best }; // prettier-ignore
    const P =
      hour > 0.235 && hour < 0.43 && !back.enough && !back.spent && free('again') && this.#partner(foe);
    if (P) return P;
    const { keep } = back;
    if (hour > 0.25 && hour < 0.44 && this.#since('loan') > 3 && keep.asks) return { kind: 'loan', ...keep.asks }; // prettier-ignore
    if (hour > 0.37 && free('corner')) {
      const id = keep.calls();
      if (id) return { kind: 'corner', id, foe: [keep.bout(id).a, keep.bout(id).b].find(o => o !== id) };
    }
    if (worst && hour > 0.24 && back.likes(worst, 'you') < -0.25 && this.#since('place') > 2 && well(worst)) return { kind: 'place', id: worst, friend: this.#sorted(-1).find(id => id !== worst && back.likes(id, 'you') > 0.45 && well(id)) }; // prettier-ignore
    if (hour > 0.27 && hour < 0.43 && !b && this.#since('dares') > 2 && name.challenger) return { kind: 'dares', id: name.challenger, why: back.likes(name.challenger, 'you') < -0.2 ? 'sore' : 'name' }; // prettier-ignore
    if (
      open &&
      foe &&
      hour > 0.32 &&
      this.#since('brass') > 4 &&
      !b.with &&
      !b.hides?.[this.#side(b)] &&
      name.of('you').fair > -0.2 &&
      pit.dials(foe).skill > back.you.skill + 0.12
    ) {
      const id = this.#sorted(-1).find(
        id => id !== foe && back.likes(id, 'you') > 0.2 && name.of(id).fair < 0.2,
      );
      if (id && this.#h(id, 4) < 0.35) return { kind: 'brass', id, foe };
    }
    // whoever is known to have done it is asked again, and whoever is known for not doing it is left alone
    const N = name.of('you');
    if (
      open &&
      foe &&
      hour > 0.3 &&
      !s.deal &&
      N.fair < 0.35 &&
      this.#since('falls') > (N.sold > 0.2 ? 1 : 3)
    ) {
      const T = this.#pays();
      if (T) return { kind: 'falls', ...T };
    }
    if (open && foe && hour > 0.34 && free('knows')) {
      const id = this.#sorted(-1).find(id => id !== foe && back.likes(id, 'you') > 0.15);
      if (id) return { kind: 'knows', id, foe, of: this.sees(foe) };
    }
    return null;
  }
  #side(b) {
    return [b.a, b.b].indexOf('you');
  }
  // Somebody who could lose more on them than it costs to be sure: one of those who bet there, and has it.
  #pays() {
    const { pit, back } = this,
      coin = id => pit.person(id)?.coin ?? 0,
      l = [...back.s.takers.map(T => T.id), ...pit.s.regs.filter(q => q.owes < 2).map(q => q.id)].filter(id => coin(id) >= 12 && !pit.man(id)), // prettier-ignore
      id = l.find(id => this.#h(id, 1) < 0.5) ?? l[0];
    return id ? { id, n: 2 * floor(min(16, max(6, coin(id) / 3)) / 2) } : null;
  }
  // What one can know about somebody who boxes, if one has seen them do it: what matters most first.
  sees(id, most = 2) {
    const d = this.pit.dials(id),
      m = this.pit.man(id);
    return [
      ['hurt', m?.hurt > this.day - 1 ? 1 : 0],
      ['kicks', d.style === 'kicker' ? 0.9 : 0],
      ['elbows', d.style === 'elbows' ? 0.85 : 0],
      ['wild', d.style === 'brawler' ? 0.8 : 0],
      ['left', d.lefty ? 0.95 : 0],
      ['faint', 0.9 - 1.6 * d.heart],
      ['soft', 0.9 - 1.5 * d.tough],
      ['slow', 0.95 - 1.5 * d.quick],
      ['quick', 1.2 * d.quick - 0.25],
      ['strong', 1.3 * d.strong - 0.2],
      ['green', 0.8 - 2.5 * d.skill],
      ['good', 1.3 * d.skill - 0.2],
    ]
      .filter(e => e[1] > 0.25)
      .sort((a, b) => b[1] - a[1])
      .slice(0, most)
      .map(e => e[0]);
  }

  // ---------------------------------------------------------------- what is answered
  // For going down tonight. purse: { coin }. Returns what there was in the hand.
  falls({ id, n }, yes) {
    this.had('falls');
    const p = this.pit.person(id);
    if (!yes || !p) return 0;
    const got = min(n / 2, floor(p.coin));
    p.coin -= got;
    this.back.purse.coin += got;
    this.s.deal = { by: id, got, rest: n - got, day: this.day };
    return got;
  }
  // What a friend has put into their hand: it is seen sometimes, and then everybody has seen it (boxing.js).
  takes({ id }) {
    const b = this.bout;
    this.back.turns(id, 'you', 0.06);
    return !!b && this.pit.hides(b, 'knuckles');
  }
  // They went down, and somebody keeps a promise.
  pays() {
    const { deal } = this.s,
      p = this.pit.person(deal.by),
      n = min(deal.rest, floor(p?.coin ?? 0));
    if (p) p.coin -= n;
    this.back.purse.coin += n;
    // three of those who were told had each told only one
    if (this.#h(deal.by, 5) < 0.35) this.back.name.whispers('you');
    this.s.deal = null;
    return n;
  }
  // They did not. Either it is given back, or somebody comes for it in another way.
  gives(yes) {
    const { deal } = this.s,
      { back } = this,
      p = this.pit.person(deal.by);
    this.s.deal = null;
    if (yes && p && back.purse.coin >= deal.got) {
      back.purse.coin -= deal.got;
      p.coin += deal.got;
      return true;
    }
    // whoever likes them least there is given a coin for it
    const [by] = this.#sorted(1);
    if (by && !back.s.plans.some(q => q.to === 'you')) back.s.plans.push({ by, to: 'you', what: 'hand', for: deal.by }); // prettier-ignore
    return false;
  }
  // Somebody has done their work, and is told what that is worth: a coin, a word, or nothing.
  // Who comes to fetch them: whoever has done it most often with them, and not today, and has not been sent away too often. What for: if there is something that they do badly and the
  // other one does well, for that; hard if neither of them boxes tonight and they can take it from each other
  #partner(foe) {
    const { back, pit } = this,
      { you } = back,
      id = back.lives.filter(id => id !== 'you' && id !== foe && back.s.with?.[id]?.n >= 2 && back.partner(id).last < this.day && back.partner(id).off < 3 && back.likes(id, 'you') > 0.1 && pit.fit(pit.man(id))).sort((a, b) => back.partner(b).n - back.partner(a).n)[0]; // prettier-ignore
    if (!id) return null;
    const { n } = back.partner(id),
      what = back.teaches(id),
      busy = !!foe || pit.s.night?.bouts.some(b => b.won === undefined && pit.stand(b).flat().includes(id)),
      how = n > 2 && (n % 3 === 0 || back.lacks === what) ? (what === 'feet' ? 'feet' : 'drill') : !busy && you.worn < 0.25 && back.likes(id, 'you') > 0.25 ? 'hard' : 'spars'; // prettier-ignore
    return { kind: 'again', id, how, what, n, lacks: back.lacks };
  }
  owns(id, how) {
    const { back, pit } = this,
      p = pit.person(id);
    back.work.s.missed = null;
    if (how === 'coin' && p && back.purse.coin >= 1) ((back.purse.coin -= 1), (p.coin += 1));
    back.turns(id, 'you', { coin: 0.14, word: 0.05 }[how] ?? -0.12);
  }
  // They say at once that they will not do it: then it is somebody else's from now on, and nobody has waited.
  wont(what) {
    const { work } = this.back;
    work.gives(what);
  }
  // Somebody wants their place at the table. Whoever stays has made one enemy more of an enemy, and the others have seen it.
  // friend: somebody has got up behind them.
  stays(id, friend) {
    if (friend) this.back.turns(id, friend, -0.1);
    this.back.turns(id, 'you', friend ? -0.05 : -0.12);
    for (const o of this.back.lives) if (o !== 'you' && o !== id && this.back.likes(o, id) < 0.1) this.back.turns(o, 'you', 0.1); // prettier-ignore
  }
  moves(id) {
    this.back.turns(id, 'you', 0.14);
    for (const o of this.back.lives) if (o !== 'you' && o !== id) this.back.turns(o, 'you', -0.03);
  }
  // It was settled on the sand, before everybody, and not for coin.
  beat(id, won) {
    this.back.turns(id, 'you', won ? 0.16 : 0.1);
    if (won) for (const o of this.back.lives) if (o !== 'you' && o !== id) this.back.turns(o, 'you', 0.08);
    if (won) this.back.s.plans = this.back.s.plans.filter(p => p.by !== id || p.to !== 'you');
  }
  hand(id, yes) {
    const { back, s } = this,
      meant = yes && this.#how(id) !== 'spits';
    back.turns(id, 'you', yes ? 0.34 : -0.15);
    yes ? back.name.shook('you') : back.name.refused('you');
    // whoever has meant it does not come the same night; whoever has spat still may
    if (!meant) return;
    s.shook = { id, day: this.day };
    back.s.plans = back.s.plans.filter(p => p.by !== id || p.to !== 'you');
  }

  // ---------------------------------------------------------------- the night
  // Whoever plays lies down. One of those who sleep there may have a reason to get up again.
  nightly() {
    const { back, pit } = this,
      { last } = this.s;
    if (!pit.s.you.lives || back.s.plans.some(p => p.to === 'you')) return;
    const foe = last && this.day - last.day < 2 && last.won && last.how !== 'did not come' && last.foe, // prettier-ignore
      can = id =>
        id &&
        back.lives.includes(id) &&
        id !== back.s.sworn &&
        !(id === this.s.shook?.id && this.day - this.s.shook.day < 2) &&
        !back.s.plans.some(p => p.by === id);
    if (can(foe) && back.likes(foe, 'you') < -0.2 && this.#h(foe, 2) < 0.75) return void back.s.plans.push({ by: foe, to: 'you', what: 'hand' }); // prettier-ignore
    if ((back.purse?.coin ?? 0) + (pit.s.you.due ?? 0) < RICH) return;
    const thief = this.#sorted(1).find(id => can(id) && back.likes(id, 'you') < 0.12);
    if (thief && this.#h(thief, 3) < 0.7) back.s.plans.push({ by: thief, to: 'you', what: 'purse' });
  }
  // Whether they wake before anything is done: not if there is a bench in the way, which wakes the whole yard by itself.
  get stirs() {
    const p = this.back.s.plans.find(p => p.to === 'you' && p.by !== 'you');
    return p && !this.back.s.barred ? p : null;
  }
  // And what they do about it. Returns { by, stopped }.
  wakes(how) {
    const p = this.stirs,
      { back, pit } = this,
      { you: y } = back,
      d = pit.man(p.by) ? pit.dials(p.by) : { strong: 0.5, quick: 0.5 },
      one = back.lives.find(id => id !== 'you' && id !== p.by && back.likes(id, 'you') > 0.1),
      stopped = how === 'grabs' ? (y.strong + y.quick - 0.5 * y.worn > d.strong + d.quick - 0.35 ? 'you' : null) : how === 'shouts' ? (one ?? null) : null; // prettier-ignore
    p.met = { how, stopped };
    back.met(p);
    return { by: p.by, stopped };
  }
}
