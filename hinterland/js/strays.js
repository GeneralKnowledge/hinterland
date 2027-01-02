// Somebody's animal has got out. The animals are the real ones of keeping.js: one that is missing is missing from its yard, and stands somewhere. Here is
// who asks for it, who has found it before the traveller, and what each of them says. Part of needs.js; what a finder does is decided in base/folk.js.
//
// An ask of the kind 'stray' keeps: { animal, beast, words, whose, holder, how it came to them: hold ('keep', 'ransom', 'bought'), fee, holdAt, seen: { person: true } }
import { bearing } from 'base/world.js';
import { D, wind } from './asking.js';

const PETS = ['cat', 'dog'],
  BEASTS = ['cow', 'goat', 'sheep'];
const named = a => (/^an? /.test(a.words) ? '' : ` ${a.words}.`);
const LOST = {
  cat: a =>
    `Have you seen a cat?${named(a)} ${a.whose} says that it has only gone to look at something. It has been looking for a good while.`,
  dog: a =>
    `We have lost the dog.${named(a)} It does not come when one calls. It never did, but it used to not come from nearer.`,
  goat: a =>
    `The goat has gone. It opened the gate, and it shut it again behind it, and that is what worries me. It belongs to ${a.whose}.`,
  sheep: a =>
    `There is a sheep missing. ${a.whose} counts them every night and every night falls asleep, so nobody can say since when.`,
  cow: a =>
    `Our cow is gone. ${a.whose}'s cow. You would not think that one could lose a cow. One looks up, and there is a very large piece of nothing.`,
};
const HAS = {
  keep: a => [
    `It came to the door. I did not call it. I said, you belong to somebody. It went past me and lay down by the fire.`,
    `There has not been anybody by that fire for four years. I have asked everybody whose it is. I asked rather quietly.`,
  ],
  ransom: a => [
    `This ${a.beast}? I found it. It was in my beans. I have fed it, I have talked to it, I have lost a morning over it.`,
    `${a.fee} in coin, and it can go home. I am not a thief. A thief would not stand here with it, by the road.`,
  ],
  bought: a => [
    `Lost? I bought it. ${a.fee} in coin, and we shook hands on it. From ${a.name}. A nice person. Looked round the whole time.`,
    `I am taking it home as soon as it wants to walk. It does not want to walk.`,
  ],
};

export class Strays {
  constructor(wants) {
    this.w = wants;
    this.g = wants.g;
  }
  get yard() {
    return this.g.yard;
  }
  get folk() {
    return this.w.needs.people;
  }
  get asks() {
    return this.w.needs.s.asks.filter(a => a.kind === 'stray');
  }
  card(a) {
    return this.yard?.card(a.animal) ?? null;
  }
  // Every so often: whether one has got out that nobody asks for yet, and how the others do.
  update(sit) {
    const { yard, w } = this;
    if (!yard) return;
    for (const c of yard.find({ state: 'away', within: 900 })) this.#ask(c);
    for (const a of this.asks) {
      if (a.over) continue;
      const fate = yard.fate(a.animal);
      if (!fate) continue; // that country is asleep, and nothing happens in it
      if (yard.led(a.animal) === 'you') a.led = true;
      if (fate === 'home') this.w.needs.end(a, a.led ? 'you' : 'other');
      else if (fate === 'yours') {
        a.lost = 'you';
        this.w.needs.end(a, 'late');
      } else if (fate !== 'away') {
        a.lost = fate.how;
        this.w.needs.end(a, 'late');
      } else this.#day(a, sit);
      if (a.over && !a.holder) continue;
      if (w.day > a.until - 0.2 && !a.led) this.#last(a);
    }
  }
  // For the list of places: lets one out in the nearest place that has any, unless one is missing already.
  begin(kinds = ['goat', 'cow', 'dog', 'cat', 'sheep']) {
    const { g, w, yard } = this,
      near = w.trade.set.nodes.filter(n => n.kind === 'town').sort((a, b) => D(a, g.st) - D(b, g.st));
    if (!yard || this.asks.some(a => !a.over)) return null;
    for (const n of near) {
      g.visit({ x: n.x, z: n.z, yaw: 0, pitch: 0 });
      const l = yard.find({ at: n.id, state: 'home' }).filter(c => !c.words.endsWith('calf')), // those stay with their mothers
        c = kinds.map(k => l.find(c => c.kind === k)).find(c => c && yard.stray(c.id));
      if (!c) continue;
      w.here = [n];
      this.update((n, o) => w.sit(n, o));
      const a = this.asks.find(a => a.animal === c.id);
      if (a) return a;
    }
    return null;
  }
  #ask(c) {
    const { w, folk } = this,
      { needs } = w,
      n = w.trade.node[c.place];
    if (!n || !c.owner?.id || needs.s.asks.some(a => a.animal === c.id)) return;
    // nobody is made up where it is known who lives there, however few they are
    while (!w.trade.residents.at(n.id) && folk.at(n.id).length < 5) folk.join(n.id);
    const busy = new Set(needs.s.asks.filter(a => !a.over).flatMap(a => [a.who, a.foeId, a.holder])),
      free = folk.at(n.id).filter(p => !busy.has(p.id) && !p.gone);
    if (!free.length) return;
    // Whoever is poor, and not very particular, may have sold it, and says that it has got out. Then there is somebody who has paid.
    const seller = BEASTS.includes(c.kind) && free.find(q => folk.sells(q)),
      buyer = seller && free.find(q => q !== seller && q.coin >= 14 && folk.tie(seller, q) < 0.4),
      p = buyer ? seller : folk.one(free);
    const a = needs.raise(n.id, 'stray', 7, { animal: c.id, beast: c.kind, words: c.words, whose: c.owner.name, pay: Math.max(3, Math.min(12, Math.round(c.worth / 3))), seen: {} }, p); // prettier-ignore
    if (!a || !buyer) return;
    a.fee = Math.min(Math.floor(buyer.coin), Math.max(5, Math.round(c.worth * 0.6)));
    buyer.coin -= a.fee;
    p.coin += a.fee;
    this.#held(a, buyer, 'bought');
  }
  #held(a, p, hold) {
    a.holder = p.id;
    a.holds = p.name;
    a.hold = hold;
    a.since = this.w.day;
  }
  // Once a day somebody may come across it. And whoever has it needs a place to stand, with it beside them.
  #day(a, sit) {
    const { w, folk, yard } = this,
      n = w.node(a),
      today = Math.floor(w.day);
    if (a.holder && a.holdAt === undefined && a.at) {
      a.holdAt = sit(n, { best: 150, to: 260 }) ?? 0;
      if (a.holdAt) {
        const p = w.beside(a.holdAt, 2.4, 1.6);
        yard.put(a.animal, p.x, p.z);
      }
    }
    if (a.led || a.today === today) return;
    a.today = today;
    const here = folk.at(a.node).filter(p => p.id !== a.who),
      asks = folk.person(a.who);
    if (!here.length || !asks) return;
    if (a.holder) {
      // a rope with something on the end of it is not easily hidden
      const p = folk.one(here.filter(p => p.id !== a.holder));
      if (p && folk.r() < 0.4) a.seen[p.id] = true;
    } else if (today > a.day && folk.r() < 0.3) {
      const p = folk.one(here),
        does = folk.finds(p, a.node, { pet: PETS.includes(a.beast), friend: folk.tie(p, asks) });
      if (does === 'home') {
        a.by = p.name;
        yard.home(a.animal, p.name);
        w.needs.end(a, 'other');
      } else {
        a.fee = Math.max(3, Math.round(a.pay * 1.5));
        this.#held(a, p, does);
      }
    }
  }
  // Nobody has done anything about it, and it has to end in some way.
  #last(a) {
    const { yard, w, folk } = this,
      p = folk.person(a.who),
      h = folk.person(a.holder);
    if (!a.holder) return; // it finds home by itself, or not (keeping.js)
    if (a.hold === 'ransom' && p && h && p.coin >= a.fee) {
      p.coin -= a.fee;
      h.coin += a.fee;
      a.by = h.name;
      yard.home(a.animal, h.name);
      a.paidFor = true;
      return w.needs.end(a, 'other');
    }
    a.lost = a.hold;
    yard.gone(a.animal, a.hold === 'keep' ? 'kept' : 'sold', a.holds);
    w.needs.end(a, 'late');
  }

  // ---------------------------------------------------------------- who stands where, and what one can say
  *people() {
    for (const a of this.w.asks)
      if (
        a.kind === 'stray' &&
        a.holdAt &&
        this.folk.person(a.holder) &&
        !this.folk.person(a.holder).gone &&
        (!a.over || this.w.day - a.over < 1.5)
      )
        yield { key: 'holder' + a.id, at: a.holdAt, a, n: this.w.node(a), role: 'holder' };
  }
  // The animal is here, or near enough to be handed over.
  #along(a, at) {
    const c = this.card(a);
    return !!c && c.state !== 'home' && a.led && D(c, at) < 14;
  }
  #thanks(a) {
    a.paid = this.w.day;
    this.g.st.bag.coin += a.pay;
    this.w.like(this.w.node(a), 0.04);
    return [
      a.beast === 'cat'
        ? 'There you are. No, not you. Well, you as well.'
        : a.beast === 'dog'
          ? 'Look at that. It is pretending that it was never away.'
          : `${a.whose} will want to count it.`,
      `${a.pay} in coin. We did not know what one gives for that.`,
    ];
  }
  // Whoever is looking for it.
  looks(a) {
    const { w, yard } = this,
      text = [],
      replies = [],
      n = w.node(a);
    if (a.exposed) return { text: ['I have nothing to say to you. I have said it all to them already, in there, and it took all evening.'], replies }; // prettier-ignore
    if (a.over) {
      if (a.how === 'you') text.push(...(a.paid ? [`It is at home. It has slept since then, as if it had been working.`] : this.#thanks(a))); // prettier-ignore
      else if (a.how === 'other') text.push(a.paidFor ? `It is back. ${a.by} wanted ${a.fee} in coin for it. We have paid. We say good morning to ${a.by}, but we do not mean it.` : a.by ? `${a.by} brought it back, on a string, and did not want anything for it. I did not know that about ${a.by}.` : 'It came back by itself. It walked in and looked at us as if we had been away.'); // prettier-ignore
      else text.push(a.lost === 'you' ? 'I have seen what you have there. I know that one. I know the ear.' : 'We have stopped calling. One feels foolish, after a time.'); // prettier-ignore
      return { text, replies: [w.sheds.ask(a)] };
    }
    if (w.fresh || !a.told)
      text.push(
        LOST[a.beast](a),
        a.hold === 'bought'
          ? `You need not look very hard. I only have to ask, because ${a.whose} is standing at the window.`
          : `${a.pay} in coin for whoever brings it home.`,
      );
    else text.push('Nothing. We have put some food out. Something has eaten it, but it was not ours.');
    a.told = true;
    if (this.#along(a, w.front(a.at)))
      replies.push([
        'Hand it over',
        () => {
          yard.home(a.animal, 'you');
          w.needs.end(a, 'you');
          return this.#thanks(a);
        },
      ]);
    else
      replies.push([
        'Where was it last?',
        () => {
          a.taken ??= w.day;
          const c = this.card(a);
          if (a.hold === 'bought') return ['Everywhere. It was a very quick animal. I should look in the hills, if I were you. For a long time.']; // prettier-ignore
          return [c ? `The children saw it ${wind(n, c)} of the houses, but that was before it had time to think.` : 'In the yard. That is the last place where one sees anything.']; // prettier-ignore
        },
      ]);
    if (a.metFoe && a.hold === 'bought')
      replies.push([
        `“${a.holds} says that you sold it.”`,
        () => {
          a.confessed = true;
          return [
            `Not so loud. ${a.fee} in coin. We owe it to somebody, and ${a.whose} does not know that either.`,
            'I was going to say that it was wolves. Then you came past and I thought, one has to be seen asking.',
          ];
        },
      ]);
    if (a.confessed)
      replies.push(
        [
          `Tell ${a.whose}`,
          () => {
            a.exposed = true;
            const p = this.folk.person(a.who),
              h = this.folk.person(a.holder),
              back = Math.min(a.fee, Math.floor(p?.coin ?? 0));
            if (p) p.coin -= back;
            if (h) h.coin += back;
            a.lost = 'told';
            yard.home(a.animal, 'you');
            w.needs.end(a, 'you');
            a.paid = w.day;
            w.like(n, 0.06);
            return [`${a.whose} says nothing at first. Then: “We would have found the money.”`, `The ${a.beast} is home before dark. ${a.holds} has ${back} in coin back.`]; // prettier-ignore
          },
        ],
        [
          '“I have not heard anything.”',
          () => {
            a.quiet = true;
            w.needs.end(a, 'late');
            a.lost = 'bought';
            yard.gone(a.animal, 'sold', a.holds);
            bearing.of?.wicked(0.03);
            return ['Thank you. You are a kind person. Or a tired one. It comes to the same.'];
          },
        ],
      );
    if (a.metFoe && a.hold === 'keep')
      replies.push([
        `“It is with ${a.holds}, by the fire.”`,
        () => {
          a.by = a.holds;
          yard.home(a.animal, a.holds);
          w.needs.end(a, 'you');
          return [`With ${a.holds}? But ${a.holds} has nobody.`, 'Oh.', ...this.#thanks(a), `I think that we shall bring it round, now and then. On Sundays.`]; // prettier-ignore
        },
      ]);
    replies.push(w.sheds.ask(a));
    return { text, replies };
  }
  // Whoever has it.
  has(a) {
    const { w, g, yard, folk } = this,
      { bag } = g.st,
      n = w.node(a),
      h = folk.person(a.holder),
      replies = [];
    if (a.over) return { text: [a.how !== 'late' ? (a.hold === 'keep' ? 'It is very quiet again.' : 'It is gone. I still find hairs.') : 'We are getting on well. It does not say much.'], replies }; // prettier-ignore
    if (a.led) return { text: [a.freed ? 'Take it, take it. It has started to look at me.' : 'I had something here a moment ago, on a rope.'], replies }; // prettier-ignore
    const yours = why => {
        a.freed = why;
        a.led = true;
        yard.take(a.animal);
      },
      text = w.fresh || !a.heldTold ? HAS[a.hold](a) : [a.hold === 'keep' ? 'Not so loud. It is asleep.' : 'It is still here. So am I.']; // prettier-ignore
    a.heldTold = true;
    if (a.hold !== 'keep' && bag.coin >= a.fee)
      replies.push([
        `Give ${a.fee} in coin for it`,
        () => {
          bag.coin -= a.fee;
          if (h) h.coin += a.fee;
          yours('paid');
          return ['There. Everybody is content. You could look more content.'];
        },
      ]);
    if (a.hold === 'ransom')
      replies.push([
        '“They are your neighbours.”',
        () => {
          const p = folk.person(a.who);
          if (h && p && folk.tie(h, p) + h.care > 0.75) {
            yours('shame');
            return ['Yes. Yes, all right. You need not say it like that.', 'I would have given it back in the end. I only wanted to be asked nicely.']; // prettier-ignore
          }
          return [`That is why I am only asking ${a.fee}.`];
        },
      ]);
    if (a.hold === 'keep')
      replies.push(
        [
          '“There are people looking for it.”',
          () => {
            if (h && h.care > 0.55) {
              yours('shame');
              return ['I know. I have heard them calling. I turned the chair so that I would not hear it.', 'Go on, then. It likes to be carried. No, not like that.']; // prettier-ignore
            }
            return ['Then they should have looked sooner. It was so thin.'];
          },
        ],
        [
          '“I have not seen it.”',
          () => {
            a.quiet = true;
            w.needs.end(a, 'late');
            a.lost = 'keep';
            yard.gone(a.animal, 'kept', a.holds);
            w.like(n, 0.01);
            return ['...', 'You can come in, if you are ever cold.'];
          },
        ],
      );
    return { text, replies };
  }
  // What somebody has noticed: null if it is nothing to do with an animal.
  gossip(a) {
    const o = this.asks.find(o => !o.over && o.node === a.node && o !== a && o.holder && o.seen[a.who]);
    if (!o) return null;
    (this.w.t.strays ??= {})[o.id] = a.name;
    return [`${o.holds} went by with a ${o.beast} on a string. ${o.holds} has not got a ${o.beast}. I thought, well. One can get a ${o.beast}.`]; // prettier-ignore
  }
  notes() {
    const l = [];
    for (const a of this.asks) {
      if (a.over) continue;
      const at = this.w.node(a).name,
        from = this.w.t.strays?.[a.id];
      if (a.metFoe) l.push(`${a.holds}, outside ${at}, has a ${a.beast} that is not theirs.`);
      else if (from) l.push(`${from} has seen ${a.holds}, of ${at}, with a ${a.beast} on a string.`);
      if (a.met) l.push(`${a.name}, outside ${at}, is looking for ${a.whose}'s ${a.beast}.${named(a)}`);
    }
    return l;
  }
}
