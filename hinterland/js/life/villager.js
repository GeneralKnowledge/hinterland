// Somebody of Birchholt or Ashcote, as they are: whoever is chosen has lived there all their life (lives/), with a family, debts, people who cannot
// stand them, and what they have done themselves. From then on the book calls them "you" (rest.you), so that whatever the traveller does is theirs,
// and their neighbours answer it as they would have answered them. They do nothing of their own accord any more (lives/days.js, movers).
// Nothing is set as a task here. The page about oneself says what is on their mind (stakes.js), read anew from the book each time; what can be done
// about it is done by going to whoever it concerns and talking to them (lines). Things change, or are settled by others, whether one goes or not.
import { now } from 'record/form.js';
import { REPORT, PETTY, WRONG, DAILY } from 'lives/days.js';
import { good } from 'lives/words.js';
import { Exchange } from 'base/exchange.js';
import { feels } from 'base/parley.js';
import { WORK } from '../village/said.js';
import { D, wind } from '../asking.js';
import { dress } from '../wares.js';
import { stakes, ahead, cast, yours } from './stakes.js';
import { Callers } from './callers.js';
import { Table } from './table.js';
import { tonight, carried } from './business.js';
import { after } from '../game/after.js';

const FISH = 5, // meals in a fish
  LOAF = 4, // of what the book counts as bread, in one piece of food in the bag
  POCKET = 8, // coins somebody takes along in the morning, if the house has them
  TOLD = ['died', 'ill', 'wed', 'theft', 'tookback', 'accused', 'punished', 'cleared', 'spared', 'quarrel', 'madegood', 'moved', 'banished', 'appointed', 'born', 'defaulted', 'forgave', 'hushed', 'helped', 'lent', 'returned', 'madeup', 'turnedaway', 'slighted', 'dismissed', 'wentoff', 'mice', 'rid', 'catgone', 'broughthome']; // prettier-ignore
const up = s => s[0].toUpperCase() + s.slice(1),
  coins = n => (n === 1 ? 'one coin' : `${n} coins`);

// Who can be played: everybody grown who is well, lives in one of the two places and has no post there, for a post is work that has to be done every day.
export const free = L => L.grown().filter(p => L.age(p) >= 15 && L.age(p) < 70 && !L.b.get(p).ill && !L.apart(p) && !L.job(p) && !L.poor.is(p) && p !== L.rest.you); // prettier-ignore
// The best beginnings of this world: [{ p, l }].
export const best = (L, n = 3) => {
  const l = free(L);
  return cast(L, 99, { next: ahead(L) }).filter(o => l.includes(o.p)).slice(0, n); // prettier-ignore
};
export const called = (L, p) => `${L.b.get(p).name}, ${Math.floor(L.age(p))}`;
// What anybody would say of them.
export function about(L, p) {
  const { b } = L,
    h = L.home(p),
    does = WORK[b.get(h).trade] ?? 'works for hire',
    learns = L.learning.of(p),
    wed = now(b.get(p).wed);
  return `${b.get(b.place(p)).name}. ${learns ? `Learns with ${b.get(L.learning.master(learns.at) ?? p).name}` : `The house ${does}`}${wed && L.home(wed) === h ? `, married to ${b.get(wed).name}` : ''}.`; // prettier-ignore
}
const RIGHT = { ...Object.fromEntries(WRONG.map(k => [k, true])), keptit: true };

// What somebody thinks of one now, beside what they thought yesterday: for one of them, and for several.
const thinks = (now, was) =>
  now > was
    ? now < -0.15 ? 'is|are a little less cold to you' : now > 0.5 ? 'would|would stand up for you' : 'likes|like you better'
    : now < -0.3 ? 'wants|want nothing more to do with you' : now > 0.3 ? 'is|are still fond of you, but a little less' : 'likes|like you less'; // prettier-ignore

export class Villager {
  static id = 'villager';
  static title = 'Somebody of Birchholt';
  static about =
    'A family, a house, and what is already going on in both. You choose who. What they owe, know and have done is yours from then on.';
  static begin(g, p) {
    const { L } = g.village,
      h = L.home(p),
      n = Math.min(POCKET, Math.floor(L.has(h, 'coin') / 2));
    L.rest.you = p;
    L.b.get(p).wants = [];
    if (n) L.leaves(h, 'coin', n);
    Object.assign(g.st.bag, { coin: n, food: 0 });
    g.st.sword = 0; // nobody goes to see a neighbour with an axe in hand
    dress(g.st, 'cloak', 'wool');
    dress(g.st, 'head', 'bare');
    g.village.done = -1;
    return { kind: 'villager', p, since: L.b.day, day: L.b.day };
  }
  constructor(g, s) {
    Object.assign(this, { g, s, kind: 'villager', wait: 0 });
    this.leaf = new Exchange({ onShut: () => g.shell.play(), page: () => this.#house() });
    this.callers = new Callers(g, this);
    this.table = new Table(g, this);
  }
  get L() {
    return this.g.village.book;
  }
  get me() {
    return this.s.p;
  }
  get h() {
    return this.L.home(this.me);
  }
  get name() {
    return this.L.b.get(this.me).name;
  }
  get home() {
    const { x, z } = this.g.village.door(this.h);
    return { x, z };
  }
  // A first day, for somebody who has never played: what it was like in the morning is kept, so that it can be said in the next one what has changed.
  first() {
    const { L, me, s, g } = this,
      feel = {};
    for (const q of L.grown()) if (q !== me) feel[q] = L.feel(q, me);
    s.first = { day: L.b.day, feel, from: L.b.w.events.length, chest: Math.floor(L.has(this.h, 'coin')) + g.st.bag.coin, log: [] }; // prettier-ignore
  }
  // What happened when, for whoever asks afterwards.
  logs(text) {
    this.s.first?.log.push([Math.round(this.g.st.played), text]);
  }
  // Seconds of quiet after somebody has said something in passing, on top of the usual.
  get lull() {
    return 12;
  }
  // It is the first day of somebody who has never played: nothing is offered yet that has nothing to do with it.
  get early() {
    return !!this.s.first && !this.s.first.over;
  }
  // Nobody has their whole pack on in their own village.
  get light() {
    return true;
  }
  // Out of one's own door, looking at the place.
  start() {
    const d = this.g.village.door(this.h);
    const out = d.rough ? 0 : 2.8; // so far that there is room behind one's back to look from
    return { x: d.x - Math.sin(d.yaw) * out, z: d.z - Math.cos(d.yaw) * out, yaw: d.yaw, pitch: 0 };
  }
  opening() {
    const { L, me, h } = this,
      { b } = L,
      feast = tonight(L, me, this.g.date() % 1),
      age = q => `${yours(L, me, q)}${L.age(q) < 2 ? ', who cannot talk yet' : L.age(q) < 14 ? `, who is ${Math.floor(L.age(q))}` : ''}`, // prettier-ignore
      list = l => (l.length > 2 ? `${l.slice(0, -1).join('; ')}; and ${l.at(-1)}` : l.join(' and ')),
      others = b.members(h).filter(q => q !== me),
      kin = others.filter(q => L.kin.of(me, q)).map(age),
      rest = others.filter(q => !L.kin.of(me, q)).map(age);
    return [
      `You are ${this.name}, ${Math.floor(L.age(me))} years old, of ${b.get(b.place(me)).name}. The house ${WORK[b.get(h).trade] ?? 'works for hire'}. ${kin.length ? `You live there with ${list(kin)}.` : ''}${kin.length && rest.length ? ' ' : ''}${rest.length ? `${kin.length ? 'Under the same roof' : 'You have no kin there. Under the same roof'} ${rest.length > 1 ? 'live' : 'lives'} ${list(rest)}.` : kin.length ? '' : 'You live there alone.'}`, // prettier-ignore
      ...this.#mind(feast ? 2 : 3),
      feast
        ? `It is the morning of ${feast.name}. When the sun is high they all sit down at one table, and everybody will see who brought what.`
        : `It is morning. You have ${this.g.st.bag.coin ? coins(this.g.st.bag.coin) : 'no coin'} on you, and nobody is waiting for you to decide.`,
    ];
  }

  // ---------------------------------------------------------------- what is on their mind
  #mind(n) {
    const { L, me } = this,
      { b } = L,
      seen = new Set();
    return stakes(L, me)
      .slice(0, n)
      .map(({ text, who }) => {
        const q = who.find(
          x => !seen.has(x) && text.includes(b.get(x).name) && L.home(x) && L.home(x) !== this.h,
        );
        if (!q) return text;
        seen.add(q);
        return `${text} ${this.#where(q)}`;
      });
  }
  // Where somebody lives, as one would think of it who has always lived there.
  #where(q) {
    const { L, me } = this,
      { b } = L,
      { name } = b.get(q);
    if (L.apart(q)) return `${name} lives out in the wood.`;
    if (b.place(q) !== b.place(me)) return `${name} lives over in ${b.get(b.place(q)).name}.`;
    const [a, z] = [this.g.village.door(this.h), this.g.village.door(L.home(q))];
    if (a.rough || z.rough) return `${name} lives here in ${b.get(b.place(q)).name}.`;
    return `${name}’s door is ${Math.max(10, Math.round(D(a, z) / 10) * 10)} steps ${wind(a, z)} of yours.`;
  }
  notes() {
    const { L, me } = this,
      l = this.#mind(6);
    return [
      `You are ${called(L, me)}, of ${L.b.get(L.b.place(me)).name}.`,
      ...(l.length ? l : ['Nothing presses today. That does not happen often.']),
    ];
  }
  // Those who think most of them, or least: for the page about what people think.
  circle() {
    const { L, me } = this;
    return L.grown()
      .filter(q => q !== me && Math.abs(L.feel(q, me)) > 0.15)
      .sort((a, b) => Math.abs(L.feel(b, me)) - Math.abs(L.feel(a, me)))
      .slice(0, 8)
      .map(q => ({ text: up(yours(L, me, q)), mark: L.feel(q, me) }));
  }
  marks() {
    const { L, me, h } = this,
      { x, z, rough } = this.g.village.door(h),
      l = L.b.members(h).filter(q => q !== me).map(q => L.b.get(q).name); // prettier-ignore
    return rough ? [] : [{ x, z, name: 'Your house', mark: 'ruin', note: l.length ? `${l.join(', ')}` : 'Nobody else lives there', m: 60 }]; // prettier-ignore
  }

  // ---------------------------------------------------------------- the days
  update(dt, { playing }) {
    this.callers.update(dt, playing);
    this.table.update(dt, playing);
    if ((this.wait -= dt) > 0) return;
    this.wait = 1;
    const { L, s, me } = this;
    if (!L || L.b.day <= s.day) return;
    if (!playing) return;
    if (s.says) this.#said();
    if (s.first && !s.first.over) {
      s.first.over = true;
      s.day = L.b.day;
      return this.#morning();
    }
    const l = L.b.w.events.filter(e => e.day > s.day && TOLD.includes(e.kind) && e.by !== me && (L.b.knows(me, e.id) || e.to === this.h)), // prettier-ignore
      weigh = e =>
        (e.to === me || e.to === this.h ? 2 : 0) +
        e.w +
        Math.max(...[e.by, e.to].map(q => (q && L.b.get(q)?.homes ? Math.abs(L.feel(me, q)) : 0))); // it may be a whole house or a place it was done to
    s.day = L.b.day;
    const e = l.sort((x, y) => weigh(y) - weigh(x))[0],
      k = e && L.b.knows(me, e.id),
      said = e && this.g.village.said.what(null, k ? L.believed(k) : e);
    if (said) this.g.hint(`${k?.from ? `${L.b.get(k.from).name} says: ` : ''}${up(said)}.`, 9);
  }

  // Somebody was told that one would own up oneself. They have waited a day for it.
  #said() {
    const { L, s } = this,
      { e, q } = s.says,
      { to } = L.b.get(e),
      v = to[0] === 'h' ? L.head(to) : to,
      k = L.b.knows(q, e);
    s.says = null;
    if (!v || !k || !L.b.is(v) || !L.b.is(q) || L.b.w.events.some(x => x.kind === 'madegood' && x.why.includes(e))) return; // prettier-ignore
    L.tellTo(q, k, v);
    this.g.hint(`You did not go to ${L.b.get(v).name}. ${L.b.get(q).name} has.`, 8);
  }
  // The day after the first one: what it came to.
  #morning() {
    const { L, me, h, s, g } = this,
      { b } = L,
      { said } = g.village,
      { first } = s,
      feast = Object.values(L.feasts.s.last).find(f => f.day === first.day && f.place === b.place(me)),
      plain = ['provided', 'swore', 'feast', 'gift'],
      ev = b.w.events.slice(first.from).filter(e => b.knows(me, e.id) || [e.by, e.to].includes(me) || e.to === h), // prettier-ignore
      mine = ev.filter(e => (e.by === me || e.to === me || e.to === h) && !DAILY.includes(e.kind) && !['feast', 'sentfor'].includes(e.kind)), // prettier-ignore
      others = ev.filter(e => !mine.includes(e) && !plain.includes(e.kind) && !DAILY.includes(e.kind)).sort((x, y) => y.w - x.w), // prettier-ignore
      say = l => [...new Set(l.map(e => said.what(null, b.knows(me, e.id) ? L.believed(b.knows(me, e.id)) : e)).filter(Boolean))], // prettier-ignore
      turned = Object.keys(first.feel)
        .filter(q => b.is(q) && Math.abs(L.feel(q, me) - first.feel[q]) > 0.05)
        .sort((x, y) => Math.abs(L.feel(y, me) - first.feel[y]) - Math.abs(L.feel(x, me) - first.feel[x]))
        .slice(0, 6),
      coin = Math.floor(L.has(h, 'coin')) + Math.floor(g.st.bag.coin) - first.chest,
      open = this.#mind(3),
      brought = feast && (L.feasts.brought?.[h] ?? 0),
      lines = [];
    if (feast) lines.push({ text: `That was ${feast.name}. ${{ good: 'They will talk about it until autumn.', fair: 'Nobody went home hungry, and nobody went home full.', poor: 'It was a thin one, and some of them are looking for somebody to blame.' }[feast.how]}`, small: brought > 7 ? 'What your house brought was seen by everybody.' : brought > 0 ? 'Your house brought something. It was noticed that it was not much.' : 'Your house brought nothing, and that was noticed.' }); // prettier-ignore
    const did = say(mine).slice(0, 7);
    if (did.length) lines.push({ head: 'What people will remember of you' }, ...did.map(t => ({ text: `${up(t)}.` }))); // prettier-ignore
    const by = {};
    for (const q of turned) (by[thinks(L.feel(q, me), first.feel[q])] ??= []).push(yours(L, me, q));
    if (turned.length) lines.push({ head: 'Who thinks otherwise of you since yesterday' }, ...Object.entries(by).map(([how, l]) => ({ text: `${up(l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0])} ${how.replace(/^(\w+)\|(\w+)/, l.length > 1 ? '$2' : '$1')}.` }))); // prettier-ignore
    const heard = say(others).slice(0, 3);
    if (heard.length) lines.push({ head: 'And without you' }, ...heard.map(t => ({ text: `${up(t)}.` })));
    if (coin) lines.push({ head: 'In the chest' }, { text: `${up(coins(Math.floor(L.has(h, 'coin'))))}. With what you have on you that is ${Math.abs(coin)} ${coin > 0 ? 'more' : 'fewer'} than yesterday: a house buys and sells every day.` }); // prettier-ignore
    if (open.length) lines.push({ head: 'What is still there this morning' }, ...open.map(text => ({ text }))); // prettier-ignore
    const met = [...new Set(first.log.filter(x => x[2]).map(x => x[2]))];
    after(g, {
      title: `The day after${feast ? ` ${feast.name}` : ''}`,
      lines,
      log: first.log.map(([t, text]) => [t, text]),
      asks: [
        { id: 'who', ask: `Did you understand who ${this.name} is, and what they want of ${this.name}?`, of: ['Yes', 'More or less', 'No'] }, // prettier-ignore
        { id: 'part', ask: 'What was the best part?', of: ['People coming to me', 'Finding food', 'The feast', 'Looking around'] }, // prettier-ignore
        ...(met.length > 1 ? [{ id: 'met', ask: 'Who do you still think about?', of: [...met.slice(0, 5), 'Nobody'] }] : []), // prettier-ignore
      ],
    });
  }

  // ---------------------------------------------------------------- whoever has come to them, and the table at a feast
  comes(p, again) {
    const { callers, g } = this,
      o = callers.of(p),
      shut = () => g.shell.play();
    if (o) {
      o.heard?.();
      return {
        says: o.says,
        rows: [
          ...o.ways.map(([text, f]) => ({
            act: [
              text,
              () => {
                const reply = f();
                callers.done();
                this.logs(`${o.b.name}, ${o.kind}: ${text}`);
                callers.more = p;
                again(reply);
              },
            ],
          })),
        ],
      };
    }
    if (callers.more !== p || !g.village.reply) return ((callers.more = null), null);
    return {
      rows: [
        { act: ['Leave it at that', shut] },
        { act: ['Talk about something else', () => ((callers.more = null), again(null))], quiet: true },
      ],
    };
  }
  get chair() {
    return this.table.at?.seat ?? null;
  }
  get sits() {
    return !!this.table.at;
  }
  get word() {
    return this.table.word;
  }
  strike() {
    return this.table.strike();
  }
  end() {
    this.callers.clear();
    this.leaf.el.remove();
  }
  // What one carries that could go on the table tonight: in pieces of food, as the bag counts them.
  #food() {
    const { bag } = this.g.st;
    return Math.floor(bag.food) + Object.values(bag.fish ?? {}).reduce((a, n) => a + n, 0);
  }
  #lays() {
    const { g, L, h } = this,
      { bag } = g.st,
      fish = Object.values(bag.fish ?? {}).reduce((a, n) => a + n, 0),
      food = Math.floor(bag.food);
    let share = 0;
    if (fish) share = L.feasts.brings(h, 'meat', FISH * fish);
    if (food) share = L.feasts.brings(h, food && !fish ? 'bread' : 'cheese', LOAF * food);
    g.angling.spend(fish);
    bag.food -= food;
    this.logs(`laid ${fish} fish and ${food} food on the table, which makes ${Math.round(100 * share)} %`);
    return share >= 1 ? 'That is more than enough! Let them look. Let them all look!' : share > 0.6 ? 'That will do. Nobody will be able to say anything.' : 'It is a beginning. There is still time, if you hurry.'; // prettier-ignore
  }

  // ---------------------------------------------------------------- at home
  hands(st) {
    const o = this.g.village.door(this.h),
      d = Math.hypot(o.x - st.x, o.z - st.z);
    const l = this.table.hands(st);
    if (o.rough || d > 2) return l;
    if (this.#food() && tonight(this.L, this.me, this.g.date() % 1)) l.push({ d: d + 0.4, label: 'Put it by for the feast', act: () => this.g.hint(`“${this.#lays()}”`, 6) }); // prettier-ignore
    return [...l, { d: d + 0.6, label: 'Your house', stay: true, act: () => this.g.shell.aside(this.leaf) }];
  }
  // What one can do about mice. With a cat in the house there is nothing left to do but wait.
  #mice(o, hint) {
    const { L, h, me } = this,
      cat = L.has(h, 'cat') > 0;
    return [
      { head: `There are ${o.kind} in the house` },
      { text: cat ? 'The cat has found out where they live. It will not take long.' : o.traps ? 'The traps keep them down. They do not make an end of it.' : 'They eat a little every day, and every day there are more of them.' }, // prettier-ignore
      ...(cat ? [] : [{ act: ['Look for a cat', () => { const e = L.b.get(L.pests.gets(h, me)); hint(e.to ? `${L.b.get(e.to).name} has kittens to give away. You come home with one in your sleeve.` : 'Behind the woodpile sits a cat that belongs to nobody. Now it belongs to you, or the other way round.'); }], quiet: true }]), // prettier-ignore
      ...(cat || o.traps ? [] : [{ act: ['Set traps', () => (L.pests.traps(h, me), hint('You set four traps, and remember where three of them are.'))], quiet: true }]), // prettier-ignore
    ];
  }
  #house() {
    const { L, h, me, g } = this,
      { bag } = g.st,
      { b } = L,
      days = Math.floor(L.lasts(h)),
      // some of it, or all: [[words, f]…]
      some = (word, n, each, f) =>
        [...new Set([1, 5, n])].filter(k => k <= n).map(k => [`${word} ${k === n && n > 1 ? `all ${n}` : each(k)}`, () => f(k)]), // prettier-ignore
      meals = n => (n === 1 ? 'one meal' : `${n} meals`),
      purse = Math.floor(bag.coin),
      chest = Math.floor(L.has(h, 'coin')),
      food = Math.floor(bag.food),
      there = [],
      mine = [];
    if (chest) there.push({ id: 'coin', icon: 'coin', name: 'Coin', n: chest, acts: some('Take', chest, coins, n => (L.leaves(h, 'coin', n), (bag.coin += n))) }); // prettier-ignore
    for (const [k, name] of [['bread', 'Bread'], ['meat', 'Meat']]) {
      const n = Math.floor(L.has(h, k) / LOAF);
      if (n) there.push({ id: k, icon: 'food', name, n, small: 'Counted in meals for one.', acts: some('Take', n, meals, m => (L.leaves(h, k, m * LOAF), (bag.food += m))) }); // prettier-ignore
    } // prettier-ignore
    if (purse) mine.push({ id: 'coin', icon: 'coin', name: 'Coin', n: purse, acts: some('Put away', purse, coins, n => ((bag.coin -= n), L.brings(h, 'coin', n))) }); // prettier-ignore
    if (food) mine.push({ id: 'food', icon: 'food', name: 'Food', n: food, acts: some('Put on the shelf', food, meals, n => ((bag.food -= n), L.brings(h, 'bread', n * LOAF))) }); // prettier-ignore
    const others = b.members(h).filter(q => q !== me),
      pest = L.pests?.of(h),
      hint = text => (g.shell.play(), g.hint(text, 7));
    return {
      title: 'Your house',
      say: days < 1 ? 'There is not enough in the house for today.' : days > 60 ? 'There is enough to eat for a long time.' : `There is food for ${days === 1 ? 'one day' : `${days} days`}.`, // prettier-ignore
      halves: [
        { head: 'In the house', items: there, empty: 'Nothing that you could take.' },
        { head: 'On you', items: mine, empty: 'You have nothing on you that belongs here.' },
      ],
      foot: [
        ...(pest ? this.#mice(pest, hint) : []),
        ...(others.length ? [{ head: 'Who lives here' }] : []),
        ...others.map(q => ({ text: `${up(yours(L, me, q))}${b.get(q).ill ? ' is ill' : ''}`, small: `${Math.floor(L.age(q))} years old. ${feels(L.feel(q, me))}.` })), // prettier-ignore
        { act: ['Lie down until morning', () => (g.shell.play(), g.wants.eats(0.5), g.sleep(true, 'Morning, in your own bed.'))], quiet: true }, // prettier-ignore
      ],
    };
  }

  // ---------------------------------------------------------------- with somebody else: what there is between the two of them, and what can be done about it
  lines(p, again) {
    const { L, me, h, g } = this,
      { b, rest } = L,
      { bag } = g.st,
      { said } = g.village,
      N = b.get(p).name,
      l = [],
      act = (text, f) => l.push({ act: [text, f] }),
      once = (key, days) => b.day - (rest.asked[key] ?? -999) >= days,
      set = key => (rest.asked[key] = b.day),
      home = L.home(p),
      own = home === h;
    if (L.age(p) < 14 || !home) return l;
    const f = L.feel(p, me),
      feast = tonight(L, me, g.date() % 1);
    if (own && feast && this.#food()) act(`Show them what you have got for ${feast.name}`, () => again(this.#lays())); // prettier-ignore
    for (const [text, say] of carried(L, me, this.callers.x, p)) act(text, () => (this.logs(text), again(say()))); // prettier-ignore
    // money they owe
    for (const d of b.w.debts
      .filter(
        d =>
          d.end === null &&
          d.what === 'coin' &&
          d.kind !== 'silence' &&
          [me, h].includes(now(d.owed)) &&
          [p, home].includes(now(d.owes)),
      )
      .slice(0, 1))
      // prettier-ignore
      if (once(`dun ${me} ${p}`, 1))
        act(`Ask for the ${coins(d.n - d.paid)} they owe you`, () => {
          set(`dun ${me} ${p}`);
          const left = d.n - d.paid,
            n = L.duns(p, d);
          bag.coin += n;
          again(n >= left ? 'Here. Count it. Then we are even.' : n ? `This is what I can spare: ${coins(n)}. You will get the rest.` : L.has(home, 'coin') < 8 ? 'Look into the chest yourself. There is nothing in it.' : 'You will get it when I have it, and not because you stand here.'); // prettier-ignore
        });
    // something to eat, from whoever decides there
    if (!own && L.head(home) === p && L.lasts(h) < 4 && !L.poor.is(p) && once(`${me} ${p}`, 12))
      act('Ask whether they can spare something to eat', () => {
        const how = L.begs(p);
        set(`${me} ${p}`);
        again({ refused: 'No. I am sorry. We have to see how we get through ourselves.', lent: 'You can have it. But I want it back, and I will remember how much it was.', helped: 'Of course. I will have it brought to your house.', returned: 'You helped us when we needed it. It is at your house before evening.' }[how] ?? 'We have nothing ourselves. I would tell you if it were otherwise.'); // prettier-ignore
      });
    // what one holds against them
    const mine = L.known(me),
      open = k => RIGHT[L.believed(k).kind] && b.day - k.day < 60 && !rest.settled[me + ' ' + L.root(k.of)],
      wrong = mine.filter(k => open(k) && WRONG.includes(L.believed(k).kind) && L.believed(k).by === p && !own).sort((x, y) => y.sure - x.sure)[0]; // prettier-ignore
    if (wrong) {
      const d = L.believed(wrong),
        what = said.what(null, d),
        victim = L.victim(d),
        tried = Object.keys(rest.tried ?? {}).some(x => x.startsWith(L.root(wrong.of) + ' '));
      if (what) {
        l.push({ head: 'Between the two of you' }, { text: `${up(what)}.`, small: wrong.sure > 0.8 ? 'You know it.' : 'You think so. You did not see it.' }); // prettier-ignore
        act('Have it out with them', () => {
          const e = L.deals(wrong, p, 'confront'),
            back = e.find(x => x.kind === 'madegood');
          again(back ? `… Yes. It was me. Here, ${coins(back.n)}. I will bring it to your house, and then I do not want to hear of it again.` : b.get(wrong.of).by !== p ? 'Me? I had nothing to do with it. Ask somebody else before you say such things.' : L.temper(p).bold > 0.5 ? 'And if it was me? What will you do about it?' : 'I do not know what you are talking about.'); // prettier-ignore
        });
        act('Say that you let it be', () => {
          L.deals(wrong, p, 'forgive');
          again(b.get(wrong.of).by === p ? 'You … thank you. I did not expect that.' : 'There is nothing to forgive. But have it your way.'); // prettier-ignore
        });
        if (![me, h].includes(victim) && !tried && !PETTY.includes(d.kind) && L.has(home, 'coin') > 10)
          act('Say what it would cost for you to forget it', () => {
            const e = L.deals(wrong, p, 'hush').find(x => x.kind === 'hushed');
            again(e?.n ? `${up(coins(e.n))}. Not one more, and I never want to hear of it again.` : 'You will get nothing from me. Tell whoever you like.'); // prettier-ignore
          });
      }
    }
    // what one did oneself
    const did = b.w.events.findLast(e => e.by === me && ['theft', 'tookback', 'squeezed'].includes(e.kind) && b.day - e.day < 96 && [p, home].includes(e.to) && !rest.settled[p + ' ' + L.root(e.id)] && !b.w.events.some(x => x.kind === 'madegood' && x.why.includes(e.id))); // prettier-ignore
    if (did && !own) {
      const n = Math.max(1, did.what === 'coin' ? did.n : Math.round(0.5 * did.n));
      l.push({ head: 'What they may not know' }, { text: `You took ${did.what === 'coin' ? coins(did.n) : (good(did.what) ?? `some ${did.what}`)} from this house.` }); // prettier-ignore
      if (bag.coin >= n)
        act(`Own up, and give back ${coins(n)}`, () => {
          bag.coin -= n;
          const v = L.ownsUp(did.id, n);
          again(v > 0 ? 'I would never have thought it of you. That you say it yourself counts for something.' : 'So it was you. I will take the money. Now go.'); // prettier-ignore
        });
      else l.push({ text: '', small: `It was worth ${coins(n)}, and you do not have that on you.` });
    }
    // words that were said some time ago
    const words = b.w.events.findLast(x => x.kind === 'quarrel' && [x.by, x.to].includes(me) && [x.by, x.to].includes(p) && b.day > x.day && b.day - (rest.settled['made up ' + x.id] ?? -99) > 8); // prettier-ignore
    if (words) act('Hold out your hand: it has gone on for long enough', () => again(L.reaches(p, words) ? 'Yes. It has. Come here.' : 'Not yet.')); // prettier-ignore
    // somebody one could live with
    if (L.fits(me, p) && f > -0.3) {
      if (once(`court ${me}`, 1))
        act('Sit with them for a while', () => {
          set(`court ${me}`);
          const v = L.calls(p),
            g = L.feel(p, me);
          again(g > 0.4 ? 'You stay until it is dark, and neither of you noticed.' : v > 0.5 ? `${N} laughs at something you did not mean as a joke. It is a good evening.` : v > 0.25 ? 'You talk about the weather, and then about other things.' : 'You talk about the weather. There is a good deal of weather to talk about.'); // prettier-ignore
        });
      if (f > 0.15 && once(`marry ${me} ${p}`, 4))
        act('Ask them to marry you', () => {
          set(`marry ${me} ${p}`);
          again(L.proposes(p) ? `“Yes,” says ${N}. “I was beginning to think I would have to do it.” You are married.` : 'I do like you. But that is a large question, and I cannot say yes to it today.'); // prettier-ignore
          g.village.done = -1;
        });
    }
    // whoever hears complaints, and gives away the posts
    if (p === L.judge()) {
      const bring = mine.filter(k => { const d = L.believed(k); return REPORT.includes(d.kind) && d.by && d.by !== me && d.by !== p && b.is(d.by) && open(k) && !Object.keys(rest.tried ?? {}).some(x => x.startsWith(L.root(k.of) + ' ')); }).sort((x, y) => y.sure - x.sure).slice(0, 3), // prettier-ignore
        posts = L.posts().filter(o => !now(o.held) && o.of === b.place(me) && o.what !== 'leader' && L.age(me) >= 18 && !(rest.asks[o.id] ?? []).includes(me)); // prettier-ignore
      if (bring.length) l.push({ head: `${N} hears complaints` });
      for (const k of bring) {
        const d = L.believed(k),
          what = said.what(null, d);
        if (what)
          act(`Bring it before them: ${what}`, () => {
            L.deals(k, d.by, 'report');
            again(`${k.sure > 0.7 ? 'You are sure of that? Good.' : 'You did not see it yourself, then.'} I will ask round, and hear what ${b.get(d.by).name} says to it. Give me two days.`); // prettier-ignore
          });
      }
      for (const o of posts)
        act(`Say that you want to be ${o.what}`, () => {
          L.asksPost(o.id);
          again('I will think about it. You are not to run after me because of it.');
        });
    }
    return l;
  }
}
