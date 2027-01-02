// Behind locked doors: the sheds of base/folk.js as they stand by the road, the keys to them, and how one can find out what is in them. Part of needs.js.
//
// A shed is there whether or not anybody has lost a key to it. What gives it away: grain on the ground in front of the door, a new lock, a neighbour who
// couldn't sleep, a guard who has been given something to eat. A neighbour may take one person for another, so it is as well to go and look.
//
// st.task (kind 'needs') keeps { heard: { shed: { name, from } }, open: { shed: day } }.
import { bearing } from 'base/world.js';
import { GOODS, SMALL } from 'base/needs.js';
import { D } from './asking.js';

// What is there, once the door is open.
const BEHIND = {
  savings: n => [
    `A pot, with a child's shirt round it. ${n} in coin, most of it very small. Somebody has written on the lid what it is for, and crossed it out, and written it again.`,
  ],
  price: (n, dear) => [
    `Sacks. Up to the roof. ${n} measures of grain${dear ? ', and out there they are counting slices' : ''}.`,
    'Somebody has written on the wall what a loaf costs, every day. It goes up. Beside the last one there is a small drawing of a sun.',
  ],
  family: n => [
    `Sacks, ${n} measures of grain, and a list of who eats how much. They are all children's names. One is crossed out, with a date from last winter.`,
  ],
  loot: (n, dear, from) => [
    `A pot, with a child's shirt round it, and ${n} in coin. ${from ? `On the lid it says what it is for. It is signed ${from}.` : ''}`,
    'This is not the shed of anybody called that.',
  ],
  nothing: () => [
    'A chair. A rake. A jar with buttons in it.',
    'You look behind the chair. There is nothing behind the chair.',
  ],
};
// Why a place has too little of something: that is what there is to say when nobody has done anything.
const SHORT = {
  eggs: 'The hens have had a bad week. They come and go, hens, in their minds.',
  fish: "The nets have come up empty. It happens. The fish are somewhere else, being somebody else's supper.",
  tea: 'Nobody grows tea near here. It comes in a basket, and the basket has not come.',
  carrots: 'The ground is as hard as a table. The carrots are there. They are only very short.',
  milk: 'It turns so quickly, in this weather. By the time it is here it is an opinion.',
  cheese: 'The cows are dry. It will come back. It is not a thing one can talk a cow into.',
  onions: 'They have gone soft. One went, and told the others.',
  cabbages: 'It was the caterpillars. They are very beautiful, in the end, and that is no help at all.',
  honey: 'The bees have not been right.',
  wax: 'It has all gone into candles, and the candles have gone where candles go.',
  mushrooms: 'It has not rained. That is the whole story, with mushrooms.',
};

export class Sheds {
  constructor(wants) {
    this.w = wants;
    this.g = wants.g;
  }
  get needs() {
    return this.w.needs;
  }
  get folk() {
    return this.needs.people;
  }
  // The ones that stand somewhere near.
  get list() {
    const ids = new Set((this.w.here ?? []).map(n => n.id));
    return (this.needs?.s.sheds ?? []).filter(o => ids.has(o.node) && o.at);
  }
  owner(o) {
    return this.folk.person(o.who)?.name ?? 'somebody';
  }
  // The ask for the key that the traveller has, if it opens this one.
  key(o) {
    return this.needs.s.asks.find(a => a.kind === 'key' && a.shed === o.id && a.found && !a.given);
  }
  spilt(o) {
    return o.holds === 'grain' || o.had?.[0] === 'grain';
  }
  isOpen(o) {
    return !!(o.over || this.w.t.open?.[o.id]);
  }

  // A place for the next one that has none, and for whoever stands in front of it. True if there was something to do.
  settle(n, sit) {
    const { asks, sheds } = this.needs.s;
    for (const o of sheds)
      if (
        o.node === n.id &&
        o.at === undefined &&
        (o.holds !== 'savings' || asks.some(a => a.shed === o.id))
      ) {
        const p = sit(n, { off: 14, best: 110, clear: 4 });
        o.at = p ? { ...p, yaw: p.yaw + Math.PI } : 0;
        return true;
      }
    for (const a of asks) {
      if (a.node !== n.id || a.over || !a.shed) continue;
      const o = this.folk.shed(a.shed);
      if (!o?.at) continue;
      a.at ||= { ...this.w.beside(o.at, 3, 9), yaw: o.at.yaw - Math.PI };
      if (a.kind === 'key' && !a.lie) {
        this.#lose(a);
        return true;
      }
    }
    return false;
  }
  // Where the key lies: some way along the road.
  #lose(a) {
    const { trade } = this.w,
      q = trade.nearest(a.at.x, a.at.z),
      m = 45 + 70 * ((a.id * 0.618) % 1),
      p = trade.on(q.i, q.m + m < trade.ways[q.i].long ? q.m + m : Math.max(0, q.m - m));
    a.lie = { x: p.x + 1.3, z: p.z + 0.6, yaw: a.id };
  }
  // Whoever has been robbed by the traveller goes to look, sooner or later. What was never theirs they can't complain of.
  update() {
    for (const o of this.needs.s.sheds) {
      if (!o.cry || this.w.day < o.cry + 0.4 || this.needs.s.asks.some(a => a.kind === 'key' && a.shed === o.id && !a.over)) continue; // prettier-ignore
      delete o.cry;
      const p = this.folk.person(o.who);
      if (p && !p.gone) this.needs.robbed(o, p, 'you');
    }
  }
  props(put) {
    for (const a of this.w.asks) if (a.lie && !a.found && !a.over) put('key' + a.id, 'lost', a.lie);
    for (const o of this.list) {
      const open = this.isOpen(o);
      put('shed' + o.id + (open ? 'o' : ''), 'locker', o.at, { open });
      if (this.spilt(o)) put('spilt' + o.id, 'spilt', this.w.beside(o.at, 0.4, 1.9)); // sacks leave a trail, and nobody sweeps at night
    }
  }
  hands(st, l) {
    const { w, g } = this;
    for (const a of w.asks)
      if (a.lie && !a.found && !a.over && D(a.lie, st) < 2.4)
        l.push({
          d: 0.05,
          label: 'Pick up the key',
          act: () => {
            a.found = w.day;
            a.until += 3;
            g.one.play('pick-up', {});
            g.roads.works.wait = 0;
            w.hint(a.met ? `A key, with a rag on it. It is ${a.name}'s.` : 'A key, with a rag on it. Somebody will be looking for that. And somewhere there is a door.', 7); // prettier-ignore
          },
        });
    for (const o of this.list) {
      if (D(w.beside(o.at, 0, 1.4), st) > 2.3) continue;
      const open = this.isOpen(o),
        a = this.key(o);
      l.push(
        a || open
          ? {
              d: 0.05,
              label: open ? 'Look behind the door' : 'Try the key',
              act: () => w.talk(() => ({ name: 'Behind the door', ...this.behind(o) })),
            }
          : { d: 0.06, label: 'Look at the shed', act: () => w.hint(this.#outside(o), 7) },
      );
    }
  }
  #outside(o) {
    if (this.spilt(o)) {
      if (o.n >= 1) (this.w.t.heard ??= {})[o.id] ??= { name: null }; // whose it is, somebody else will know
      return 'It is locked. There is grain on the ground in front of the door, and two pigeons, who look guilty.';
    }
    if (o.holds === 'loot') return 'It is locked. The lock is new. Everything else about it is very old.';
    return 'A shed. It is locked. There is nothing to see, and you have seen it.';
  }

  // The door is open. Nobody is looking, or it is nobody's business who is.
  behind(o) {
    const { w, g, folk } = this,
      n = w.trade.node[o.node],
      { bag } = g.st,
      many = Math.floor(o.n),
      replies = [],
      kind = many < 1 ? 'nothing' : o.holds === 'grain' ? o.why : o.holds;
    (w.t.open ??= {})[o.id] ??= w.day;
    g.roads.works.wait = 0;
    if (o.thief || o.over) return { text: ['There is a chair, and a nail in the wall.'], replies };
    const text = BEHIND[kind](many, this.needs.price(n.id, 'food') > 1.7, folk.person(o.from)?.name);
    if (kind === 'nothing') return { text, replies };
    this.hear(o, this.owner(o)); // seen, not told
    replies.push([
      o.holds === 'grain' ? 'Take the grain' : 'Take the pot',
      () => {
        bag[o.holds === 'grain' ? 'food' : 'coin'] += many;
        bearing.of?.wicked({ savings: 0.35, family: 0.3 }[kind] ?? 0.12);
        if (kind === 'savings' || kind === 'family') o.cry = w.day;
        o.had = [o.holds, many];
        o.n = 0;
        o.holds = 'nothing';
        o.thief = 'you';
        return ['It is very quiet in here. You pull the door shut behind you, as if that made a difference.'];
      },
    ]);
    if (o.holds !== 'savings')
      replies.push([
        `Call the people of ${n.name}`,
        () => {
          const { why, holds } = o,
            name = this.owner(o),
            from = folk.person(o.from)?.name;
          folk.open(o, 'you');
          w.like(n, 0.14);
          bearing.of?.wicked(-0.08);
          g.kind?.(n);
          return this.#opened(name, holds, why, many, from);
        },
      ]);
    replies.push(['Leave it, and lock the door', () => ['The key turns the other way just as easily.']]);
    return { text, replies };
  }
  #opened(name, holds, why, n, from) {
    if (holds === 'loot')
      return [
        `${n} in coin, in the same pot. ${from ? `${from} has it back, and is counting it, and crying, and has to start again.` : ''}`,
        `${name} went in the night. Nobody saw where to.`,
      ];
    return why === 'price'
      ? [
          `They came one at a time, and then all together. Nobody shouted. ${n} measures of grain.`,
          `${name} said that it was only business. Then ${name} looked at the faces, and went to pack.`,
        ]
      : [
          `It was for ${name}'s children. There was a list. They were left a third of it, and the rest was taken, and nobody could look at anybody.`,
          '“It was right,” somebody says. They keep saying that it was right.',
        ];
  }

  // ---------------------------------------------------------------- who knows what
  hear(o, name, from) {
    ((this.w.t.heard ??= {})[o.id] ??= { name, from }).name = name;
  }
  // What the traveller has heard of or seen, as long as there is something in it: { shed, name, from }.
  heard(node) {
    return Object.entries(this.w.t.heard ?? {})
      .map(([id, h]) => ({ shed: this.folk.shed(+id), ...h }))
      .filter(h => h.shed && !h.shed.over && h.shed.n >= 1 && (!node || h.shed.node === node));
  }
  // Asked what goes on here. They say what they have seen, or think they have, unless it is about a friend. Mostly nothing goes on.
  gossip(a) {
    const { folk, needs } = this,
      p = folk.person(a.who),
      seen = this.w.strays.gossip(a),
      own = p && needs.s.sheds.some(o => o.who === p.id && !o.over && o.n >= 1 && ['grain', 'loot'].includes(o.holds)), // prettier-ignore
      k = p && folk.knows(p)[0],
      other = k && folk.at(a.node).find(q => q.name === k.name);
    if (seen) return seen;
    if (other && folk.tie(p, other) > 0.5 && a.how !== 'you')
      return ['Nothing. Nothing at all. Why do you ask? Has somebody said something?'];
    if (k) {
      this.hear(k.shed, k.name, a.name);
      return k.shed.holds === 'grain'
        ? [
            `I could not sleep, and I looked out, and there went ${k.name}, with a sack, to that shed by the road. And then again. I think it was ${k.name}. It was dark, and it was a big sack.`,
          ]
        : [
            `${k.name} has a new coat. I am only saying that it is a very good coat, and that last week there was no coat.`,
          ];
    }
    if (own)
      return [
        'Here? Nothing. I sleep very well. Everybody should mind their own shed. Their own business, I mean.',
      ];
    if (needs.price(a.node, 'food') > 1.7)
      return ['There is not enough bread, and nobody can tell me why. Perhaps it is only a bad year. Somebody ought to count the sacks.']; // prettier-ignore
    const short = SMALL.filter(g => needs.price(a.node, g) / GOODS[g].coin > 2);
    return [short.length ? SHORT[short[a.id % short.length]] : 'Nothing. It is very nice. We are all a little afraid that it will not last.']; // prettier-ignore
  }
  ask(a) {
    return ['“What goes on here?”', () => this.gossip(a)];
  }
  // A guard has had something to eat, and has been standing here at night. He says what he saw, and he is right. Null if there was nothing.
  watch(a) {
    const o = this.needs.s.sheds.find(o => o.node === a.node && !o.over && o.n >= 1 && ['grain', 'loot'].includes(o.holds)); // prettier-ignore
    if (!o) return null;
    this.hear(o, this.owner(o), a.name);
    return `There is a shed along the road, and at night I have watched ${this.owner(o)} go there ${o.holds === 'grain' ? 'with sacks, and come back without' : 'with a lamp, and look round first'}. I guard the road. Nobody has told me to guard the sheds.`; // prettier-ignore
  }
  // To somebody who can do something about it.
  accuse(a, holds) {
    const { folk, w, g } = this,
      n = w.node(a);
    return this.heard(a.node)
      .filter(h => !holds || h.shed.holds === holds)
      .map(h => [
        h.name ? `“Look in ${h.name}'s shed.”` : '“There is grain on the ground, in front of a locked shed.”',
        () => {
          const { why, n: many, from } = h.shed,
            what = h.shed.holds,
            owner = this.owner(h.shed);
          if (h.shed.who === a.who)
            return [
              'That one? I have been in that one. I looked myself. Pigeons. It is only pigeons.',
              `${a.name} has gone a little red. Somebody else ought to be told of this, or it wants a key.`,
            ];
          delete w.t.heard[h.shed.id];
          if (h.name && h.name !== this.owner(h.shed)) {
            w.like(n, -0.05);
            const p = folk.at(a.node).find(p => p.name === h.name);
            if (p) p.care = Math.max(0, p.care - 0.2); // it does something to people
            return [
              `We have been. We have turned everything out. There was a bed in there, and ${h.name} had to stand and watch.`,
              'It was not true. You may have been told it. But it was you who said it.',
            ];
          }
          folk.open(h.shed, 'you');
          g.kind?.(n);
          w.like(n, 0.12);
          return this.#opened(owner, what, why, Math.floor(many), folk.person(from)?.name);
        },
      ]);
  }
  notes() {
    return this.heard().map(({ shed: o, name, from }) => {
      const what = o.holds === 'loot' ? 'coin that is not theirs' : 'grain',
        at = this.w.trade.node[o.node].name;
      if (!name) return `There is grain on the ground in front of a locked shed outside ${at}.`;
      return from ? `${from} thinks that ${name} keeps ${what} in a shed outside ${at}.` : `${name} keeps ${what} in a shed outside ${at}. You have seen it.`; // prettier-ignore
    });
  }

  // ---------------------------------------------------------------- whoever has lost the key
  lost(a) {
    const { w, g } = this,
      n = w.node(a),
      o = this.folk.shed(a.shed),
      text = [],
      replies = [],
      holds = o?.had?.[0] ?? o?.holds,
      hides = holds === 'grain' || holds === 'loot';
    if (a.over) {
      text.push(
        a.how === 'you'
          ? 'It is round my neck now. I am going to be buried with it.'
          : a.how !== 'other'
            ? 'I have had the lock broken. It cost more than the door.'
            : a.did === 'take'
              ? `${a.by} says that there was no key. But ${a.by} was on that road all morning, and now there is nothing in the shed.`
              : `${a.by} found it, in the ditch, and brought it straight back. I had been so rude about ${a.by}.`,
      );
      return { text, replies: [this.ask(a)] };
    }
    if (w.fresh || !a.told)
      text.push(
        [
          'I have lost a key. I had it at breakfast. I had it on the road. I do not have it now. It has a rag tied to it, so that I would not lose it.',
          'You are going to laugh. I have lost the key again. My whole family is out looking for it, except that they have sat down over there.',
          'Have you seen a key? With a bit of rag? I have been up and down this road until I know every stone, and not one of them is a key.',
        ][a.why % 3],
        hides
          ? 'It is for my house. Not for that shed. I do not know whose shed that is. I am only standing in front of it.'
          : holds === 'savings'
            ? 'It is for that shed there. I would rather not say what is in it, to somebody I do not know. You look honest. But so did the last one.'
            : 'It is for that shed there. There is nothing in it, really. But it is my nothing, and I like to know that it is locked.',
        `${a.pay} in coin for whoever finds it.`,
      );
    else
      text.push(
        a.found ? 'You have something in your hand.' : 'Not in the ditch on this side. That is one ditch.',
      );
    a.told = true;
    if (!a.found) {
      if (!a.taken)
        replies.push([
          '“I will keep my eyes open.”',
          () => {
            a.taken = w.day;
            a.until += 2;
            return ['It will be along the road. I only went along the road.'];
          },
        ]);
      return { text, replies };
    }
    const give = (more, l) => () => {
      a.given = w.day;
      g.st.bag.coin += a.pay + more;
      this.needs.end(a, 'you');
      w.like(n, 0.05);
      return l;
    };
    replies.push(['Give the key back', give(0, ['There it is! With the rag! You see, the rag was a good idea.', `${a.pay} in coin. You are an honest person. I am going to tell everybody.`])]); // prettier-ignore
    if (!w.t.open?.[a.shed] || o.thief) return { text, replies };
    const half = Math.min(12, Math.floor(o.n / 2));
    replies.push([
      '“I have looked behind the door.”',
      hides
        ? give(half, [
            holds === 'loot'
              ? 'I found that. I was going to give it back. I was going to do it today, and then I lost the key.'
              : o.why === 'family'
                ? 'Then you have seen the list. We had a winter once when there was nothing. I will not do that again. You can tell them, if you like. I will not do that again.'
                : 'It is not forbidden, to buy a thing and to wait. Everybody could have done it. They only had to have coin.',
            `Here. ${a.pay + half} in coin. And you have seen an empty shed.`,
          ])
        : holds === 'savings'
          ? give(3, ['And it is all still there? You looked, and it is all still there?', `Then you can have ${a.pay + 3}. I would like to give you more, but then it would not all still be there.`]) // prettier-ignore
          : give(1, ['And? Was there anything in it?', `No. I thought so. ${a.pay + 1} in coin, for the trouble of looking.`]), // prettier-ignore
    ]);
    return { text, replies };
  }
  // ---- and whoever has been robbed
  robbed(a) {
    const { w } = this,
      n = w.node(a),
      grain = a.deed === 'grain',
      mine = a.thief === 'you',
      replies = [];
    if (a.over)
      return {
        text: [a.how === 'late' ? 'I have stopped asking. Now I only look at people.' : 'I know now who it was. I thought that it would feel better.'], // prettier-ignore
        replies,
      };
    replies.push(...this.accuse(a, 'loot'));
    if (mine)
      replies.push([
        '“It was me.”',
        () => {
          this.needs.end(a, 'you');
          w.like(n, -0.12);
          return ['You stood there, and I thanked you.', 'Go away, please. No. Do not explain it.'];
        },
      ]);
    replies.push(
      [
        '“I saw nobody.”',
        () => {
          if (mine) bearing.of?.wicked(0.05);
          return ['No. Nobody ever does. It is a very busy person, Nobody.'];
        },
      ],
      this.ask(a),
    );
    return {
      text: [
        grain
          ? 'Somebody has been in the shed. It was for the children. I had it all written down, how much for each, until spring.'
          : 'Somebody has been behind my door. I did not look until evening. It was four years of not having things, in a pot.',
        'You get about. Do you know who it was?',
      ],
      replies,
    };
  }
}
