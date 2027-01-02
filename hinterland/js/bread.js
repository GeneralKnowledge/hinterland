// Bread for the enemy. There is a war (base/trade.js), and because of it a town that goes hungry; and not far off, on the other side, a town that has
// bread. Somebody there bakes at night and has a sister in the wrong town. On the road between them is a captain who has understood that hungry
// people open gates, and that nobody has to climb a wall then. Outside the hungry town sits somebody who has to say when.
//
// All of them are right. The bread is real bread, out of one store and into the other. If none gets through, the gate is opened, player or no player;
// and somebody from the hungry town may well have set out by themselves (jobs.js), and may well come back with a sack.
import { bearing } from 'base/world.js';
import { shares, WEALD, VERDURE } from './lands.js';
import { D, any, wind, seat } from './asking.js';
import { Story } from './story.js';

const SACK = 14, // one person's load
  ENOUGH = 10, // what it takes for a town to go on
  PATIENCE = 9, // days until the gate is opened, if nobody brings anything
  LINGER = 5,
  ROLES = {
    baker: { id: 500110, born: -41, dye: 6, act: 'idle-foldarms', side: t => t.foe, title: t => `${t.name.baker}, with flour on both arms` }, // prettier-ignore
    captain: { id: 500111, job: 'guard', born: -48, act: 'idle-foldarms', men: 2, side: t => t.foe, title: (t, o) => `Captain ${t.name.captain}, of ${o.city(t.foe)}` }, // prettier-ignore
    elder: { id: 500112, born: -67, dye: 5, sit: 1, side: t => t.side, title: (t, o) => `${t.name.elder}, who has the key of ${o.town.name}` }, // prettier-ignore
  };

export class Bread extends Story {
  constructor(g, o) {
    super(g, 'bread', ROLES, o);
  }
  city(side) {
    return this.trade.set.sides[side].name;
  }
  get town() {
    return this.trade.node[this.t.node];
  } // the hungry one
  get store() {
    return this.trade.s.nodes[this.t.node];
  }
  get other() {
    return this.trade.node[this.t.from];
  }
  get larder() {
    return this.trade.s.nodes[this.t.from];
  }
  // Somebody of the hungry town who has gone to ask for themselves.
  get doer() {
    const { t } = this;
    return this.trade.jobs?.s.list.findLast(
      j => j.node === t.node && j.kind === 'bread' && j.day > t.began - 3,
    );
  }
  get war() {
    return this.trade.atWar(this.t.side, this.t.foe);
  }

  // ---- finding one that is true
  find() {
    const { trade, g, day } = this,
      { s, set } = trade;
    if (!s.war) return false;
    const l = [];
    for (const n of set.nodes) {
      const N = s.nodes[n.id];
      if (n.kind !== 'town' || N.folk < 8 || N.hunger < 0.2 || !s.war.of.includes(N.side)) continue;
      if (day - (N.pleaded ?? -99) < 50) continue;
      const foe = s.war.of.find(o => o !== N.side),
        y = trade.nearNode(n, q => q.kind === 'town' && s.nodes[q.id].side === foe && s.nodes[q.id].stock.food >= 20 && !!trade.route(q.id, n.id)); // prettier-ignore
      if (!y || D(y, n) > 4500) continue;
      const w = shares(n.x, n.z);
      l.push([D(n, g.st) * (w[WEALD] > 0.6 || w[VERDURE] > 0.6 ? 1 : 1.4) + 0.4 * D(y, n), n, y, foe]);
    }
    for (const [, n, y, foe] of l.sort((a, b) => a[0] - b[0])) {
      const not = this.all.book.flatMap(t => [t, ...Object.values(t.at ?? {})]).filter(o => Number.isFinite(o?.x)), // prettier-ignore
        sit = (at, to, o) => {
          const c = seat(g, trade, at, to, { ...o, not, clear: true });
          if (c) not.push(c);
          return c;
        },
        at = {
          baker: sit(y, n, { from: 62, to: 160, best: 90, off: 5 }),
          elder: sit(n, y, { from: 62, to: 160, best: 90, off: 5 }),
        };
      if (!at.baker || !at.elder) continue;
      const S = s.sides[foe];
      if (S.men > 14) at.captain = sit(n, y, { from: 300, to: 1200, best: 420 });
      if (at.captain) S.men -= 3;
      const N = s.nodes[n.id];
      N.pleaded = Math.floor(day); // (`told` is for stores() in base/trade.js)
      if (at.captain) N.sat = day + PATIENCE + 1; // nobody storms what is about to open by itself
      const names = [n.name, y.name];
      for (let i = 0; i < 4; i++) names.push(trade.name('errands', names));
      this.t = { k: s.next++, node: n.id, from: y.id, side: N.side, foe, began: day, at, name: Object.fromEntries(Object.keys(ROLES).map((r, i) => [r, names[i + 2]])), sister: names[5], met: {}, slain: {}, load: 0, came: 0 }; // prettier-ignore
      return true;
    }
    return false;
  }

  here(r) {
    const { t, day } = this;
    if (!super.here(r) || (t.over && day > t.over + LINGER)) return false;
    if (r === 'captain') return !t.stood;
    if (r === 'baker') return !(t.taken && day > t.taken);
    return true;
  }
  slain(r) {
    const { t, trade } = this,
      side = ROLES[r].side(t);
    this.want(side, r === 'captain' ? 3 : 1.5, t.at[r]);
    if (r === 'captain') {
      t.stood = this.day;
      trade.s.sides[t.foe].men += 2;
    } else {
      const N = r === 'baker' ? this.larder : this.store;
      N.folk = Math.max(1, N.folk - 1);
    }
    this.note('killed', r === 'elder' ? t.node : t.from, { by: 'you', to: r === 'elder' ? t.node : t.from, name: t.name[r] }); // prettier-ignore
  }

  // ---- what is done with it
  #like(side, v) {
    bearing.of?.add(side, v);
  }
  // Bread that has got there, from whoever.
  #came(n, by) {
    const { t, store } = this;
    t.came += n;
    t.by ??= by;
    t.cameDay = this.day;
    store.stock.food += n;
    if (t.came >= ENOUGH) store.sat = 0; // so it is going to be the wall after all
    store.hunger = Math.max(0, store.hunger - 0.04 * n);
    store.loyal = Math.min(1, store.loyal + 0.06);
    this.note('bread given', t.node, { by: t.said ? t.from : by, to: t.node, name: t.name.elder, war: true, n, w: 2 }); // prettier-ignore
  }
  // The baker is found out: by a name that was said to the wrong person, or that was passed on by people who only meant to be grateful.
  #found(soon) {
    const { t } = this;
    if (t.taken || t.slain.baker) return;
    t.taken = this.day + soon;
    this.larder.loyal = Math.max(0, this.larder.loyal - 0.15);
  }

  // ---- what they say
  baker() {
    const { t, store } = this,
      n = this.town.name,
      text = [],
      replies = [];
    if (t.opened)
      return { text: [`${n} has opened its gate. So we are all one town now, and I can send ${t.sister} bread, and there is no hurry any more.`, 'I keep saying that. There is no hurry any more.'], replies }; // prettier-ignore
    if (!this.war)
      return {
        text: [`It is over, they say. The war. I went to look at the road, and it is a road.`],
        replies,
      };
    if (t.token) {
      text.push(`That is ${t.sister}'s. She has had that spoon since we were four. Where did you... She gave it to you.`); // prettier-ignore
      replies.push([
        'Give the wooden spoon',
        () => {
          t.token = false;
          t.thanked = this.day;
          this.#like(t.foe, 0.12);
          const { st } = this.g;
          st.bag.food += 10;
          st.bag.coin += 10;
          return ['Then she has eaten something. You do not give your spoon away until you have eaten something.', 'Ten of bread, and ten in coin. It was for the tax. I have decided that somebody else can pay the tax.']; // prettier-ignore
        },
      ]);
      return { text, replies };
    }
    if (t.thanked) return { text: ['Go on. I have dough on the table, and you never saw it.'], replies };
    if (t.lost)
      return {
        text: ['It did not arrive. I would have heard. I am not going to ask you what it tasted like.'],
        replies,
      };
    if (t.load) {
      text.push(
        `${n} is ${wind(t.at.baker, this.town)} of here. There is a captain on that road, by day and by night, but by night they sit round their fire and look into it.`,
        'You cannot see anything, when you have been looking into a fire.',
      );
      return { text, replies };
    }
    if (t.came >= ENOUGH) {
      text.push(
        t.by === 'you'
          ? 'It got there. I know it did, because nobody has told me anything, and they would have.'
          : 'Somebody came. From there. Stood at the back door and could not say it, so I said it, and then we filled the sack.',
      );
      return { text, replies };
    }
    if (this.fresh || !t.heard)
      text.push(
        'If anybody asks, I am out here because of the heat. From the oven.',
        `I have a sister in ${n}. ${t.sister}. She married there, when it was only a village and not the enemy. They have ${store.hunger > 0.5 ? 'nothing left' : 'very little left'}. ${Math.round(store.folk)} people, and every one of them used to buy from me.`,
        'I bake at night. There is always a sack that nobody has counted.',
      );
    else text.push('Still hot in there.');
    t.heard = true;
    replies.push(
      [
        'Take the sack',
        () => {
          const k = Math.min(SACK, Math.floor(this.larder.stock.food - 4));
          if (k < 4) return ['It is gone. The quartermaster was here. He counted.', 'Come back when he has forgotten.']; // prettier-ignore
          this.larder.stock.food -= k;
          t.load = k;
          t.got = this.day;
          this.g.one.play('pick-up', {});
          return [
            `Outside ${n} there is one who sits by the road with the key. Give it to them, and do not say my name. Not to be modest. There is a rope for it.`,
            'And do not go past that captain with it on your back in the daylight.',
          ];
        },
      ],
      [
        '“They are the enemy.”',
        () => [
          `Yes. I have seen them. One of them cannot say his s properly, and another one owes me for eleven loaves.`,
          `I do not mind being at war. I only mind doing it to ${t.sister}.`,
        ],
      ],
    );
    return { text, replies };
  }

  captain() {
    const { t, trade, store } = this,
      n = this.town.name,
      text = [],
      replies = [],
      host = Math.min(24, Math.floor(trade.s.sides[t.foe].men * 0.4));
    if (this.g.roads.opinion(t.foe) < -0.45)
      return { text: ['Take one more step, and I shall have to stand up.'], replies };
    if (t.opened)
      return { text: [`They opened it this morning. An old one came out with the key on a cushion. Nobody is dead.`, 'Say what you like about me. Nobody is dead.'], replies }; // prettier-ignore
    if (!this.war)
      return { text: ['Peace. We are waiting for somebody to come and tell us what one does.'], replies };
    if (this.fresh || !t.briefed)
      text.push(
        `That is ${n} over there. We are not going to do anything to it. We are going to sit here.`,
        `When people are hungry enough they open the gate, and I walk in, and nobody has to climb anything. I have climbed a wall with ${host} people. I came down on the other side with nine.`,
      );
    else
      text.push(
        t.came >= ENOUGH
          ? 'They have smoke from their ovens over there. Somebody is feeding them. So it is going to be the wall, after all.'
          : any(
              [
                'Still shut. It will not be long.',
                'You can hear them, some nights. They sing. It is worse than if they did not.',
              ],
              Math.floor(this.day * 2),
            ),
      );
    t.briefed = true;
    if (t.load) {
      text.push('What is in the sack?');
      replies.push(
        [
          'Hand over the sack',
          () => {
            const k = t.load;
            t.load = 0;
            t.lost = true;
            trade.s.nodes[trade.set.sides[t.foe].seat].stock.food += k;
            this.#like(t.foe, 0.12);
            return ['Still warm.', `I will not ask who bakes at this hour. Yes, I will. But I will ask somebody else. Go home.`]; // prettier-ignore
          },
        ],
        [
          '“Washing.”',
          () => {
            if (t.lied) return ['You said.'];
            t.lied = true;
            if (
              (trade.s.sides[t.foe].commander?.just ?? trade.s.sides[t.foe].ruler?.just ?? 0.5) > 0.45 ||
              this.g.roads.opinion(t.foe) > 0.2
            ) {
              // prettier-ignore
              t.passed = true;
              return ['Washing.', 'It smells very good, for washing. Go on, then. I have been looking into the fire, and I cannot see a thing.']; // prettier-ignore
            }
            t.load = 0;
            t.lost = true;
            this.#like(t.foe, -0.1);
            this.want(t.foe, 0.5, t.at.captain);
            return [
              'Then you will not mind if it gets wet.',
              'They have taken the sack, and emptied it into the ditch.',
            ];
          },
        ],
      );
    }
    if (t.met.baker && !t.taken && !t.slain.baker && !t.informed)
      replies.push([
        '“I know who sends them bread.”',
        () => {
          t.informed = true;
          this.#found(0.4);
          this.#like(t.foe, 0.16);
          this.#like(t.side, -0.1);
          bearing.of?.wicked(0.2);
          this.g.st.bag.coin += 22;
          this.note('informed on', t.from, { by: 'you', to: t.from, name: t.name.baker, w: 2 });
          return [
            `${t.name.baker}? I have eaten that bread.`,
            '22 in coin. It is a fixed sum, so there is no use in looking at me like that. I did not fix it.',
          ];
        },
      ]);
    replies.push([
      '“There are children in there.”',
      () => [
        `Nineteen. I asked.`,
        `If I go over the wall, I shall meet some of them on the stairs. If I sit here, they will be thin. You tell me which, and I will do it. Nobody ever tells me which.`,
      ],
    ]);
    if (t.said && !t.moved && t.came >= ENOUGH)
      replies.push([
        '“They know your own people fed them.”',
        () => {
          t.moved = this.day;
          if (!t.hanged) t.taken = 0;
          store.sat = this.day + 40;
          for (const [a, b] of [
            [t.side, t.foe],
            [t.foe, t.side],
          ]) {
            trade.regard(a, b, 0.2);
            trade.s.sides[a].weary += 0.3; // a war ends when both have had enough of it (trade.js)
          }
          return [
            'Do they.',
            ...(t.hanged ? [`We took ${t.name.baker} away for that. I signed it.`] : []),
            `Then I would like to see somebody make mine climb that wall. I would like to see somebody make me. I am going to write a letter to ${this.city(t.foe)}, and it is going to be short.${t.hanged ? '' : ' And nobody here is going to ask who bakes at night.'}`,
          ];
        },
      ]);
    if (store.hunger < 0.12 && !t.load && t.came < ENOUGH)
      text.push(
        'They do not look as thin as they did. I do not know why, and I shall have to say so in writing.',
      );
    return { text, replies };
  }

  elder() {
    const { t, store } = this,
      { bag } = this.g.st,
      n = this.town.name,
      J = this.doer,
      left = Math.max(1, Math.ceil(t.began + PATIENCE - this.day)),
      text = [],
      replies = [];
    if (t.opened)
      return { text: ['I carried it out myself. The key. They had a cushion for it.', `They gave us soup. It was good soup. I hope I never eat anything as good as that again.`], replies }; // prettier-ignore
    if (!this.war) return { text: [`They have stopped. Just like that. We need not decide anything. I had decided, too.`], replies }; // prettier-ignore
    const give = (m, sack) => () => {
      if (sack) t.load = 0;
      else bag.food -= m;
      this.#came(m, 'you');
      this.#like(t.side, 0.22);
      bearing.of?.wicked(-0.2);
      this.g.kind?.(this.town);
      t.fromBaker = sack;
      return t.came >= ENOUGH
        ? ['Is that... Put it down there. No, there. Let me put my hand on it.', `The gate stays shut. You may tell anybody you meet.`] // prettier-ignore
        : ['It is something. It is a day. I will put it down as a day.'];
    };
    if (t.came >= ENOUGH) {
      if (t.by === 'you' && !t.paid) {
        text.push('They are asking me who it was from. They want to know whom to thank.');
        if (t.fromBaker) {
          replies.push(
            [
              `“${t.name.baker} sent it, in ${this.other.name}.”`,
              () => {
                t.said = this.day;
                t.token = true;
                this.trade.regard(t.side, t.foe, 0.12);
                this.#found(2.5); // they mean well. They tell everybody.
                return [
                  `${t.name.baker}! ${t.sister}'s own... Everybody has to hear this. From over there! I will have it called out in the square.`,
                  `Wait. ${t.sister} wants you to have this, to take back. It is a wooden spoon. She says you need not explain it.`,
                  ...this.#coat(),
                ];
              },
            ],
            [
              '“I was told not to say.”',
              () => {
                t.kept = this.day;
                t.token = true;
                return [
                  'Then I shall not ask. I am old, I know what it means when somebody is told not to say.',
                  `But there is one here who smelled the sack, and went and got this, and is crying. ${t.sister}. It is a wooden spoon. She says whoever baked it will know.`,
                  ...this.#coat(),
                ];
              },
            ],
          );
        } else replies.push(['“From me.”', () => ((t.kept = this.day), ['From you. Just like that.', ...this.#coat()])]); // prettier-ignore
      } else
        text.push(
          t.by === 'you'
            ? 'We are eating slowly. I had to tell them to eat slowly. It was a pleasure to have to say it.'
            : `${J?.name ?? 'One of ours'} went over there, to them, and asked. And they gave it. I have been sitting here all morning trying to be angry at them.`,
        );
      return { text, replies };
    }
    if (this.fresh || !t.told)
      text.push(
        `You can go in, if you like. There is nothing to buy.`,
        `The men of ${this.city(t.foe)} took what was on the farms. I have the key here. There are ${Math.round(store.folk)} people in there, and they have asked me to say when.`,
        `I have said ${left === 1 ? 'tomorrow' : `in ${left} days`}. Then I open the gate, and we belong to somebody else. I have been trying to remember whether it matters.`,
      );
    else
      text.push(
        left === 1 ? 'Tomorrow, then.' : `${left} days. I did not think I would be somebody who counts.`,
      );
    t.told = true;
    if (J && J.stage !== 'over' && J.stage !== 'yours')
      text.push(`${J.name} has gone to ask for some. In ${this.trade.node[J.to].name}. I said they would not give us any. I said it very loudly, so that I would not have to say good luck.`); // prettier-ignore
    if (t.load) {
      replies.push([`Give them the sack`, give(t.load, true)]);
      replies.push([
        '“What is it worth to you?”',
        () => {
          const k = t.load;
          t.load = 0;
          this.#came(k, 'you');
          t.paid = this.day;
          this.g.st.bag.coin += 30;
          this.#like(t.side, -0.12);
          bearing.of?.wicked(0.3);
          return ['...', 'Rings, mostly. 30 in coin, when you have melted them. Put it down there, and go.'];
        },
      ]);
    } else if (bag.food >= 4) {
      const m = Math.min(SACK, Math.floor(bag.food));
      replies.push([`Give ${m} of your own food`, give(m, false)]);
    }
    replies.push(
      [
        '“What happens if you open it?”',
        () => [
          'They come in. They are quite polite, I hear, if nobody has been killed yet. And then we pay our tax in another direction.',
          `And ${this.city(t.side)} will say that we were cowards. They have eaten this week, in ${this.city(t.side)}.`,
        ],
      ],
      [
        '“Open it now. Why wait?”',
        () => [
          'I do ask myself.',
          'I think it is because somebody might come. It is a very stupid reason. I have it every morning.',
        ],
      ],
    );
    return { text, replies };
  }
  #coat() {
    const { t } = this,
      { st } = this.g;
    t.paid = this.day;
    if (!st.coat) {
      st.wear = 48;
      st.coat = { name: `a coat from the wall of ${this.town.name}`, soft: 0.72 };
      return ['And this. It hung by the gate. Whoever wore it does not need it, and I should like it to be on somebody who comes when nobody is coming.', 'You have been given a coat of iron rings.']; // prettier-ignore
    }
    st.bag.coin += 20;
    return ['And this went round, in a hat. 20 in coin. Do not say anything. They will hear you, and then they will want to say something too.']; // prettier-ignore
  }

  says(o) {
    if (o.p.keeps !== 'bread') return null;
    const r = o.p.role;
    return !r
      ? any(['Talk to the captain.', 'I had bread this morning. I went behind a tree to eat it.'], o.p.id)
      : { baker: 'It is the heat. From the oven.', captain: 'Where are you going with that? With nothing? Good.', elder: 'You need not hurry past. We do not bite. We have thought about it.' }[r]; // prettier-ignore
  }
  rumour(n) {
    const { t } = this;
    if (!t || t.over || n % 4 !== 1) return null;
    const a = this.town.name;
    return any(
      [
        `There is no smoke from the ovens in ${a}. You can see that from the hill.`,
        `They are sitting in front of ${a}, waiting. That is a whole war now, sitting down.`,
        `Somebody in ${this.other.name} buys a great deal of flour, for a town that size.`,
      ],
      n,
    );
  }
  notes() {
    const { t } = this;
    if (!t || t.over) return [];
    const n = this.town.name,
      l = [];
    if (t.load)
      l.push(`You have a sack of bread from ${this.other.name}, for ${n}. ${t.met.captain ? `Captain ${t.name.captain} is on the road between them.` : 'There is said to be a captain on the road between them.'}`); // prettier-ignore
    else if (t.token && t.hanged)
      l.push(`You have a wooden spoon that belongs to ${t.sister}. There is nobody in ${this.other.name} to give it to any more.`); // prettier-ignore
    else if (t.token)
      l.push(`You have a wooden spoon that belongs to ${t.sister}. ${t.name.baker} in ${this.other.name} would know it.`); // prettier-ignore
    else if (t.came < ENOUGH && t.met.elder)
      l.push(
        `${n} has nothing to eat. ${t.name.elder} will open the gate to ${this.city(t.foe)} if nobody comes.`,
      );
    else if (t.met.baker && t.came < ENOUGH && !t.lost)
      l.push(`${t.name.baker} in ${this.other.name} has a sack that nobody has counted, for ${n}.`);
    if (t.met.captain && !t.stood && t.came < ENOUGH)
      l.push(`Captain ${t.name.captain} is waiting for ${n} to get hungry enough.`);
    return l;
  }
  load() {
    const { t } = this;
    return t?.load ? 'a sack of warm bread' : t?.token ? 'a wooden spoon' : null;
  }
  go(who = 'baker') {
    return this.goTo(
      who,
      1100,
      'Three years went by. There was no war that made anybody hungry.',
      n => `${n === 1 ? 'A day' : `${n} days`} went by before there was a war, and a town without bread.`,
    );
  }

  // ---- what becomes of it, whether or not anybody is looking
  update(dt) {
    if ((this.wait -= dt) > 0 || !this.trade) return;
    this.wait = 1;
    const { t, g, trade, day } = this,
      { st } = g;
    if (!t) {
      if ((this.looked ?? -9) + 0.3 < day || this.looked > day) {
        this.looked = day;
        this.find();
      }
      return;
    }
    if (t.over) {
      if (
        day > t.over + LINGER * 3 ||
        (day > t.over + LINGER && Object.values(t.at).every(a => !a || D(a, st) > 200))
      )
        this.t = null; // also when somebody lives next to where they stood
      return;
    }
    const J = this.doer;
    if (J && !t.asked && J.to === t.from && J.stage === 'out' && !t.taken) {
      t.asked = true;
      J.help = (J.help ?? 0) + 0.45; // whoever knocks at that back door does not have to say very much
    }
    if (J?.how === 'done' && !t.counted) {
      t.counted = true;
      t.came += J.got ?? 0;
      t.by ??= J.name;
    }
    // Past the captain, by day, with a sack.
    if (t.load && this.here('captain') && !t.passed) {
      const d = D(t.at.captain, st),
        dark = day % 1 > 0.7;
      if (d < 26 && !dark && !t.stopped && !g.busy()) {
        t.stopped = day;
        this.hint('“You. With the sack. Come here a moment.”', 7);
      }
      if (t.stopped && d > 75 && !t.ran) {
        t.ran = true;
        this.#like(t.foe, -0.12);
        this.want(t.foe, 0.9, t.at.captain);
        this.hint('Behind you somebody has stood up, and is writing something down.', 7);
      }
    }
    if (t.load && day > t.got + 7) {
      st.bag.food += t.load; // it is theirs by now, and everybody knows what that means
      t.load = 0;
      t.lost = true;
    }
    if (t.taken && !t.hanged && day > t.taken) {
      t.hanged = true;
      this.larder.folk = Math.max(1, this.larder.folk - 1);
      this.note('taken away', t.from, { by: t.foe, to: t.from, name: t.name.baker, node: t.node, w: 2 });
    }
    if (
      !t.opened &&
      this.war &&
      this.store.side === t.side &&
      day > t.began + PATIENCE &&
      t.came < ENOUGH &&
      this.here('captain')
    ) {
      // prettier-ignore
      t.opened = day;
      trade.open(t.node, t.foe);
    }
    if (this.store.side !== t.side && !t.opened) t.opened = day; // somebody else has settled it, with ladders
    const settled =
      t.opened ||
      !this.war ||
      (t.came >= ENOUGH &&
        !(t.token && !t.hanged) &&
        !(t.taken && !t.hanged) &&
        (t.by !== 'you' || t.paid) &&
        !(t.said && !t.moved && day < t.said + 4));
    if (settled || day > t.began + 20) {
      t.over = day;
      if (this.here('captain')) trade.s.sides[t.foe].men += 3;
    }
  }
}
