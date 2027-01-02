// Those who stand at a corner with the same cloth on, as whoever plays meets them: who they are and whom they can't stand, sacks that nobody asks about, work for which one needs more than two
// hands and no name, and their cloth, for somebody they have come to trust. Who they are is crews.js, where they stand and how they fight crewlife.js. Whoever wears the cloth is known by it: the
// people on the road they deal with leave them alone, and those at the next corner do not.
import { Leaf } from 'base/leaf.js';
import { SIDES, WAYS } from './crews.js';

const { hypot, round } = Math,
  NEAR = 2.3,
  JOIN = 0.3, // so much they have to think of somebody
  SACKS = 4,
  TREAT = 5,
  up = s => s[0].toUpperCase() + s.slice(1),
  coins = n => (n === 1 ? 'a coin' : `${n} coins`),
  WEARS = {
    sleeve: 'round the arm',
    wrist: 'round both wrists',
    brow: 'over the hair',
    neck: 'round the neck',
  },
  DO = {
    beat: { label: 'somebody to wait for them in the dark' },
    burn: { label: 'a fire in their house' },
    riot: { label: 'noise in the street before their door' },
  };

export class Corners {
  constructor(g) {
    this.g = g;
    this.leaf = new Leaf({
      title: () => this.title ?? '',
      lines: () => this.lines(),
      onShut: () => g.shell.play(),
    });
    // the people on the road know the cloth
    const had = g.roads.pals;
    g.roads.pals = gang => !!had?.(gang) || g.cities.some(c => { const y = c.thousand?.crews?.yours; return !!y && y.band?.id === gang && (y.band.n ?? 0) > 0.2; }); // prettier-ignore
  }
  // What whoever plays has round the arm can be seen.
  update() {
    let y = null,
      c = null;
    for (const o of this.g.cities) if ((y = o.thousand?.crews?.yours)) { c = o.thousand.crews; break; } // prettier-ignore
    const m = y && c.cloth(y);
    this.g.one.ties(m?.how, m?.hue);
  }
  // Which of them stands there: { c: the city, o, m, who, crew }, or null.
  #of(c, o) {
    const m = !o.dead && !o.fray && !o.p.street && c.folk[o.p.id - 1],
      T = c.thousand;
    if (!m || m.job === 'child' || !T?.crews.list.length) return null;
    const who = T.who(m.i),
      crew = who && T.crews.of(who);
    return crew ? { c, o, m, who, crew } : null;
  }
  hands(st) {
    const l = [];
    for (const c of this.g.cities) {
      if (!c.built) continue;
      for (const o of c.people?.list ?? []) {
        const d = hypot(o.x - st.x, o.z - st.z);
        if (o.world !== c.world || d > NEAR) continue;
        const k = this.#of(c, o);
        if (k)
          l.push({ d: d * 0.7, label: `Speak to ${o.p.name} of ${k.crew.name}`, act: () => this.#meets(k) });
      }
    }
    return l;
  }
  // For the page of what one has.
  holds() {
    const l = this.g.cities.map(c => c.thousand?.crews?.yours).filter(Boolean);
    return l.length ? [{ head: 'The cloth' }, ...l.map(c => ({ text: `You belong to ${c.name}, and have their cloth ${WEARS[c.how]}.`, small: `They stand on the ${SIDES[c.q]}.${c.band ? ` ${up(this.#band(c))} will know it on the road.` : ''}` }))] : []; // prettier-ignore
  }
  #band(c) {
    return this.g.roads?.trade?.gang(c.band?.id)?.name ?? 'somebody';
  }
  #meets(k) {
    Object.assign(this, { at: k, step: null, line: null, small: '' });
    this.title = `${k.m.p.name}, of ${k.crew.name}`;
    const { crews } = k.c.thousand,
      n = crews.you(k.crew).n;
    this.line = k.crew.you.in
      ? `“There you are. We are on the ${SIDES[k.crew.q]} until the lamps are out.”`
      : n < -0.15
        ? '“You have a nerve.” They look past you, to see whether you have brought anybody.'
        : `“This is the street of ${k.crew.name}.” It is said kindly enough.`;
    const got = k.crew.you.in ? crews.pays(k.crew, this.g.st.bag) : 0;
    if (got) this.small = `${up(coins(got))} ${got === 1 ? 'is' : 'are'} put into your hand. That is your share. Nobody says of what.`; // prettier-ignore
    this.g.shell.aside(this.leaf);
  }
  lines() {
    const { at, g } = this;
    if (!at) return [];
    const { c, crew } = at,
      { st } = g,
      { crews } = c.thousand,
      l = [{ text: `You have ${st.bag.coin} in coin and ${round(st.bag.food)} in food.` }, { text: this.line ?? '', small: this.small }], // prettier-ignore
      act = (label, f, quiet) => l.push({ act: [label, this.leaf.again(() => { this.small = ''; f(); })], quiet }), // prettier-ignore
      me = crews.you(crew);
    if (!crews.find(crew.id)) return l;
    if (this.step) return (this.#hire(l, act, crews, crew, st), l);
    act('Ask who they are', () => this.#tells(crews, crew), true);
    if (me.n < -0.3) return l;
    const { price } = crews;
    if (crew.grain >= SACKS && st.bag.coin >= SACKS * price)
      act(`Buy ${SACKS} sacks that nobody asks about, ${coins(SACKS * price)}`, () => {
        crews.deals(crew, st.bag, SACKS);
        this.line = '“If somebody asks, it fell off a cart. That is even true. We were standing next to the cart.”'; // prettier-ignore
      });
    const gives = SACKS * (price - Math.ceil(price / 3));
    if (st.bag.food >= SACKS && gives > 0 && crew.coin >= gives)
      act(`Sell them ${SACKS} in food, ${coins(gives)}`, () => {
        crews.deals(crew, st.bag, -SACKS);
        this.line = '“We do not ask either. That is what makes it such a pleasant trade.”';
      });
    if (st.bag.coin >= TREAT)
      act(`Leave ${TREAT} coin, for bread in the quarter`, () => {
        crews.treats(crew, st.bag, TREAT);
        this.line = '“They will know by tonight. They will think that it was us.” A short look. “It was us.”';
      });
    if (!crew.job && crew.men.length > 1)
      act('Say that you have work for them', () => {
        this.step = {};
        this.line = '“Then say it quietly.”';
      });
    else if (crew.job?.by.id === 'you') l.push({ text: '', small: 'They have your coin, and will do it in one of the next nights.' }); // prettier-ignore
    if (me.in)
      act('Give back the cloth', () => {
        crews.leaves(crew);
        this.line = 'It is folded, and put into a pocket. “It will be in this pocket,” they say.';
      }, true); // prettier-ignore
    else if (!crews.yours)
      act('Ask for the cloth', () => {
        if (me.n < JOIN) return void (this.line = '“You do not ask for it. You are around for a while, and you are useful, and then somebody has one left over.”'); // prettier-ignore
        crews.joins(crew);
        this.line = `It is tied ${WEARS[crew.how]}. “Now you can be seen from the other end of the street. That is good, and it is also what is wrong with it.”`; // prettier-ignore
      });
    return l;
  }
  #tells(crews, crew) {
    const { c } = this.at,
      H = c.thousand.houses,
      foes = crews.list.filter(o => o !== crew && crews.beef(crew, o) > 0.1).sort((a, b) => crews.beef(crew, b) - crews.beef(crew, a)), // prettier-ignore
      head = H.has(crew.head) ? H.person(crew.head).name : 'nobody';
    this.line = `“There are ${crew.men.length} of us. ${head} speaks for us.${foes.length ? ` ${up(foes[0].name)} are on the ${SIDES[foes[0].q]}, and they can stay there.` : ' We have nothing against anybody. Yet.'}”`; // prettier-ignore
    this.small = [
      crew.dear > 0.55 ? 'A window opens above you, and somebody lets down a jug on a string for them.' : crew.fear > 0.5 ? 'The shutters on this side of the street are closed.' : '', // prettier-ignore
      crew.band ? 'One of them has mud of the long road on both boots.' : '',
    ]
      .filter(Boolean)
      .join(' ');
  }
  // What for, against whom, and who is to be thanked for it.
  #hire(l, act, crews, crew, st) {
    const S = this.step,
      { court } = crews,
      back = () => act('Never mind', () => Object.assign(this, { step: null, line: '“Then we have not talked.”' }), true); // prettier-ignore
    if (!S.to) {
      for (const h of court.houses) {
        const p = court.head(h);
        if (p && !p.you) act(`The house of ${h.name}, whose head is ${p.name}`, () => ((S.to = h), (this.line = `“${h.name}. And what is to happen to them?”`))); // prettier-ignore
      }
      return back();
    }
    if (!S.way) {
      for (const [k, w] of Object.entries(DO))
        if (st.bag.coin >= WAYS[k]) act(`${up(w.label)}, ${WAYS[k]} coin`, () => ((S.way = k), (this.line = '“And if somebody has seen us, who was it?”'))); // prettier-ignore
      if (st.bag.coin < Math.min(...Object.values(WAYS))) l.push({ text: '', small: 'Whatever it is, it costs more than you have with you.' }); // prettier-ignore
      return back();
    }
    const go = as => {
      const J = crews.hires(crew, { from: st.bag, by: { id: 'you', name: 'Somebody on foot', house: null }, to: S.to.id, way: S.way, as: as?.id }); // prettier-ignore
      this.step = null;
      crews.trusts(crew, J ? 0.12 : 0);
      this.line = J
        ? `“In one of the next nights. You were never here.”${as ? ` Somebody is sent for cloth in the colour of ${as.name}.` : ''}`
        : '“Not now.”';
    };
    act('Nobody has seen anything', () => go(null));
    for (const o of crews.list) if (o !== crew) act(`It was ${o.name}`, () => go(o));
    back();
  }
}
