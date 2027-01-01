// What the traveller has with them: which weapon is in the hand, what they wear, and buying and selling.
import { ARMS, AXE } from 'base/arms.js';
import { WEAR } from 'base/crowd.js';
import { Leaf } from 'base/leaf.js';
import { CROPS, named as goods } from 'base/garden.js';
import { ICON } from '../life.js';
import { CLOTHES, SHOPS, SHELF, arm, disarm, dress, don, doff, owns, looks, worth } from '../wares.js';

const shopped = i => [...SHELF.keys()].find(o => o.i === i);
// what nobody sells has no words of its own in the shops
const USE = { [AXE]: 'For trees. It serves against people too.' };
const big = s => s[0].toUpperCase() + s.slice(1);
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

  // A page whose buttons change what is on it: it stays where it was, and so does a controller's choice.
  const page = lines => {
    const leaf = new Leaf({ title: 'What you have', onShut: () => shell.play(), lines });
    leaf.again = f => () => {
      const { el } = leaf,
        all = () => [...el.querySelectorAll('button')],
        i = all().indexOf(document.activeElement),
        y = el.scrollTop;
      f();
      leaf.start();
      el.scrollTop = y;
      const l = all();
      if (i >= 0) l[Math.min(i, l.length - 1)].focus({ preventScroll: true });
    };
    return leaf;
  };
  // What is in the bag and on the cart: what can be counted first, then whatever there is a word for, and then what can be put down here.
  const bag = () => {
    const { bag } = st,
      rest = [g.farms, g.errands, g.life, g.healing, g.traps, g.angling, g.skins, g.fields].flatMap(o => o.loads()),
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
      ...down(),
    ];
  });

  // ---- buying and selling. kind: one of SHOPS
  // shelf: what there really is of each thing, for a shop that has one: { left(k), take(k), put(k, coin), coin() }
  let shop = SHOPS.cart,
    from = '',
    shelf = null;
  const market = page(() => {
    const { bag } = st,
      l = [{ text: `${from} You have ${bag.coin} in coin.` }, { head: 'For sale' }],
      act = (label, f) => ({ act: [label, market.again(f)] });
    for (const o of shop.stock) {
      const k = SHELF.get(o),
        n = shelf ? shelf.left(k) : 1;
      if (!n)
        l.push({
          text: `${big(o.name)}: none left.`,
          small: 'There will be one when there is iron and time for it.',
        });
      else if (o.has(st)) l.push({ text: `${big(o.name)}: you have one.` });
      else if (bag.coin < o.cost) l.push({ text: `${big(o.name)}, ${o.cost} coin.`, small: o.small });
      else {
        l.push(
          act(`Buy ${o.name}, ${o.cost} coin`, () => {
            if (shelf && !shelf.take(k)) return;
            bag.coin -= o.cost;
            o.give(st);
          }),
        );
        if (o.small) l.push({ text: '', small: o.small });
      }
    }
    const sell = (label, n, f) =>
      l.push(
        act(label, () => {
          bag.coin += n;
          f();
        }),
      );
    l.push({ head: 'What they would take from you' });
    if (bag.food) sell(`Sell all your food, ${bag.food} coin`, bag.food, () => (bag.food = 0));
    for (const [c, n] of Object.entries(bag.goods ?? {}))
      if (n > 0 && CROPS[c])
        sell(`Sell ${goods(c, n)}, ${Math.max(1, Math.floor(n * CROPS[c].coin))} coin`, Math.max(1, Math.floor(n * CROPS[c].coin)), () => delete bag.goods[c]); // prettier-ignore
    for (const [what, coin, f] of g.skins.sales()) sell(`Sell ${what}, ${coin} coin`, coin, f);
    if (bag.wood) sell(`Sell all your wood, ${bag.wood} coin`, bag.wood, () => (bag.wood = 0));
    for (const i of st.arms)
      if (i !== AXE && worth(i) && (!shelf || shelf.coin() >= worth(i)))
        sell(`Sell ${named(i)}, ${worth(i)} coin`, worth(i), () => {
          shelf?.put(SHELF.get(shopped(i)) ?? 'sword', worth(i));
          disarm(st, i);
        });
    if (l.at(-1).head)
      l.push({
        text: 'Nothing you have.',
        small: 'Deer give meat and a hide, trees give wood, and people pay for all of it.',
      });
    return l;
  });
  function trade(kind, words = '', things = null) {
    shop = SHOPS[kind];
    shelf = things;
    from = words;
    market.el.querySelector('h2').textContent = shop.title;
    shell.aside(market);
  }
  // Everything at once, or one more thing, for the menu.
  const give = i => (st.sword === i ? (st.sword = 0) : arm(st, i));
  return { swap, clothe, gear, trade, give };
}
