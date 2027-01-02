// What goes on in a city's tavern beside drinking and dice: a slate, somebody who shows something for a beer, somebody who has sat down next to one without a coin, and somebody with
// something under their coat. The rules are base/cadgers.js's; here they are put in front of whoever plays. What one has learned of it is in st.book.tricks: { trick: how good, 0 to 1 }.
import { TRICKS } from 'base/cadgers.js';
import { hash } from 'base/random.js';

const { floor, min } = Math,
  cap = s => s[0].toUpperCase() + s.slice(1),
  // what one sees, and what comes of it: well, badly. bet: what they say before it
  SHOW = {
    cups: ['three cups, a pea, and a great deal of talking', 'The pea is under none of them. It is in the beer of whoever was surest.', 'The pea rolls off the table. Everybody watches it go.', 'A mug that you cannot say where it is.'], // prettier-ignore
    hat: ['a full mug with a hat on top of it', '“I shall drink that and not touch the hat.” There is a long noise of swallowing. Somebody lifts the hat to see, and the mug is picked up and drunk.', 'Nobody lifts the hat. It gets late. The beer gets warm.', 'A mug that I drink without touching the hat.'], // prettier-ignore
    egg: [
      'an egg',
      'It stands. There is a little salt under it that nobody is told about.',
      'It does not stand, and it was not boiled.',
      'A mug that it stands on its end.',
    ],
    three: ['three cups, two of them the wrong way up', 'Two at a time, three times, and all of them stand upright. Now somebody else. Nobody else can do it, all evening.', 'They turn two, and two, and two, and look at it, and turn two more.', 'A mug that you cannot do that.'], // prettier-ignore
    ear: ['an empty hand, both sides', 'It is behind an ear, a whole coin. Its owner asks for it back, and is asked how they would have got at it.', 'It falls out of the sleeve. It makes the noise that a coin makes.'], // prettier-ignore
    knot: ['a piece of string', 'A knot, a good one, anybody may pull at it. Then a breath, and it was only ever string.', 'It is a very good knot. In the end somebody lends a knife.'], // prettier-ignore
    straw: ['one straw and the big jug', 'The straw is bent, and put in, and the jug goes up in the air on it.', 'There was still something in the jug.'], // prettier-ignore
    song: ['a song with a great many verses', 'By the ninth the whole room has the last line. By the twentieth even the keeper.', 'The eleventh verse is gone. They go back to the first, to get a run at it.'], // prettier-ignore
    joke: ['the one about the miller', '“…and that, says the miller, is not my donkey.” A bench falls over.', '“No, wait. The miller had said that before.”'], // prettier-ignore
    goose: ['a goose, done with two elbows and the nose', 'It bites somebody. Nobody can say afterwards how that was done.', 'Somebody asks whether it is a horse.'], // prettier-ignore
  },
  // how it is done, once it is said
  HOW = {
    cups: 'It is never under any of them. It is between two fingers, and you put it down where you like.',
    hat: 'You make the noise, and you wait. Somebody always lifts the hat.',
    egg: 'Salt, and you blow the rest away. Boil it first.',
    three: 'You begin with one the wrong way up. Them you hand it to with two. Nobody has ever looked.',
    ear: 'It was in the hand the whole time. You only have to show it slowly enough.',
    knot: 'The second time round goes the wrong way. Do it while you ask them how their mother is.',
    straw: 'Bend it, and jam it in the shoulder of the jug. It is stronger than you are.',
    song: 'You need only know the last line. Be loud there.',
    joke: 'Do not laugh before the donkey.',
    goose: 'You have to mean it.',
  },
  LEARNT = 0.25,
  TURN = 3; // so many beers, and one may ask

export function pubnight(g, page) {
  const { st } = g;
  let at = null,
    line = '',
    small = '';
  const T = () => at.works.tavern,
    C = () => T().cadgers,
    now = () => ((at.city.now % 1) + 1) % 1,
    // this evening, if there is one
    night = () => {
      const N = T().s.night;
      return N && floor(at.city.now) === N.day && now() > 0.46 && N.stands ? N : null;
    },
    one = id => at.city.trade.residents.person(id),
    likes = (id, good) =>
      id && at.city.trade.lives.happened({ who: [id], to: 'you', living: 1, did: 'shared', good, relief: 0.2, place: at.city.name }), // prettier-ignore
    says = (a, b = '') => ([line, small] = [a, b]),
    // whoever it is buys somebody a beer: false if there is none
    stands = () => {
      if (st.bag.coin < 1 || !T().draw()) return false;
      st.bag.coin -= 1;
      T().store.coin += 1;
      return true;
    },
    // somebody who has sat down beside one: without a coin, and not shy. Whoever has been asked tonight already does not ask again
    beside = N => {
      const you = T().s.you;
      return N.who.find(i => T().s.folk[i].coin < 1 && N.trick?.by !== i && C().nature(i).cheek > 0.5 && you.no?.[i] !== N.day) ?? null; // prettier-ignore
    };
  const room = page(
    () => 'The room',
    () => {
      const N = night(),
        l = [{ text: `You have ${st.bag.coin} in coin.` }, { text: line, small }],
        act = (label, f, quiet) => l.push({ act: [label, room.again(f)], quiet });
      if (!N) return [...l, { text: 'It is still empty. It fills up when it gets dark.' }];
      const X = N.trick,
        up = X && now() >= X.at;
      // ---- somebody shows something
      if (X) {
        const [what, well, badly, bet] = SHOW[X.what],
          p = X.by === null ? null : T().s.folk[X.by],
          purse = p ?? one(X.id);
        l.push({ head: `${X.name}, with ${what}` });
        if (!up) {
          l.push({ text: 'They are going round the tables with it, looking for somebody who will say that it cannot be done.' }); // prettier-ignore
          if (bet && !X.you && purse && st.bag.coin >= 1)
            act(`“${bet}” Take the bet, 1 coin`, () => {
              X.you = 1;
              if (X.went === 'well') {
                st.bag.coin -= 1;
                purse.coin += 1;
                says(well, 'That was your coin.');
              } else if (purse.coin >= 1) {
                purse.coin -= 1;
                st.bag.coin += 1;
                says(badly, 'You are a coin better off, and do not feel it.');
              } else says(badly, `${X.name} turns out a pocket for you. You can have the pocket.`);
            });
        } else {
          l.push({ text: X.went === 'well' ? well : X.went === 'old' ? 'Half the room says the end of it before they have got there.' : badly }); // prettier-ignore
          if (X.n) l.push({ text: '', small: `${X.n === 1 ? 'One mug has' : `${X.n} mugs, or the coin for them, have`} gone over the table for it.` }); // prettier-ignore
        }
        if (!X.beer)
          act(`Buy ${X.name} a beer, 1 coin`, () => {
            if (!stands()) return says(st.bag.coin < 1 ? 'With what?' : 'The last cask is empty.');
            X.beer = 1;
            likes(X.id.includes(':') ? X.id : null, 0.5);
            says(`${X.name} moves over on the bench.`);
          });
        else if (!(st.book.tricks?.[X.what] > 0) && !X.told)
          act('Ask how it is done', () => {
            X.told = 1;
            // one who lives by it does not sell it for a beer
            if (C().acts[X.id]?.known && hash(N.day, X.id.length, 3311) < 0.6) return says('“With practice,” they say, and finish the beer.'); // prettier-ignore
            (st.book.tricks ??= {})[X.what] = LEARNT;
            says(`They look round, and lean over. “${HOW[X.what]}”`, 'You could try it yourself now.');
          });
      }
      // ---- somebody beside one
      const i = beside(N);
      if (i !== null) {
        const { you } = T().s,
          name = T().name(i),
          n = you.stood?.[i] ?? 0,
          { honest, wit } = C().nature(i);
        l.push({ head: `${name}, who has sat down beside you` });
        l.push({ text: n >= TURN ? '“My friend!” There is an arm round your shoulders. It is not the first time.' : n ? '“There you are. I have kept you the place.” There are forty places.' : '“You are not from here. I can always tell. I said so to them over there: that one looks like somebody one can talk to.”', small: 'The mug in front of them is empty, and they have turned it so that one can see that.' }); // prettier-ignore
        act('Stand them a beer, 1 coin', () => {
          if (!stands()) return says(st.bag.coin < 1 ? 'You turn your purse over. They look at it with you.' : 'The last cask is empty.'); // prettier-ignore
          (you.stood ??= {})[i] = n + 1;
          N.beer[i] = (N.beer[i] ?? 0) + 1;
          (you.no ??= {})[i] = N.day; // that is all for tonight
          likes(T().who?.(i), 0.4);
          const said = at.gossip(i, 0);
          says(said && wit > 0.35 ? `${name} drinks half of it, and wipes the other half off. “${said}”` : `${name} tells you about a cousin. You do not get to hear how it ended.`); // prettier-ignore
        });
        if (n >= TURN)
          act('Ask when it is their turn', () => {
            (you.no ??= {})[i] = N.day;
            you.stood[i] = 0;
            if (honest > 0.45) {
              // there is nothing in the purse, so it goes on their slate
              const p = T().s.folk[i];
              if (T().draw()) {
                p.slate = (p.slate ?? 0) + 1;
                p.due ??= N.day;
                st.ale = min(6, (st.ale ?? 0) + 1);
                return says(`${name} goes red, and goes to the counter, and has one chalked up for you. It is the best beer you have had in here.`); // prettier-ignore
              }
            }
            T().s.folk[i].grudge.you = min(1, (T().s.folk[i].grudge.you ?? 0) + 0.25);
            says(`“I did not know that you were counting,” says ${name}, and takes the mug along to another table.`); // prettier-ignore
          });
        act('Look the other way', () => {
          (you.no ??= {})[i] = N.day;
          says(`${name} waits a little. Then there is somebody else who looks as if one could talk to them.`);
        }, true); // prettier-ignore
      }
      // ---- something to sell
      const S = N.sells;
      if (S && !S.gone && now() >= S.at && one(S.id) && !one(S.id).gone) {
        l.push({ head: `${S.name}, with something under the coat` });
        l.push({ text: `${cap(S.one)}. “${S.kept ? 'It was my aunt’s. She has no use for it where she is' : 'I made it. In the shop it would be more, but nobody comes into the shop'}.”`, small: S.kept ? `It is ${S.coin} coin, and it would be better if you did not hold it up like that.` : `It is ${S.coin} coin.` }); // prettier-ignore
        if (st.bag.coin >= S.coin)
          act(`Buy it, ${S.coin} coin`, () => {
            st.bag.coin -= S.coin;
            one(S.id).coin += S.coin;
            const { trade } = at.city,
              to = { id: 'you', name: 'you', node: at.city.name };
            if (S.kept) C().sold(S, to);
            else {
              S.gone = 1;
              trade.kept.add({
                what: S.what,
                of: { id: S.id, name: S.name, node: at.city.name },
                to,
                how: 'sold',
              });
              likes(S.id, 0.3);
            }
            says(`It is yours. ${S.kept ? `When you look up there is nobody there any more.` : `${S.name} tells you how one looks after it, at some length.`}`); // prettier-ignore
          });
        if (S.kept && !S.asked)
          act('Ask whose it was', () => {
            S.asked = 1;
            const o = trade().kept.get(S.kept),
              was = o?.hands.at(-2)?.[1];
            says(was && hash(S.kept, N.day, 3312) < 0.35 ? `“${was}’s,” says somebody at the next table, without turning round. Then nobody has said anything.` : '“My aunt’s. I told you. She had several.”'); // prettier-ignore
          }, true); // prettier-ignore
      }
      // ---- and one's own
      const mine = Object.keys(st.book.tricks ?? {}).filter(t => TRICKS[t]);
      if (mine.length && T().s.you.night !== N.day) {
        l.push({ head: 'You could show them something yourself' });
        for (const t of mine)
          act(cap(SHOW[t][0]), () => {
            T().s.you.night = N.day;
            const k = st.book.tricks[t],
              { went, n, mark } = C().yours(t, k, N.who, st.bag);
            st.book.tricks[t] = min(1, k + 0.08);
            says(went === 'old' ? 'They have seen that. They have seen it from you.' : SHOW[t][went === 'well' ? 1 : 2], went === 'well' ? (n ? `${n === 1 ? 'A coin comes' : `${n} coins come`} over the table${mark !== undefined && TRICKS[t].bet ? `, from ${T().name(mark)}, who will think about it all the way home` : ''}.` : 'They are delighted. None of them has a coin on them.') : went === 'badly' && TRICKS[t].bet && mark !== undefined ? 'It was a bet. You pay it.' : ''); // prettier-ignore
          });
      }
      if (!X && i === null && !S) l.push({ text: 'Nobody is showing anything tonight. They are drinking.' });
      return l;
    },
  );
  const trade = () => at.city.trade;
  return {
    // For the counter: what is on the slate, and the way into the room. drinks(): a beer has been drunk; say(line): what is said about it.
    lines(places, again, drinks, say) {
      at = places;
      const c = at.works.tavern.cadgers;
      if (!c) return [];
      const { you } = T().s,
        l = [];
      if (you.bill > 0) l.push({ text: '', small: `There ${you.bill === 1 ? 'is a stroke' : `are ${you.bill} strokes`} on the slate under “stranger”.` }); // prettier-ignore
      if (st.bag.coin < 1 || you.bill > 0)
        l.push({
          act: ['A beer, on the slate', again(() => {
            const no = c.chalks();
            if (no === 'full') return say('The keeper turns the slate round, so that you can read it yourself. “When that is gone.”'); // prettier-ignore
            if (no) return say('The last cask is empty. The next one has to be brought first.');
            drinks();
          })],
        }); // prettier-ignore
      if (you.bill > 0 && st.bag.coin >= 1)
        l.push({ act: [`Pay what is on the slate, ${min(you.bill, floor(st.bag.coin))} coin`, again(() => {
          c.settles(st.bag);
          say(you.bill > 0 ? 'A wet thumb goes over some of it.' : 'A wet thumb goes over it, and it has never been there.'); // prettier-ignore
        })] }); // prettier-ignore
      if (night()) l.push({ act: ['Look round the room', () => this.room(at)], quiet: true });
      return l;
    },
    room(places) {
      at = places;
      const N = night();
      line = N ? `There are ${N.who.length} of them here tonight.` : '';
      small = '';
      g.shell.aside(room);
    },
    // Is there anything to see there? For places.js: what one would do.
    label(places) {
      at = places;
      const N = at.works?.tavern.cadgers && night();
      if (!N) return null;
      if (N.trick && !N.trick.you) return `Watch ${N.trick.name}`;
      return 'Look round the room';
    },
  };
}
