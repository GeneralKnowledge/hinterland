// A life behind a fighting pit: straw in a room without a door, a debt that somebody has written over one's name, five others who sleep there too, and every evening
// people who pay to see one fall. The house, its evenings and its people are those that go on without anybody (base/pit.js, base/pitlife.js); the yard is js/pitback.js.
// Until the debt is paid nobody lets them out into the street.
import { hash } from 'base/random.js';
import { SHUT } from 'base/pit.js';
import { behind, vow } from '../game/behind.js';
import { dress } from '../wares.js';

const DEBT = 60;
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
    // whoever is new has been looked over: somebody has taken to them, and somebody has not
    const l = back.lives.filter(id => id !== 'you'),
      n = i => Math.floor(hash(g.st.seed % 9973, i, 3341) * l.length);
    if (l.length) {
      back.turns(l[n(1)], 'you', 0.42);
      if (l.length > 1) back.turns(l[(n(1) + 1 + (n(2) % (l.length - 1))) % l.length], 'you', -0.45);
    }
    return { kind: 'boxer', name: trade.name('life'), side, since: day, debt: DEBT };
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
      l = back.lives.filter(id => id !== 'you'),
      by = [...l].sort((a, b) => back.likes(b, 'you') - back.likes(a, 'you')),
      city = this.city.title;
    return [
      `You are ${this.s.name}. You wake on straw. It is not your straw, but nobody has asked for it back, and that is how one gets a room here.`,
      `You owe the fighting pit of ${city} ${s.you.debt} coin. How it came to be so much is written down somewhere. You put a cross under it.`,
      ...(l.length ? [`${l.length === 1 ? 'One other sleeps' : `${['Two', 'Three', 'Four', 'Five'][l.length - 2]} others sleep`} here. ${say(by[0])} gave you half a blanket the first night.${by.length > 1 && back.likes(by.at(-1), 'you') < -0.2 ? ` ${say(by.at(-1))} looked at the half you had, and then at you.` : ''}`] : []), // prettier-ignore
      ...(s.champ && s.champ.id !== 'you' ? [`Nobody has beaten ${say(s.champ.id)} yet.`] : []),
      'There is sand in the yard, a sack, a tub, and barley for one coin a day. When the lamps are lit people come and pay to see somebody fall. You get coin for it either way, and more if it is the other one.', // prettier-ignore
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
      { night } = pit.rules?.s ?? {};
    if (h > SHUT + 0.015 && !pit.now.bout && night && !this.g.shell.sheet && this.up !== night.day) {
      this.up = night.day;
      this.g.hint('The last of them have gone. It is dark over there. Your straw is where it was.', 6);
    }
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
