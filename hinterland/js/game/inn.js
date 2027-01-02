// What one does in a tavern: a beer over the counter, and dice for real coin with whoever sits there tonight. The rules are base/tavern.js's; here they are put
// in front of whoever plays. places: of the city one is in (js/places.js).
import { Leaf } from 'base/leaf.js';
import { hash } from 'base/random.js';
import { pot } from '../fromsea.js';
import { pubnight } from './pubnight.js';

const FACE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'],
  show = l => l.map(n => FACE[n]).join(' ');
export function inn(g) {
  const { st, shell } = g;
  let at = null,
    line = '',
    small = '',
    who = null;
  const T = () => at.works.tavern;
  const page = (title, lines) => {
    const leaf = new Leaf({ title, onShut: () => shell.play(), lines });
    leaf.again = f => () => {
      const all = () => [...leaf.el.querySelectorAll('button')],
        i = all().indexOf(document.activeElement),
        y = leaf.el.scrollTop;
      if (f() === false) return;
      leaf.start();
      leaf.el.scrollTop = y;
      const l = all();
      if (i >= 0) l[Math.min(i, l.length - 1)].focus({ preventScroll: true });
    };
    return leaf;
  };
  const night = pubnight(g, page),
    drinks = () => {
      st.ale = Math.min(6, (st.ale ?? 0) + 1);
      st.hp = Math.min(1, st.hp + 0.03);
      g.wants.eats(0.08);
      small = '';
      line = ['Thin, and warm, and very welcome.', 'It tastes of the cask, and of smoke.', 'The noise in the room has become friendlier.', 'You explain something to somebody. They agree, you think.', 'Everybody in here is your friend. Nearly everybody.'][Math.min(4, st.ale - 1)]; // prettier-ignore
    };
  // ---- at the counter
  const counter = page(
    () => at.title ?? 'The tavern',
    () => {
      const S = at.works.store.tavern,
        { you } = T().s,
        l = [{ text: `You have ${st.bag.coin} in coin.` }, { text: line, small }];
      if (at.barred?.(st)) return l;
      if (g.wants.seen) l.push({ text: g.wants.seen });
      l.push({
        act: [
          'A beer, 1 coin',
          counter.again(() => {
            const no = T().serve(st.bag);
            small = '';
            if (no === 'dry') line = 'The last cask is empty. The next one has to be brought first.';
            else if (no) line = '“And what were you going to pay with?”';
            else drinks();
          }),
        ],
      });
      l.push(...night.lines(at, counter.again, drinks, said => ((line = said), (small = ''))));
      const dish = pot(g.roads.trade, at.at?.id ?? at.city.name, id => g.roads.name1(id)) ??
        at.dish ?? {
          name: 'Bread and something hot',
          says: 'Mostly beans. You feel better for it.',
        }; // beside the road it is what lives near by
      if (S.food > 0.05 && st.bag.coin > 1)
        l.push({
          act: [
            `${dish.name}, 2 coin`,
            counter.again(() => {
              st.bag.coin -= 2;
              S.coin += 2;
              S.food = Math.max(0, S.food - 0.05);
              st.hp = Math.min(1, st.hp + 0.25);
              g.wants.eats(0.85, true);
              line = dish.says;
            }),
          ],
        });
      l.push({
        act: [
          'Ask what people are saying',
          counter.again(() => {
            const N = T().s.night,
              here = N?.who.length && Math.floor(at.city.now) === N.day ? N.who : T().s.folk.map(p => p.i),
              i = here[Math.floor(hash((st.asked = (st.asked ?? 0) + 1), N?.day ?? 0, 981) * here.length)],
              said = at.gossip(i, 0);
            line = said
              ? `${T().name(i)}: “${said}”`
              : `${T().name(i)} looks into the mug. “Nothing I would swear to.”`;
            small = '';
          }),
        ],
        quiet: true,
      });
      // a house beside the road has more to offer than beer (js/wayside.js)
      if (at.offers) l.push(...at.offers(st, (f = () => {}) => counter.again(() => ([line, small = ''] = [f()].flat())))); // prettier-ignore
      for (const i in you.owed) l.push({ text: `${T().name(+i)} owes you ${you.owed[i]}.` });
      for (const i in you.owes) l.push({ text: `You owe ${T().name(+i)} ${you.owes[i]}.` });
      return l;
    },
  );
  // ---- at the dice
  const table = page('Three dice, the highest takes it', () => {
    const { s } = T(),
      { you } = s,
      l = [{ text: `You have ${st.bag.coin} in coin.` }];
    if (line) l.push({ text: line, small });
    if (who === null) {
      l.push({ head: 'Who will you throw against?' });
      for (const i of s.night.dice) {
        const c = s.folk[i].coin,
          owes = you.owed[i]
            ? `, and owes you ${you.owed[i]}`
            : you.owes[i]
              ? `, and you owe them ${you.owes[i]}`
              : '';
        l.push({
          act: [
            T().name(i),
            table.again(() => {
              who = i;
              line = small = '';
            }),
          ],
        });
        l.push({
          text: '',
          small: `Has ${c > 14 ? 'a full purse' : c > 5 ? 'some coin' : c > 0 ? 'next to nothing' : 'nothing left'}${owes}.`,
        });
      }
      return l;
    }
    const p = s.folk[who],
      name = T().name(who);
    l.push({ head: `Against ${name}` });
    if ((you.owes[who] ?? 0) >= 6) l.push({ text: `“Pay me first,” says ${name}.` });
    else if ((you.owed[who] ?? 0) >= 6) l.push({ text: `${name} has nothing left to lose but the shirt.` });
    else
      for (const n of [1, 3, 5]) {
        if (n > 1 && st.bag.coin < n && p.coin < n) continue;
        l.push({
          act: [
            `Throw for ${n} coin`,
            table.again(() => {
              const r = T().play(who, n, st.bag);
              small = `You: ${show(r.mine)}   ${name}: ${show(r.theirs)}`;
              line = !r.won
                ? 'The same. Nobody takes it.'
                : r.won > 0
                  ? you.owed[who]
                    ? `Yours. ${name} will have to owe you.`
                    : 'Yours.'
                  : `${name} takes it${you.owes[who] ? `, and you owe ${you.owes[who]}` : ''}.`;
              if (r.cheat) line += ' That is a great many sixes.';
            }),
          ],
        });
      }
    if (you.owes[who] && st.bag.coin)
      l.push({ act: ['Pay what you owe', table.again(() => ((line = `You pay ${name} ${T().pay(who, st.bag)}.`), (small = '')))] }); // prettier-ignore
    if (you.owed[who])
      l.push({
        act: [
          'Ask for what they owe you',
          table.again(() => {
            const n = T().collect(who, st.bag);
            line = n ? `${name} counts out ${n}.` : `${name} turns a pocket inside out.`;
            small = '';
          }),
        ],
      });
    l.push({
      act: [
        'Say that the dice are loaded',
        () => {
          const i = who;
          shell.play();
          at.accuse(i);
        },
      ],
      quiet: true,
    });
    l.push({ act: ['Somebody else', table.again(() => ((who = null), (line = small = '')))], quiet: true });
    return l;
  });
  return {
    counter(places) {
      at = places;
      line = at.greets?.(st) ?? '“What will it be?”';
      small = '';
      if (Object.keys(T().s.you.owes).length) small = 'Somebody at the dice looks up when you come in.';
      shell.aside(counter);
    },
    room: places => night.room(places),
    label: places => night.label(places),
    dice(places) {
      at = places;
      who = null;
      line = small = '';
      shell.aside(table);
    },
  };
}
