// What the traveller has with them: which weapon is in the hand, what they wear, and buying and selling.
import { ARMS, AXE } from 'base/arms.js';
import { WEAR } from 'base/crowd.js';
import { Leaf } from 'base/leaf.js';
import { Exchange } from 'base/exchange.js';
import { CROPS, named as goods } from 'base/garden.js';
import { ICON } from '../life.js';
import { CLOTHES, SHOPS, SHELF, arm, disarm, dress, don, doff, owns, looks, worth } from '../wares.js';

const shopped = i => [...SHELF.keys()].find(o => o.i === i);
// what nobody sells has no words of its own in the shops
const USE = { [AXE]: 'For trees. It serves against people too.' };
const big = s => s[0].toUpperCase() + s.slice(1);
// which drawing stands beside something in a shop
const icon = o => (o.i ? ICON[o.i] : (o.icon ?? 'pack'));
export function having(g) {
  const { st, one, sound, shell } = g;
  const named = i => (i === 1 && st.blade?.name) || ARMS[i].name;
  // The next weapon of those one has, or the one before.
  function swap(way = 1) {
    if (st.savage) return;
    const l = [...st.arms].sort((a, b) => a - b),
      i = l.indexOf(st.sword);
    if (l.length < 2 && i >= 0)
      return g.hint(`You have nothing else to fight with than ${named(st.sword)}.`, 4);
    st.sword = l[(i + way + l.length) % l.length] ?? 0;
    sound.swish();
    g.hint(big(named(st.sword)) + '.', 2);
  }
  const own = one.outside.uniforms.uCloth.value.toArray();
  let worn = '';
  // Whatever changes in what is worn is seen at once, whoever changed it.
  function clothe() {
    const { robe } = g.cult,
      crown = g.life?.now?.crown ?? null,
      now = [crown, st.cult, st.wear, !!st.coat, ...Object.values(st.dress)].join();
    if (now === worn) return;
    worn = now;
    const l = looks(st, crown);
    one.dress({ ...l, cloth: st.cult ? [robe.r, robe.g, robe.b] : (l.cloth ?? own) });
  }

  const page = lines => new Leaf({ title: 'What you have', onShut: () => shell.play(), lines });
  // What is in the bag and on the cart: what can be counted first, then whatever there is a word for, and then what can be put down here.
  const bag = () => {
    const { bag } = st,
      rest = [g.farms, g.errands, g.life, g.healing, g.traps, g.angling, g.cabinet, g.skins, g.fields].flatMap(o => o.loads()),
      l = [['Coin', bag.coin], ['Food', bag.food], ['Wood', bag.wood]].map(([k, n]) => ({ have: [k, n ? Math.floor(n) : 'none'] })); // prettier-ignore
    if (rest.length) l.push({ text: big(rest.join(', ')) + '.' });
    return l;
  };
  const down = () => {
    const l = [],
      has = g.lying.has(st);
    if (has.length) l.push({ head: 'Put down here' });
    for (const { what, n } of has)
      l.push({ act: [what === 'coin' ? `${n} coin` : `${n} of ${what}`, gear.again(() => g.lying.puts(what))], quiet: true }); // prettier-ignore
    return l;
  };
  const gear = page(() => {
    const act = (label, f, on) => ({ act: [on ? `${label} ✓` : label, gear.again(f)], quiet: !on });
    if (st.savage)
      return [
        { text: 'Nothing. You live on hands and feet, and what you had lies under a root.' },
        {
          act: [
            'Stand up, and be a person again',
            () => {
              g.wild.leave();
              shell.play();
            },
          ],
        },
        { text: '', small: 'Those you ran with will take it badly.' },
      ];
    return [
      ...bag(),
      { head: 'In your hand' },
      ...[...st.arms]
        .sort((a, b) => a - b)
        .flatMap(i => [
          { ...act(big(named(i)), () => (st.sword = i), st.sword === i), icon: ICON[i] },
          { text: '', small: shopped(i)?.small ?? USE[i] ?? '' },
        ]),
      act('Nothing', () => (st.sword = 0), !st.sword),
      ...(st.shield
        ? [
            {
              text: 'You have a shield.',
              small: ARMS[st.sword].both
                ? 'It hangs on your back, since this takes both hands.'
                : 'Hold Block to keep it up.',
            },
          ]
        : []),
      ...Object.entries({ cloak: 'Cloak', tunic: 'Clothes', head: 'Head' }).flatMap(([k, head]) => [
        { head },
        ...[...st.closet[k], ...(k === 'cloak' ? ['none'] : [])].map(id =>
          act(big(CLOTHES[k][id].name), () => dress(st, k, id), st.dress[k] === id),
        ),
      ]),
      ...(owns(st, WEAR.helmet | WEAR.plates) ? [{ head: 'Armour' }] : []),
      ...[
        [WEAR.helmet, 'a helmet'],
        [WEAR.plates, st.coat?.name ?? 'plate armour'],
      ]
        .filter(([bit]) => owns(st, bit))
        .map(([bit, name]) => act(big(name), () => (st.wear & bit ? doff : don)(st, bit), !!(st.wear & bit))),
      ...g.thieving.lines(),
      ...g.waifs.holds(),
      ...g.corners.holds(),
      ...g.cabinet.lines(act),
      ...down(),
    ];
  });

  // ---- buying and selling. kind: one of SHOPS
  // shelf: what there really is of each thing, for a shop that has one: { left(k), take(k), put(k, coin), coin() }
  let shop = SHOPS.cart,
    from = '',
    shelf = null;
  // what they have, as base/exchange.js shows it
  const theirs = () =>
      shop.stock.map(o => {
        const k = SHELF.get(o),
          left = shelf ? shelf.left(k) : 1,
          has = o.has(st),
          short = o.cost - st.bag.coin;
        return {
          id: o.name,
          icon: icon(o),
          name: big(o.name.replace(/^an? /, '')),
          price: o.cost,
          why: has
            ? 'You have one.'
            : !left
              ? 'None left. There will be one when there is iron and time for it.'
              : short > 0
                ? `You have ${short} coin too few.`
                : '',
          small: o.small,
          note: has ? 'yours' : left ? '' : 'none left',
          acts: [
            [
              `Buy ${o.name}, ${o.cost} coin`,
              () => {
                if (o.has(st) || st.bag.coin < o.cost || (shelf && !shelf.take(k))) return;
                st.bag.coin -= o.cost;
                o.give(st);
                market.say(`${big(o.name)}, for ${o.cost}. You have ${st.bag.coin} left.`);
              },
            ],
          ],
        };
      }),
    yours = () => {
      const { bag } = st,
        l = [],
        gets = (label, n, f) => [label, () => ((bag.coin += n), f(), market.say(`${n} coin, counted into your hand.`))], // prettier-ignore
        bulk = (id, name, n, each, less, all) =>
          l.push({
            id,
            icon: id,
            name,
            n,
            price: n * each,
            acts: [
              ...(n > 1 ? [gets(`Sell one, ${each} coin`, each, less)] : []),
              gets(n > 1 ? `Sell all of it, ${n * each} coin` : `Sell it, ${each} coin`, n * each, all),
            ],
          });
      if (bag.food >= 1) bulk('food', 'Food', Math.floor(bag.food), 1, () => bag.food--, () => (bag.food -= Math.floor(bag.food))); // prettier-ignore
      if (bag.wood >= 1) bulk('wood', 'Wood', Math.floor(bag.wood), 1, () => bag.wood--, () => (bag.wood -= Math.floor(bag.wood))); // prettier-ignore
      for (const [c, n] of Object.entries(bag.goods ?? {}))
        if (n > 0 && CROPS[c]) {
          const coin = Math.max(1, Math.floor(n * CROPS[c].coin));
          l.push({ id: c, icon: 'crop', name: big(goods(c, n)), price: coin, acts: [gets(`Sell ${goods(c, n)}, ${coin} coin`, coin, () => delete bag.goods[c])] }); // prettier-ignore
        }
      for (const [what, coin, f] of g.skins.sales())
        l.push({ id: what, icon: 'hide', name: big(what), price: coin, acts: [gets(`Sell ${what}, ${coin} coin`, coin, f)] }); // prettier-ignore
      for (const i of st.arms)
        if (i !== AXE && worth(i)) {
          const poor = shelf && shelf.coin() < worth(i);
          l.push({
            id: 'arm ' + i,
            icon: ICON[i],
            name: big(named(i).replace(/^an? /, '')),
            price: worth(i),
            note: st.sword === i ? 'in your hand' : '',
            why: poor ? 'They have not that much coin in the house.' : '',
            acts: [gets(`Sell ${named(i)}, ${worth(i)} coin`, worth(i), () => {
              shelf?.put(SHELF.get(shopped(i)) ?? 'sword', worth(i));
              disarm(st, i);
            })],
          }); // prettier-ignore
        }
      return l;
    };
  const market = new Exchange({
    onShut: () => shell.play(),
    page: () => ({
      title: shop.title,
      say: from,
      purse: ['Your coin', st.bag.coin],
      halves: [
        { head: 'For sale', items: theirs() },
        { head: 'What you could sell', short: 'Yours', items: yours(), empty: 'Nothing they would buy. Deer give meat and a hide, trees give wood, and people pay for all of it.' }, // prettier-ignore
      ],
    }),
  });
  function trade(kind, words = '', things = null) {
    shop = SHOPS[kind];
    shelf = things;
    from = words;
    shell.aside(market);
  }
  // Everything at once, or one more thing, for the menu.
  const give = i => (st.sword === i ? (st.sword = 0) : arm(st, i));
  return { swap, clothe, gear, trade, give };
}
