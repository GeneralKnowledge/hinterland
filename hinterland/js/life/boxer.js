// A life behind a fighting pit: straw in a room without a door, a debt that somebody has written over one's name, five others who sleep there too, and every evening
// people who pay to see one fall. The house, its evenings and its people are those that go on without anybody (base/pit.js, base/pitlife.js); the yard is js/pitback.js.
// Until the debt is paid nobody lets them out into the street.
import { hash } from 'base/random.js';
import { OPEN, SHUT } from 'base/pit.js';
import { behind, vow } from '../game/behind.js';
import { dress } from '../wares.js';

const DEBT = 60,
  UP = 0.2; // when one is woken, as an hour of the day: the others have eaten, and the evening is ten minutes away
// How much there is to be afraid of in a house, and to hope for.
const worth = ({ s }) =>
  Math.min(3, 0.6 * s.men.filter(m => /debt|pushed|glory/.test(m.why) || m.won > 2).length) +
  (s.champ ? 1 : 0) +
  (s.grudge ? 1 : 0) +
  Math.min(1.5, s.house.coin / 80);

export class Boxer {
  static id = 'boxer';
  static title = 'Somebody who boxes';
  static about =
    'Straw in a room behind a fighting pit, and a debt over your name. They shout for you in the evening. In the night somebody may come and be quieter.';
  static score() {
    return trade => Math.max(...trade.sides.map(id => { const w = trade.works[trade.set.sides[id].seat]; return w?.pit ? worth(w.pit) : 0; })); // prettier-ignore
  }
  static begin(g) {
    const { trade } = g.roads,
      pit = id => trade.works[trade.set.sides[id].seat].pit,
      side = [...trade.sides].sort((a, b) => worth(pit(b)) - worth(pit(a)))[0],
      P = pit(side),
      { s, back } = P,
      day = Math.floor(g.date());
    void g.needs.needs; // who lives where is said now (residents.js), or there would be nobody to box
    P.past(12);
    g.st.sword = 0;
    g.st.bag.coin = 6;
    dress(g.st, 'cloak', 'wool');
    dress(g.st, 'head', 'bare');
    Object.assign(s.you, { lives: true, debt: DEBT, known: 0.5 });
    g.st.T += Math.max(0, UP - (g.date() % 1));
    g.living.advance(g.date());
    // whoever is new has been looked over: somebody has not taken to them, and is about as good as they are, and the house has seen it and written it down for
    // tonight; and somebody has, who knows a little more about boxing
    const skill = id => P.dials(id).skill,
      l = back.lives.filter(id => id !== 'you'),
      near = to => (a, b) => Math.abs(skill(a) - to) - Math.abs(skill(b) - to),
      foe = l.filter(id => !P.man(id).she).sort(near(0.42))[0],
      friend = l.filter(id => id !== foe).sort(near(0.55))[0];
    for (const [id, v] of [[friend, 0.45], [foe, -0.45]]) if (id) (back.turns(id, 'you', v - back.likes(id, 'you')), (P.man(id).hurt = Math.min(P.man(id).hurt, day))); // prettier-ignore
    const on = foe && P.bills(foe);
    return {
      kind: 'boxer',
      name: trade.name('life'),
      side,
      since: day,
      debt: DEBT,
      // what the first day began with, until the morning after it has told what has become of that
      ...(on && { first: { day, foe, friend, coin: g.st.bag.coin, likes: Object.fromEntries(l.map(id => [id, back.likes(id, 'you')])) } }), // prettier-ignore
    };
  }
  constructor(g, s) {
    Object.assign(this, { g, s, kind: 'boxer' });
  }
  // nothing on their back: it is all by the straw
  get light() {
    return true;
  }
  get name() {
    return this.s.name;
  }
  get side() {
    return this.s.side;
  }
  get city() {
    return this.g.cities.find(c => c.side === this.s.side);
  }
  get rules() {
    const { trade } = this.g.roads;
    return trade.works[trade.set.sides[this.s.side].seat].pit;
  }
  get home() {
    const { pit, at } = this.city,
      d = pit.p?.d ?? at;
    return { x: d.x, z: d.z };
  }
  // On their own straw.
  start() {
    const { pit } = this.city;
    this.woke = false;
    pit.stops(); // so that it is known where it stands
    const { x, y, z, yaw } = pit.p.way;
    return {
      inside: 0,
      from: { x: x + Math.sin(yaw) * -1.6, z: z + Math.cos(yaw) * -1.6, y, yaw },
      door: () => pit.opens(),
    };
  }
  #wakes() {
    const { g } = this,
      { behind, now } = this.city.pit,
      { at } = g.vale.rooms.now,
      { bed } = behind.cell('you');
    this.woke = true;
    if (!now) return;
    Object.assign(g.st, { x: at.x + bed.x, z: at.z + bed.z - 0.75, y: at.y, yaw: 0, pitch: -0.05 });
    g.one.yaw = 0;
    g.camera.snap();
  }
  opening() {
    const P = this.rules,
      { back, s } = P,
      say = id => P.name(id).replace(/,$/, ''),
      n = back.lives.length - 1,
      { first } = this.s,
      city = this.city.title;
    return [
      `You are ${this.s.name}. You wake on straw. It is not your straw, but nobody has asked for it back.`,
      `You owe the fighting pit of ${city} ${s.you.debt} coin. How it came to be so much is written down somewhere, and you put a cross under it. Until it is paid, the door to the street is not a door.`,
      ...(n > 0 ? [`${n === 1 ? 'One other sleeps' : `${['Two', 'Three', 'Four', 'Five'][n - 2]} others sleep`} here.${first?.friend ? ` ${say(first.friend)} gave you half a blanket the first night.` : ''}${first ? ` ${say(first.foe)} looked at the half you had, and then at you.` : ''}`] : []), // prettier-ignore
      first
        ? 'Somebody has written two names on the slate by the door, one against the other, for tonight. One of them is yours. The other one is the one who looked at you.'
        : 'When the lamps are lit people come and pay to see somebody fall. You get coin for it either way, and more if it is the other one.',
    ];
  }
  // In there, each frame.
  there() {
    const { rooms } = this.g.vale,
      { pit } = this.city;
    if (rooms.now?.club !== pit) return;
    if (!this.woke) this.#wakes();
    if (!this.g.shell.playing) return;
    const O = pit.rules?.order;
    if (O?.s && !pit.now.bout && !this.g.shell.sheet) {
      const page = behind(this.g, pit.behind);
      if (O.s.state === 'comes' && pit.hour > 0.06) return page.order();
      if (O.s.state === 'over' && !this.s.told) {
        if (O.s.end === 'both') return page.ends(() => this.#another());
        this.s.told = true;
        return page.after();
      }
    }
    // they were up all night: it is morning, and what came in the night has come
    const h = pit.hour,
      { night } = pit.rules?.s ?? {},
      you = night?.day === Math.floor(this.g.date()) && night.bouts.find(b => pit.rules.stand(b).flat().includes('you')); // prettier-ignore
    if (
      you &&
      h > OPEN + 0.004 &&
      h < SHUT &&
      you.won === undefined &&
      this.lit !== night.day &&
      !pit.boxing &&
      !this.g.shell.sheet
    ) {
      this.lit = night.day;
      this.g.hint(`The lamps are lit, and the door to the great room stands open. You are ${night.bouts[0] === you ? 'the first' : 'after the first'} tonight. The gate of the ring is where the barrels are.`, 9); // prettier-ignore
    }
    if (h > SHUT + 0.015 && !pit.now.bout && night && !this.g.shell.sheet && this.up !== night.day) {
      this.up = night.day;
      this.g.hint('The last of them have gone. It is dark over there. Your straw is where it was.', 6);
    }
  }
  // Something worth telling has happened on the first day: for whoever reads how it was played.
  told(text) {
    const { first } = this.s;
    if (first) (first.log ??= []).push([Math.round(this.g.st.played), text]);
  }
  // What has become of the first day, for the morning after it: lines for a page, and what one would like to know from whoever has played it.
  //   { title, lines, asks, log }, once; null on any other morning
  morning() {
    const { first: F, name } = this.s,
      P = this.rules,
      { back, s } = P,
      { bag } = this.g.st;
    if (!F || Math.floor(this.g.date()) <= F.day) return null;
    delete this.s.first;
    const called = id => P.name(id).replace(/,.*$/, '').replace(/^./, a => a.toUpperCase()), // prettier-ignore
      { last } = s.calls,
      coin = bag.coin + (s.you.due ?? 0) - F.coin,
      moved = Object.entries(F.likes)
        .filter(([id]) => back.lives.includes(id))
        .map(([id, v]) => [id, back.likes(id, 'you') - v])
        .filter(e => Math.abs(e[1]) > 0.12)
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])),
      up = moved.filter(e => e[1] > 0).map(e => called(e[0])),
      down = moved.filter(e => e[1] < 0).map(e => called(e[0])),
      and = l => l.join(', ').replace(/, ([^,]*)$/, ' and $1'),
      great = s.great - Math.floor(this.g.date());
    return {
      title: `${name}, the first morning`,
      lines: [
        { text: !last ? 'You have not boxed. It is written down.' : last.how === 'did not come' ? 'They shouted your name, and nobody came. That is a way of losing.' : last.won ? `You have beaten ${called(last.foe)}. They cheered a name, and it was yours.` : `${called(last.foe)} has beaten you. Most people have been beaten by somebody. Most of them lie down for longer.` }, // prettier-ignore
        { text: `${coin > 0 ? `You have ${coin} coin more than yesterday` : coin < 0 ? `You have ${-coin} coin less than yesterday` : 'You have as much coin as yesterday'}${s.you.due ? `, ${s.you.due} of it still at the slate` : ''}. Over your name it says ${s.you.debt}.` }, // prettier-ignore
        ...(up.length ? [{ text: `${and(up)} ${up.length > 1 ? 'think' : 'thinks'} better of you than they did.` }] : []), // prettier-ignore
        ...(down.length ? [{ text: `${and(down)} ${down.length > 1 ? 'do' : 'does'} not.` }] : []),
        ...(s.champ && s.champ.id !== 'you' ? [{ text: `Nobody has beaten ${called(s.champ.id)} yet.${great > 0 ? ` In ${great} ${great === 1 ? 'day' : 'days'} the house will be full to the roof for it, and somebody will have to stand on the other side.` : ''}` }] : []), // prettier-ignore
      ],
      asks: [
        { id: 'boxing', ask: 'In the ring, did you know what you were doing?', of: ['From the beginning', 'After a while', 'I only pressed things'] }, // prettier-ignore
        { id: 'hits', ask: 'Did it feel like hitting somebody, and being hit?', of: ['Yes', 'Hitting, yes', 'Being hit, yes', 'Neither'] }, // prettier-ignore
        { id: 'people', ask: 'Whom do you remember?', of: ['Whoever showed me', 'Whoever I boxed', 'Whoever paid me', 'Nobody'] }, // prettier-ignore
      ],
      log: F.log ?? [],
    };
  }
  // Nothing goes on from there. Whoever plays is asked who they will be.
  #another() {
    const { g } = this,
      play = () => g.shell.play(),
      ask = () => g.life.choose({
        nobody: () => {
          g.afresh(1 + Math.floor(Math.random() * 1e6));
          g.visit();
          play();
        },
        done: play,
        back: ask,
      }); // prettier-ignore
    ask();
  }
  notes() {
    const { s, back, order } = this.rules,
      { you } = s,
      y = back.you;
    return [
      `You are ${this.s.name}, and box in ${this.city.title}. ${you.won ?? 0} won, ${you.lost ?? 0} lost.`,
      you.debt > 0 ? `${you.debt} coin are written over your name. Until they are paid, the door to the street is not a door.` : 'You owe nobody anything. You could go.', // prettier-ignore
      ...(order.on ? [`${s.order.name} has ordered that you and ${this.rules.name(s.order.friend).replace(/,.*$/, '')} box until one of you is dead, ${order.due(Math.floor(this.g.date())) ? 'tonight' : 'tomorrow evening'}.`] : []), // prettier-ignore
      ...s.vows?.flatMap(v => (v.of === 'you' ? [`You owe ${v.on.name} something, for ${v.for.name}.`, ...v.steps.filter(o => !o.done).map(o => vow(o, v))] : [])) ?? [], // prettier-ignore
      ...(y.worn > 0.4 ? ['Everything hurts. A bath helps, and a day on the straw.'] : []),
      ...(back.s.sworn ? [`${this.rules.name(back.s.sworn).replace(/,.*$/, '')} keeps awake for you.`] : []),
    ];
  }
  marks() {
    const { x, z } = this.home;
    return [{ x, z, name: 'The fighting pit', mark: 'ruin', note: 'your straw', m: 60 }];
  }
  loads() {
    return [];
  }
  end() {
    const P = this.city?.pit?.rules;
    if (P) Object.assign(P.s.you, { lives: false, debt: 0 });
  }
}
