// The children who have no door to go in by, as whoever plays meets them in the streets of a great city: what they do for a coin, what they say when somebody asks, and a hand in
// one's own purse. Who they are and what becomes of them is astray.js; where they stand is urchins.js. Nothing that is taken, given or paid comes from nowhere.
// Kept in st.book.waifs: { last: the day somebody last had something from one, lost: { city, who, n, day, knows } }
import { Leaf } from 'base/leaf.js';
import { because } from 'base/ledger.js';
import { GIFTS } from 'base/kept.js';
import { hash } from 'base/random.js';
import { SmallPay } from './smallpay.js';

const { floor, hypot, sin, cos } = Math,
  NEAR = 1.9, // so close one has to be
  REST = 2, // days until the next one dares
  LATE = 22, // seconds until one puts a hand in one's pocket
  RUNS = 3.3, // metres a second
  FAR = 34, // and that is out of sight, in a street
  BED = 3, // what the house with the beds is glad to have for it
  WORD = 6, // and a master
  coins = n => (n === 1 ? 'a coin' : `${n} coins`),
  WHY = {
    full: o => `“There is a house for it. They counted the beds, and then they counted us.”${o.n ? ` ${o.small ?? 'Another'} stands a little way behind, listening.` : ''}`, // prettier-ignore
    ran: () => '“I was in the house. I am not going back to the house.” That is all there is to be had on that.',
    bread: () => '“I am not lost. I have a mother. There were too many of us at the table, and I am the biggest.”',
    road: o => `“I came along the road. I thought that it would be different.” ${o.days > 30 ? 'It has been some time.' : 'The shoes are still from somewhere else.'}`, // prettier-ignore
  },
  BY = { beg: 'who begs', shine: 'who cleans shoes', horses: 'who holds horses', rags: 'who picks up what others drop', tumble: 'who stands on one hand' }; // prettier-ignore

export class Waifs {
  constructor(g) {
    this.g = g;
    this.clock = this.wait = 0;
    this.runs = null; // somebody who has one's coin: { city, p: the place they have, who, n, t }
    this.pay = new SmallPay(this); // what one can have them do
    this.leaf = new Leaf({
      title: () => this.title ?? '',
      lines: () => this.lines(),
      onShut: () => this.#shut(),
    });
  }
  get kept() {
    return (this.g.st.book.waifs ??= {});
  }
  // Who of them stands there: { m, o: as people.list has them, who, by } of a city.
  #of(c, o) {
    const m = !o.dead && !o.fray && !o.p.street && c.folk[o.p.id - 1],
      A = m && m.job === 'child' && c.thousand?.astray,
      by = A ? A.at(m.i) : null;
    return by ? { m, o, by, who: c.thousand.who(m.i) } : null;
  }

  // ---------------------------------------------------------------- a hand in one's purse
  update(dt, playing) {
    this.clock += dt;
    if (!playing) return;
    const { g, runs: R, kept } = this,
      { st } = g;
    if (this.felt && this.clock > this.felt.t) {
      const { n } = this.felt;
      this.felt = null;
      g.hint(`You put a hand in your pocket. There ${n === 1 ? 'is a coin' : `are ${n} coins`} less in it than there ought to be. In a street like this it may have been anybody.`, 7); // prettier-ignore
    }
    if (R) {
      const o = R.city.people?.list.find(o => o.p === R.m.p);
      R.t += dt;
      if (!o || R.t > 50 || (R.t > 3 && hypot(o.x - st.x, o.z - st.z) > FAR)) {
        this.runs = null;
        g.hint(`${R.m.p.name} is gone. There are nine ways out of this street, and eight of them are too narrow for you.`, 6); // prettier-ignore
      }
      return;
    }
    if ((this.wait += dt) < 1) return;
    this.wait = 0;
    this.#nods(st);
    if (st.bag.coin < 4 || g.date() - (kept.last ?? -9) < REST || g.life.now?.kind === 'king') return;
    for (const c of g.cities) {
      if (!c.built || !c.thousand) continue;
      for (const o of c.people?.list ?? []) {
        if (o.world !== c.world || hypot(o.x - st.x, o.z - st.z) > NEAR + 0.3) continue;
        const k = this.#of(c, o);
        if (!k || Math.random() > 0.1 * c.thousand.astray.nerve(k.who)) continue;
        return this.#lifted(c, k);
      }
    }
  }
  // One of them stands near, and there is something to be told.
  #nods(st) {
    const { g } = this;
    for (const c of g.cities) {
      const E = c.built && c.thousand?.s.ears && c.thousand.ears;
      if (!E || !(E.waiting || E.s.note) || this.nod === floor(g.date())) continue;
      for (const o of c.people?.list ?? []) {
        if (o.world !== c.world || hypot(o.x - st.x, o.z - st.z) > 6) continue;
        const k = this.#of(c, o);
        if (!k || E.s.pay[k.who]?.for === 'boss') continue;
        this.nod = floor(g.date());
        return g.hint(E.s.note ? `${o.p.name} looks at you, and at something in their hand, and at you again.` : `${o.p.name} looks at you, and then very hard at something else. There is something to be told.`, 6); // prettier-ignore
      }
    }
  }
  #lifted(c, { m, who, o }) {
    const { g, kept } = this,
      { st } = g,
      { n, felt } = c.thousand.astray.lifts(who, st.bag);
    kept.last = g.date();
    kept.lost = { city: c.name, who: c.thousand.id(who), n, day: floor(g.date()), ...(felt && { knows: 1 }) };
    if (!felt) return void (this.felt = { n, t: this.clock + LATE });
    g.hint(
      `Something pulls at your belt, very lightly. ${m.p.name} has ${coins(n)} of yours, and is running.`,
      6,
    );
    this.runs = { city: c, m, who, n, t: 0 };
    this.#sends(c, m, o, RUNS);
  }
  // Away from whoever plays, by the streets.
  #sends(c, m, o, pace) {
    const { st } = this.g,
      r = m.does,
      w = c.hours.now(m, c.now);
    if (!r || !w) return;
    const x = o.x - c.at.x,
      z = o.z - c.at.z,
      away = Math.atan2(o.x - st.x, o.z - st.z);
    let to = null,
      best = -1e9;
    for (const p of c.wide) {
      const d = hypot(p[0] - x, p[1] - z);
      if (d < 45 || d > 130) continue;
      const q = d * cos(Math.atan2(p[0] - x, p[1] - z) - away) - 0.4 * Math.abs(d - 80);
      if (q > best) [best, to] = [q, p];
    }
    to ??= [x + 60 * sin(away), z + 60 * cos(away)];
    const start = w.k0 * c.hours.slot - c.hours.off(m);
    Object.assign(r, { t0: (c.now - start) * c.secs, was: { x, z, act: 'idle-subtle' }, to: { x: to[0], z: to[1], pace, act: 'idle-listening', stay: 40 }, way: null, done: false }); // prettier-ignore
  }

  // ---------------------------------------------------------------- what can be done
  hands(st) {
    const { g, runs: R } = this,
      l = [];
    this.#gives(st, l);
    for (const c of g.cities) {
      if (!c.built) continue;
      for (const o of c.people?.list ?? []) {
        const d = hypot(o.x - st.x, o.z - st.z);
        if (o.world !== c.world || d > (R?.m.p === o.p ? 2.4 : NEAR + 0.4)) continue;
        if (R?.m.p === o.p) {
          l.push({ d: d * 0.1, label: `Hold on to ${o.p.name}`, act: () => this.#holds(c, o) });
          continue;
        }
        const k = this.#of(c, o);
        if (!k) continue;
        const name = o.p.name;
        l.push({ d: d * 0.8, label: { beg: `See what ${name} wants`, shine: `Have ${name} clean your shoes`, horses: `Speak to ${name}`, rags: `See what ${name} has found`, tumble: `Watch ${name}` }[k.by], act: () => this.#meets(c, k) }); // prettier-ignore
      }
    }
    return l;
  }
  // ---- small things with a past that one has bought in a tavern (game/pubnight.js, base/kept.js)
  get #mine() {
    return (this.g.roads?.trade?.kept?.with('you') ?? []).filter(o => o.what in GIFTS && !o.called);
  }
  // Whose it was before somebody took it: [id, name], or null.
  #whose(o) {
    const i = o.hands.findIndex(h => h[4] === 'taken');
    return i > 0 ? o.hands[i - 1] : null;
  }
  // For the page of what one has.
  holds() {
    const l = this.#mine;
    const ears = this.pay.holds();
    return [...(ears.length ? [{ head: 'Who listens for you' }, ...ears] : []), ...(l.length ? [{ head: 'Small things' }, ...l.map(o => ({ text: `${GIFTS[o.what].one[0].toUpperCase()}${GIFTS[o.what].one.slice(1)}.`, small: `You have it from ${o.hands.at(-2)?.[1] ?? 'somebody'}.` }))] : [])]; // prettier-ignore
  }
  // Whoever lost it stands before one, and has seen it.
  #gives(st, l) {
    const { g } = this,
      lost = this.#mine.map(o => [o, this.#whose(o)]).filter(([, w]) => w);
    if (!lost.length) return;
    for (const c of g.cities)
      for (const o of c.built ? (c.people?.list ?? []) : []) {
        const d = hypot(o.x - st.x, o.z - st.z);
        if (o.world !== c.world || o.dead || d > NEAR + 0.4) continue;
        const id = c.mind(o.p),
          [k, w] = lost.find(([, w]) => w[0] === id) ?? [];
        if (!k) continue;
        l.push({ d: d * 0.3, label: `${o.p.name} is looking at your ${k.what}. Give it back`, act: () => {
          const { trade } = c,
            e = trade.note('brought it back', trade.node[c.name], { node: c.name, by: 'you', to: id, of: w[1], what: k.what, kept: k.id, w: 1, why: because(k.hands.at(-1)[5]) }); // prettier-ignore
          trade.kept.goes(k.id, { id, name: w[1], node: c.name }, 'given', e?.id);
          trade.lives.happened({ who: [id], to: 'you', living: 1, did: 'got back', thing: GIFTS[k.what].one, good: 0.8, relief: 0.7, place: c.name }); // prettier-ignore
          g.hint(`${o.p.name} turns it over and finds the place where it is chipped. “I had stopped looking,” they say. They do not ask what you paid for it.`, 7); // prettier-ignore
        } }); // prettier-ignore
      }
  }
  #meets(c, k) {
    Object.assign(this.pay, { view: null, said: null });
    Object.assign(this, { at: { c, ...k }, caught: null, line: null, small: '', asked: false, over: false });
    this.title = `${k.m.p.name}, ${BY[k.by]}`;
    this.line = this.says(c, k.m, floor(this.g.date()));
    this.line &&= `“${this.line}”`;
    this.g.shell.aside(this.leaf);
  }
  #holds(c, o) {
    const R = this.runs;
    this.runs = null;
    this.#sends(c, R.m, o, 0.5);
    Object.assign(this, { at: { c, m: R.m, who: R.who, by: c.thousand.astray.does(R.who) }, caught: R.n, asked: false, over: false, small: '' }); // prettier-ignore
    this.title = `You have ${R.m.p.name} by the sleeve`;
    this.line = `There is nobody in the sleeve to speak of. One hand is shut very tightly round ${coins(R.n)}.`;
    this.g.shell.aside(this.leaf);
  }
  #shut() {
    // whoever says nothing at all has let go
    this.caught = null;
    this.g.shell.play();
  }
  #kind(good = 0.4) {
    const { c, who } = this.at;
    c.thousand.ears.gave(who, good > 0.5 ? 3 : 1);
    c.trade.lives.happened({ who: [c.thousand.id(who)], to: 'you', living: 1, did: 'shared', good, relief: 0.4, place: c.name }); // prettier-ignore
  }
  lines() {
    const { g, at } = this;
    if (!at) return [];
    const { c, who, m, by } = at,
      { st } = g,
      T = c.thousand,
      A = T.astray,
      { name } = m.p,
      l = [{ text: `You have ${st.bag.coin} in coin.` }, { text: this.line ?? '', small: this.small }],
      act = (label, f, quiet) => l.push({ act: [label, this.leaf.again(f)], quiet }),
      ends = (line, small = '') => Object.assign(this, { line, small, caught: null, over: true });
    if (this.caught === null && T.houses.has(who) && (this.pay.view || this.pay.said)) {
      l.length = 1; // the coin one has, and nothing of the first page
      return this.pay.lines(at, act, l);
    }
    if (this.over || !T.houses.has(who) || !A.is(who)) return l;
    if (this.caught !== null) {
      const n = this.caught;
      act('Take it back, and let go', () => {
        const k = A.back(who, n, st.bag);
        this.kept.lost = null;
        c.trade.lives.happened({ who: [T.id(who)], to: 'you', living: 1, did: 'got back', good: 0.2, relief: 0.6, danger: 0.3, place: c.name }); // prettier-ignore
        ends(k ? `The hand opens. ${coins(k)[0].toUpperCase() + coins(k).slice(1)}, and warm. Then there is nobody at the end of your arm.` : 'The hand opens, and is empty. It has been passed on already.'); // prettier-ignore
      });
      act('Let them keep it', () => {
        this.kept.lost = null;
        this.#kind(0.9);
        ends('You let go of the sleeve. Nothing happens for a moment. That was not one of the things that could happen.'); // prettier-ignore
      });
      act('Call the guard', () => {
        const day = floor(g.date()),
          C = c.trade.cases[c.name],
          k = C.done({ day, by: T.id(who), to: 'you', what: 'coin', worth: n, saw: ['you'], place: c.name });
        A.back(who, n, st.bag);
        C.brings(k.id, day);
        this.kept.lost = null;
        ends('A guard comes, and sighs, and takes the other sleeve. You have your coin back. The judge will hear it in the next days.', A.H.age(who) < 12 ? 'They look smaller between two people.' : ''); // prettier-ignore
      });
    } else {
      this.#pays(act, by, name);
      this.pay.first(at, act);
    }
    if (!this.asked)
      act(
        this.caught !== null ? 'Ask why' : 'Ask where they sleep',
        () => {
          this.asked = true;
          const o = A.tells(who);
          this.line = WHY[o.why](o);
          this.small = o.age < 9 ? `${name} is ${o.age}, or thinks so.` : '';
        },
        true,
      );
    else this.#helps(act, l, ends);
    const { lost } = this.kept;
    if (this.caught === null && lost && lost.city === c.name && !lost.said && g.date() - lost.day < 4)
      act('Say that they have had a hand in your purse', () => this.#blames(lost), true);
    return l;
  }
  // What they do for a coin.
  #pays(act, by, name) {
    const { c, who } = this.at,
      { st } = this.g,
      A = c.thousand.astray;
    if (st.bag.coin < 1) return;
    const gives = f => () => {
      st.bag.coin -= 1;
      c.thousand.real(who).coin += 1;
      this.#kind();
      this.small = '';
      this.line = f();
    };
    if (by === 'shine')
      act('Have your shoes cleaned, 1 coin', gives(() => {
        const news = c.g.edge?.commons?.news?.() ?? [],
          n = (this.heard = (this.heard ?? 0) + 1);
        this.small = 'One shoe is better than the other. You have a feeling that it always is.';
        return news.length ? `Whoever sits that low hears everything. “${news[n % news.length]}”` : '“Nobody has said anything worth hearing all day, and I had forty feet here.”'; // prettier-ignore
      })); // prettier-ignore
    else if (by === 'rags')
      act('Buy a piece of wood that fell off something, 1 coin', gives(() => {
        st.bag.wood += 1;
        return '“That is half a chair. Somebody is looking for the other half, so I would burn it.”';
      })); // prettier-ignore
    else if (by === 'tumble')
      act('Give a coin for it', gives(() => `${name} does it again on the other hand, without being asked, and very nearly.`)); // prettier-ignore
    else
      act('Give a coin', gives(() => (A.tells(who).small ? `The coin goes to ${A.tells(who).small}, to be held, because nobody looks there.` : `${name} looks at it on both sides, and then it is gone. You did not see where.`))); // prettier-ignore
  }
  // What somebody might do about it who has asked.
  #helps(act, l, ends) {
    const { c, who, m } = this.at,
      { st } = this.g,
      A = c.thousand.astray,
      { name } = m.p,
      no = A.nobed(who),
      w = A.master(who);
    if (no === 'full')
      l.push({ text: '', small: 'In the house for those who have nobody there is no bed free today.' });
    if (!no && st.bag.coin >= BED)
      act(`Bring ${name} to the house for those who have nobody, and leave ${BED} coin there`, () => {
        st.bag.coin -= BED;
        c.trade.purses.put(c.name, BED);
        A.brought(who);
        ends(`It takes a while until somebody opens. They look at ${name}, and at the coin, and step aside.`, 'You can hear beds being counted.'); // prettier-ignore
      });
    if (w && st.bag.coin >= WORD)
      act(
        `Ask ${w.name} the ${w.craft === 'stall' ? 'stallkeeper' : w.craft} to take ${name} on, ${WORD} coin`,
        () => {
          st.bag.coin -= WORD;
          A.spokenfor(who, w, WORD);
          ends(`${w.name} turns both of ${name}’s hands over, as one does with a fish. “They will do. Tomorrow, when it is light. And washed.”`); // prettier-ignore
        },
      );
  }
  // It may have been. Somebody who did not see it has nothing but a feeling.
  #blames(lost) {
    const { c, who } = this.at,
      { lives } = c.trade,
      id = c.thousand.id(who),
      A = c.thousand.astray;
    lost.said = 1;
    this.small = '';
    if (lost.who === id && A.nature(who).kind + 0.5 * hash(lost.n, lost.day, 2297) > 0.6) {
      const k = A.back(who, lost.n, this.g.st.bag);
      this.kept.lost = null;
      return void (this.line = k ? `They look at their feet. Then they put ${coins(k)} into your hand, one after the other.` : '“It was for bread. It is bread now.”'); // prettier-ignore
    }
    this.line = '“I was at the other end of the market all day. You can ask anybody.” There is nobody there whom one could ask.'; // prettier-ignore
    if (lost.who !== id) lives.happened({ who: [id], to: 'you', living: 1, did: 'accused', wrong: 0.7, hurt: 0.4, place: c.name }); // prettier-ignore
  }

  // ---------------------------------------------------------------- what they say by themselves
  says(c, m, n) {
    const A = c.thousand?.astray,
      by = A?.at(m.i);
    if (!by) return null;
    const o = A.tells(c.thousand.who(m.i)),
      l = [...SAYS[by]];
    if (o.small)
      l.push(`Something for ${o.small}. ${o.small} is over there. Do not wave, or they will wave all day.`);
    if (o.why === 'bread')
      l.push('I go past our window in the evening, to see whether they have lit the lamp.');
    if (o.why === 'ran') l.push('If anybody asks you whether you have seen me, you have not.');
    if (o.n > 2) l.push(`There are ${o.n + 1} of us. I am the one who counts.`);
    return l[floor(hash(m.i, n + floor(c.now), 2298) * l.length)];
  }
}
const SAYS = {
  beg: ['You have a kind face. I say that to everybody, but with you I looked first.', 'They walk faster here than at the church. But they have more.', 'I do not need much. I need it every day, that is the trouble with it.'], // prettier-ignore
  shine: ['Shoes! I can see where you have been. You do not want other people to see that.', 'It is the same brush for brown ones and for black ones. They are all brown by noon.', 'The left one is free. Nobody has ever gone away with one.'], // prettier-ignore
  horses: ['I hold it, and you go in. If you are long in there I have to tell it things.', 'They bite the ones who are afraid. I am not. It was only the once.', 'Do you have a horse? You walk like somebody who ought to have a horse.'], // prettier-ignore
  rags: ['You would not believe what people throw away. Look. That was a hat.', 'Bones to the one who makes buttons, rags to the one who makes paper. The rest is for me.', 'Mind your foot. I had just seen that.'], // prettier-ignore
  tumble: ['Watch this! No, now! Now!', 'I can do it seven times. After that I see two of everybody, and only one of them pays.', 'My brother used to stand on top. He has grown.'], // prettier-ignore
};
