// A hunter's life: a hut in the thick of the wood, some herds of deer within an hour's walk that are not endless (base/stock.js), snares, and a town that wants meat and leather.
// How one hunts is the same for everybody (js/quarry.js, js/traps.js, js/skins.js); here is only who lives off it: the hut and who shares it, what the town still wants
// this week, and what has to be paid for the right to do it.
import { lives } from 'base/livelihood.js';
import { YEAR } from 'base/world.js';
import { season } from 'base/season.js';
import { ARMS } from 'base/arms.js';
import { shares, WEALD } from '../lands.js';
import { loneNear } from '../lone.js';
import { doorway } from 'base/shaped.js';
import { squares, SQUARE } from '../deer.js';
import { D, wind } from '../asking.js';
import { dress } from '../wares.js';
import { Housed, cap, ceil, floor, max, min, n1, round } from './worker.js';

const RIGHT = 4, // coin a season, for the right to hunt there
  OWED = 8, // and with so much of it unpaid it is not hunting any more
  WANTS = 5, // hides that a town takes in a week before it has had enough
  REACH = 900,
  known = new WeakMap();
// The hut of a hunter from which one can walk to a town and back in a morning, with deer round it, and that town.
export function place(set) {
  if (known.has(set)) return known.get(set);
  let best = null;
  for (const o of loneNear(-600, 3000, 5200)) {
    if (o.kind !== 'hunt') continue;
    const town = set.nodes.filter(n => n.kind === 'town' && shares(n.x, n.z)[WEALD] > 0.6).sort((a, b) => D(a, o) - D(b, o))[0]; // prettier-ignore
    if (!town || D(town, o) > 1500) continue;
    const v = herds(o).length * 260 - D(town, o);
    if (!best || v > best.v) best = { hut: o, town, v };
  }
  known.set(set, best);
  return best;
}
const herds = o => {
  const i = floor(o.x / SQUARE),
    j = floor(o.z / SQUARE);
  return squares(i - 2, j - 2, i + 2, j + 2, REACH).list.filter(q => D(q, o) < REACH);
};

export class Hunter extends Housed {
  static id = 'hunter';
  static title = 'A hunter';
  static about =
    'A hut in the thick of the wood, a bow, a knife, and some herds of deer that are not endless. Hides are worth most in winter, and so is meat.';
  static score(set) {
    const { town, hut } = place(set) ?? {};
    return trade => {
      if (!town) return -1;
      const N = trade.s.nodes[town.id];
      if (N.folk < 12) return -1;
      return 1 + 2 * N.hunger + (N.stock.wares < 4 ? 0.5 : 0) + Math.min(1, 0.5 * trade.s.gangs.filter(G => D(G, hut) < 1600).length) + (trade.s.war ? 0.4 : 0); // prettier-ignore
    };
  }
  static begin(g) {
    const { trade } = g.roads,
      { hut, town } = place(trade.set),
      day = floor(g.date()),
      who = 'hunter:you';
    trade.lives.learns(who, 'hunter', max(0, 0.45 - (trade.lives.knows(who).hunter ?? 0)));
    dress(g.st, 'cloak', 'wool');
    dress(g.st, 'head', 'bare');
    g.st.sword = ARMS.findIndex(a => a.short === 'Bow');
    (g.st.kit ??= {}).snare = max(g.st.kit?.snare ?? 0, 3);
    return {
      kind: 'hunter',
      name: trade.name('life'),
      hut: hut.id,
      town: town.id,
      day,
      w: lives({ craft: 'hunter', who, day, tools: ['knife'] }),
      house: Housed.house(),
      kills: 0,
      glut: {},
    };
  }
  constructor(g, s) {
    super(g, s);
    this.hut = loneNear(-600, 3000, 5200).find(o => o.id === s.hut);
    this.market = this.trade.node[s.town];
    this.home = { x: this.hut.x, z: this.hut.z };
  }
  homely() {
    return 'the hut';
  }
  get e() {
    return this.g.edge.lone.get(this.s.hut);
  }
  get door() {
    const { hut, e } = this;
    if (e?.lodge) {
      const d = doorway(e.lodge, () => 0),
        [x, z] = e.to(d.x, d.z);
      return { x, z, yaw: hut.yaw + d.yaw };
    }
    return { x: hut.x - Math.sin(hut.yaw) * 2.6, z: hut.z - Math.cos(hut.yaw) * 2.6, yaw: hut.yaw };
  }
  start() {
    const { hut } = this;
    return { x: hut.x - Math.sin(hut.yaw) * 5, z: hut.z - Math.cos(hut.yaw) * 5, yaw: hut.yaw, pitch: 0 };
  }
  // How the herds round it stand: [{ x, z, left: 0 to 1 }].
  herds() {
    const { land } = this.g.quarry.beasts ?? {};
    return (this.round ??= herds(this.hut)).map(q => {
      const [i, j] = q.id.split(',').map(Number);
      return { ...q, left: max(0, 1 - (land?.fewer(i, j) ?? 0) / max(1, q.room)) };
    });
  }
  opening() {
    const { s, hut, market, N, day } = this,
      l = this.herds(),
      u = season(day),
      fur = this.g.skins.season('wolf', day),
      others = loneNear(hut.x, hut.z, 1400).filter(o => o.kind === 'hunt' && o.id !== hut.id),
      near = this.trade.s.gangs.filter(G => D(G, hut) < 1700).sort((a, b) => D(a, hut) - D(b, hut))[0];
    return [
      `You are ${s.name}. The hut is yours as long as you live in it, and nobody has ever asked for it.`,
      l.length ? `${l.length === 1 ? 'One herd feeds' : `${cap(n1(l.length, 'herd'))} feed`} within an hour of the door, the nearest ${wind(hut, [...l].sort((a, b) => D(a, hut) - D(b, hut))[0])}. ${others.length ? `${others.length === 1 ? 'Somebody else hunts' : 'Others hunt'} the same wood.` : 'Nobody else hunts here.'} Take too many, and next year there are none.` : 'The deer have gone from round here. There are rabbits.', // prettier-ignore
      `It is ${u.name}. ${fur > 1.2 ? 'Fur is as thick now as it will ever be.' : fur < 0.8 ? 'A skin is hardly worth the knife now. Meat is meat all year.' : 'Coats are neither thick nor thin.'} A raw hide lasts five days; by a fire it can be dried.`, // prettier-ignore
      `${market.name} is ${wind(hut, market)} of here. ${N.hunger > 0.15 ? 'They are short of food there, and will not ask what it was.' : 'They buy meat, and somebody there makes leather.'}`, // prettier-ignore
      `The deer belong to whoever rules, like everything that runs. For ${RIGHT} coin a season nobody calls it stealing.`,
      ...(near ? [`${near.name} have a fire ${wind(hut, near)} of here. They eat deer too.`] : []),
    ];
  }

  // ---------------------------------------------------------------- what one does
  // An animal has been opened (js/craft.js). How good the hide is depends on who held the knife, and on the knife.
  took(b, hide) {
    const { s, g } = this,
      v = this.good('knife'),
      own = g.skins.l.at(-1);
    if (hide && own?.kind === b.kind) own.g = round(100 * own.g * min(1.1, 0.25 + 0.8 * v)) / 100;
    this.learned(b.kind === 'deer' || b.kind === 'boar' ? 4 : 1.5, 'knife');
    if (b.kind === 'deer') s.kills++;
  }
  hands(st) {
    const l = [],
      at = this.door,
      n = this.here;
    if (D(at, st) < 2.6) l.push(...this.atDoor(st));
    if (n?.kind === 'town' || (n && this.g.skins.l.length)) l.push({ d: n.kind === 'town' ? 1.2 : 2.3, label: this.g.skins.l.length ? 'Sell hides and meat' : 'Talk to whoever keeps the store', act: () => this.g.errands.talk(() => this.#counter(n)) }); // prettier-ignore
    return l;
  }
  // What the hides on one's back bring here this week: a tanner has only so many pits, and a town without leather pays more.
  #hides(n) {
    const { g, s } = this,
      N = this.trade.s.nodes[n.id],
      short = N.stock.wares < 4 ? 1.3 : 1;
    let had = s.glut[n.id] ?? 0,
      v = 0;
    for (const o of g.skins.l) v += (g.skins.worth(o) * short) / (1 + max(0, had++ - WANTS) * 0.35);
    return floor(min(v, N.coin ?? 0));
  }
  #counter(n) {
    const { s, g, bag, trade } = this,
      N = trade.s.nodes[n.id],
      hides = g.skins.l.length,
      spare = floor(bag.food) - 2,
      text = [],
      replies = [];
    text.push(hides ? ((s.glut[n.id] ?? 0) > WANTS ? 'More of them? The pits are full, and it smells to the next village.' : 'Put them on the table. No, on the other table.') : N.hunger > 0.2 ? 'If it once had legs, we will take it.' : 'Nothing today? Then sit down, or go out. It is drawing.'); // prettier-ignore
    if (hides) {
      const coin = this.#hides(n);
      replies.push([`Sell ${hides === 1 ? 'the hide' : `all ${hides} hides`}, ${coin} coin`, () => {
        const had = trade.purses.coins(n.id, coin);
        s.glut[n.id] = (s.glut[n.id] ?? 0) + hides;
        N.stock.wares = (N.stock.wares ?? 0) + 0.35 * hides; // it is leather by the time anybody wears it
        bag.skins = [];
        this.earn('hides', had);
        return had >= 12 ? `${had}. Somebody will have warm feet.` : `${had}. It is what they are worth this week.`;
      }]); // prettier-ignore
    }
    if (spare > 0) {
      const [coin, sell] = this.offers('food', spare, 'meat', 1.25, n);
      if (coin) replies.push([`Sell ${spare} of your meat, ${coin} coin`, () => {
        sell();
        bag.food -= spare;
        N.hunger = max(0, N.hunger - 0.008 * spare);
        return 'It will be in a pot before you are out of the gate.';
      }]); // prettier-ignore
    }
    if (bag.food < 4 && N.stock.food > 9) {
      const [coin, take] = this.buys('food', 3, 'bread', 1, n);
      if (bag.coin >= coin) replies.push([`Buy bread for some days, ${coin} coin`, () => (take(), (bag.food += 3), 'You could have had it for half a deer.')]); // prettier-ignore
    }
    if (s.w.owes >= 1) {
      const pay = min(bag.coin, ceil(s.w.owes));
      if (pay) replies.push([`Pay ${pay} for the right to hunt`, () => (this.pays(pay, 'the right to hunt'), s.w.owes ? 'The rest when you have it. They do not forget.' : 'Then it is hunting again, until the season turns.')]); // prettier-ignore
    }
    if (this.folk.length < 1)
      replies.push(['Ask whether anybody wants to learn it', () => {
        const p = this.asks(12, 30);
        return p ? `${p.name} does, from ${trade.node[p.from]?.name ?? 'somewhere else'}. They will find the hut by the smell, they say.` : 'Out there, in the dark, for a share of a rabbit? Not this week. Ask when more people are on the road.';
      }]); // prettier-ignore
    replies.push(...this.mending(), ['Ask what is new', () => g.roads.news(floor(Math.random() * 7))]);
    text.push(`You have ${bag.coin} in coin.`);
    return { name: n.kind === 'city' ? `A tanner in ${n.name}` : `The store in ${n.name}`, text, replies };
  }
  // ---- at the hut
  greets() {
    const { house, g } = this,
      thin = this.herds().filter(q => q.left < 0.4).length;
    if (house.cold) return 'It is as cold in here as it is outside, only darker.';
    if (g.skins.raw) return 'The hides want scraping, by a fire, before they turn.';
    if (thin) return 'You have not seen the tracks of the near herd for days. It is smaller than it was.';
    return [
      'Something was at the door in the night. It has left hair on the post.',
      'It is quiet. That is what it is for.',
      'The knife, the rope, the ash tub. Everything is where it was.',
    ][this.day % 3];
  }
  own(l, say, does) {
    const { s, g } = this;
    if (g.skins.raw)
      does(
        'Scrape the hides and hang them in the smoke',
        () => (g.skins.dry(), this.learned(1), 'Now they will keep.'),
      );
    l.push({ head: 'The wood' });
    for (const q of this.herds().slice(0, 4))
      say(
        `A herd ${wind(this.hut, q)}, ${q.left > 0.85 ? 'as many as the grass feeds' : q.left > 0.5 ? 'fewer than there were' : q.left > 0.15 ? 'hardly any left' : 'gone'}.`,
      );
    if (s.w.owes >= 1)
      say(
        `${n1(ceil(s.w.owes), 'coin', 'coin')} for the right to hunt is not paid. It can be paid in ${this.market.name}.`,
      );
  }
  daily(day) {
    super.daily(day);
    const { s, trade, hut } = this;
    for (const k in s.glut) if ((s.glut[k] *= 0.88) < 0.3) delete s.glut[k];
    if (day % (YEAR / 4) === 0) {
      this.falls(RIGHT);
      if (s.w.owes > OWED) {
        trade.want(this.side, 'you', 0.7, hut.x, hut.z);
        this.tell('Two men with a dog were here. They say whoever does not pay for the deer is stealing them, and that somebody has written it down.'); // prettier-ignore
      } else
        this.tell(
          `The season has turned. It is ${RIGHT} coin for the right to hunt, to be paid in ${this.market.name}.`,
        );
    }
    // somebody who shares the hut brings something home as well, when they know how
    for (const p of this.folk) {
      const v = this.knows(p);
      if (v < 0.25 || trade.r('livelihoods') > 0.12 + 0.3 * v) continue;
      this.house.larder = min(20, this.house.larder + 1.5);
    }
  }
  over() {
    const { hut, g, day } = this,
      to = this.heir();
    (g.st.book.huts ??= {})[`${hut.id}/0`] = to ? { name: to.name, born: -this.age(to) + day / YEAR, left: day } : { left: day }; // prettier-ignore
    if (to) this.trade.lives.forget(to.mind);
    g.ledger.note('left the hut', day, hut.x, hut.z, { by: 'you', to: hut.id, name: this.s.name, ...(to && { heir: to.name }), w: 1 }); // prettier-ignore
    return [to ? `${to.name} has the hut now, and says the knife was blunt anyway.` : 'You let the fire go out, and pull the door to. Something will live in it before long.']; // prettier-ignore
  }
  // ---------------------------------------------------------------- what others see and say of it
  lives(id, i) {
    if (id !== this.s.hut || i) return undefined;
    const [p] = this.folk;
    return p ? { name: p.name, born: -this.age(p), ...(p.sex !== undefined && { sex: p.sex }) } : null;
  }
  says(p, n) {
    if (p.seat === this.s.hut + '/0') return [this.greets(), 'I went the other way today. They learn, if you do not.', `You said one can hear them breathe. I can only hear you.`][n % 3]; // prettier-ignore
    return null;
  }
  notes() {
    const { s, hut, house } = this;
    return [
      `You are ${s.name}, and you hunt. The hut is ${wind(this.market, hut)} of ${this.market.name}.`,
      house.folk.length ? `${house.folk.map(p => p.name).join(' and ')} ${house.folk.length > 1 ? 'live' : 'lives'} there with you.` : 'You live alone.', // prettier-ignore
      ...this.ledger(),
      ...(s.kills ? [`${cap(n1(s.kills, 'deer', 'deer'))} so far.`] : []),
    ];
  }
  marks() {
    return [{ x: this.hut.x, z: this.hut.z, name: 'Your hut', mark: 'home', note: this.folk[0] ? `${this.folk[0].name} is there` : '', m: 60, dot: 60 }]; // prettier-ignore
  }
}
