// Whoever has got up to do something about it (base/jobs.js): met on the road, found beaten beside it, or sitting at home afterwards. They are
// not waiting for the traveller. One can walk along, make it easier or harder, take it over and then have to do it, or come too late
// and hear how it went. A kind of errand like the others (errands.js), except that there may be several of them, and they keep their own book.
import { GEAR } from 'base/crowd.js';
import { hash } from 'base/random.js';
import { bearing } from 'base/world.js';
import { D, any, wind, seat } from './asking.js';

const LOAD = {
    food: 'grain',
    wood: 'timber',
    iron: 'iron',
    wares: 'cloth and pots',
    cure: 'medicine',
    proof: 'spears',
  },
  SPEAK = 3.6, // metres at which somebody can be talked to
  cap = s => s[0].toUpperCase() + s.slice(1),
  ago = n => (n < 0.8 ? 'today' : n < 1.6 ? 'yesterday' : `${Math.round(n)} days ago`);

export class Doers {
  constructor(g, { hint, talk, all }) {
    Object.assign(this, { g, hint, talk, all, wait: 0.4 });
  }
  get trade() {
    return this.g.roads.trade;
  }
  get jobs() {
    const J = this.trade?.jobs;
    if (J && J.leave !== this.leave) {
      J.leave = this.leave;
      const V = this.g.village; // two places whose people somebody knows by name
      if (V?.sets) {
        J.ask = (node, kind) => V.sets(node, kind);
        J.tell = (id, o) => (o.broken ? V.tell(id, 'broke') : V.back(id, o));
      }
      J.onThanks = j => this.#thanks(j);
      J.onBroken = j => {
        bearing.of?.add(this.#side(j), -0.15);
        this.hint(`In ${this.#town(j).name} they have stopped waiting for you.`, 7);
      };
    }
    return J;
  }
  // The grain somebody by the road is waiting for is that story's, and not this one's.
  leave = e => {
    const w = this.all.of('waiting');
    return !!w && !w.over && w.gang === e.by && !!e.goods?.includes('food');
  };
  get day() {
    return this.g.date();
  }
  get list() {
    return this.jobs?.s.list ?? [];
  }
  #town(j) {
    return this.trade.node[j.node];
  }
  #side(j) {
    return this.trade.s.nodes[j.node].side;
  }
  #what(j) {
    return LOAD[j.kind in LOAD ? j.kind : (j.good ?? 'food')];
  }
  #band(j) {
    return this.trade.s.names?.[j.gang] ?? 'somebody';
  }
  city(side) {
    return this.trade.set.sides[side].name;
  }
  #soul(j) {
    return this.jobs.s.people[j.who];
  }
  #body(party) {
    return this.g.roads.people.list.find(o => o.net === party && !o.dead);
  }
  // Where the traveller finds whoever has come home, or has been sent home: outside their own town, by the road.
  #seat(j) {
    if (j.seat) return j.seat;
    const n = this.#town(j),
      c = this.all.of('caravan'),
      not = [
        this.all.of('waiting'),
        ...Object.values((c && c.at) ?? {}).filter(Boolean),
        ...this.list.map(o => o.seat).filter(Boolean),
      ].filter(o => o && Number.isFinite(o.x)),
      to = j.x === undefined ? this.trade.node[j.to] : j;
    return (j.seat = seat(this.g, this.trade, n, to, { from: 60, to: 170, best: 95, off: 5, not, clear: true }) ?? { x: n.x, z: n.z, yaw: 0 }); // prettier-ignore
  }
  #atHome(j) {
    if (j.slain) return false;
    if (j.stage === 'yours') return true;
    return j.stage === 'over' && !['dead', 'kept', 'joined'].includes(j.how) && this.day - j.end < 4;
  }

  // ---- what is there because of it
  props() {
    return [];
  }
  figures(add) {
    if (!this.jobs) return;
    const { world } = this.g.roads;
    for (const j of this.list) {
      if (!this.#atHome(j) || D(this.#town(j), this.g.st) > 340) continue;
      const a = this.#seat(j),
        walking = j.stage === 'yours' && this.trade.party(j.party);
      if (walking) {
        if (D(walking, this.g.st) < 250) continue; // they can be seen coming, and are met on the road
        this.trade.drop(walking); // home by now, some other way
      }
      if (D(a, this.g.st) > 170) continue;
      const p = (world.s.people[j.who] ??= {
        id: j.who,
        name: j.name,
        job: 'elder',
        home: null,
        health: 1,
        bold: 0.2,
        born: -24 - 30 * hash(j.who, 1, 972),
        grudge: {},
        parents: [],
      });
      p.hues ??= this.trade.residents?.person(this.jobs.s.people[j.who]?.folk)?.hues; // somebody of a village, as they look at home
      Object.assign(p, { folk: this.#side(j), keeps: 'doer', doer: j.id });
      if (p.dead) {
        this.jobs.slain(j);
        this.trade.want(this.#side(j), 'you', 1.5, a.x, a.z);
        this.g.ledger.note('killed', Math.floor(this.day), a.x, a.z, {
          by: 'you',
          to: j.node,
          name: j.name,
          w: 1,
        });
        continue;
      }
      p.dye = 4 + (j.who % 6);
      add(world, p, {
        gear: GEAR.none,
        doing: 'wait',
        x: a.x + Math.sin(a.yaw) * 1.5,
        z: a.z + Math.cos(a.yaw) * 1.5,
        yaw: a.yaw,
        ...(j.how === 'late' || j.how === 'empty' ? { sit: 1 } : { act: 'idle-subtle' }),
      });
    }
  }

  // ---- what can be done, where one stands
  hands(st) {
    const l = [];
    if (!this.jobs || this.g.busy()) return l;
    for (const j of this.list) {
      const p = this.trade.party(j.party),
        o = p ? this.#body(p) : null,
        a = !p && this.#atHome(j) && j.seat,
        at = o ?? (a && { x: a.x + Math.sin(a.yaw) * 1.5, z: a.z + Math.cos(a.yaw) * 1.5 });
      if (at && !p?.fight) {
        const d = D(at, st);
        if (d < SPEAK)
          l.push({
            d: 0.12 + d * 0.05,
            label: j.met ? `Talk to ${j.name}` : 'Talk',
            act: () => {
              const first = !j.met;
              j.met ??= this.day;
              this.talk(() => ({
                name: `${j.name}, of ${this.#town(j).name}`,
                ...(p && j.stage !== 'yours' ? this.#road(j, p, first) : this.#home(j)),
              }));
            },
          });
      }
      if (j.stage === 'yours' && j.kind === 'fetch' && !j.load) {
        const G = this.trade.gang(j.gang),
          n = Math.round(G?.hoard?.[j.good] ?? 0);
        if (G && n >= 1 && D(this.sack(G), st) < 3)
          l.push({
            d: 0.06,
            label: `Carry off the ${this.#what(j)}`,
            act: () => {
              j.load = Math.min(18, n);
              G.hoard[j.good] = 0;
              this.g.roads.works.wait = 0;
              this.g.one.play('pick-up', {});
              this.hint(
                `The ${this.#what(j)} of ${this.#town(j).name}. ${j.name} is waiting there for it.`,
                7,
              );
            },
          });
      }
    }
    return l;
  }
  sack(c) {
    const a = hash(Math.round(c.x), 1, 978) * 6.283,
      co = Math.cos(a),
      si = Math.sin(a);
    return { x: c.x + 5 * co + 1.5 * si, z: c.z - 5 * si + 1.5 * co };
  } // where a camp's goods are piled (works.js)

  // ---------------------------------------------------------------- on the road
  #why(j) {
    const n = this.#town(j).name,
      to = this.trade.node[j.to]?.name,
      N = this.trade.s.nodes[j.node],
      W = this.#soul(j),
      again = (W?.did ?? 0) > 1;
    if (j.kind === 'fetch')
      return j.of
        ? `${j.of} drove that cart. I am the ${j.is}. The rest of them want the ${this.#what(j)} back. I want to have gone.`
        : again
          ? `They robbed our cart, so I am going to fetch it back. I have done this before. You do not get braver. You only know which twigs to stand on.`
          : `They robbed our cart. Everybody in ${n} agreed that somebody ought to go. Then it was very quiet, and I heard myself say it.`;
    if (j.kind === 'bread') {
      const foe = this.trade.s.nodes[j.to].side !== N.side;
      return foe
        ? `There is nothing left in ${n}. There is bread in ${to}. I know whose town ${to} is. Bread does not.`
        : `There is nothing left in ${n}, and there is bread in ${to}. ${Math.round(N.folk)} people. I am trying not to count them while I walk.`;
    }
    if (j.kind === 'proof')
      return `They say ${j.of} sold the spears out of the armoury in ${this.city(N.side)}. ${j.of}, who gives back the change. I am the ${j.is}. Somewhere ${wind(this.g.st, j)} of here there is a cart with those spears on it, and I am going to bring one home and put it on somebody's table.`;
    if (j.kind === 'cure')
      return `My ${j.kin}, ${j.ill}, cannot keep anything down. There is somebody in ${to} who makes a thing for it. ${j.until - this.day > 2 ? 'There is time, if I do not stop.' : 'There was time, when I set out.'}`;
    return `${n} has lost ${j.n} carts on that road. I am going to ${to} to say so, to whoever sits on the chair. I have been practising. It comes out shorter every time.`;
  }
  #road(j, p, first) {
    const { trade, jobs, g } = this,
      { bag } = g.st,
      n = this.#town(j),
      W = this.#soul(j),
      G = trade.gang(j.gang),
      what = this.#what(j),
      text = [],
      replies = [],
      fame = v => bearing.of?.add(this.#side(j), v);
    if (g.roads.opinion(this.#side(j)) < -0.35)
      return { text: ['I know who you are. I have nothing. Please let me by.'], replies };
    if (j.stage === 'hurt') {
      const by = j.by === 'you' ? null : (trade.s.names?.[j.by] ?? trade.set.sides[j.by]?.name);
      text.push(
        first
          ? 'Do not mind me. I am only sitting down. I have been only sitting down since it happened.'
          : 'Still here.',
        by
          ? j.before === 'back'
            ? `${by}. I had got as far as this with it.`
            : `${by}. I had nothing on me. They seemed to take that personally.`
          : 'I did not see who.',
      );
      if (bag.food >= 2)
        replies.push([
          'Give them something to eat, and help them up',
          () => {
            bag.food -= 2;
            j.helped = true;
            jobs.up(p, true);
            fame(0.12);
            bearing.of?.wicked(-0.08);
            g.one.play('kneel', {});
            return [
              'That is better. That is much better. I can feel all of it now, which is worse, but it is better.',
              `I will go home. If you are ever in ${n.name}, say that you know me.`,
            ];
          },
        ]);
      if (this.#can(j)) replies.push(this.#mine(j, 'Go home. I will finish it.'));
      replies.push([
        'Which way did they go?',
        () => {
          const B = trade.gang(j.by);
          return B
            ? [
                `${cap(wind(p, B))}, into the trees. They were laughing about something. Not me, I think. Something from before.`,
              ]
            : ['They went on along the road, as if it were theirs.'];
        },
      ]);
      return { text, replies };
    }
    if (j.stage === 'back') {
      text.push(...this.#after(j, n, W));
      if (j.got && j.kind !== 'cure' && p.load[j.good ?? 'food'] >= 1)
        replies.push([
          `“Give me the ${what}.”`,
          () => {
            const k = j.good ?? 'food',
              m = Math.round(p.load[k]);
            if (W?.bold > 0.6)
              return [
                'No.',
                'You would have to do it, you know. You would have to be somebody who did that.',
              ];
            p.load[k] = 0;
            if (k === 'food' || k === 'wood') bag[k] += m;
            else bag.coin += (k === 'iron' ? 2 : 3) * m;
            j.got = 0;
            j.found = 'you';
            trade.want(this.#side(j), 'you', 1, p.x, p.z);
            fame(-0.25);
            bearing.of?.wicked(0.25);
            trade.note('waylaid', p, { by: 'you', to: j.node, name: j.name, w: 2 });
            return ['...', `There were people waiting for that. I would like you to know there were.`];
          },
        ]);
      if (j.kind === 'cure' && j.got)
        replies.push([
          '“I am faster than you. Let me take it.”',
          () => {
            this.#take(j);
            j.load = 1;
            return [
              'You would... Here. Do not drop it. Do not shake it. I do not know if you can shake it.',
              `${j.ill}, in ${n.name}, ${wind(p, n)} of here. I will be right behind you. I will be as right behind you as I can.`,
            ];
          },
        ]);
      if (bag.food >= 2 && !j.fed && j.got) replies.push(this.#feed(j, fame));
      return { text, replies };
    }
    // still on the way there
    if (j.lying) {
      text.push(
        'Get down. Down.',
        G
          ? `That is them. ${G.men.length} of them, when they are all at home. I am waiting for it to get dark. I have been telling myself that is the reason.`
          : 'There was somebody there. Now there is nobody. I do not know if that is better.',
      );
      replies.push([
        '“I will wait with you.”',
        () => {
          j.with = 'you';
          return [
            'Good. No, do not say anything else. Good.',
            'If one of them gets up, you cough, and I run. That is the whole plan.',
          ];
        },
      ]);
    } else
      text.push(
        first
          ? any(
              [
                'You are walking as if you had time. I have not, but I can talk and walk.',
                'Are you from there? Is the road clear? Good. Thank you. I have to keep moving.',
                'I thought you were one of them. You are not one of them, are you?',
              ],
              j.id,
            )
          : 'You again. Good. I had started talking to the trees.',
        this.#why(j),
        ...(j.because ? [j.because] : []), // what else is on their mind (js/village.js)
      );
    if (j.kind === 'fetch' && G && !j.trail)
      replies.push([
        D(G, g.st) < 60 || j.known || this.#knows(j)
          ? '“I know where they are camped.”'
          : 'How will you find them?',
        () => {
          if (!this.#knows(j))
            return ['The cart is still lying there. You do not drag that much through a wood without leaving a line.', `And if there is no line I shall go home, and say there was no line, and sleep very well.`]; // prettier-ignore
          j.help = (j.help ?? 0) + 0.2;
          j.helped = true;
          p.goal = [j.x, j.z];
          return [`${cap(wind(p, G))}. And their pile is on the near side? You have been that close?`, 'Then it can be done. I had rather hoped you would say it could not.']; // prettier-ignore
        },
      ]);
    if (this.#can(j)) replies.push(this.#mine(j, 'Go home. I will see to it.'));
    if (j.kind === 'cure' && bag.coin >= 6 && !j.helped)
      replies.push([
        'Give them six in coin, for the medicine',
        () => {
          bag.coin -= 6;
          j.help = 0.5;
          j.helped = true;
          fame(0.1);
          bearing.of?.wicked(-0.08);
          return ['I was going to ask them to wait for the money. I had a whole speech.', `I will tell ${j.ill} there was somebody on the road.`]; // prettier-ignore
        },
      ]);
    if (j.kind === 'cure' && g.healing.mine.bottles)
      replies.push([
        'Give them the healer’s medicine',
        () => {
          g.healing.mine.bottles--;
          j.got = 1;
          j.helped = true;
          jobs.turn(j, 'got');
          fame(0.15);
          bearing.of?.wicked(-0.1);
          return ['From the one in the wood? People say all sorts of things. No. Give it here. I do not care what they say.', `Then I can turn round. ${j.ill} will not believe how fast I was.`]; // prettier-ignore
        },
      ]);
    if (bag.food >= 2 && !j.fed) replies.push(this.#feed(j, fame));
    if (j.kind !== 'cure')
      replies.push([
        '“There is no use. Turn round.”',
        () => {
          const true_ = j.kind === 'fetch' ? !G || (G.hoard?.[j.good] ?? 0) < 2 : false;
          if (W?.bold > 0.55 && !true_)
            return ['There may not be. I will go and look at how little use there is, and then I will know.'];
          jobs.turn(j);
          if (!true_) bearing.of?.wicked(0.05);
          return [true_ ? 'Gone. Are you sure? Well. Then I need not be brave today.' : 'You have been there? And there is nothing? Oh.', `I will tell them. They will ask who said so.`]; // prettier-ignore
        },
      ]);
    return { text, replies };
  }
  #knows(j) {
    const c = this.all.of('caravan');
    return !!j.known || (c?.gang === j.gang && c.campKnown);
  }
  #feed(j, fame) {
    return [
      'Share your food',
      () => {
        this.g.st.bag.food -= 2;
        j.fed = true;
        j.help = (j.help ?? 0) + 0.08;
        fame(0.05);
        bearing.of?.wicked(-0.04);
        return [
          any(
            [
              'I left without any. I thought it would look as if I meant to be long.',
              'I had some. I left it on the table for them. Do not tell anybody that.',
            ],
            j.id,
            2,
          ),
        ];
      },
    ];
  }
  // Whether it is something the traveller could do instead.
  #can(j) {
    if (j.kind === 'bread') return true;
    if (j.kind === 'fetch') {
      const c = this.all.of('caravan'); // one pile, one story: whose it is has been settled there
      return !!this.trade.gang(j.gang) && !j.got && !(c && !c.over && c.gang === j.gang);
    }
    return false;
  }
  #mine(j, label) {
    return [
      `“${label}”`,
      () => {
        const n = this.#town(j),
          G = this.trade.gang(j.gang);
        this.#take(j);
        return j.kind === 'bread'
          ? [`You have some? Or you can get some?`, `Ten would do. Ten would be more than I had any hope of. I will be outside ${n.name}, by the road. I will tell them somebody said so.`] // prettier-ignore
          : [`You? By yourself?`, `Their camp is ${wind(this.g.st, G)} of here, if the trail is to be believed. The ${this.#what(j)} has our mark on it. I will be outside ${n.name}, by the road, and I will be there every day.`]; // prettier-ignore
      },
    ];
  }
  #take(j) {
    j.known = true;
    this.jobs.take(j);
  }

  // ---------------------------------------------------------------- how it went, told by whoever went
  #after(j, n, W) {
    const to = this.trade.node[j.to]?.name,
      what = this.#what(j),
      ruler = this.trade.s.sides[this.#side(j)].ruler?.name ?? 'nobody at all';
    switch (j.found) {
      case 'got':
        if (j.kind === 'proof')
          return [`Look at that. There is a stamp near the end. ${j.of} put it there.`, 'I am going to walk into the city with it, right through the middle, and I am not going to say good morning to anybody.']; // prettier-ignore
        return j.kind === 'cure'
          ? [
              `I have it. I have it here. I keep looking at it.`,
              this.day < j.until
                ? `${j.ill} was talking when I left. That is good, is it not? Talking?`
                : 'I am walking slower than I was. I know I am. I think I know why.',
            ]
          : j.kind === 'bread'
            ? [
                j.foe
                  ? `They gave it to me. In ${to}. They know where I am from, and they filled the sack and would not look at me. I do not know what to say about that in ${n.name}.`
                  : `They filled the sack in ${to}. Nobody even asked what we had to give for it.`,
              ]
            : [
                j.with === 'you'
                  ? 'We did it. You did cough, you know. I nearly died.'
                  : 'I have it. They were asleep. I stood there and one of them said a name in his sleep, and I stood there.',
                'It is heavy, and it smells, and I have never been so fond of anything.',
              ];
      case 'stole':
        return [`They said no, in ${to}. So I waited until they had finished saying it, and then I took a sack.`, 'It is only half. I took half. I thought I would mind less.']; // prettier-ignore
      case 'gone':
        return [`It was not there. I lay on my belly half the night, and somebody had been there before me.${j.kind === 'fetch' && W?.bold > 0.5 ? ' Do you know, I was angry about it.' : ''}`]; // prettier-ignore
      case 'nobody':
        return ['There is no camp any more. Ashes, and one shoe. I do not know who to be angry with now.'];
      case 'afraid':
        return [`I saw them. I saw our ${what}. I got as near as I am to you.`, 'I am going to say there were more of them than there were. You need not correct me.']; // prettier-ignore
      case 'refused':
        return j.kind === 'plea'
          ? [`I stood in front of ${ruler}. It takes a long time to walk up to that chair, and no time at all to walk back.`, `“These are difficult days for everybody.” That is what I am bringing home.`] // prettier-ignore
          : [`They would not, in ${to}. They were quite polite. One of them was crying, but they would not.`];
      case 'heard':
        return [`${ruler} listened. Asked me the drivers' names. I had not expected to be asked, and I knew them all.`, 'There will be guards on that road. I am going home to say it, and I am going to say it slowly.']; // prettier-ignore
      case 'dear':
        return [`It costs more than I have. I said I would come back with the rest. They said of course.`, `I do not know what I am going to tell ${j.ill}.`]; // prettier-ignore
      case 'none':
        return [`They had none to give, in ${to}. They showed me. They need not have shown me.`];
      case 'beaten':
        return ['I am going home. That is as far as I have thought.'];
      case 'you':
        return ['You have had what there was. Let me go home.'];
      default:
        return [`Somebody told me there was no use. So I am going home, to say that.`];
    }
  }
  #home(j) {
    const n = this.#town(j),
      { bag } = this.g.st,
      text = [],
      replies = [],
      k = j.kind === 'cure' ? 'cure' : (j.good ?? 'food');
    if (j.stage === 'yours') {
      text.push(
        any(
          [
            'I said somebody was coming. I have said it several times now.',
            'They keep asking me what you looked like. I said tall.',
          ],
          Math.floor(this.day) + j.id,
        ),
      );
      if (j.kind === 'bread') {
        const m = Math.min(CARRIES, Math.floor(bag.food));
        text.push(`${Math.round(this.trade.s.nodes[j.node].folk)} people. Ten would do.`);
        if (m >= 4)
          replies.push([
            `Give ${m} of your food`,
            () => {
              bag.food -= m;
              return this.#hand(j, m, 'food');
            },
          ]);
      } else if (j.load)
        replies.push([
          `Hand over the ${this.#what(j)}`,
          () => {
            const m = j.load;
            j.load = 0;
            if (k !== 'cure') return this.#hand(j, m, k);
            this.jobs.saved(j, 'you');
            this.#pay(j, 0.16);
            return [`${j.ill} is asleep. Really asleep. You can hear it from here.`, ...this.#gift(j)];
          },
        ]);
      else {
        const G = this.trade.gang(j.gang);
        text.push(
          G && (G.hoard?.[j.good] ?? 0) >= 1
            ? `It is still there, as far as I know. ${cap(wind(n, G))} of here.`
            : `They tell me it is gone. Nobody can tell me where.`,
        );
      }
      return { text, replies };
    }
    const late = ago(this.day - j.end);
    if (j.how === 'you')
      text.push(
        j.kind === 'cure'
          ? `${j.ill} is up. Complaining about the soup. I have never heard anything like it.`
          : 'It is all in the store. People keep going in to look at it.',
      );
    else if (j.how === 'done')
      text.push(
        {
          fetch: `You have heard about the cart? Well, it is back, what was on it. I went and got it. I got home ${late}. I have not stopped being frightened yet.`,
          bread: `You should have seen this place before. There was nothing. I walked to ${this.trade.node[j.to]?.name} and back, and now there is something.`,
          plea: `The city is sending guards. They listened. I came home ${late}, and nobody here has let me sit down until now.`,
          proof: `I walked into the city and put a spear on the captain's table. I had practised something to say. I did not need it. ${j.of} is asleep in there.`,
          cure: `My ${j.kin} was ill. ${j.ill}. I went for the medicine, and I was back in time. I am sitting here because I can.`,
        }[j.kind],
        j.with === 'you' || j.helped ? 'I told them about you. I may have made you taller.' : 'You have missed the interesting part, I am afraid.', // prettier-ignore
      );
    else if (j.how === 'late')
      text.push(
        j.got
          ? `I had it in my hand. They met me at the door, and I still had it in my hand.`
          : `There was a thing for it, in the city. I did not get it home.`,
        `${j.ill} was my ${j.kin}. You would have been told to sit down. ${j.ill} told everybody to sit down.`,
      );
    else if (j.how === 'broken')
      text.push('Oh. It is you.', 'We managed. That is all I will say to you about it.');
    else text.push(...this.#after(j, n, this.#soul(j)));
    if ((j.helped || j.with === 'you') && j.how === 'done' && !j.paid)
      replies.push([
        'Take what they are holding out',
        () => {
          j.paid = true;
          return this.#gift(j);
        },
      ]);
    return { text, replies };
  }
  #hand(j, m, k) {
    this.jobs.give(j, m, k);
    this.#pay(j, 0.2);
    this.g.one.play('pick-up', {});
    this.g.kind?.(this.#town(j));
    return [
      k === 'food' && this.trade.s.nodes[j.node].folk > 0
        ? 'You came. I said you would. I did not think you would, but I said it.'
        : `That is it. That is our mark. Look, there, under the mud.`,
      ...this.#gift(j),
    ];
  }
  #pay(j, v) {
    bearing.of?.add(this.#side(j), v);
    bearing.of?.wicked(-0.12);
  }
  // Whatever that place has: what they make, or what they can spare.
  #gift(j) {
    j.paid = true;
    const { st } = this.g,
      n = this.#town(j),
      N = this.trade.s.nodes[j.node];
    if (j.kind !== 'bread' && N.stock.food > 14) {
      N.stock.food -= 6;
      st.bag.food += 6;
      return ['Six of our food, for the road. We can, now. Take it.'];
    }
    if (n.craft === 'wood' && N.stock.wood > 8) {
      N.stock.wood -= 8;
      st.bag.wood += 8;
      return ['We cut wood here. It is what we have. Eight, and it is dry.'];
    }
    const c = j.kind === 'bread' ? 8 : 12;
    st.bag.coin += c;
    return [`${c} in coin. It was going round in a hat before you had even sat down.`];
  }
  #thanks(j) {
    this.#pay(j, 0.12);
    if (D(this.#town(j), this.g.st) < 260)
      this.hint(`${j.name} is home. Somebody in ${this.#town(j).name} has started ringing something.`, 7);
  }

  // ---------------------------------------------------------------- what others say about it, and what one remembers
  says(o, n) {
    const j = this.list.find(j => (o.p.doer ? j.id === o.p.doer : o.net?.id === j.party));
    if (!j) return o.net ? 'I am only going home.' : null;
    if (j.stage === 'hurt') return 'I am all right. I am all right. Is anybody behind you?';
    if (j.stage === 'over')
      return j.how === 'late' ? 'Not now.' : 'Sit down, if you like. I am sitting down.';
    if (j.stage === 'yours') return 'Have you got it?';
    if (j.lying) return 'Down. Get down.';
    return j.stage === 'back'
      ? j.got
        ? 'I cannot stop. If I stop I shall not start again.'
        : 'I am only going home.'
      : any(['Is the road clear, where you come from?', 'I have to get on.', 'Not now. Well. Walk with me, then.'], j.id + n); // prettier-ignore
  }
  rumour(n) {
    const l = this.list.filter(j => j.stage !== 'yours' && !j.met);
    if (!l.length || n % 3 !== 2) return null;
    const j = l[Math.floor(n / 3) % l.length],
      T = this.#town(j).name,
      to = this.trade.node[j.to]?.name,
      when = ago(this.day - j.day);
    if (j.stage === 'over')
      return (
        {
          done: `${j.name} from ${T} came home with ${{ fetch: `the ${this.#what(j)} those robbers took. Alone`, bread: `a sack of grain on their back, all the way from ${to}`, plea: `a promise from the city, and people are being very polite to it`, proof: `a spear, and walked straight on to the city with it`, cure: `the medicine, and in time` }[j.kind]}.`,
          dead: `${j.name} from ${T} went out and did not come back. They still leave the door open.`,
          late: `They buried ${j.ill} in ${T}. ${j.name} had gone for medicine.`,
          kept: `${j.name} from ${T} went to get stolen goods back. Got them, too, they say. Has not been seen since. There is a new coat in ${this.trade.node[this.trade.set.sides[this.#side(j)].seat].name}.`,
          joined: `Do you know ${j.name}, from ${T}? Went to fetch something back from ${this.#band(j)}. Is with them now. They had soup, it seems.`,
          empty: `${j.name} from ${T} came home with nothing. Nobody has said a word about it, very loudly.`,
        }[j.how] ?? null
      );
    return {
      fetch: `${j.name} from ${T} has gone after ${this.#band(j)}, for what they took. Alone. That was ${when}.`,
      bread: `They have sent ${j.name} out from ${T} to ask for bread. On foot. That was ${when}.`,
      plea: `${j.name} from ${T} is on the way to ${to}, to complain about the road. By the road.`,
      proof: `${j.name} from ${T} is out looking for a cart full of spears. To look at, not to buy.`,
      cure: `${j.name} from ${T} came by, nearly running. Somebody is ill at home.`,
    }[j.kind];
  }
  notes() {
    const l = [];
    for (const j of this.list) {
      if (!j.met) continue;
      const n = this.#town(j).name;
      if (j.stage === 'yours')
        l.push(
          j.kind === 'bread'
            ? `You told ${j.name} you would bring food to ${n}. They are waiting outside it, by the road.`
            : j.load
              ? `You have the ${this.#what(j)}. ${j.kind === 'cure' ? `${j.ill} in ${n} needs it, and soon.` : `${j.name} is waiting for it outside ${n}.`}`
              : `You told ${j.name} you would get ${n}'s ${this.#what(j)} back from ${this.#band(j)}, ${wind(this.g.st, this.trade.gang(j.gang) ?? j)} of here.`,
        );
      else if (j.stage !== 'over')
        l.push(
          {
            fetch: `${j.name} is trying to steal ${n}'s ${this.#what(j)} back from ${this.#band(j)}.`,
            bread: `${j.name} is walking to ${this.trade.node[j.to]?.name} to find food for ${n}.`,
            plea: `${j.name} is taking a complaint from ${n} to ${this.trade.node[j.to]?.name}.`,
            proof: `${j.name} is looking for something that would clear ${j.of}.`,
            cure: `${j.name} is fetching medicine for ${j.ill}, in ${n}.`,
          }[j.kind],
        );
    }
    return l;
  }
  marks() {
    return this.list
      .filter(j => j.stage === 'yours' && j.seat)
      .map(j => ({ x: j.seat.x, z: j.seat.z, name: j.name, mark: 'wonder', note: 'Waiting for you', m: 40, dot: 60 })); // prettier-ignore
  }
  loads() {
    return this.list
      .filter(j => j.stage === 'yours' && j.load)
      .map(j =>
        j.kind === 'cure' ? `medicine for ${j.ill}` : `the ${this.#what(j)} of ${this.#town(j).name}`,
      );
  }
  load() {
    return this.loads().join(', ') || null;
  }
  // Somebody has emptied a whole camp into their own bag: what was promised to a town is carried as that town's.
  hoarded(G, had) {
    const j = this.list.find(j => j.stage === 'yours' && j.gang === G.id && !j.load),
      n = Math.round(had?.[j?.good] ?? 0),
      { bag } = this.g.st;
    if (!j || n < 1) return;
    if (j.good === 'food' || j.good === 'wood') bag[j.good] = Math.max(0, bag[j.good] - n);
    else bag.coin = Math.max(0, bag.coin - (j.good === 'iron' ? 2 : 3) * n);
    j.load = Math.min(18, n);
  }
  // For the list of places: beside somebody who is on the way right now, waiting days if nobody is. kind: which sort, or 'hurt' or 'home'.
  go(kind) {
    const { trade, g } = this;
    if (!this.jobs) return null;
    const fits = j =>
        kind === 'hurt'
          ? j.stage === 'hurt'
          : kind === 'home'
            ? j.stage === 'over' && this.#atHome(j)
            : j.stage === 'out' && (!kind || j.kind === kind),
      pick = () => this.list.filter(fits).find(j => kind === 'home' || trade.party(j.party));
    let j = pick(),
      n = 0;
    for (; !j && n < 480; n++) {
      g.later(0.25);
      j = pick();
    }
    if (!j) {
      this.hint('Months went by, and nobody set out on anything of the kind.', 7);
      return null;
    }
    const p = trade.party(j.party),
      a = kind === 'home' ? this.#seat(j) : trade.where(p, this.day);
    if (n > 3) this.hint(`${Math.round(n / 4)} days went by.`, 5);
    if (p) this.#stop(p, 0.02);
    const yaw = a.yaw ?? 0,
      s = kind === 'home' ? -1 : 1,
      x = a.x - Math.sin(yaw) * 7 * s + Math.cos(yaw) * 1.8,
      z = a.z - Math.cos(yaw) * 7 * s - Math.sin(yaw) * 1.8;
    return { x, z, yaw: Math.atan2(x - a.x, z - a.z) + 0.4, pitch: 0 };
  }

  // Somebody who is being walked up to stops, where they are and not where they would have been at the next step.
  #stop(p, long = 0.006) {
    const { trade, day } = this;
    if (!(p.stop > day)) {
      const w = trade.where(p, day),
        left = Math.hypot(p.x - w.x, p.z - w.z);
      if (p.legs && !p.goal) p.gone = Math.max(0, p.gone - left);
      p.x = p.px = w.x;
      p.z = p.pz = w.z;
    }
    p.stop = day + long;
  }
  update(dt) {
    if ((this.wait -= dt) > 0 || !this.jobs) return;
    this.wait = 0.3;
    const { st, body } = this.g,
      slow = Math.hypot(body.vx, body.vz) < 5;
    for (const j of this.list) {
      const p = this.trade.party(j.party);
      if (!p || p.fight || p.held || p.down) {
        if (p?.down && !j.near && D(p, st) < 22) {
          j.near = true;
          this.hint('Somebody is sitting beside the road, holding their side.', 6);
        }
        continue;
      }
      if (D(p, st) > 60) continue;
      const o = this.#body(p);
      if (!o || D(o, st) > 6 || !slow || this.g.busy()) continue;
      if (!j.waited || this.day - j.waited > 0.05) {
        j.waited = this.day; // they stop once, and do not stand about for ever because somebody walks along
        this.#stop(p);
      } else if (this.day - j.waited < 0.012 && p.stop > this.day) this.#stop(p);
    }
  }
}
const CARRIES = 14; // as much as anybody can use at once
