// The empty armoury. Arms have left a city by the back door (trade.js, #leak), and it is true where they went: to robbers, to the other city, or to a
// town that is robbed every month and that no guard ever goes to. A captain has to report the count. Whoever keeps the key says it was the smith's
// apprentice, who saw the cart leave and is hiding outside the city. In eight days somebody is hanged for it, player or no player.
//
// It can be settled without the player: the apprentice's family sends somebody to look for the cart (jobs.js, 'proof'), guards may clear the camp the
// arms are in, and a keeper who did it for a good reason may not be able to watch.
import { bearing } from 'base/world.js';
import { SPEAR } from 'base/arms.js';
import { hash } from 'base/random.js';
import { D, any, wind, seat } from './asking.js';
import { Story } from './story.js';
import { arm } from './wares.js';

const HANG = 8, // days until somebody has to have done it
  LINGER = 4,
  FEE = 24, // what whoever has them wants for them
  KIN = ['mother', 'father', 'sister', 'brother', 'aunt'],
  ROLES = {
    captain: { id: 500150, job: 'guard', born: -44, act: 'idle-foldarms', men: 2, side: t => t.side, title: (t, o) => `Captain ${t.name.captain}, of ${o.city(t.side)}` }, // prettier-ignore
    keeper: { id: 500151, born: -57, dye: 3, act: 'idle-subtle', side: t => t.side, title: (t, o) => `${t.name.keeper}, who keeps the armoury of ${o.city(t.side)}` }, // prettier-ignore
    boy: { id: 500152, born: -17, dye: 6, sit: 1, side: t => t.side, title: t => `${t.name.boy}, the smith's apprentice` }, // prettier-ignore
    holder: { id: 500153, born: -36, dye: 1, act: 'idle-foldarms', side: t => (t.how === 'foe' ? t.to : t.side), title: (t, o) => `${t.name.holder}, ${o.sort}` }, // prettier-ignore
  };

export class Armoury extends Story {
  constructor(g, o) {
    super(g, 'armoury', ROLES, o);
  }
  city(side) {
    return this.trade.set.sides[side]?.name;
  }
  get sort() {
    const { t, trade } = this;
    return { town: `from ${trade.node[t.to]?.name}`, gang: 'with a cart', foe: 'who buys and sells' }[t.how];
  }
  get side() {
    return this.trade.s.sides[this.t.side];
  }
  get kin() {
    return this.trade.jobs?.s.list.find(j => j.id === this.t?.job);
  }
  get left() {
    return Math.max(1, Math.ceil(this.t.began + HANG - this.day));
  }
  // Is it still open who did it?
  get open() {
    const { t } = this;
    return !t.free && !t.hanged && !t.ran;
  }
  // Do the arms still lie where they were taken to?
  get there() {
    const { t } = this;
    return !t.load && !t.back && !t.gone && this.side.leak?.event === t.event;
  }

  // ---- finding one that is true
  find() {
    const { trade, g, day } = this,
      { s, set } = trade;
    for (const side of trade.sides.toSorted(
      (a, b) => D(trade.node[set.sides[a].seat], g.st) - D(trade.node[set.sides[b].seat], g.st),
    )) {
      // prettier-ignore
      const l = s.sides[side].leak;
      if (!l || l.told || day - l.day > 4 || s.sides[side].men < 14) continue;
      const c = trade.node[set.sides[side].seat],
        G = l.how === 'gang' && trade.gang(l.to),
        near = l.how === 'town' ? trade.node[l.to] : G || trade.node[set.sides[l.to]?.seat];
      if (!near) continue;
      const not = this.all.book
          .flatMap(t => [t, ...Object.values(t.at ?? {})])
          .filter(o => Number.isFinite(o?.x)),
        sit = (at, to, o) => {
          const c = seat(g, trade, at, to, { ...o, not, clear: true });
          if (c) not.push(c);
          return c;
        },
        home = trade.nearNode(c, n => n.kind === 'town' && s.nodes[n.id].side === side && s.nodes[n.id].folk > 7 && n.id !== l.to), // prettier-ignore
        at = {
          captain: sit(c, near, { from: 290, to: 520, best: 300 }),
          keeper: sit(c, home ?? near, { from: 290, to: 620, best: 330, off: 5 }),
          boy: sit(c, home ?? near, { from: 440, to: 1300, best: 640, off: 11 }),
          // the other city sends its buyer to meet the cart half way, where nobody lives
          holder: l.how === 'foe' ? sit({ x: (c.x + near.x) / 2, z: (c.z + near.z) / 2 }, near, { from: 0, to: 1500, best: 60, off: 9 }) : sit(near, c, { from: l.how === 'town' ? 62 : 24, to: 190, best: 80, off: 9 }), // prettier-ignore
        };
      if (Object.values(at).some(a => !a)) continue;
      l.told = true;
      s.sides[side].men -= 3;
      const names = [c.name, home?.name, near.name].filter(Boolean),
        name = {};
      for (const r in ROLES) names.push((name[r] = trade.name('errands', names)));
      this.t = { k: s.next++, side, event: l.event, how: l.how, to: l.to, n: l.n, home: home?.id, began: day, at, name, soft: l.how === 'town' || hash(l.event, 3, 912) > 0.72, met: {}, slain: {}, load: 0 }; // prettier-ignore
      return true;
    }
    return false;
  }

  here(r) {
    const { t, day } = this;
    if (!super.here(r) || (t.over && day > t.over + LINGER)) return false;
    if (r === 'captain') return !t.stood;
    if (r === 'keeper') return !t.left && !(t.hanged && t.hanged !== 'boy');
    if (r === 'boy') return !t.ran && t.hanged !== 'boy' && !(t.free && day > t.free + 3);
    return !(t.how === 'gang' && !this.trade.gang(t.to)) && !(t.lost && day > t.lost + 1);
  }
  slain(r) {
    const { t, side } = this;
    this.want(ROLES[r].side(t), r === 'captain' ? 3 : t.how === 'gang' && r === 'holder' ? 0 : 1.5, t.at[r]);
    if (r === 'captain') {
      t.stood = this.day;
      side.men += 2;
    } else if (r === 'boy' && this.open)
      t.ran = this.day; // whoever is dead did it. It saves a great deal of writing.
    else if (r === 'keeper') t.left = this.day;
    if (!(t.how === 'gang' && r === 'holder'))
      this.note('killed', r === 'holder' && t.how === 'town' ? t.to : this.seat, { by: 'you', to: t.side, name: t.name[r] }); // prettier-ignore
  }
  get seat() {
    return this.trade.set.sides[this.t.side].seat;
  }

  // ---- what is done with it
  #like(side, v) {
    bearing.of?.add(side, v);
  }
  #clear(by) {
    const { t } = this;
    if (!this.open) return;
    t.free = this.day;
    t.freed = by;
    this.note('cleared', this.seat, { by, to: t.side, name: t.name.boy, why: t.event });
  }
  #hang(r, by) {
    const { t, trade } = this;
    t.hanged = r;
    t.hung = this.day;
    this.note('hanged', this.seat, { by, to: t.side, name: t.name[r], wrong: r === 'boy' || undefined, why: t.event, w: 2 }); // prettier-ignore
    if (r === 'boy') {
      const N = trade.s.nodes[t.home];
      if (N) N.loyal = Math.max(0, N.loyal - 0.25);
      this.side.uproar = Math.min(1, this.side.uproar + 0.06);
    } else {
      t.free ??= this.day;
      this.side.leaked = Math.floor(this.day) + 60; // there is somebody else with the key now, who counts twice
    }
  }
  // The cart is the traveller's from now on.
  #cart() {
    const { t, trade, g } = this;
    t.load = trade.unleak(t.side) || t.n;
    t.got = this.day;
    g.roads.works.wait = 0;
    g.one.play('pick-up', {});
  }
  #home(by) {
    const { t, trade } = this,
      n = t.load || trade.unleak(t.side);
    t.load = 0;
    t.back = by;
    trade.rearm(t.side, n, by, t.event);
  }
  // Something that is worth more than coin, once.
  #gift() {
    const { t, g } = this,
      { st } = g;
    if (t.paid) return [];
    t.paid = this.day;
    st.shield = 1;
    arm(st, SPEAR);
    st.bag.coin += 18;
    return ['Take one of them. Take a shield with it. Then at least I shall know where one of them is. And 18 in coin, for the cart.', 'You have been given a spear and a shield.']; // prettier-ignore
  }

  // ---- what they say
  captain() {
    const { t, side } = this,
      c = this.city(t.side),
      J = this.kin,
      text = [],
      replies = [];
    if (this.g.roads.opinion(t.side) < -0.45) return { text: ['I have enough to write down today without you.'], replies }; // prettier-ignore
    if (!t.counted)
      text.push(
        `I have to go in there and tell them that ${t.n} spears are not where they were. I have been standing here since breakfast.`,
        `The lock is whole. So somebody opened it with the key. There is one who keeps the key, ${t.name.keeper}, thirty years, and one who carries the coal in, ${t.name.boy}, seventeen, who has run away. You see how that is going to end.`,
        `In ${this.left} days there has to be a name on this paper.`,
      );
    else if (t.hanged === 'boy')
      text.push(`It is written down. ${t.name.boy}. I have a name on the paper, and ${t.back ? '' : 'still no spears, and '}I read it every evening.`); // prettier-ignore
    else if (t.hanged)
      text.push(`${t.name.keeper} it was, then. Thirty years. We used to have soup together.`);
    else if (t.free)
      text.push(t.back ? 'All of them back, and nobody hanged. I had not thought there was a way to write that.' : `So it was not ${t.name.boy}. That is one person fewer that it was.`); // prettier-ignore
    else if (t.ran)
      text.push(`${t.name.boy} is over the hills. That is as good as a signature, they tell me. The paper is shut.`); // prettier-ignore
    else
      text.push(
        this.left === 1 ? 'Tomorrow I write a name.' : `${this.left} days, and I have an empty line.`,
      );
    t.counted = true;
    if (t.sent && !t.back && this.open) text.push('I have sent some people to look where you said.');
    if (J?.how === 'done' && t.freed === J.name) text.push(`${J.name} came in here, on foot, and put one of our spears on my table. I have never been so glad to be shouted at.`); // prettier-ignore
    if (t.load) {
      const say = who => () => {
        this.#home('you');
        this.#like(t.side, 0.25);
        bearing.of?.wicked(who === 'boy' ? 0.35 : -0.12);
        const l = [`${t.n}. I am going to count them again. No, leave me. I want to count them.`];
        if (who === 'keeper') {
          if (this.open) this.#clear('you');
          if (!t.left) this.#hang('keeper', 'you');
          l.push(`${t.name.keeper}. Say it once more, and then never again.${t.how === 'town' ? ` For ${this.trade.node[t.to].name}? Then I shall have to write that down too, and I do not know where on this paper it goes.` : ''}`); // prettier-ignore
        } else if (who === 'boy') {
          this.#hang('boy', 'you');
          l.push(`${t.name.boy}, then. You saw it. Good. That is... good. It is what everybody said.`);
        } else {
          if (this.open) this.#clear('you');
          side.leaked = Math.floor(this.day) - 30; // the same hand still has the key
          l.push('In a ditch. With a cloth over them. I have been a captain for eleven years, and I am going to write: in a ditch.', 'Then nobody has to have done it.'); // prettier-ignore
        }
        return [...l, ...this.#gift()];
      };
      replies.push(['Give them back. “They were in a ditch.”', say(null)]);
      if (t.saw && !t.left && t.hanged !== 'keeper')
        replies.push([`Give them back. “It was ${t.name.keeper}.”`, say('keeper')]);
      if (this.open) replies.push([`Give them back. “It was ${t.name.boy}.”`, say('boy')]);
      return { text, replies };
    }
    if (this.open && t.met.holder && this.there && !t.sent)
      replies.push([
        '“I know where they are.”',
        () => {
          t.sent = this.day;
          this.#like(t.side, 0.08);
          if (t.how === 'gang') {
            const G = this.trade.gang(t.to);
            this.trade.want(t.side, t.to, 4.5, G.x, G.z);
            return ['A camp. Good. That I know how to do.', 'If we find them there, nobody inside these walls has done anything, and I can go to bed.']; // prettier-ignore
          }
          return t.how === 'town'
            ? [`${this.trade.node[t.to].name}? They have written to us four times about their road.`, 'I shall go and get them back tomorrow. I shall have to look at people while I do it.'] // prettier-ignore
            : [
                `To ${this.city(t.to)}. Our own spears.`,
                'I wish you had told me that it was robbers. With robbers it ends somewhere.',
              ];
        },
      ]);
    if (this.open && t.saw && !t.named && !t.left)
      replies.push([
        `“It was ${t.name.keeper}. There was a lamp.”`,
        () => {
          t.named = this.day;
          if (
            (side.commander?.just ?? side.ruler?.just ?? 0.5) > 0.45 ||
            this.g.roads.opinion(t.side) > 0.2
          ) {
            this.#clear('you');
            this.#hang('keeper', 'you');
            return ['Who saw it? No. If you tell me who saw it, I have to go and fetch them.', `I am going to look under ${t.name.keeper}'s bed. I hope there is nothing. I hope it so much that I am going to do it myself.`]; // prettier-ignore
          }
          this.#like(t.side, -0.05);
          return ['A lamp. Seen by somebody whom you are not going to name, because it is somebody I am looking for.', 'Thirty years against a lamp. Bring me the spears, and I will believe whatever you say next.']; // prettier-ignore
        },
      ]);
    if (this.open)
      replies.push([
        '“And if it was nobody?”',
        () => [
          `Then it was me. That is how it goes, in ${c}. It goes up until it finds somebody.`,
          'I have thought about it. I have two children. I should like to have thought of something better than that.',
        ],
      ]);
    return { text, replies };
  }

  keeper() {
    const { t, trade } = this,
      c = this.city(t.side),
      text = [],
      replies = [],
      where = trade.node[t.to]?.name,
      known = t.saw || t.told;
    if (t.confessed) return { text: ['I have said it. I am only standing here until they have found the form.'], replies }; // prettier-ignore
    if (t.hanged === 'boy')
      return { text: [`Seventeen. I carried the ladder, you know. They asked me to carry the ladder.`, 'Do not look at me. Nobody else does.'], replies }; // prettier-ignore
    if (t.back && !this.open) return { text: ['They are all there. I go in at night and touch them.', 'You did not say my name. I keep waiting for you to.'], replies }; // prettier-ignore
    if (t.ran)
      return { text: [`${t.name.boy} got away, then. I am glad. You need not believe that.`], replies };
    if (this.fresh || !known)
      text.push(
        `Thirty years I have had this key. I have never lost so much as a strap.`,
        `It was ${t.name.boy}. Carries the coal in. Has been seen near the door. One is always seen near a door, when one carries the coal in.`,
      );
    else text.push(t.told ? 'I have told you. Now you have it, and I still have it too. I thought there would be less of it.' : 'I am counting straps.'); // prettier-ignore
    if (t.saw && !t.told)
      replies.push([
        `“${t.name.boy} saw you, with a lamp.”`,
        () => {
          t.told = this.day;
          t.where = true;
          return [
            {
              town: `Have you been to ${where}? They have been robbed, and robbed again, and they wrote to us, and I was there when the letters were used to light the stove.`,
              gang: `They have not paid me since the winter. ${this.side.ruler?.name ?? 'They'} had the hall painted. So there was a man who paid.`,
              foe: `They pay in silver, in ${this.city(t.to)}. I have a daughter who coughs. It is not even a large amount of silver.`,
            }[t.how],
            `The cart is ${wind(this.g.st, t.at.holder)} of here, by the road. Now do whatever it is that people like you do.`,
          ];
        },
      ]);
    if (t.told && this.open) {
      replies.push(
        [
          '“Then say so yourself.”',
          () => {
            if (!t.soft) {
              t.asked = true;
              return [`I have tried. I get as far as the captain's door. It is a very ordinary door.`];
            }
            t.confessed = this.day;
            this.#clear(t.name.keeper);
            this.#hang('keeper', t.name.keeper);
            bearing.of?.wicked(-0.15);
            if (t.how === 'town') trade.s.nodes[t.to].loyal = Math.max(0, trade.s.nodes[t.to].loyal - 0.3);
            return ['Yes.', `I have been waiting for somebody to say it as if it were easy. Hold this. No, it is only the key. You can give it to the captain, if I forget.`]; // prettier-ignore
          },
        ],
        [
          '“What is it worth to you?”',
          () => {
            if (t.bribed) return ['You have had it. There is no more of it.'];
            t.bribed = this.day;
            this.g.st.bag.coin += FEE;
            bearing.of?.wicked(0.3);
            return [`${FEE}. That is all of it, all that is left. I thought it would feel worse to give it away.`, `And ${t.name.boy}? No. You are right. We are not talking about ${t.name.boy}.`]; // prettier-ignore
          },
        ],
      );
      if (this.there && !t.bribed && !t.lent)
        replies.push([
          '“Help me get them back.”',
          () => {
            t.lent = this.day;
            this.g.st.bag.coin += FEE;
            return [`Here. It is what they gave me, or what I had put by. ${FEE}. Buy them back with it.`, 'And if anybody asks where they were, could they have been in a ditch?']; // prettier-ignore
          },
        ]);
    }
    if (!known)
      replies.push([
        '“Who has the key at night?”',
        () => [
          'I do. That is, it hangs on a nail. That is, I sleep under the nail.',
          `You ask like the captain in ${c}. Ask ${t.name.boy}, if you can find one who runs away for no reason.`,
        ],
      ]);
    return { text, replies };
  }

  boy() {
    const { t, trade } = this,
      { bag } = this.g.st,
      J = this.kin,
      home = trade.node[t.home]?.name,
      text = [],
      replies = [];
    if (t.free)
      return { text: [t.hanged ? `They have let me off. Because it is somebody else now. I carried coal in for ${t.name.keeper}, every morning. We used to say: cold. And then: yes, cold.` : 'I can go back. The fire will be out. It takes a whole day to get it hot again, and I am looking forward to every bit of it.'], replies }; // prettier-ignore
    if (this.fresh || !t.saw)
      text.push(
        'I am not here. If you are from them, I am not here, and if you are not, sit down, you are standing where people can see you.',
        `I carry the coal in. I was late, so it was dark, and there was a cart at the back door, and ${t.name.keeper} was holding the lamp for them. I said good evening. That was stupid.`,
        `Next morning it was me who had done it.`,
      );
    else text.push(`I hear them count, when the wind is right. ${this.left === 1 ? 'I think it is tomorrow.' : `${this.left} days, somebody said.`}`); // prettier-ignore
    t.saw = true;
    if (J && J.stage !== 'over')
      text.push(`${J.name} has gone to look for the cart. My ${J.is}. I said, what will you do if you find it? And ${J.name} said, take one, and be very rude.`); // prettier-ignore
    else if (J?.how === 'dead') text.push(`${J.name} did not come back. It was for me. I do not know where to put that.`); // prettier-ignore
    replies.push([
      'Where did the cart go?',
      () => {
        t.where = true;
        return [`${wind(this.g.st, t.at.holder)[0].toUpperCase()}${wind(this.g.st, t.at.holder).slice(1)}. One wheel squeaks. I would have done something about that wheel.`, `There is a stamp on every one of them, near the end. I put it there. You would know them anywhere.`]; // prettier-ignore
      },
    ]);
    replies.push([
      '“Run. Go a long way.”',
      () => {
        t.ran = this.day;
        const N = trade.s.nodes[this.seat];
        N.folk = Math.max(1, N.folk - 1);
        if (bag.food >= 2) bag.food -= 2;
        this.note('left for good', this.seat, { by: 'you', to: t.side, name: t.name.boy });
        return ['If I run, then I did it.', `But I would have done it somewhere else. Yes. All right. ${home ? `Tell them in ${home}. No. Do not tell them, they would come after me with a coat.` : ''}`]; // prettier-ignore
      },
    ]);
    if (t.counted)
      replies.push([
        '“There is a captain looking for you.”',
        () => {
          const just = (this.side.commander?.just ?? 0.5) > 0.6;
          bearing.of?.wicked(just ? 0 : 0.1);
          if (just) this.#clear(t.name.boy);
          else if (t.sure) {
            this.#hang('boy', 'you');
            return ['You said I could trust... No. You did not say that. I only thought it.'];
          }
          t.sure = true;
          return just
            ? ['Do they listen? Really listen, or do they nod?', 'Then I will go and say it all, with the lamp, and the wheel. Walk a little way behind me, so that I cannot turn round.'] // prettier-ignore
            : ['I know there is. That is why I am sitting in a bush.', 'If you say it again, I will go with you. I am so tired of the bush. But think first, please.']; // prettier-ignore
        },
      ]);
    return { text, replies };
  }

  holder() {
    const { t, trade } = this,
      { bag } = this.g.st,
      text = [],
      replies = [],
      n = trade.node[t.to]?.name,
      open = this.open;
    if (!this.there)
      return {
        text: [
          t.took && !t.bought
            ? { town: 'It was the night, was it? You could have asked. We would have said no, but you could have asked.', gang: 'You have a great deal of nerve, coming back here to look at the wheel marks.', foe: 'I had a cart there yesterday. You would not know anything about that. No.' }[t.how] // prettier-ignore
            : t.back === t.side
              ? 'They came and got them. They were very correct. They wiped their feet.'
              : 'There is nothing here. There is an empty cart, if you want an empty cart.',
        ],
        replies,
      };
    if (this.fresh)
      text.push(
        ...{
          town: [`It is hay. Under the cloth. Long hay.`, `All right. ${Math.round(trade.s.nodes[t.to]?.folk)} people in ${n}, and there was one sword, and it was over a fireplace. We were robbed on that road, and we wrote, and we were robbed again. Now there are ${t.n} of us who can stand at a gate. Nobody has robbed us this week.`], // prettier-ignore
          gang: ['That cart is not for sale. That cart is what one uses when something is not for sale.', `It was a very friendly night. They opened the door, they held a lamp for us, and one with a coal sack said good evening. I have never been robbing anybody and been told good evening.`], // prettier-ignore
          foe: [`Farm tools. For ${this.city(t.to)}. They have a great deal of farm there.`, 'I only drive them. Somebody sells, somebody buys, and I am the road in between.'], // prettier-ignore
        }[t.how],
      );
    else text.push(any(['Still here. So are they.', 'Do not lean on that. It rolls.'], Math.floor(this.day * 2))); // prettier-ignore
    if (t.how === 'town') {
      if (open && (t.met.boy || t.counted))
        replies.push([
          `“They are going to hang ${t.name.boy} for this.”`,
          () => {
            this.#cart();
            t.bought = true;
            t.given = true;
            trade.s.nodes[t.to].loyal = Math.max(0, trade.s.nodes[t.to].loyal - 0.1);
            return ['Who? How old?', 'Take them. Take the cart. No, take it now, before I go in and ask the others, because the others have children too.', 'You could tell them in the city about our road. You could tell them that we gave them back.']; // prettier-ignore
          },
        ]);
      replies.push([
        '“Keep them. I saw hay.”',
        () => {
          t.hay = this.day;
          this.g.kind?.(trade.node[t.to]);
          bag.food += 6;
          return [
            'Then you must have some of the hay.',
            'You have been given bread and cheese. It is a great deal of bread and cheese.',
          ];
        },
      ]);
    } else {
      if (bag.coin >= FEE)
        replies.push([
          `Buy them, for ${FEE} in coin`,
          () => {
            bag.coin -= FEE;
            this.#cart();
            t.bought = true;
            const G = trade.gang(t.to);
            if (G) G.loot += FEE;
            return [t.how === 'gang' ? 'Coin does not have to be sharpened. Take them. Mind the wheel.' : 'It is all one to me who I drive for. You will want to do something about that wheel.']; // prettier-ignore
          },
        ]);
      else replies.push([`“What do you want for them?”`, () => [`${FEE}, in coin. ${t.how === 'gang' ? 'We are not greedy. We were given them very cheaply.' : 'They would pay me that at the other end, and it is further.'}`]]); // prettier-ignore
      replies.push([
        '“There is a stamp on every one of them.”',
        () => [
          t.how === 'gang'
            ? 'Is there? I cannot read. That one can, but he is not proud of it.'
            : 'There is. They have somebody at the other end with a file. A whole day he files, poor man.',
        ],
      ]);
    }
    return { text, replies };
  }

  // The cart itself stands a few steps behind whoever has it, and at night they sleep.
  get spot() {
    const { x, z, yaw } = this.t.at.holder;
    return { x: x + Math.cos(yaw) * 4.4, z: z - Math.sin(yaw) * 4.4, yaw: yaw + 0.4 };
  }
  props(at) {
    const l = super.props(at),
      { t } = this;
    if (t && this.trade && this.there && !t.over && D(this.spot, at) < 300)
      l.push({ id: 'arms' + t.k, kind: 'bundles', ...this.spot, done: 1 });
    return l;
  }
  hands(st) {
    const l = super.hands(st),
      { t, g } = this;
    if (!t || !this.trade || g.busy() || !this.there || t.over || D(this.spot, st) > 3) return l;
    const dark = this.day % 1 > 0.72;
    l.push({
      d: 0.05,
      label: dark ? 'Pull the cart away' : 'Look under the cloth',
      act: () => {
        if (!dark) {
          t.where = true;
          return this.hint(this.here('holder') ? `Spears. ${t.n} of them, with a stamp near the end. ${t.name.holder} is watching you. At night it may be different.` : `Spears. ${t.n} of them, with a stamp near the end.`, 8); // prettier-ignore
        }
        this.#cart();
        t.took = this.day;
        const G = t.how === 'gang' && this.trade.gang(t.to); // they may be gone by now, and the cart still there
        if (G) G.loot -= 6;
        if (t.how !== 'gang') this.#like(ROLES.holder.side(t), -0.04);
        this.hint(`You have a cart with ${t.n} spears on it. One wheel squeaks.`, 8);
      },
    });
    return l;
  }

  says(o) {
    if (o.p.keeps !== 'armoury') return null;
    const r = o.p.role;
    return !r
      ? any(['We have been told not to say how many. It is a round number.', 'I still have mine. I sleep with it.'], o.p.id) // prettier-ignore
      : { captain: 'Can you count? Never mind.', keeper: 'Not a strap. Thirty years.', boy: 'There is nobody in this bush.', holder: 'It is only a cart.' }[r]; // prettier-ignore
  }
  rumour(n) {
    const { t } = this;
    if (!t || t.over || n % 4 !== 3) return null;
    const c = this.city(t.side);
    return any(
      [
        `They have counted the spears in ${c}, and then they counted them again, louder.`,
        `The smith in ${c} has nobody to carry the coal. The boy has run off, they say. With the spears, they say. All of them. On his back.`,
        `There was a cart on the road at night. One wheel squeaks. You lie there and wait for the next squeak.`,
      ],
      n,
    );
  }
  notes() {
    const { t } = this;
    if (!t || t.over) return [];
    const l = [],
      c = this.city(t.side);
    if (t.load) l.push(`You have a cart with ${t.n} spears on it. They belong in the armoury of ${c}. Captain ${t.name.captain} is outside the city, not wanting to go in.`); // prettier-ignore
    else if (t.counted && this.open) l.push(`${t.n} spears are missing in ${c}. Captain ${t.name.captain} needs a name within ${this.left === 1 ? 'a day' : `${this.left} days`}.`); // prettier-ignore
    if (this.open && t.saw) l.push(`${t.name.boy} saw ${t.name.keeper} hold a lamp for the cart, and is hiding outside ${c}.`); // prettier-ignore
    if (this.there && t.where) l.push(`The cart went ${wind(this.g.st, t.at.holder)} of here.`);
    return l;
  }
  load() {
    return this.t?.load ? `a cart with ${this.t.n} spears` : null;
  }
  go(who = 'captain') {
    return this.goTo(
      who,
      400,
      'A year went by, and every spear was where it should be.',
      n => `${n === 1 ? 'A day' : `${n} days`} went by before somebody counted the spears.`,
    );
  }

  // ---- what becomes of it, whether or not anybody is looking
  update(dt) {
    if ((this.wait -= dt) > 0 || !this.trade) return;
    this.wait = 1;
    const { t, g, trade, day } = this;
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
        (day > t.over + LINGER && Object.values(t.at).every(a => D(a, g.st) > 200))
      )
        this.t = null; // also when somebody lives next to where they stood
      return;
    }
    const L = this.side.leak;
    // Guards have cleared the camp, or have been sent to where the traveller said.
    if (!t.load && !t.back && L?.event !== t.event) {
      const e = g.ledger.deeds({ kind: 'arms found', to: t.side, since: Math.floor(t.began) }, 1)[0];
      if (e) {
        t.back = t.side;
        this.#clear(t.side);
      } else t.gone = true;
    }
    if (t.sent && this.there && t.how !== 'gang' && day > t.sent + 1.5) {
      this.#home(t.side);
      this.#clear(t.side);
      if (t.how === 'town') {
        const N = trade.s.nodes[t.to];
        N.loyal = Math.max(0, N.loyal - 0.35);
      } else trade.regard(t.side, t.to, -0.25);
    }
    // Somebody of the apprentice's own goes to look for the cart.
    if (this.open && t.home && !t.job && !t.tried && day > t.began + 1.2 && this.there) {
      t.tried = true;
      const J = trade.jobs?.send('proof', t.home, t.at.holder, {
        is: any(KIN, t.k),
        of: t.name.boy,
        gang: t.how === 'gang' ? t.to : undefined,
      }); // prettier-ignore
      if (J) t.job = J.id;
    }
    const J = this.kin;
    if (J?.stage === 'out' && !this.there) trade.jobs.turn(J, 'gone');
    if (J?.how === 'done' && this.open) this.#clear(J.name);
    // A cart full of spears is not something one keeps.
    if (t.load && day > t.got + 7) {
      t.load = 0;
      t.lost = day;
      this.#like(t.side, -0.2);
      this.want(t.side, 1.5, g.st);
      this.hint(`They have found the cart, and the spears, and they know who had them.`, 8);
      this.#home(t.side);
      if (this.open) this.#clear('you');
    }
    if (this.open && day > t.began + HANG) {
      if (t.soft && !t.left && !t.bribed) {
        // whoever did it for a good reason cannot watch what comes of it
        this.#clear(t.name.keeper);
        this.#hang('keeper', t.name.keeper);
      } else this.#hang('boy', t.side);
    }
    if (!this.open && !t.load && (t.back || day > t.began + HANG + 1)) {
      t.over = day;
      if (this.here('captain')) this.side.men += 3;
    }
  }
}
