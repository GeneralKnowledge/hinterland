// What one says and does round a fighting pit: the bill at the door, whoever keeps it, somebody with a pass too many, somebody who could be asked to box, the slate where
// the bets are, and the ring itself. The rules are base/pit.js's; here they are put in front of whoever plays. house: a PitHouse (js/pit.js).
import { Leaf } from 'base/leaf.js';
import { hash } from 'base/random.js';

const made = new WeakMap();
export function booth(g, house) {
  if (!made.has(house)) made.set(house, pages(g, house));
  return made.get(house);
}
function pages(g, house) {
  const { st, shell } = g,
    P = () => house.rules;
  let title = '',
    lines = () => [],
    said = '';
  const leaf = new Leaf({ title: () => title, lines: () => lines(), onShut: () => shell.play(), low: true });
  // a page that stays open: what is done changes what it says
  const again = f => () => {
      const y = leaf.el.scrollTop;
      if (f() === false) return;
      leaf.start();
      leaf.el.scrollTop = y;
    },
    open = (t, l) => {
      title = t;
      lines = l;
      said = '';
      shell.aside(leaf);
    },
    coin = () => ({ text: `You have ${st.bag.coin} in coin.` }),
    record = id => {
      const m = id === 'you' ? null : P().man(id);
      if (!m) return id === 'you' ? 'Nobody knows a thing about them.' : 'Has never been seen in a ring.';
      const n = m.won + m.lost;
      return !n ? (m.had > 2 ? 'Has done it elsewhere, they say.' : 'New.') : `${m.won} won, ${m.lost} lost.`;
    },
    look = id => {
      if (id === 'you') return '';
      const d = P().dials(id);
      return [d.strong > 0.62 ? 'Broad as a door.' : d.strong < 0.38 ? 'There is not much of them.' : '', d.quick > 0.72 ? 'Light on their feet.' : '', d.lefty ? 'Leads with the right.' : ''].filter(Boolean).join(' '); // prettier-ignore
    },
    called = id => {
      const n = P().beasts.is(id)?.name ?? P().name(id).replace(/,$/, '');
      return n[0].toUpperCase() + n.slice(1);
    },
    clock = h => (h < 0.62 ? 'when the lamps are lit' : 'after that'),
    // who stands on either side, in words, and what is out of the ordinary about it
    sides = b => b.run ? [`${called(b.a)}, all five`, 'One of the five'] : P().stand(b).map(l => l.map(called).join(' and ')), // prettier-ignore
    KINDS = {
      cocks: 'Two cocks. It is over when one of them thinks so.',
      dogs: 'Two dogs. People who keep one at home go out for some air.',
      two: 'Two against two. No rounds: whoever falls stays out of it.',
      odd: 'One against two. The two have both been beaten once this evening already, to make it fair. Nobody thinks it is fair.',
      clubs: 'With sticks, an arm long and wound in rag.',
      women: 'Two women. Nobody who has seen it before laughs.',
    },
    evening = () => {
      const { night } = P().s;
      return night?.day === Math.floor(g.date()) ? night.bouts : [];
    },
    // and what there is to bet on: with the cocks or the dogs, if there are any
    staked = () => [...evening(), ...(evening().length && P().s.night.sport ? [P().s.night.sport] : [])].sort((a, b) => a.at - b.at), // prettier-ignore
    beast = id => {
      const q = P().beasts.is(id),
        big = q.big > 0.66 ? 'Large.' : q.big < 0.34 ? 'Small, and knows it.' : '';
      return `${P().beasts.of(id)?.name ?? 'Nobody'} brought it. ${q.won + q.lost ? `${q.won} won, ${q.lost} lost.` : 'Has never done this.'} ${big}`; // prettier-ignore
    },
    short = () => P().short,
    // whoever is at home with a broken nose is still on the bill until the doors open
    fights = () => {
      const l = [];
      for (const b of evening()) {
        l.push({ head: b.run ? `${called(b.a)} against five, one after the other` : b.with ? sides(b).join(', against ') : `${called(b.a)} and ${called(b.b)}${b.title ? ', for the title' : ''}` }); // prettier-ignore
        if (b.run) {
          l.push({ text: b.won === undefined ? (b.begun ? 'They are at it now.' : 'Tonight, when the lamps are lit. One round with each. Whoever falls has lost.') : b.won ? `It ended with number ${b.beaten + 1}, ${called(b.b)}.` : 'All five. Somebody has underlined it twice.', small: `${called(b.a)}: ${record(b.a)} ${look(b.a)} The five: ${b.run.map(called).join('; ')}.` }); // prettier-ignore
          continue;
        }
        const out = short().filter(o => o.b === b);
        if (KINDS[b.kind]) l.push({ text: KINDS[b.kind] });
        if (b.guest) l.push({ text: `${called(b.b)} has come over from ${g.roads.trade.set.sides.find(q => q.seat === b.guest)?.name ?? 'the other city'}, where nobody has beaten them.` }); // prettier-ignore
        l.push({ text: b.won === undefined ? (b.begun ? 'They are at it now.' : `Tonight, ${clock(b.at)}.`) : `${sides(b)[b.won]} ${b.with?.[b.won] ? 'have' : 'has'} won it${b.with ? '' : `, in round ${b.round}`}.`, small: P().stand(b).flat().map(id => `${called(id)}: ${record(id)} ${look(id)}`).join(' ') }); // prettier-ignore
        for (const o of out)
          l.push({ text: `${called(o.id)} will not be there. Somebody has written “hurt” over the name.` });
      }
      const x = l.length && P().s.night.sport;
      if (x && x.how !== 'did not come') {
        const two = [x.a, x.b].map(id => P().beasts.is(id));
        l.push({ head: x.kind === 'dogs' ? 'And two dogs' : 'And two cocks' });
        l.push({ text: x.won !== undefined ? `${two[x.won]?.name ?? 'One of them'} has won it.` : x.begun ? 'They are at it now.' : `${two.map(q => q.name).join(' and ')}, ${evening().length > 1 ? 'between the two' : 'after that'}.`, small: x.won === undefined ? [x.a, x.b].map(id => `${called(id)}: ${beast(id)}`).join(' ') : '' }); // prettier-ignore
      }
      if (!l.length) l.push({ text: 'Nothing tonight.' });
      const { sold } = P().s;
      if (sold) l.push({ text: '', small: 'Underneath, scratched with a nail: “SOLD US”, and a name.' });
      return l;
    };
  // when the next great night is, and whom they would have to beat
  const coming = () => {
    const { great, champ } = P().s,
      days = (great ?? 0) - Math.floor(g.date()),
      l = [];
    if (days > 0) l.push({ text: `The next great night is ${days === 1 ? 'tomorrow' : `in ${days} days`}. The ropes come down, and the best two there are box for the title.` }); // prettier-ignore
    if (champ) l.push({ text: '', small: `Nobody has beaten ${called(champ.id)} yet${champ.kept ? `, and ${champ.kept === 1 ? 'one has' : `${champ.kept} have`} tried` : ''}.` }); // prettier-ignore
    return l;
  };
  const sign = () => {
    const b = P().signs();
    if (!b) return false;
    house.you = { b, does: { on: 0, by: 0, next: null, guard: false }, man: null };
    said = `“Then you are ${[b.a, b.b].indexOf('you') ? 'the second' : 'the first'} name against ${called(b.a === 'you' ? b.b : b.a)}. Shirt off. Go down through the gate when they call.”`; // prettier-ignore
    house.bribed = Math.floor(g.date());
  };
  return {
    // ---- outside
    bill() {
      house.looking = Math.floor(g.date());
      open(house.great ? 'Tonight, the great night' : 'Tonight, for money', () => [
        ...(house.great
          ? [{ text: 'No ropes. You are the ropes. Whoever falls into you goes back in.' }]
          : []),
        ...fights(),
        ...coming(),
        { text: '', small: 'Nobody gets in without a pass, or somebody who knows them.' },
      ]);
    },
    door() {
      house.looking = Math.floor(g.date());
      open('Whoever keeps the door', () => {
        const w = P().way(),
          l = [];
        if (said) l.push({ text: said });
        else if (!evening().length)
          l.push({ text: '“Nothing tonight. Come back when somebody owes us something.”' });
        else if (w === 'boxes') l.push({ text: '“You are on the bill. Be here when the lamps are lit.”' });
        else if (w === 'known')
          l.push({
            text: '“You I know. Go in when it is open. Do not start anything you would not be paid for.”',
          });
        else if (w === 'pass') l.push({ text: '“You have a pass. Go in when it is open.”' });
        else
          l.push({
            text: '“No pass, no door. If somebody I like says you are all right, that will do too.”',
          });
        const [o] = short();
        if (o && w !== 'boxes') {
          l.push({
            text: `“${called(o.id)} is not coming. Fell down some stairs, I hear. We are one short.”`,
          });
          l.push(
            { act: ['Say that you will box', again(sign)] },
            { text: '', small: 'It is done with bare hands, until somebody does not get up.' },
          );
        }
        if (w === null && house.bribed !== Math.floor(g.date()))
          l.push({
            act: [
              'Put 15 coin in a hand that is held out for something else',
              again(() => {
                if (st.bag.coin < 15) return void (said = '“Is that a joke? It is not a bad one.”');
                st.bag.coin -= 15;
                g.roads.trade.purses.put(house.city.name, 15);
                house.bribed = Math.floor(g.date());
                said = '“I did not see you. I am not seeing you now.”';
              }),
            ],
            quiet: true,
          });
        const some = evening().length < 2 || P().s.men.length < 8;
        l.push({ text: '', small: `${some ? 'They are looking for people who will box. ' : ''}Whoever brings somebody is let in, and gets 3 coin. Nobody asks how they were talked into it.` }); // prettier-ignore
        return l;
      });
    },
    pass(id) {
      const n = P().person(id)?.name ?? 'Somebody';
      open(n, () => {
        const q = P().s.passes.find(q => q.id === id),
          l = [coin()];
        if (said) l.push({ text: said });
        if (!q) return l;
        l.push({
          text: '“One too many. My brother was to come, and he has seen a doctor about the last time.”',
        });
        l.push({
          act: [
            `Buy the pass, ${q.coin} coin`,
            again(() => {
              said = P().buys(id, st.bag) ? `${n} looks over a shoulder. “You have it from nobody.”` : '“And what were you going to pay with?”'; // prettier-ignore
            }),
          ],
        });
        return l;
      });
    },
    // somebody who goes there, or boxes there
    word(id) {
      const n = P().person(id)?.name ?? 'Somebody',
        m = P().man(id);
      open(m?.nick ? `${n}, ${m.nick}` : n, () => {
        const l = [],
          on = evening().find(b => b.won === undefined && (b.a === id || (b.run ?? [b.b]).includes(id))),
          q = P().s.regs.find(q => q.id === id);
        if (said) l.push({ text: said });
        else if (m) {
          const why = { debt: '“I owe them. This is how they like to be paid.”', pushed: '“I was asked very nicely, by four of them.”', coin: '“It is two coin for getting in. More if you can walk out.”', glory: '“You should come. You should hear them.”' }[m.why]; // prettier-ignore
          l.push({ text: why, small: `${record(id)} ${look(id)}` });
          if (on) l.push({ text: `“Tonight it is ${called(on.a === id ? (on.run ? on.run[0] : on.b) : on.a)}.”` });
          if (m.hurt > g.date()) l.push({ text: 'They hold themselves as one holds something that is broken.' });
          else if (on) l.push({ text: '', small: 'If they could not come, the house would be one short.' });
        } else l.push({ text: q?.owes > 3 ? `“I have a sure thing for tonight. I had one yesterday too.” ${n} looks at your purse, and then does not.` : '“Behind the taverns. The big house that never opens a window. You did not hear it from me.”' }); // prettier-ignore
        if (P().s.you.known < 0.5 && !m) {
          l.push({
            act: [
              'Ask for a word at the door',
              again(() => {
                const mind = house.city.thousand.mind(house.city.thousand.at(id));
                said = P().vouches(id, g.roads.trade.lives.feels?.(mind, 'you') ?? 0) ? '“All right. I will tell them you are my cousin. Everybody there is somebody’s cousin.”' : '“I do not know you well enough to be ashamed of you.”'; // prettier-ignore
              }),
            ],
          });
          l.push({
            act: [
              'Stand them a beer, 1 coin',
              again(() => {
                said = P().drinks(id, st.bag) ? `${n} drinks it as if it might be taken back. “You are not the worst,” they say.` : 'You turn your purse over. Nothing falls out.'; // prettier-ignore
              }),
            ],
            quiet: true,
          });
        }
        return l;
      });
    },
    // anybody off the street
    asks(id) {
      const p = P().person(id),
        n = p?.name ?? 'Somebody';
      open(n, () => {
        const l = [coin()],
          poor = (p?.coin ?? 0) < 3;
        if (said) l.push({ text: said });
        if (P().has(id)) return l;
        if (!said) l.push({ text: poor ? 'They look at your hands first, and then at you. They have not eaten today.' : '“What do you want?”', small: look(id) }); // prettier-ignore
        for (const c of [1, 3, 6])
          if (st.bag.coin >= c)
            l.push({
              act: [
                c === 1 ? 'Offer 1 coin to box tonight' : `Offer ${c} coin`,
                again(() => {
                  const o = P().willing(id, c);
                  if (!o.yes)
                    return void (said =
                      c > 3
                        ? '“No. I have seen what comes out of that door.”'
                        : '“For that? I would sooner beg.”');
                  P().brings(id, o.why === 'glory' ? 'glory' : 'coin', c, st.bag);
                  said =
                    o.why === 'glory'
                      ? '“You are giving me coin for it as well?”'
                      : `${n} counts it twice. “Where do I stand?”`;
                }),
              ],
            });
        l.push({
          act: [
            'Take them by the neck. They are coming with you',
            again(() => {
              // whoever is strong or bold does not come along because somebody says so
              const d = P().dials(id),
                goes =
                  hash(p.name.length * 31 + Math.floor(g.date() * 8), 7, 2351) >
                  0.25 + 0.5 * d.strong + 0.2 * d.bold;
              g.bearing?.wicked?.(0.06);
              g.roads.trade.lives.happened({ who: ['you'], to: id, thing: 'the pit', did: goes ? 'dragged off' : 'threatened', living: 1, wrong: 0.7, danger: 0.5, place: house.city.title }); // prettier-ignore
              if (goes) {
                P().brings(id, 'pushed', 0, st.bag);
                said = `${n} says nothing the whole way. At the door somebody counts 3 coin into your hand and does not look at either of you.`;
              } else said = `${n} tears loose, and shouts something about you that people will remember.`;
            }),
          ],
          quiet: true,
        });
        l.push({ text: '', small: 'It costs nothing, and it is not forgotten.' });
        return l;
      });
    },
    // ---- inside
    bets() {
      open('The slate', () => {
        const l = [coin()],
          { you } = P().s;
        if (you.due) l.push({ act: [`Take what is yours, ${you.due} coin`, again(() => void (said = `It is counted out in small coin: ${P().collects(st.bag)}.`))] }); // prettier-ignore
        if (said) l.push({ text: said });
        for (const b of staked()) {
          if (b.won !== undefined) continue;
          const two = sides(b);
          l.push({ head: two.join(b.run ? ', or ' : b.with ? ', against ' : ' and ') });
          if (KINDS[b.kind]) l.push({ text: '', small: KINDS[b.kind] });
          if (b.begun) {
            l.push({ text: 'The chalk is down. They are at it.' });
            continue;
          }
          [b.a, b.b].forEach((id, side) => {
            l.push({ text: `${two[side]}: ${b.price[side]} for 1`, small: b.k === 's' ? beast(id) : b.run && side ? '' : P().stand(b)[side].map(q => `${b.with ? called(q) + ': ' : ''}${record(q)} ${look(q)}`).join(' ') }); // prettier-ignore
            for (const n of [2, 5, 10])
              if (st.bag.coin >= n)
                l.push({
                  act: [
                    `${n} coin on ${two[side]}`,
                    again(() => {
                      const no = P().bets(b, side, n, st.bag);
                      said = { late: '“Too late. You can see what is happening as well as I can.”', own: '“On the other one? You are the other one’s other one.”', house: '“We could not pay you that. We would have to leave town.”', broke: '“With what?”' }[no] ?? `${n} on ${two[side]}. It is chalked up, and it looks like very little.`; // prettier-ignore
                    }),
                  ],
                  quiet: n > 2,
                });
          });
        }
        for (const o of you.bets.filter(o => o.day === Math.floor(g.date()) && !o.done)) {
          const b = staked().find(b => b.k === o.k);
          if (b) l.push({ text: `You have ${o.n} on ${b.run && o.side ? 'one of the five' : sides(b)[o.side]}${o.with ? `, with ${called(o.with)}` : ''}.` }); // prettier-ignore
        }
        const T = P().back.s.takers;
        if (T.length) l.push({ text: '', small: `There are others in here who take coin: ${T.map(T => called(T.id)).join(', and ')}. The house does not see them, and says so.` }); // prettier-ignore
        return l;
      });
    },
    // somebody in the crowd, who takes bets out of their own purse
    takes(T) {
      const n = called(T.id),
        sure = T.kind === 'sure';
      open(n, () => {
        const l = [coin()],
          { back } = P(),
          bag = P().person(T.id)?.coin ?? 0;
        if (said) l.push({ text: said });
        else l.push({ text: sure ? `“I pay a hundred and one for a hundred. Yes. Either of them.” ${n} does not seem to mind whether you laugh. “${T.man ? `${called(T.man)} is mine, by the way. I pay for the bread.` : 'I have nobody in the ring just now.'}”` : '“A little more than the slate gives you. Not for much, and not so loud.”', small: `There is not much more than ${Math.floor(bag)} coin in that purse.` }); // prettier-ignore
        for (const b of staked()) {
          if (b.won !== undefined || b.begun) continue;
          const two = sides(b),
            price = back.offers(T, b);
          l.push({ head: two.join(b.run ? ', or ' : b.with ? ', against ' : ' and ') });
          [0, 1].forEach(side => {
            for (const c of sure ? [5, 10] : [2, 5])
              if (st.bag.coin >= c)
                l.push({
                  act: [
                    `${c} coin on ${two[side]}, ${price[side]} for 1`,
                    again(() => {
                      const had = !!b.throws,
                        no = back.bets(T, b, side, c, st.bag);
                      said = { late: '“They are at it already.”', own: '“Against yourself? Not with me.”', house: '“More than I have on me.”', broke: '“With what?”' }[no] ?? (!had && b.throws?.for === 'you' ? `${n} looks at the coin for a while, and then at ${two[side]}, and then not at you at all. “On my own man,” says ${n}. “Well. That is very kind.”` : `“${c} on ${two[side]}.” It goes into a sleeve.`); // prettier-ignore
                    }),
                  ],
                  quiet: true,
                });
          });
        }
        return l;
      });
    },
    ring() {
      open('The gate to the ring', () => {
        const l = [];
        if (said) l.push({ text: said });
        if (P().way() === 'boxes') {
          l.push({ text: house.you ? 'They will call you.' : 'You have boxed tonight.' });
          const b = house.you?.b;
          if (!b || b.begun) return l;
          // what is against the rules: one thing of one's own, and one that somebody else does
          const has = b.hides?.[+(b.b === 'you')];
          l.push({ text: '', small: 'Somebody is winding rag round your hands. It is thick rag. Nobody looks at what goes under it.' }); // prettier-ignore
          for (const [what, label, done] of [
            ['knuckles', 'A bar of brass under the rag', '“That is a heavy rag,” says whoever winds it, and winds on.'],
            ['club', 'A short club at the back of your belt', 'It is cold, and it is there. You will know when.'],
            [null, 'Only your hands', 'You put it back where it was. It looks at you.'],
          ])
            if ((has ?? null) !== what) l.push({ act: [label, again(() => void (P().hides(b, what), (said = done)))], quiet: true }); // prettier-ignore
          if (!b.knife && st.bag.coin >= 12)
            l.push({ act: ['Give somebody at the rail 12 coin. They are good with a knife', again(() => void (said = P().pays(b, 12, st.bag) ? '“Which one are you?” they ask, and look at you for longer than you like.' : '“Not tonight.”'))], quiet: true }); // prettier-ignore
          l.push({ text: '', small: 'Whoever is seen with something loses, and is not let in again so soon. The more often it is used, the more is seen.' }); // prettier-ignore
          return l;
        }
        const can = short().length || P().s.you.known >= 0.5;
        if (!said) l.push({ text: can ? '“You? Well. They have seen worse, and paid for it.”' : '“Everybody wants to until they are down there. Come back when somebody knows you.”' }); // prettier-ignore
        if (P().s.you.known >= 0.5) {
          if (P().s.asked) l.push({ text: '“Tomorrow, then. Five of them. Eat something.”' });
          else l.push({ act: ['Say that you will take five of them, one after the other', again(() => void (said = P().dares() ? '“All FIVE?” It is written down for tomorrow, before you can think about it. “Forty-five coin, if you are the one who is still standing. We have never had to pay it.”' : '“Not this week. There is not enough in the box to be that stupid with.”'))], quiet: true }); // prettier-ignore
        }
        const { s } = P();
        if (s.you.known >= 0.5 || s.you.lives) {
          if (s.wants)
            l.push({ text: '“It is written down for tomorrow. Do not be late for your own idea.”' });
          else {
            const { back } = P(),
              mate = back.lives.filter(id => id !== 'you').sort((a, b) => back.likes(b, 'you') - back.likes(a, 'you'))[0]; // prettier-ignore
            for (const [kind, label] of [['one', 'an ordinary bout'], ['clubs', 'a bout with sticks'], ['two', mate ? `two against two, with ${called(mate)} beside you` : 'two against two'], ['odd', 'two of them at once']]) // prettier-ignore
              l.push({ act: [`Ask for ${label}, tomorrow`, again(() => void (said = P().asks(kind, null, mate) ? '“People pay for that,” says whoever writes it down.' : '“Not tomorrow.”'))], quiet: true }); // prettier-ignore
          }
        }
        if (can) l.push({ act: ['Say that you will box', again(sign)] }, { text: '', small: 'Bare hands. Strike to hit, Block to cover up, the stick to move. A round ends when somebody is down.' }); // prettier-ignore
        return l;
      });
    },
  };
}
