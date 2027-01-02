// A guard's life. A city has a hundred and four of them among its thousand people (js/thousand.js), paid out of the ruler's chest when there is something in it (base/court.js):
// whoever plays this is one of those, has a bed in the armoury and eats from the common pot, and every morning is told where to stand. What comes by there is what really
// comes: carts that are on the road to this city, people who look for a place to live, somebody out of a band with a price on its head, a neighbour with a stolen loaf. Nothing
// is made up for the watch. Whoever does not turn up is missed, unless one of the others says they had seen them; and whoever turns up often enough may send others one day.
//   s.i      which of the thousand this is        s.trust  what the commander thinks, 0 to 1        s.back   what has been earned and not been handed out
//   s.duty   { day, what, from, till, n, done, at: [[x, z, what it is called]], party, to }         s.pals   [{ id, name, like }]    s.boy  whom one teaches
import { lives } from 'base/livelihood.js';
import { hash } from 'base/random.js';
import { ARMS } from 'base/arms.js';
import { cities } from '../cities.js';
import { D, wind } from '../asking.js';
import { WEAR } from 'base/crowd.js';
import { dress, owns, strip } from '../wares.js';
import { Worker, cap, floor, max, min, n1, round } from './worker.js';

const WAGE = 0.6, // coin a day, as everybody else there has it (js/thousand.js)
  MORE = 1.0, // for whoever sends the others
  PAYDAY = 6,
  STINT = 0.05, // of a day: how long one stands before anybody asks
  WATCH = 4, // stints
  DUTY = { day: [0.04, 0.6], night: [0.64, 0.95] },
  FIRST = 32, // those with a post of their own among the thousand
  LAST = 63,
  GUARDS = 104,
  SIDES = ['throne', 'free'],
  SEEN = 1400, // metres: what is on its way and as near as this comes by while one stands there
  clamp = v => max(0, min(1, v)),
  one = (l, n) => l[((n % l.length) + l.length) % l.length];

export class Guard extends Worker {
  static id = 'guard';
  static title = 'A guard of the city';
  static about =
    'A spear that is not yours, a bed in the armoury, and every morning somebody who tells you where to stand. They pay when they can.';
  static score(set) {
    return trade => {
      const v = SIDES.map(id => Guard.#stir(trade, id));
      return max(...v);
    };
  }
  // How much there is for a guard to see to.
  static #stir(trade, id) {
    const S = trade.s.sides[id],
      city = trade.node[trade.set.sides[id].seat];
    if (!S || S.men < 20 || !S.commander) return -1;
    const gangs = trade.s.gangs.filter(G => D(G, city) < 3500).length;
    return (
      1 +
      min(1.2, 0.4 * gangs) +
      1.2 * (S.uproar ?? 0) +
      (trade.s.war ? 0.5 : 0) +
      min(0.6, 0.1 * (trade.courts[id]?.c.unpaid ?? 0))
    );
  }
  static begin(g, side) {
    const { trade } = g.roads;
    side ??= [...SIDES].sort((a, b) => Guard.#stir(trade, b) - Guard.#stir(trade, a))[0];
    return Guard.enlists(g, side);
  }
  // One of the places under arms, and who has it is you: they go by your name from then on. Null when there is none.
  static enlists(g, side, name) {
    const { trade } = g.roads,
      seat = trade.set.sides[side].seat,
      T = g.cities.find(c => c.name === seat)?.thousand;
    if (!T) return null;
    let i = -1;
    for (let k = FIRST; k <= LAST && i < 0; k++) if (!(k in T.s.dead) && (!name || T.age(k) < 30)) i = k;
    if (i < 0) return null;
    const day = floor(g.date()),
      who = 'guard:you';
    trade.lives.learns(who, 'guard', max(0, (name ? 0.1 : 0.34) - (trade.lives.knows(who).guard ?? 0)));
    dress(g.st, 'cloak', 'wool');
    const spear = ARMS.findIndex(a => a.short === 'Spear');
    if (!g.st.arms.includes(spear)) g.st.arms.push(spear);
    g.st.sword = spear;
    const s = {
      kind: 'guard',
      name: name ?? T.nameOf(i),
      city: seat,
      i,
      day,
      trust: name ? 0.35 : 0.5,
      back: 0,
      rank: 0,
      missed: 0,
      stood: 0,
      pals: [],
      w: lives({ craft: 'guard', who, day, tools: ['spear'] }),
    };
    // a helmet comes with it, and goes again
    if (!owns(g.st, WEAR.helmet)) ((g.st.wear |= WEAR.helmet), (s.helmet = true));
    return s;
  }
  // Somebody asks at the armoury whether they need anybody.
  static joins(g, st) {
    const c = g.cities.find(c => D(c.at, st) < 300);
    if (!c?.site || g.date() % 1 > DUTY.day[1]) return [];
    const at = spot(c.site, 'armoury', c.at),
      S = c.trade?.s.sides[c.side];
    if (D(at, st) > 4 || !S?.commander || c.trade.yours(c.side)) return [];
    const wanted = c.trade.prices('you').some(p => p.side === c.side);
    return [{ d: 2.2, label: 'Ask whether they need somebody', act: () => g.errands.talk(() => ({
      name: S.commander.name,
      text: [
        wanted ? '“I know that face. There is a drawing of it on the board outside. It does not do you justice, but it will do.”' : S.men < 60 ? '“Can you stand? Can you see? Then you are better than the last one.”' : '“There is a bed free. There is usually a reason why there is a bed free.”',
        `It is ${WAGE} coin a day, paid every ${PAYDAY} days, when there is any. You eat here and sleep here.`,
      ],
      replies: wanted ? [] : [['Take the spear', () => {
        const s = Guard.enlists(g, c.side, g.life.now?.name ?? c.trade.name('life'));
        if (!g.life.takes(s)) return '“No. They are all taken, I have counted again.”';
        g.life.now.plan(floor(g.date()) + 1);
        return '“The one with the dent is yours. Tomorrow somebody will tell you where to stand. Stand there.”';
      }]],
    })) }]; // prettier-ignore
  }
  constructor(g, s) {
    super(g, s);
    this.market = this.trade.node[s.city];
    this.site = cities[s.city];
    this.home = spot(this.site, 'armoury', this.market);
  }
  get city() {
    return this.g.cities.find(c => c.name === this.s.city);
  }
  get people() {
    return this.city.thousand;
  }
  get S() {
    return this.trade.s.sides[this.side];
  }
  get court() {
    return this.trade.courts[this.side];
  }
  get boss() {
    return this.S.commander?.name ?? 'Whoever has the keys';
  }
  get wage() {
    return this.s.rank ? MORE : WAGE;
  }
  serves(city) {
    return city === this.s.city;
  }
  // The one of the thousand whom nobody needs to draw, because they are the one who looks.
  away(city, i) {
    return city === this.s.city && i === this.s.i;
  }
  start() {
    const { home } = this;
    this.pals();
    if (!this.s.duty) this.plan(this.day, 'gate');
    return {
      x: home.x + 2.5 * Math.sin(home.yaw),
      z: home.z + 2.5 * Math.cos(home.yaw),
      yaw: home.yaw + 0.7,
      pitch: 0,
    };
  }
  #trust(n) {
    this.s.trust = round(1e3 * clamp(this.s.trust + n)) / 1e3;
  }
  // ---- the two who sleep in the next beds
  pals() {
    const { s, people, day } = this,
      T = people;
    s.pals = s.pals.filter(p => {
      const ok = T.at(p.id) >= 0;
      if (!ok)
        this.tell(
          `${p.name} is not in the next bed any more, and somebody has already taken the good blanket.`,
        );
      return ok;
    });
    for (let k = 1; s.pals.length < 2 && k < 60; k++) {
      const i = FIRST + ((s.i - FIRST + k * 7 + day) % (GUARDS - FIRST));
      if (i === s.i || i in T.s.dead || s.pals.some(p => p.id === T.mind(i))) continue;
      s.pals.push({ id: T.mind(i), name: T.nameOf(i), like: 0.45 });
    }
    return s.pals;
  }
  // ---- where one is to stand
  plan(day, what) {
    const { s, S, trade, site, market } = this,
      r = n => hash(s.i, day, n, 3301),
      hurt = (this.g.st.hp ?? 1) < 0.55,
      at = { x: market.x, z: market.z },
      W = k => spot(site, k, at);
    if (!what) {
      if (hurt) what = 'rest';
      else if (day % PAYDAY === s.i % PAYDAY) what = 'rest';
      else if (r(1) < 0.16 + 0.2 * (S.fear ?? 0) && s.trust > 0.3 && S.men > 30) what = 'road';
      else if (r(2) < 0.3 + (S.uproar ?? 0)) what = 'rounds';
      else what = r(3) < 0.7 ? 'gate' : 'post';
    }
    const night = (what === 'rounds' && r(4) < 0.5) || (what === 'post' && r(4) < 0.3),
      [from, till] = DUTY[night ? 'night' : 'day'],
      o = { day, what, from, till, n: 0, of: WATCH };
    if (what === 'gate') {
      const k = floor(r(5) * site.gates.length),
        q = site.gates[k],
        [x, z] = q.at(5, 2.2);
      o.at = [[at.x + x, at.z + z, `the gate to the ${wind({ x: 0, z: 0 }, { x: q.x, z: q.z })}`]];
    } else if (what === 'post') {
      const k = r(5) < 0.5 ? 'seat' : 'granary',
        q = W(k);
      o.at = [[q.x, q.z, k === 'seat' ? 'the door of the seat' : 'the door of the granary']];
    } else if (what === 'rounds')
      o.at = [['church', 'the church'], ['granary', 'the granary'], ['seat', 'the seat'], ['armoury', 'the armoury']].map(([k, name]) => ((k = W(k)), [k.x, k.z, name])); // prettier-ignore
    else if (what === 'road') {
      const to = trade.set.nodes.filter(n => n.kind === 'town' && trade.s.nodes[n.id].side === this.side && D(n, market) < 4500 && trade.route(market.id, n.id)).sort((a, b) => D(a, market) - D(b, market))[floor(3 * r(6))]; // prettier-ignore
      if (!to) return this.plan(day, 'gate');
      o.to = to.id;
      o.at = [[this.home.x, this.home.z, 'the armoury']];
    } else o.of = 0;
    s.duty = o;
    return o;
  }
  get party() {
    const { duty } = this.s;
    return duty?.party ? this.trade.party(duty.party) : null;
  }
  // What one is told, in the words of whoever tells it.
  order(o = this.s.duty) {
    const when = o.from === DUTY.night[0] ? 'from when the lamps are lit' : 'before the evening',
      to = this.trade.node[o.to]?.name;
    return {
      gate: () => `You stand at ${o.at[0][2]} today, ${when}.`,
      post: () => `You stand at ${o.at[0][2]}, ${when}.`,
      rounds: () => `You go round, ${when}: ${o.at.map(q => q[2]).join(', ')}.`,
      road: () => o.done ? `You are on the road with the others, to ${to}.` : `Four go out to ${to} today, and you are one of them. They leave from the armoury.`, // prettier-ignore
      rest: () =>
        (this.g.st.hp ?? 1) < 0.55
          ? 'Nobody wants to see you at a gate like that. Lie down.'
          : 'Today you have nothing to do. Somebody else is standing there.',
    }[o.what]();
  }
  opening() {
    const { s, market, S, court, day } = this,
      [a, b] = this.pals(),
      near = this.trade.s.gangs
        .filter(G => D(G, market) < 3500)
        .sort((p, q) => D(p, market) - D(q, market))[0],
      unpaid = court?.c.unpaid ?? 0;
    if (!s.duty) this.plan(day, 'gate');
    return [
      `You are ${s.name}. The spear belongs to ${market.name}, and so does the bed.`,
      `${this.boss} commands here. ${unpaid > 2 ? `Nobody has been paid for ${n1(unpaid, 'day')}, and it is being talked about at night.` : `It is ${WAGE} coin a day, and it is handed out every ${PAYDAY} days.`}`,
      `${a?.name ?? 'Nobody'} sleeps on your left${b ? ` and ${b.name} on your right` : ''}. They would say they had seen you, once or twice.`,
      ...(near
        ? [
            `${near.name} have been seen ${wind(market, near)} of here. Some of them come into the city to buy bread, like anybody.`,
          ]
        : []),
      ...((S.uproar ?? 0) > 0.25
        ? ['There is shouting in the streets these days. It stops when you come round the corner.']
        : []),
      `${this.order()} Whoever is not there is missed.`,
    ];
  }

  // ---------------------------------------------------------------- the watch
  get on() {
    const { duty } = this.s,
      h = this.g.date() % 1;
    return (
      !!duty && duty.day === this.day && duty.what !== 'rest' && !duty.done && h >= duty.from && h < duty.till
    );
  }
  hands(st) {
    const { s, home } = this,
      l = [],
      { duty } = s;
    if (this.on && duty.what !== 'road') {
      const [x, z, name] = duty.at[duty.n % duty.at.length],
        d = D({ x, z }, st);
      if (d < 7) l.push({ d: min(1, d * 0.2), label: duty.what === 'rounds' ? `Look round ${name}` : 'Keep watch', stay: true, act: () => this.stands() }); // prettier-ignore
    }
    if (D(home, st) < 5) {
      if (this.on && duty.what === 'road')
        l.push({ d: 0.6, label: 'Go out with the others', act: () => this.#sets() });
      l.push({ d: 1, label: 'Go into the armoury', act: () => this.g.errands.talk(() => this.#inside()) });
      if (this.g.date() % 1 > 0.6 && !this.on)
        l.push({ d: 0.8, label: 'Lie down in the guardroom', act: () => this.#lies() });
    }
    return l;
  }
  stands() {
    const { s, g } = this,
      { duty } = s;
    if (!this.works(null, 'spear', { time: STINT })) return;
    duty.n++;
    s.stood++;
    if (s.boy) this.trade.lives.learns(s.boy.id, 'guard', 0.012);
    const e = this.#comes();
    if (duty.n >= duty.of) this.#relieved();
    if (e) g.errands.talk(e);
    else if (!duty.done) g.hint(this.#still(), 6);
  }
  #relieved() {
    const { s, g } = this;
    s.duty.done = true;
    s.missed = 0;
    this.#trust(0.02 + 0.02 * (1 - s.trust));
    for (const p of s.pals) p.like = clamp(p.like + 0.01);
    g.hint(one(['Somebody comes to take your place, and yawns. That was it for today.', 'You are relieved. Your feet are somewhere below you.', `“Anything?” “No.” “Good,” and the watch is over.`], this.day), 7); // prettier-ignore
  }
  // Nobody came. What one sees then is how the city is.
  #still() {
    const { S, court, N, s, trade } = this,
      [p] = s.pals,
      l = [];
    if ((court?.c.unpaid ?? 0) > 2)
      l.push(`“${court.c.unpaid} days,” says somebody further along the wall. Nobody asks what.`);
    if (N.hunger > 0.2) l.push('There is a queue before the baker, and it is very quiet.');
    if ((S.uproar ?? 0) > 0.25)
      l.push('Somebody has written something on the wall, and somebody else has wiped half of it away.');
    if (trade.s.war) l.push('Everybody who comes in is asked about the war, and nobody has seen it.');
    if (this.s.duty.from === DUTY.night[0])
      l.push(
        'A cat goes over the street as if it had an appointment.',
        'A light, two floors up. It goes out.',
      );
    else
      l.push('A child looks at your spear, then at you, and is not impressed.', 'Nobody, and then nobody.');
    if (p) l.push(`${p.name} tells you about a dream with a horse in it. It is a long one.`);
    return one(l, s.stood);
  }
  // Who comes by, if anybody: a page for it, or null.
  #comes() {
    const { s, trade, market } = this,
      { duty } = s,
      seen = (s.seen ??= {}),
      r = trade.r('livelihoods');
    for (const k in seen) if (seen[k] < this.day - 12) delete seen[k];
    if (duty.what === 'rounds') return r < 0.5 ? this.#thief() : r < 0.62 ? this.#shop() : null;
    if (duty.what === 'post') return r < 0.3 ? this.#asks() : null;
    // at the gate
    const G =
      r < 0.3 &&
      this.g.bounties
        ?.wanted(this.city)
        .find(o => D(o.G, market) < 3800 && !seen[o.G.id] && o.G.men.length > 2);
    if (G) return ((seen[G.G.id] = this.day), this.#known(G));
    const p = trade.s.parties.find(
      p => p.kind === 'cart' && p.to === market.id && !p.fight && !seen[p.id] && D(p, market) < SEEN,
    );
    if (p && r < 0.7) return ((seen[p.id] = this.day), this.#cart(p));
    const m = trade.residents.road?.find(m => !m.home && !seen[m.id] && m.no !== market.id && m.from !== market.id && trade.day - m.day > 1 && (!m.to || m.to === market.id)); // prettier-ignore
    if (m && r < 0.75) return ((seen[m.id] = this.day), this.#stranger(m));
    return r > 0.85 ? this.#asks() : null;
  }
  #cart(p) {
    const { trade, s, market } = this,
      from = trade.node[p.from],
      what = Object.entries(p.load ?? {}).sort((a, b) => b[1] - a[1])[0],
      names = { food: 'grain', wood: 'wood', iron: 'iron', wares: 'cloth and pots' },
      hides = hash(p.id.length, floor(what?.[1] ?? 0), this.day, 3302) < 0.3 && (p.load?.iron ?? 0) >= 0.5,
      name = trade.alive(p)[0]?.n ?? 'The driver',
      on = (this.s.carts ??= {});
    return () => ({
      name: `${name}, with a cart`,
      text: [`From ${from?.name ?? 'somewhere'}, with ${what?.[1] > 0.2 ? names[what[0]] : 'hardly anything'}. ${name} has said all this at many gates, and says it to your spear.`],
      replies: on[p.id] ? [] : [
        ['Let them in', () => ((on[p.id] = 1), this.learned(1), 'The wheels go over the sill, one after the other.')],
        ['Look under the cloth', () => {
          on[p.id] = 1;
          this.learned(3);
          this.#trust(0.006);
          this.g.st.T += 0.01;
          if (!hides) return 'It is what they said it was. It usually is. They tie the cloth down again without a word.';
          // iron that nobody was told about belongs to the city then
          const n = min(p.load.iron, 1);
          p.load.iron -= n;
          this.N.stock.iron = (this.N.stock.iron ?? 0) + n;
          this.#trust(0.05);
          return `Under the sacks there is iron that ${name} had not mentioned. “I was going to,” says ${name}. It stays here.`;
        }],
        ['Say that it can take a while', () => {
          on[p.id] = 1;
          const n = trade.purses.coins(p.from, 1);
          if (!n) return '“Then it takes a while,” they say, and sit down on the shaft. They have nothing to give you.';
          this.earn('at the gate', n);
          const sees = s.pals.find(q => q.like < 0.35);
          if (sees || trade.r('livelihoods') < 0.15) {
            this.#trust(-0.09);
            return `A coin, held so that only you see it. ${sees ? `${sees.name} sees it as well.` : 'Somebody up on the wall sees it as well.'}`;
          }
          return 'A coin, held so that only you see it. It does not take a while.';
        }],
      ],
    }); // prettier-ignore
  }
  // People with everything they own on their backs. Whether they get in is up to whoever stands there, and where they go on to when they don't is up to the road.
  #stranger(m) {
    const { trade, market, N } = this,
      [q] = m.folk,
      n = m.folk.length,
      from = trade.node[m.from]?.name ?? 'out there',
      why = { work: 'There is no work there any more.', hunger: 'There was nothing left to eat.', burnt: 'It burned.', fear: 'They come at night there.' }[m.why] ?? 'I would rather not say it out here.'; // prettier-ignore
    let done = false;
    return () => ({
      name: q.name,
      text: [`${n > 1 ? `${q.name}, and ${n1(n - 1, 'other')} behind ${q.name}` : q.name}, from ${from}. “${why}”`, ...(m.coin < 2 ? ['They have nothing with them that anybody would steal.'] : [])],
      replies: done ? [] : [
        ['Let them in', () => {
          done = true;
          m.to ??= market.id;
          this.learned(1);
          if (N.hunger > 0.3) this.#trust(-0.01);
          trade.lives.happened({ who: [q.mind], to: 'you', living: 1, did: 'let in', good: 0.3, relief: 0.3, place: market.name });
          return `They go in, and stop after ten steps to look up. ${N.hunger > 0.3 ? 'There is not enough bread in there for those who have a door.' : 'Everybody does.'}`;
        }],
        ['Send them on', () => {
          done = true;
          m.no = market.id;
          this.learned(1);
          if (N.hunger > 0.3) this.#trust(0.01);
          trade.lives.happened({ who: [q.mind], to: 'you', living: 1, did: 'turned away', wrong: 0.3, place: market.name });
          return `${q.name} nods, as if you had only said what time it was, and picks the bundle up again.`;
        }],
        ...(this.bag.food >= 1 ? [['Give them something to eat, and send them on', () => {
          done = true;
          m.no = market.id;
          this.bag.food -= 1;
          trade.lives.happened({ who: [q.mind], to: 'you', living: 1, did: 'shared', good: 0.3, relief: 0.3, place: market.name });
          return 'It is gone before they have said thank you.';
        }]] : []),
      ],
    }); // prettier-ignore
  }
  // One of a band that has a price on its head, come to buy bread. The price is the city's, and the band has one less.
  #known({ G, coin }) {
    const { trade, g, s } = this,
      m = trade.alive(G).find(m => m.n !== G.boss) ?? null;
    if (!m) return null;
    const part = max(2, round(coin / 5));
    let done = false;
    return () => ({
      name: m.n,
      text: [`Somebody with a hood wants in, to buy bread. You have seen that face, in the dust behind a cart that had been stopped: ${m.n}, of ${G.name}.`, `There is a price on them here. For one who is not ${G.boss} it would be about ${part} coin.`],
      replies: done ? [] : [
        ['Call the others', () => {
          done = true;
          trade.loses(G, m, this.side);
          const had = trade.purses.coins(this.market.id, part);
          if (had) this.earn('a prisoner', had);
          this.learned(5);
          this.#trust(0.1);
          for (const p of s.pals) p.like = clamp(p.like + 0.04);
          if (g.bounties) g.bounties.s.grudge[G.id] = 'took';
          g.ledger.note('taken at the gate', this.day, this.market.x, this.market.z, { by: 'you', to: G.id, name: m.n, node: this.market.id, w: 1 });
          return `Four spears come down, and ${m.n} holds out both hands and looks at you, for quite long. ${had ? `You have ${had} coin of it.` : 'The coin for it will come when there is coin.'}`;
        }],
        ['Let them buy their bread', () => {
          done = true;
          const n = min(2, floor(G.coin ?? 0));
          if (n) ((G.coin -= n), this.earn('at the gate', n));
          if (g.bounties) g.bounties.s.owes[G.id] = g.date();
          if (trade.r('livelihoods') < 0.3) {
            this.#trust(-0.2);
            this.tell(`Somebody has told ${this.boss} who it was that you let through the gate. Nothing was said, which is worse.`);
          }
          return `${n ? `${n} coin find their way into your hand. ` : ''}An hour later ${m.n} comes out again with four loaves, and does not look at you, in a friendly way.`;
        }],
      ],
    }); // prettier-ignore
  }
  // Somebody with very little, and a loaf that is not theirs.
  #thief() {
    const { trade, people, market } = this;
    let id = null,
      o = null;
    for (let k = 0; k < 14; k++) {
      const q = people.any(trade.r('livelihoods'), false),
        v = q && q !== people.mind(this.s.i) ? people.of(q) : null;
      if (v && !v.post && v.bread + 0.5 * v.coin < 2.2 && (!o || v.bread + v.coin < o.bread + o.coin))
        ((id = q), (o = v));
    }
    if (!o) return null;
    let done = false;
    const felt = (did, v) =>
      trade.lives.happened({ who: [id], to: 'you', living: 1, did, place: market.name, ...v });
    return () => ({
      name: o.name,
      text: [`${o.name} comes round a corner quickly, sees you, and then walks slowly. There is a loaf under that shirt. At home there is ${o.bread < 1 ? 'nothing' : 'not much'}, if you know the house, and you do.`],
      replies: done ? [] : [
        ['Take them along', () => {
          done = true;
          const fine = min(2, o.coin);
          people.pay(id, -fine);
          this.court.c.chest += fine;
          felt('fined', { wrong: 0.4, loss: 0.3 });
          this.learned(3);
          this.#trust(0.03);
          return fine >= 1 ? `It is ${n1(round(fine), 'coin', 'coin')}, which was all there was. The baker gets the loaf back, with a bite in it.` : 'There is nothing to take. They sit in the cellar until the evening, and it is warmer there.';
        }],
        ['You have not seen a loaf', () => {
          done = true;
          people.feed(id, 1);
          felt('let go', { good: 0.5, relief: 0.4 });
          if (trade.r('livelihoods') < 0.2) this.#trust(-0.04);
          return `“Cold tonight,” you say. “Yes,” says ${o.name}, with both arms round it.`;
        }],
        ...(this.bag.coin >= 1 ? [['Pay the baker for it', () => {
          done = true;
          trade.purses.put(market.id, this.spend('a loaf', 1));
          people.feed(id, 1);
          felt('helped', { good: 0.8, relief: 0.5 });
          return 'The baker takes the coin and says that now they will all come. It may be true.';
        }]] : []),
      ],
    }); // prettier-ignore
  }
  // Whoever has something to lose would like it looked at twice.
  #shop() {
    const { trade, people, s, market } = this;
    let id = null,
      o = null;
    for (let k = 0; k < 12 && !o; k++) {
      const q = people.any(trade.r('livelihoods'), false),
        v = q ? people.of(q) : null;
      if (v && !v.post && v.coin > 9 && q !== s.keep?.id) ((id = q), (o = v));
    }
    if (!o) return null;
    let done = false;
    return () => ({
      name: o.name,
      text: [`${o.name} stands in the door, in stockings. “If you came past here twice instead of once. I would not want you to do it for nothing.”`],
      replies: done ? [] : [
        ['Take the coin', () => {
          done = true;
          people.pay(id, -1);
          this.earn('at a door', 1);
          s.keep = { id, day: this.day };
          if (trade.r('livelihoods') < 0.2) this.#trust(-0.06);
          return 'You come past twice. Nothing happens, both times.';
        }],
        ['Say that you come past anyway', () => {
          done = true;
          trade.lives.happened({ who: [id], to: 'you', living: 1, did: 'helped', good: 0.2, relief: 0.2, place: market.name });
          this.#trust(0.01);
          return `“That is what I mean,” says ${o.name}, and does not know where to put the coin.`;
        }],
      ],
    }); // prettier-ignore
  }
  // One of the others wants something.
  #asks() {
    const { s, trade, people, bag } = this,
      p = s.pals[floor(trade.r('livelihoods') * s.pals.length)];
    if (!p || s.lent) return null;
    const o = people.of(p.id);
    let done = false;
    const poor = o && o.coin < 3;
    if (!poor && s.duty.n >= s.duty.of) return null;
    return () => ({
      name: p.name,
      text: [poor ? `“I need two coin,” says ${p.name}, looking straight ahead. “Until they pay. It is for at home.”` : `“There is somebody I have to see,” says ${p.name}. “Stand for me as well, for an hour. I would do it for you.”`],
      replies: done ? [] : [
        ...(poor ? bag.coin >= 2 ? [['Lend them two coin', () => {
          done = true;
          people.pay(p.id, this.spend('lent', 2));
          s.lent = { id: p.id, name: p.name, n: 2, day: this.day };
          p.like = clamp(p.like + 0.15);
          return `${p.name} says nothing, but takes your side of the wall, where the wind is.`;
        }]] : [] : [['Stand for both', () => {
          done = true;
          s.duty.of++;
          s.duty.done = false;
          p.like = clamp(p.like + 0.15);
          return `${p.name} is gone before you have finished nodding. Now there are two places to stand in.`;
        }]]),
        ['No', () => ((done = true), (p.like = clamp(p.like - 0.06)), '“No. Of course.”')],
      ],
    }); // prettier-ignore
  }

  // ---------------------------------------------------------------- on the road
  // A real patrol, out of the city's own men and its own armoury; whoever plays walks with it.
  #sets() {
    const { s, trade, g, market } = this,
      { duty } = s,
      p = trade.fitOut(this.side, 3, 3, 'patrol', market, { to: duty.to });
    duty.n = 1;
    if (!p) {
      duty.done = true;
      return g.hint(
        'There are not enough of you to send anybody. You sit on the steps until somebody says so.',
        7,
      );
    }
    duty.party = p.id;
    duty.done = true;
    s.on = { id: p.id, near: 0, all: 0, far: 0 };
    g.hint(`${trade.alive(p).map(m => m.n).join(', ')}, and you. They go to ${trade.node[duty.to].name}, and they do not wait.`, 8); // prettier-ignore
  }
  // Was one there or not? Seen once a second.
  #marches() {
    const { s, trade, g } = this,
      { on } = s;
    if (!on) return;
    const p = trade.party(on.id),
      to = trade.node[s.duty?.to ?? on.to] ?? this.market;
    on.to = to.id;
    const over = !p || p.to !== to.id || D(p, to) < 60 || p.homeward;
    if (p && !over) {
      const d = D(p, g.st);
      on.all++;
      if (d < 130) on.near++;
      if (p.fight && d > 220) on.far = 1;
      if (p.fight && d < 130) on.fought = 1;
      return;
    }
    s.on = null;
    const was = on.near / max(1, on.all);
    this.learned(round(8 * was), 'spear');
    if (on.far && !on.fought) {
      this.#trust(-0.22);
      for (const q of s.pals) q.like = clamp(q.like - 0.15);
      return this.tell(
        'They were set upon out there, and you were not with them. Everybody here knows how far away you were, and it gets further every time.',
      );
    }
    if (was < 0.35) {
      this.#trust(-0.12);
      return this.tell(
        'You set out with them, and they came to the town without you. They waited at the first bridge, they say.',
      );
    }
    s.back += 2; // whoever goes out has something more for it
    this.#trust(on.fought ? 0.14 : 0.05);
    for (const q of s.pals) q.like = clamp(q.like + (on.fought ? 0.15 : 0.03));
    g.hint(on.fought ? 'You were there when it mattered. They do not say so, they only leave you room by the fire.' : `${to.name}. That was the way out. The others go back without you, if you have something to see to here.`, 8); // prettier-ignore
  }

  // ---------------------------------------------------------------- the armoury
  #lies() {
    const { g, s } = this;
    this.#pot(true);
    g.sleep(
      true,
      s.duty?.day > this.day ? 'Morning. Somebody is banging on a pan.' : 'Morning, and forty people cough.',
    );
  }
  // The common pot, out of the city's grain.
  #pot(quiet) {
    const { N, g } = this;
    if (N.stock.food < 1)
      return quiet ? null : 'The pot is there. It has been washed, which is not a good sign.';
    N.stock.food -= 0.3;
    g.wants?.eats(0.8, true);
    return 'Beans, and something that was there before the beans. It is hot.';
  }
  #pay() {
    const { s, trade, court, market } = this,
      n = floor(s.back);
    if ((court?.c.unpaid ?? 0) > 1)
      return `“There is none. ${n1(court.c.unpaid, 'day')} now. Do you think I have been paid?”`;
    const had = trade.purses.coins(market.id, n);
    s.back -= this.earn('pay', had);
    return had < n
      ? `${had}, instead of ${n}. “The rest later,” and it is written down, slowly.`
      : `${had} coin. You sign for it with a cross.`;
  }
  #inside() {
    const { s, bag, g, court, day, S } = this,
      { duty } = s,
      h = g.date() % 1,
      replies = [],
      text = [];
    text.push(duty?.day === day && !duty.done ? (h >= duty.till && duty.what !== 'rest' ? '“It is a little late for that now.”' : this.order()) : duty?.done ? '“You have done your part for today. Go and be somewhere else.”' : 'Nobody is looking for you.'); // prettier-ignore
    const u = court?.c.unpaid ?? 0;
    if (u > 2) text.push(`Nobody has been paid for ${n1(u, 'day')}.`);
    if (s.back >= 1) replies.push([`Ask for your pay, ${floor(s.back)} coin`, () => this.#pay()]);
    if ((g.wants?.hungry ?? 0) > 0.12) replies.push(['Eat from the pot', () => this.#pot()]);
    const sp = s.w.tools.spear;
    if (sp < 0.7) replies.push(['Have your spear seen to', () => {
      if (sp < 0.05 && S.arms < 2) return '“There is none. You can have the pole of one.”';
      if (sp < 0.05) S.arms--;
      else if ((this.N.stock.iron ?? 0) < 0.3) return '“With what? There is no iron in the place.”';
      else this.N.stock.iron -= 0.3;
      s.w.tools.spear = 1;
      return 'The armourer turns it over twice, and asks what you have been doing with it. It costs you nothing but that.';
    }]); // prettier-ignore
    if (u > 2 && (s.said ?? -99) < day - 12) replies.push(['Say that the men want their pay', () => {
      s.said = day;
      this.#trust(-0.05);
      for (const p of s.pals) p.like = clamp(p.like + 0.1);
      const n = this.trade.purses.take(this.market.id, 14);
      court.c.chest += n;
      S.sour = max(0, (S.sour ?? 0) - 0.05);
      return n > 6 ? `${this.boss} looks at you for a while. In the afternoon two people carry a box across the court, and it is not empty.` : `${this.boss} looks at you for a while. “So does everybody,” and that was the truth.`;
    }]); // prettier-ignore
    if (s.rank) {
      for (const [what, as] of [
        ['gate', 'the gate'],
        ['rounds', 'the rounds'],
        ['road', 'the road'],
      ])
        if (s.next !== what)
          replies.push([
            `Put yourself down for ${as} tomorrow`,
            () => ((s.next = what), 'You write it on the board yourself. You have chalk now.'),
          ]);
      if (!s.boy) replies.push(['Take one of the new ones along', () => this.#boy()]);
    }
    for (const p of s.pals)
      text.push(
        `${p.name} ${p.like > 0.7 ? 'moves over, without being asked, so that you can sit' : p.like > 0.35 ? 'nods' : 'goes on polishing something that is clean'}.`,
      );
    if (bag.coin < 99) text.push(`You have ${bag.coin} in coin.`);
    replies.push(['Ask what is new', () => g.roads.news(floor(Math.random() * 7))], [this.sure ? 'Yes. Put the spear down' : 'Say that you want to leave', () => {
      if (!this.sure) return ((this.sure = true), '“You would have to say it twice,” says somebody. “Most only say it once.”');
      return this.gives()[0];
    }]); // prettier-ignore
    return { name: 'The armoury', text, replies };
  }
  #boy() {
    const { people, s } = this;
    let to = null;
    for (let i = FIRST; i < GUARDS; i++) {
      if (i === s.i || i in people.s.dead || people.age(i) > 26) continue;
      const v = this.trade.lives.knows(people.mind(i)).guard ?? 0;
      if (!to || v < to.v) to = { i, v, id: people.mind(i), name: people.nameOf(i), age: people.age(i) };
    }
    if (!to) return 'There are no new ones. They are all old and know everything.';
    s.boy = { id: to.id, name: to.name, since: this.day };
    return `${to.name}, ${floor(to.age)} years old, holds the spear like a broom. From tomorrow it stands next to you.`.replace(
      'it stands',
      'they stand',
    );
  }

  // ---------------------------------------------------------------- the days
  daily(day) {
    const { s, g, people, S } = this,
      { duty } = s;
    s.back = round(100 * (s.back + this.wage)) / 100;
    if (duty && duty.day < day && !duty.done && duty.what !== 'rest') this.#missed(duty);
    if (!g.st.life || g.st.life !== s) return;
    this.pals();
    if (s.i in people.s.dead) {
      // the bed has gone to somebody who never came: take another
      for (let k = FIRST; k < GUARDS; k++) if (!(k in people.s.dead)) ((s.i = k), (k = GUARDS));
    }
    if (s.boss && s.boss !== this.boss) {
      s.trust = round(50 * (s.trust + 0.4)) / 100;
      this.tell(`${this.boss} has the keys now. Nobody knows yet what ${this.boss} likes, except quiet.`);
    }
    s.boss = this.boss;
    if (s.lent && day - s.lent.day > PAYDAY && (this.court?.c.unpaid ?? 0) < 2) {
      const o = people.of(s.lent.id),
        pays = o && o.coin >= s.lent.n;
      if (pays) {
        people.pay(s.lent.id, -s.lent.n);
        this.earn('given back', s.lent.n);
        this.tell(
          `${s.lent.name} gave you back the two coin, and was louder about it than when they were lent.`,
        );
        s.lent = null;
      } else if (day - s.lent.day > 30) s.lent = null;
    }
    // hurt for too long is of no use to anybody
    s.ill = (g.st.hp ?? 1) < 0.5 ? (s.ill ?? 0) + 1 : 0;
    if (s.ill > 24) return this.#out('They cannot keep somebody in a bed who cannot stand at a gate. It is said kindly, and there are some coin with it.', 8); // prettier-ignore
    if (s.boy && people.at(s.boy.id) < 0) s.boy = null;
    if (s.boy && !s.boy.ready && (this.trade.lives.knows(s.boy.id).guard ?? 0) > 0.5) {
      s.boy.ready = true;
      this.#trust(0.06);
      this.tell(
        `${s.boy.name} stood at the gate alone today, and sent a cart back, and was right. You have nothing more to say to them.`,
      );
    }
    if (
      !s.rank &&
      s.trust > 0.78 &&
      day - s.w.since > 20 &&
      (this.trade.lives.knows(s.w.who).guard ?? 0) > 0.45
    ) {
      s.rank = 1;
      this.tell(
        `${this.boss} has given you the chalk. From now on you write on the board who stands where, and it is ${MORE} coin a day.`,
      );
    }
    this.plan(day, s.next);
    delete s.next;
    if (s.duty.what !== 'rest') this.tell(this.order());
    else if (s.back >= 1)
      this.tell(
        `${this.order()} They are handing out the pay at the armoury${(this.court?.c.unpaid ?? 0) > 1 ? ', or say that they would if they could' : ''}.`,
      );
  }
  #missed(duty) {
    const { s } = this,
      far = duty.n / max(1, duty.of),
      p = [...s.pals].sort((a, b) => b.like - a.like)[0];
    if (far >= 0.75) return;
    if (p?.like > 0.58) {
      p.like = clamp(p.like - 0.2);
      return this.tell(
        `${p.name} says they saw you there yesterday. They say it again, so that you know what it was worth.`,
      );
    }
    s.missed++;
    this.#trust(-0.14 * (1 - far));
    if (s.trust < 0.12 || s.missed > 4)
      return this.#out(`“There is somebody else in your bed,” says ${this.boss}. “They turn up.”`, 0);
    this.tell(
      s.missed > 2
        ? `${this.boss} has asked who you are. That is not a good question, here.`
        : 'You were missed yesterday. Somebody else stood there, for twice as long.',
    );
  }
  // They do not want one any more.
  #out(line, coin) {
    const { g, s, trade, market } = this,
      had = coin + floor(s.back) ? trade.purses.coins(market.id, coin + floor(s.back)) : 0;
    if (had) this.earn('pay', had);
    this.gives();
    g.life.moment('The armoury', `${line}${had ? ` It is ${had} coin.` : ''} The spear stays here.`);
  }
  over() {
    const { s, g, day, people, market } = this,
      spear = ARMS.findIndex(a => a.short === 'Spear');
    if (s.helmet) strip(g.st, WEAR.helmet);
    g.st.arms = g.st.arms.filter(i => i !== spear);
    if (g.st.sword === spear) g.st.sword = g.st.arms[0] ?? 0;
    // the place is there, and somebody will have it: the one who was taught, if there is one (js/thousand.js)
    const to = s.boy && people.at(s.boy.id) >= 0 ? s.boy : null;
    g.ledger.note('left the guard', day, market.x, market.z, {
      by: 'you',
      node: market.id,
      name: s.name,
      ...(to && { heir: to.name }),
      w: 1,
    });
    return [to ? `${to.name} has your place at the gate now, and has already found out which wall keeps the wind off.` : 'You put the spear with the others. Before you are at the corner somebody has moved it a little to the left.']; // prettier-ignore
  }
  update(dt, how) {
    super.update(dt, how);
    if (this.wait === 1 && this.g.st.life === this.s) this.#marches();
  }
  // ---------------------------------------------------------------- what one knows of oneself
  teller() {
    return this.s.pals[0]?.name ?? null;
  }
  says(p, n) {
    const q = this.s.pals.find(q => q.name === p.name);
    return q ? [q.like > 0.6 ? 'If you are late I have seen you. Once.' : 'You snore. I thought somebody should say it.', this.#still(), this.s.lent?.name === q.name ? 'I know. Two. When they pay.' : 'My feet were better before.'][n % 3] : null; // prettier-ignore
  }
  notes() {
    const { s, market } = this;
    return [
      `You are ${s.name}, a guard in ${market.name}${s.rank ? ', and it is you who writes on the board' : ''}.`,
      s.duty ? this.order() : '',
      `${this.boss} ${s.trust > 0.75 ? 'would leave you the keys' : s.trust > 0.45 ? 'knows your name' : s.trust > 0.25 ? 'looks at the others when you say something' : 'is waiting for a reason'}.`,
      ...(s.back >= 1 ? [`The city owes you ${floor(s.back)} coin.`] : []),
      ...(s.boy ? [`${cap(s.boy.name)} stands next to you and learns it.`] : []),
      ...this.ledger(),
    ].filter(Boolean);
  }
  marks() {
    const { s, home, party } = this,
      l = [
        { x: home.x, z: home.z, name: 'The armoury', mark: 'home', note: 'You sleep here', m: 60, dot: 60 },
      ];
    if (this.on && s.duty.what !== 'road') {
      const [x, z, name] = s.duty.at[s.duty.n % s.duty.at.length];
      l.push({ x, z, name: cap(name), mark: 'home', note: 'Where you are to stand today', m: 40, dot: 40 });
    }
    if (party && s.on)
      l.push({
        x: party.x,
        z: party.z,
        name: 'The others',
        mark: 'home',
        note: 'On the road',
        m: 60,
        dot: 60,
      });
    return l;
  }
}
// Before the door of one of a city's great buildings, in the world.
function spot(site, kind, at) {
  const p = site.place(kind),
    [x, z] = site.from(p, 2.2, p.deep / 2 + 1.6);
  return { x: at.x + x, z: at.z + z, yaw: p.yaw };
}
