// A farmer's life: one of a family on a farm in the land, who really live there (js/homesteads/life.js). Their garden, their goats, their chest and their dues are those they
// had yesterday; what is left to whoever is played is their share of the strips (js/homesteads/holding.js), and what is to be done with what comes of it. Somebody without
// land can take over what stands empty. Who leaves it leaves it to whoever is at home.
import { lives, earns, spends } from 'base/livelihood.js';
import { depth, within } from 'base/strips.js';
import { YEAR, SEASONS } from 'base/world.js';
import { season } from 'base/season.js';
import { dress } from '../wares.js';
import { D, wind } from '../asking.js';
import { sites, turn, PEN } from '../steading.js';
import { WANTS, DUE } from '../homesteads/life.js';
import { needs, own, stroke, todo, STROKES, SEED, PAY } from '../homesteads/holding.js';
import { Worker, cap, ceil, floor, max, min, n1, round } from './worker.js';

const LOAD = 8, // sacks on one back
  CART = 30, // and on a cart
  MORE = 1, // coin a season for the strips of a house nobody lives in, beside the dues
  DAYS = 10, // that a neighbour comes for
  TO = { plough: 'dig', sow: 'sow', weed: 'weed', reap: 'cut' },
  DID = { plough: 'dug', sow: 'sown', weed: 'weeded', reap: 'cut' },
  MOVE = {
    plough: ['shovel-dig', 'hoe'],
    sow: ['farm-plantseed'],
    weed: ['fixing-kneeling', 'hoe'],
    reap: ['farm-harvest', 'sickle'],
  };
const free = o => !o.estate;

export class Farmer extends Worker {
  static id = 'farmer';
  static title = 'A farmer';
  static about =
    'A family with a roof, a few goats and two strips of ground. Corn that has to be sown, weeded and cut when its time is, dues four times a year, and a winter.';
  // A farm where there is something to lose: people enough, a town that eats what it grows, and something not quite right.
  static score() {
    return trade => max(0, ...sites.filter(free).map(o => Farmer.#worth(trade, o)));
  }
  static #worth(trade, o) {
    const N = trade.s.nodes[o.id],
      T = trade.s.nodes[o.node.to];
    if (N.folk < 6 || N.burnt || T.folk < 12) return 0;
    const near = trade.s.gangs.filter(G => D(G, o) < 1500).length;
    return 1 + min(1, T.hunger * 2) + min(1, 0.4 * near) - (trade.s.war ? 0.6 : 0) + 0.02 * N.folk - (trade.s.sick?.[o.id] ? 1 : 0); // prettier-ignore
  }
  // The farm it would be, and the house on it: { o, h }, or undefined.
  static finds(trade, life) {
    const fits = h => h.built >= 1 && h.folk.length > 2 && h.folk.length < 7;
    return sites
      .filter(free)
      .sort((a, b) => Farmer.#worth(trade, b) - Farmer.#worth(trade, a))
      .map(o => ({ o, h: life.s.at[o.id].homes.find(h => fits(h) && own(o, h.i).length > 1) }))
      .find(q => q.h);
  }
  static begin(g) {
    const { life } = g.farms,
      found = Farmer.finds(g.roads.trade, life),
      at = life.becomes(found.o, found.h);
    dress(g.st, 'cloak', 'wool');
    dress(g.st, 'head', 'straw');
    g.st.sword = 0;
    return Farmer.#made(g, at, 0.5);
  }
  static #made(g, { o, h, p }, knows) {
    const who = 'farm:' + p.id,
      { lives: book } = g.roads.trade,
      has = book.knows(who).farmer ?? 0;
    if (has < knows) book.learns(who, 'farmer', knows - has);
    const day = floor(g.date());
    return {
      kind: 'farmer',
      name: `${p.name} ${h.line}`,
      site: o.id,
      person: p.id,
      day,
      sacks: 0,
      chest: h.coin,
      w: lives({ craft: 'farmer', who, day, tools: ['hoe', 'sickle'] }),
    };
  }
  // Somebody who has been something else, or nothing in particular, takes over ground that nobody has. What they have learned before they know.
  static settles(g, o) {
    const was = g.life.now,
      name = was?.name ?? g.roads.trade.name('life'),
      at = g.farms.life.settlesAt(o, name);
    if (!at) return null;
    const s = Farmer.#made(g, at, 0.15);
    if (was) s.name = name;
    if (was?.kind === 'farmer') {
      s.w.tools = was.s.w.tools;
      g.roads.trade.lives.learns(
        s.w.who,
        'farmer',
        max(0, (g.roads.trade.lives.knows(was.s.w.who).farmer ?? 0) - 0.15),
      );
    } else s.w.tools = { hoe: 0.5, sickle: 0.5 }; // they were still hanging behind the door
    return s;
  }

  constructor(g, s) {
    super(g, s);
    this.o = sites.find(o => o.id === s.site);
    const { life } = g.farms;
    life.onSaid = line => this.tell(line);
    life.onPaid = n => ((this.paid = (this.paid ?? 0) + n), spends(s.w, 'the dues', n));
  }
  end() {
    delete this.g.farms.life.onSaid;
    delete this.g.farms.life.onPaid;
  }
  get farm() {
    return this.g.farms.life;
  }
  get A() {
    return this.farm.s.at[this.s.site];
  }
  // The house, or null when it has gone: then they are somebody who used to have a farm.
  get h() {
    return this.A?.homes.find(h => h.mine?.who === this.s.person) ?? null;
  }
  get market() {
    return this.trade.node[this.o.node.to];
  }
  get plot() {
    const { h } = this;
    return this.o.plots[h?.i ?? this.s.plot ?? 0];
  }
  get home() {
    return this.plot;
  }
  get landless() {
    return !this.h;
  }
  start() {
    const p = this.plot,
      [x, z] = turn(p, 0.2, -p.d / 2 - 2.4);
    return { x, z, yaw: p.yaw, pitch: 0 };
  }
  get family() {
    const { h, s } = this;
    return h ? h.folk.filter(p => p.id !== s.person) : [];
  }
  // Whoever shares the house and the worry: the other of the two who have it, or else the oldest who is grown.
  get mate() {
    const { h } = this,
      l = this.family.filter(p => this.farm.age(p) > 15);
    return l.find(p => h.folk.indexOf(p) < 2) ?? l[0] ?? null;
  }
  teller() {
    return this.mate?.name ?? null;
  }
  get todo() {
    return this.h ? todo(this.o, this.h, this.day) : [];
  }
  #what() {
    const by = {};
    for (const q of this.todo) (by[q.work] ??= []).push(q);
    return Object.entries(by).map(([k, l]) => `${n1(l.length, 'strip')} to ${TO[k]}`);
  }
  // The same as a sentence, or nothing.
  get #needs() {
    const l = this.#what();
    return l.length
      ? `There ${this.todo.length > 1 && !l[0].startsWith('one') ? 'are' : 'is'} ${l.join(' and ')}.`
      : '';
  }
  opening() {
    const { h, o, s, mate, market, N, day } = this,
      kids = this.family.filter(p => this.farm.age(p) < 14),
      beasts = this.g.farms.keeps(o, h),
      u = season(day),
      left = YEAR / 4 - (day % (YEAR / 4)),
      near = this.trade.s.gangs.filter(G => D(G, o) < 1500).sort((a, b) => D(a, o) - D(b, o))[0];
    return [
      `You are ${s.name}. The house is yours, as far as a house is anybody's who owes dues on it.${mate ? ` ${mate.name} lives in it with you${kids.length ? `, and ${kids.length === 1 ? kids[0].name : n1(kids.length, 'child', 'children')}` : ''}.` : ''}`, // prettier-ignore
      `Your ground is ${n1(own(o, h.i).length, 'strip')} out in the fields, among everybody else's.${beasts ? ` In the pen: ${beasts}.` : ''} The others at home see to the garden and the milk. The strips are yours, and nobody will do them for you.`, // prettier-ignore
      `It is ${u.name}. ${cap(this.#what().join(' and ') || 'nothing has to be done out there today')}. What is not done when its time is will be missing at the harvest.`,
      `There are ${round(h.coin)} coin in the chest. In ${n1(left, 'day')} they come for the dues: ${DUE}, and they have never forgotten.`,
      `${market.name} is ${wind(o, market)} of here. ${N.hunger > 0.15 ? 'They are short of bread there, and corn is dear.' : 'Corn sells there, better in spring than after the harvest, like everywhere.'}`, // prettier-ignore
      ...(near ? [`${near.name} have been seen ${wind(o, near)} of the fields. They like a farm that has just sold something.`] : []), // prettier-ignore
    ];
  }

  // ---------------------------------------------------------------- what one does
  get most() {
    return this.h?.has.includes('cart') ? CART : LOAD;
  }
  // The strip one stands on: { s, mine, ...needs } or null.
  #strip(st) {
    const { o, h } = this;
    for (const f of o.fields) {
      const at = within(f, st.x - o.x - f.x, st.z - o.z - f.z);
      if (depth(f, ...at) <= 0) continue;
      const s = own(o, h.i, h.mine.more).find(s => s.f === f && Math.abs(s.u - at[0]) <= s.wide / 2);
      return s ? { s, q: needs(o, h, s, this.day) } : null;
    }
    return null;
  }
  hands(st) {
    const { h, o, g, s } = this,
      l = [];
    if (!h) return this.#store(l);
    if (D(o, st) < 120) {
      const on = this.#strip(st);
      if (on?.q && on.q.n < on.q.want)
        l.push({
          d: 1,
          label: `${cap(TO[on.q.work])} your strip (${on.q.n} of ${on.q.want})`,
          stay: true,
          act: () => this.#stroke(on.s, on.q),
        });
      const p = this.plot,
        [x, z] = turn(p, 0, -p.d / 2 - 0.6),
        d = Math.hypot(x - st.x, z - st.z),
        part = g.date() % 1;
      if (d < 3.4 && h.built >= 1) {
        if (st.bag.wood >= 1)
          l.push({ d: 1.1, label: 'Stack your wood by the door', act: () => this.#wood() });
        if ((g.wants?.hungry ?? 0) > 0.14)
          l.push({ d: 0.9, label: 'Go in and eat', act: () => this.#eats() });
        if (part > 0.5)
          l.push({
            d: 0.7,
            label: 'Go in and sleep',
            act: () => (this.#eats(true), g.sleep(true, this.#morning())),
          });
        if (!this.family.length || !this.mate)
          l.push({
            d: 1.3,
            label: 'See to the house',
            stay: true,
            act: () => g.farms.about(() => this.page()),
          });
      }
      const led = this.#led(),
        [px, pz] = turn(p, PEN.x, PEN.z);
      if (led && Math.hypot(px - st.x, pz - st.z) < 6)
        l.push({ d: 0.8, label: `Put the ${led.kind} in your pen`, act: () => this.#pens(led) });
    }
    return this.#store(l);
  }
  #store(l) {
    const n = this.here;
    if (n && (n.kind === 'town' || this.s.sacks)) l.push({ d: n.kind === 'town' ? 1.2 : 2.3, label: this.s.sacks ? 'Sell your corn' : 'Talk to whoever keeps the store', act: () => this.g.errands.talk(() => this.#counter()) }); // prettier-ignore
    return l;
  }
  #stroke(strip, q) {
    const { g, o, h, s } = this,
      [move, tool] = MOVE[q.work];
    if (q.work === 'sow' && h.mine.grain < SEED / STROKES) return g.hint(`There is no seed left in the loft. ${this.market.name} sells corn.`, 5); // prettier-ignore
    const v = this.good(tool) * (q.work === 'plough' && h.has.includes('plough') ? 1.15 : 1);
    if (!this.works(move, tool)) return;
    const r = stroke(o, h, strip, this.day, min(1.1, v), this.trade.s.sky ?? 1);
    if (!r) return;
    s.cut = (s.cut ?? 0) + r.got;
    if (r.left) return;
    const cut = q.work === 'reap';
    g.hint(cut ? `That strip is cut. ${round(s.cut)} sacks of corn are in the loft from it.` : `That strip is ${DID[q.work]}.${this.todo.length ? '' : ' There is no more to do out here for now.'}`, 6); // prettier-ignore
    if (cut) {
      g.ledger.note('brought in', this.day, o.x, o.z, {
        by: 'you',
        to: o.id,
        n: round(s.cut),
        name: s.name,
        w: 1,
      });
      this.s.best = max(this.s.best ?? 0, s.cut);
      s.cut = 0;
    }
  }
  #wood() {
    const { g, h } = this,
      n = floor(this.bag.wood);
    this.bag.wood -= n;
    h.mine.wood = min(40, h.mine.wood + n);
    g.sound.thud?.(0.3);
    g.hint(`${h.mine.wood >= 9 ? 'That is enough for a winter.' : `There is wood for ${n1(floor(h.mine.wood * 3), 'night')} now. A winter has about twenty-five.`}`, 5); // prettier-ignore
  }
  // At one's own table: what there is.
  #eats(quiet) {
    const { g, h } = this,
      F = this.trade.s.nodes[this.s.site].stock,
      bare = h.thin > 0.7;
    if (F.food >= 1) F.food -= 0.5;
    else if (h.mine.grain >= 0.5) h.mine.grain -= 0.5;
    else
      return quiet
        ? undefined
        : g.hint('There is nothing on the table, and nobody says anything about it.', 5);
    g.wants.eats(bare ? 0.6 : 0.9, true);
    if (!quiet)
      g.hint(
        bare
          ? 'Bread, and water with an onion in it.'
          : 'Bread, and whatever was in the garden this morning.',
        4,
      );
  }
  #morning() {
    return `Morning. ${this.#needs || 'Nothing has to be done in the fields today.'}`;
  }
  #led() {
    return this.g.yard?.s?.away?.find(o => o.yours && o.led === 'you' && WORTHY[o.kind]) ?? null;
  }
  #pens(o) {
    const { g, h } = this;
    h.mine.beasts.push(o.kind);
    g.yard.settled(o.id);
    g.farms.looking = 0;
    g.hint(
      `The ${o.kind} is in the pen. ${o.kind === 'cow' || o.kind === 'goat' || o.kind === 'sheep' ? 'There will be more milk. ' : ''}In winter it has to be fed from the loft.`,
      6,
    );
  }

  // ---- across the counter
  #counter() {
    const { s, h, bag } = this,
      market = this.here ?? this.market,
      N = this.trade.s.nodes[market.id],
      text = [],
      replies = [];
    if (s.sacks) {
      const n = floor(s.sacks),
        [all, sell] = this.offers('food', n, 'corn');
      text.push(
        `${cap(n1(n, 'sack'))} of corn. ${N.hunger > 0.2 ? 'Put them down before somebody sees them.' : 'It is dry, at least.'} ${all ? `I can give you ${all} for it.` : 'But there is no coin in this place to buy it with.'}`,
      );
      if (all)
        replies.push([`Sell all of it for ${all}`, () => {
          N.hunger = max(0, N.hunger - 0.008 * n);
          s.sacks = 0;
          const had = sell();
          return `${had}. It will be bread by tomorrow.`;
        }]); // prettier-ignore
    } else
      text.push(
        h
          ? 'You have brought nothing. Then you want something.'
          : `I heard about the farm. I am sorry, ${s.name.split(' ')[0]}.`,
      );
    if (h && N.stock.food > 9) {
      const [coin, take] = this.buys('food', 3, 'seed and corn');
      if (bag.coin >= coin && s.sacks + 3 <= this.most)
        replies.push([`Buy three sacks, for seed or for bread, ${coin} coin`, () => {
          take();
          s.sacks += 3;
          return 'That is what we have left ourselves. Sow it straight.';
        }]); // prettier-ignore
    }
    replies.push(...this.mending());
    replies.push(['Ask what is new', () => this.g.roads.news(Math.floor(Math.random() * 7))]);
    text.push(`You have ${bag.coin} in coin.`);
    return {
      name: market.kind === 'city' ? `A corn dealer in ${market.name}` : `The store in ${market.name}`,
      text,
      replies,
    };
  }
  // ---- at home, with one of one's own (js/homesteads.js). again(text): say that, and show the page again
  page(p, again = null) {
    const { h, s, bag, farm, o, A } = this,
      { mine } = h,
      l = [],
      say = (text, small) => l.push({ text, ...(small && { small }) }),
      does = (label, f) =>
        l.push({
          act: [
            label,
            () => ((this.said = f()), (again ?? (() => this.g.farms.about(() => this.page())))(this.said)),
          ],
        });
    if (p && farm.age(p) < 12) {
      l.push({
        text:
          this.said ??
          [
            'Can I come out to the strips? I will only look.',
            'The goat has eaten something of yours. I am not saying what.',
            'Are we rich?',
          ][p.id % 3],
      });
      this.said = null;
      return l;
    }
    say(
      this.said ?? this.#greets(),
      `${n1(h.folk.length, 'person', 'people')} in the house, ${round(h.coin)} coin in the chest, ${floor(mine.grain)} sacks in the loft, wood for ${n1(floor(mine.wood * 3), 'night')}.`,
    );
    this.said = null;
    const most = this.most,
      n = min(most - s.sacks, floor(mine.grain));
    if (n > 0) does(`Load ${n1(n, 'sack')} ${most > LOAD ? 'on the cart' : 'on your back'}`, () => {
      mine.grain -= n;
      s.sacks += n;
      return mine.grain < SEED * 2 ? 'And what do we sow, then? I am only asking.' : `They will want it in ${this.market.name}.`;
    }); // prettier-ignore
    if (s.sacks) does(`Put ${n1(floor(s.sacks), 'sack')} back in the loft`, () => {
      mine.grain += s.sacks;
      s.sacks = 0;
      return 'It will keep. The mice think so too.';
    }); // prettier-ignore
    if (h.coin >= 1) {
      const k = min(10, floor(h.coin));
      does(`Take ${k} coin out of the chest`, () => {
        this.#chest(-k);
        return h.coin < DUE
          ? 'Then there is nothing in it for the dues.'
          : 'I have counted it. So that one of us has.';
      });
    }
    if (bag.coin >= 1) {
      const k = min(10, floor(bag.coin));
      does(`Put ${k} coin in the chest`, () => {
        this.#chest(k);
        return 'I like the sound that makes.';
      });
    }
    if (h.thin > 0.3 && bag.food >= 1) does('Put some of your food on the table', () => {
      bag.food--;
      h.thin = max(0, h.thin - 0.4);
      return 'Call the others.';
    }); // prettier-ignore
    l.push({ head: 'The ground' });
    say(this.#needs || 'Nothing out there needs us just now.', this.#how());
    if (mine.help)
      say(`${mine.help.name} comes every day for another ${n1(max(1, mine.help.till - this.day), 'day')}.`);
    else if (A.homes.length > 1 && h.coin >= PAY * 2)
      does(`Ask next door for help, ${DAYS} days at ${PAY} coin a day`, () => {
        const who = farm.helps(o, h, DAYS, PAY);
        return who
          ? `${who} is coming, and will begin with whatever cannot wait.`
          : 'They have their hands full themselves, this week.';
      });
    const bare = this.#spare();
    if (bare && (mine.more?.length ?? 0) < 2)
      does(`Take on the strips nobody works, ${MORE} coin more each season`, () => {
        (mine.more ??= []).push(bare.i);
        return 'More ground, and the same two backs. But yes.';
      });
    l.push({ head: 'The house' });
    for (const w of WANTS) {
      if (h.has.includes(w.id))
        say(
          `${cap(w.name.replace(/^an? |^new /, 'the '))} will do for another ${n1(max(1, round(((h.worn?.[w.id] ?? this.day + YEAR) - this.day) / (YEAR / 4))), 'season')}.`,
        );
      else if (h.coin >= w.cost)
        does(`Buy ${w.name} out of the chest, ${w.cost} coin`, () =>
          farm.buys(o, h, w)
            ? 'It will be here tomorrow. I have waited long enough for it.'
            : 'There is none to be had, for any coin. Nobody has what it is made of.',
        );
      else say(`We have no ${w.name.replace(/^an? |^new /, '')}. That would be ${w.cost} coin.`);
    }
    if (h.owes > 0.5)
      say(`We still owe ${ceil(h.owes)} of the dues. If it goes on they will take something for it.`);
    l.push({ head: 'Leaving' });
    say(this.#heirs());
    if (this.sure) does('Yes. Go, and do not come back to it', () => this.#goes());
    else does('Give the farm up', () => ((this.sure = true), 'Say that again, and I will believe you.'));
    return l;
  }
  #goes() {
    const l = this.gives();
    this.g.shell.play();
    for (const t of l) this.g.hint(t, 9);
    return l[0];
  }
  #chest(n) {
    const { h, s, bag } = this;
    h.coin += n;
    s.chest = h.coin;
    bag.coin -= n;
  }
  // Ground of a house where nobody lives, which grows nothing but docks.
  #spare() {
    const { o, A, h } = this;
    return o.plots.find(p => !p.hall && !A.homes.some(q => q.i === p.i) && !h.mine.more?.includes(p.i) && own(o, p.i).length); // prettier-ignore
  }
  #how() {
    const { h } = this,
      all = own(this.o, h.i, h.mine.more),
      r = all.map(q => h.mine.strips[`${q.k}/${q.n}`]).filter(r => r && r.sown > 0);
    if (!r.length) return `We have ${n1(all.length, 'strip')}.`;
    const v = r.reduce((n, q) => n + q.sown * (0.6 + 0.4 * q.care), 0) / r.length;
    return `We have ${n1(all.length, 'strip')}. ${v > 0.85 ? 'The corn stands well.' : v > 0.6 ? 'The corn stands, with something else in between.' : 'It is thin. One can see the ground through it.'}`;
  }
  #heirs() {
    const l = this.family.filter(p => this.farm.age(p) > 15);
    return l.length
      ? `If you went, ${l.length > 1 ? 'one of us would have it' : `${l[0].name} would have it`}. It would go on. It went on before you.`
      : 'There is nobody here who could go on with it. It would stand empty, until somebody comes by who wants it.';
  }
  #greets() {
    const { h, day } = this,
      { mine } = h,
      u = season(day).u,
      q = this.todo[0];
    if (mine.cold > 1)
      return 'We burnt the stool last night. I thought you should know before you look for it.';
    if (h.thin > 0.7)
      return 'The children do not ask what there is any more. They look at the pot, and then they go out.';
    if (q?.work === 'reap' && q.days > 5)
      return 'The corn has been ripe for days. I can hear it falling from here.';
    if (q?.work === 'reap') return 'It is ripe. If it rains now, I will go out and talk to it myself.';
    if (q?.work === 'sow') return 'The ground is open. Everybody else is sowing.';
    if (u > 0.6 && mine.wood < 5)
      return 'There is not enough wood by the door for a winter. I have counted it, and then I counted it again.';
    if (h.owes > 0.5) return 'I thought it was them again, for the dues.';
    return [
      'You have mud up to here. So it was a good day.',
      'Sit down for a moment. It will all still be out there.',
      'The neighbours are saying it will be a wet month. They always say that.',
    ][day % 3];
  }
  // ---- what goes on without one
  // What comes at any hour, and is said at once: soldiers who have been at the farm, or that there is none any more.
  update(dt, how) {
    super.update(dt, how);
    const { s, h } = this,
      N = this.trade.s.nodes[s.site];
    if (!h) {
      if (!s.lost) this.#lost(floor(this.g.date()));
      return;
    }
    if (!(N.foraged > (s.foraged ?? s.day))) return;
    s.foraged = N.foraged;
    const n = floor(max(0, h.mine.grain - 4) / 2);
    h.mine.grain -= n;
    this.tell(
      `Soldiers were at the farm. ${n ? `They took ${n1(n, 'sack')} of ours with the rest.` : 'They took what there was of the others, and looked at ours.'}${N.warned === N.foraged ? ' One of them had a torch with him. Next time, he said.' : ''}`,
    );
  }
  daily(day) {
    const { s, h, o } = this;
    if (!h) {
      if (!s.lost) this.#lost(day);
      return;
    }
    s.plot = h.i;
    // What the others have brought into the chest since yesterday, and what the house has cost.
    const d = h.coin - s.chest + (this.paid ?? 0);
    if (d > 0) earns(s.w, 'the garden and the milk', d);
    else spends(s.w, 'the house', -d);
    this.paid = 0;
    // for the strips of others one pays as they did
    if (h.mine.more?.length && day % (YEAR / 4) === 0) {
      h.mine.more = h.mine.more.filter(i => !this.A.homes.some(q => q.i === i)); // somebody has come who lives there
      const k = min(h.coin, MORE * h.mine.more.length);
      h.coin -= k;
      this.trade.purses.put(this.trade.set.sides[this.side].seat, k);
      spends(s.w, 'the other strips', k);
    }
    s.chest = h.coin;
    // A child who goes out with them learns it by looking, and then by doing.
    if ((s.did ?? -9) >= day - 2)
      for (const p of this.family)
        if (this.farm.age(p) >= 11) this.trade.lives.learns('farm:' + p.id, 'farmer', 0.005);
    if (h.born?.day === day) this.tell(`${h.born.name} is born.`);
    if (o.node.to && day % (YEAR / 4) === YEAR / 4 - 4)
      this.tell(`In four days it is ${SEASONS[(season(day).k + 1) % 4]}, and they come for the dues.`);
  }
  #lost(day) {
    const { s, g, A } = this,
      e = g.ledger.deeds({ to: s.site, since: day - 4 }, 12).find(e => /burn|raid|empty|sack/.test(e.kind));
    s.lost = { day, why: e?.kind ?? 'gone' };
    s.w.owes = 0;
    if (/burnt/.test(s.lost.why)) return g.hint(`Soldiers have burnt the farm. Whoever got out is on the way to ${this.market.name}. The ground is still there, for whoever builds on it.`, 12); // prettier-ignore
    g.hint(A.homes.length ? 'Your house stands empty. Whoever was in it has gone.' : `The farm is given up. ${e && /burn/.test(e.kind) ? 'They burnt it. ' : ''}Whoever lived there has taken to the road.`, 9); // prettier-ignore
  }
  over() {
    const { h, o, farm } = this;
    if (!h) return ['You are nobody in particular again.'];
    const t = h.line,
      bag = this.bag,
      next = farm.leaves(o, h);
    if (this.s.sacks) bag.food += floor(this.s.sacks);
    this.g.ledger.note('left the farm', this.day, o.x, o.z, { by: 'you', to: o.id, name: this.s.name, ...(next && { heir: next.name }), w: 2 }); // prettier-ignore
    return [next ? `${next.name} ${t} has the farm now. You take your coat, and the road is where it always was.` : 'You pull the door shut behind you. Somebody may come by who wants it.']; // prettier-ignore
  }

  // ---------------------------------------------------------------- what others see and say of it
  says(p, n) {
    const { h } = this,
      at = p.at;
    if (!h || at?.o !== this.o || n % 2) return null;
    if (at.h === h) return this.#greets();
    const late =
      this.todo.find(q => q.work === 'reap' && q.days > 4) ??
      this.todo.find(q => q.work === 'sow' && q.days > 3);
    return late
      ? `Your strip ${late.work === 'reap' ? 'is ripe, neighbour. It will not cut itself' : 'is still bare. You know that, I suppose'}.`
      : null;
  }
  loads() {
    return this.s.sacks >= 1 ? [`${n1(floor(this.s.sacks), 'sack')} of corn`] : [];
  }
  notes() {
    const { s, h, o } = this;
    if (!h)
      return [
        `You are ${s.name}. You had a farm near ${this.market.name} once.${/burnt/.test(s.lost?.why) ? ' Soldiers burnt it. Your people are in the town.' : ''} There is ground elsewhere that nobody has.`,
        ...this.ledger(),
      ];
    return [
      `You are ${s.name}, and you farm ${n1(own(o, h.i, h.mine.more).length, 'strip')} near ${this.market.name}.`,
      this.#needs || 'Nothing has to be done in the fields today.',
      `At home there are ${floor(h.mine.grain)} sacks of corn, ${round(h.coin)} coin in the chest, and wood for ${n1(floor(h.mine.wood * 3), 'night')}.`,
      ...this.ledger(),
      ...(h.owes > 0.5 ? [`The house owes ${ceil(h.owes)} coin in dues.`] : []),
    ];
  }
  marks() {
    const { h, o } = this;
    if (!h) return [];
    const p = this.plot;
    return [
      {
        x: p.x,
        z: p.z,
        name: 'Home',
        mark: 'home',
        note: this.mate ? `${this.mate.name} is there` : '',
        m: 60,
        dot: 60,
      },
      ...own(o, h.i, h.mine.more).slice(0, 1).map(q => ({ x: o.x + q.f.x, z: o.z + q.f.z, name: 'Your strips', mark: 'farm', m: 40, dot: 60 })), // prettier-ignore
    ];
  }
}
const WORTHY = { cow: 1, ox: 1, goat: 1, sheep: 1, pig: 1, donkey: 1 };
