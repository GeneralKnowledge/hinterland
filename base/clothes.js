// What everybody wears, made at home and by hand: from who somebody is (their work, their means, their family, the weather where they live) and from their own
// number, so that the same person is dressed the same wherever they are met. Nothing here draws: crowd.js has the pieces, glsl-folk.js the cloth.
import { hash } from './random.js';
import { BAG, DYES, FINERY, HAT, ROBE, SUIT, WIG, heeds, styled } from './looks.js';

// A piece each, or something about how one is coloured; one bit each. In crowd.js piece number i has bone 50 + i.
export const KIT = {
  gown: 1, // to the ankles
  apron: 2,
  cloak: 4,
  shawl: 8,
  coif: 16, // a linen cap, close to the head
  kerchief: 32, // a cloth over the head and down to the shoulders
  straw: 64, // a hat with a broad brim
  cap: 128,
  pouch: 256,
  cowl: 512, // a hood that is down
  leather: 1024, // the apron is
  rope: 2048, // for a belt
  strips: 4096, // of cloth wound round the shins
  theirs: 8192, // the second colour is that of their people
  stripped: 16384, // to the waist, for a fight
  bag: 32768, // times one of BAG (bags.js), up to 7: what they have with them at their side or over a shoulder
};
// All of it as one number.
export function told(o) {
  let how = 0,
    at = 1;
  for (const [k, bits] of HOW) {
    how += (o[k] ?? 0) * at;
    at *= 2 ** bits;
  }
  return how;
}
const HEAD = KIT.coif | KIT.kerchief | KIT.straw | KIT.cap;
// How `how` is put together: what it holds, and how many bits each has. clothes in glsl-folk.js takes it apart in this order.
export const HOW = [
  ['worn', 4], // 0 new .. 15 rags
  ['cut', 3], // how long the tunic is: 0 above the knee .. 7 down the shin
  ['cloth', 2], // plain, striped, checked, two wools spun together
  ['shut', 2], // at the neck: a slit, laces, toggles, wrapped over
  ['sleeves', 2], // like the rest, another colour below the elbow, rolled up, one that does not match
  ['hem', 2], // plain, a band, frayed, stitched with a pattern
  ['patches', 2],
  ['livery', 2], // how much of it is in the colour of their people
  ['sex', 2], // 0 not known, 1 a man, 2 a woman
  ['on', 1],
];

// Cloth as it comes off the sheep, as it comes out of a pot at home, and as only a dyer can make it; and for where the sun is the worry.
const RAW = [0xb3a587, 0x97896f, 0x6b5a47, 0x7a7267, 0x4c4038, 0xa89c88],
  HOME = [0x6b4f34, 0xa0634c, 0xa8935a, 0x70828c, 0x9c7440, 0x6d7550, 0x7f5c62, 0x8a5538, 0x5c6b62, 0x8c7f52], // walnut, madder, weld, woad, onion, nettle, lichen, alder, woad over walnut, broom
  FINE = [0x7a2a20, 0x26406a, 0x2d5030, 0x5e2646, 0x96701e, 0x29242c, 0x1f5250, 0x8c3a1e],
  PALE = [0xc9b48c, 0xb39a70, 0xc09f70, 0x9c8f74, 0xa87f58, 0xcdbb98, 0x8f8a78, 0xa07a5c],
  HIDE = [0x5e4630, 0x4c3826, 0x6e5236];

const NEEDS = {
  // trade: [an apron, leather, sleeves rolled up, a hat of straw, a cap, a pouch, a cloak, strips round the shins, means unless told]
  farmer: [0.12, 0, 0.45, 0.42, 0.1, 0.15, 0.03, 0.4, 0.3],
  gatherer: [0.4, 0, 0.35, 0.3, 0.05, 0.35, 0.03, 0.35, 0.28],
  woodcutter: [0.1, 1, 0.35, 0.02, 0.35, 0.25, 0.08, 0.6, 0.3],
  digger: [0.25, 1, 0.5, 0.05, 0.3, 0.1, 0.02, 0.55, 0.2],
  maker: [0.85, 0.7, 0.55, 0, 0.2, 0.2, 0, 0.1, 0.45],
  smith: [1, 1, 0.8, 0, 0.15, 0.1, 0, 0.1, 0.5],
  baker: [1, 0, 0.8, 0, 0.3, 0.05, 0, 0.05, 0.42],
  carrier: [0.15, 1, 0.6, 0.12, 0.3, 0.3, 0, 0.6, 0.15],
  trader: [0.2, 0, 0.1, 0.05, 0.45, 0.8, 0.12, 0.05, 0.62],
  merchant: [0, 0, 0.05, 0.12, 0.45, 0.85, 0.4, 0.15, 0.66],
  hunter: [0, 0, 0.2, 0.05, 0.4, 0.6, 0.3, 0.7, 0.3],
  fisher: [0.2, 1, 0.6, 0.35, 0.3, 0.3, 0.08, 0.3, 0.27],
  healer: [0.7, 0, 0.3, 0, 0, 0.9, 0.15, 0.1, 0.35],
  guard: [0, 0, 0.05, 0, 0, 0.3, 0.18, 0.3, 0.5],
  leader: [0, 0, 0, 0, 0.35, 0.5, 0.55, 0, 0.82],
  elder: [0.05, 0, 0, 0.02, 0.35, 0.25, 0.3, 0.1, 0.5],
  faithful: [0, 0, 0, 0, 0, 0.1, 0.15, 0, 0.35],
  beggar: [0, 0, 0.1, 0.05, 0.1, 0.15, 0.12, 0.45, 0],
  // of the streets of a city
  porter: [0.1, 1, 0.7, 0.05, 0.35, 0.2, 0, 0.6, 0.2],
  labourer: [0.15, 1, 0.6, 0.15, 0.3, 0.1, 0, 0.55, 0.18],
  raker: [0.6, 1, 0.7, 0.1, 0.3, 0.05, 0, 0.8, 0.12],
  hawker: [0.55, 0, 0.35, 0.3, 0.25, 0.7, 0.05, 0.2, 0.25],
  spinner: [0.35, 0, 0.3, 0.02, 0.1, 0.35, 0.03, 0.05, 0.28],
  weaver: [0.45, 0, 0.6, 0, 0.3, 0.25, 0.03, 0.05, 0.45],
  tanner: [1, 1, 0.85, 0.05, 0.3, 0.05, 0, 0.6, 0.28],
  cobbler: [0.95, 1, 0.5, 0, 0.35, 0.2, 0, 0.05, 0.42],
  potter: [0.95, 0.2, 0.9, 0.05, 0.25, 0.05, 0, 0.1, 0.4],
  chandler: [0.9, 0.5, 0.6, 0, 0.3, 0.2, 0, 0.05, 0.45],
  cooper: [0.9, 1, 0.75, 0, 0.3, 0.1, 0, 0.2, 0.45],
  landlord: [0, 0, 0, 0.02, 0.5, 0.8, 0.55, 0, 0.85],
  reckoner: [0, 0, 0, 0, 0.7, 0.9, 0.45, 0, 0.8],
  child: [0.05, 0, 0.3, 0.12, 0.1, 0, 0, 0.1, 0.3],
};
// What somebody has at their side or over a shoulder on an ordinary day, [kind, how many of a hundred of them]; on the road more have something (onTheRoad below).
const BAGS = {
    gatherer: { cloth: 35, wallet: 8 },
    woodcutter: { scrip: 12, cloth: 12 },
    farmer: { cloth: 10, wallet: 8 },
    carrier: { wallet: 20, cloth: 15, roll: 6 },
    porter: { wallet: 12 },
    trader: { scrip: 35, wallet: 10 },
    merchant: { scrip: 45 },
    hawker: { scrip: 25, wallet: 25 },
    hunter: { scrip: 40, pilgrim: 12, roll: 8 },
    fisher: { cloth: 22 },
    healer: { scrip: 40, cloth: 35 },
    reckoner: { scrip: 45 },
    beggar: { wallet: 30, cloth: 20, roll: 12 },
    faithful: { cloth: 15, pilgrim: 8 },
    post: { scrip: 100 },
    // of the streets of a city, where somebody is always on the way with something
    maker: { scrip: 12, cloth: 14 },
    smith: { scrip: 10 },
    labourer: { wallet: 20, cloth: 14 },
    raker: { wallet: 12 },
    weaver: { cloth: 20 },
    spinner: { cloth: 26, wallet: 8 },
    tanner: { wallet: 12 },
    cobbler: { scrip: 20, cloth: 10 },
    potter: { cloth: 12, wallet: 12 },
    chandler: { scrip: 14, cloth: 12 },
    cooper: { scrip: 16, wallet: 10 },
    landlord: { scrip: 20 },
    townsman: { scrip: 12, cloth: 14, wallet: 8, roll: 2 },
  },
  // How many of a hundred have something on their back for the day in a city, and how many a basket on their arm
  TOWN = {
    porter: [60, 0],
    labourer: [24, 10],
    hawker: [14, 20],
    spinner: [4, 34],
    weaver: [10, 26],
    potter: [20, 14],
  },
  ROAD = { cloth: 26, scrip: 24, wallet: 20, roll: 17, pilgrim: 13 };
// Which of them it is, for q from 0 to 1.
const picked = (kinds, q) => {
  let n = 0;
  for (const k in kinds) if (100 * q < (n += kinds[k])) return BAG[k];
  return BAG.none;
};
// Somebody who walks from one place to another: four of ten have it on their back, and the rest at their side. Comes back as [whether it is on the back, one of BAG].
export function onTheRoad(id) {
  const back = hash(id, 86, 1561) < 0.4;
  return [back, back ? BAG.none : picked(ROAD, hash(id, 87, 1561))];
}
// Somebody of a city on a day of it: 'pack', 'basket' or null. The same from morning to evening, so that nothing comes or goes before one's eyes.
export function inTown(id, trade, day) {
  const [pack, basket] = TOWN[trade] ?? [10, 20],
    q = 100 * hash(id, Math.floor(day), 1563);
  return q < pack ? 'pack' : q < pack + basket ? 'basket' : null;
}
const bagOf = kit => Math.floor(kit / KIT.bag) % 8;
// A headcloth that hangs to the shoulders is cut through by whatever lies on them that is thicker than a strap: whoever wears one has a cloth satchel instead.
const closed = kit =>
  kit & KIT.kerchief && (bagOf(kit) === BAG.wallet || bagOf(kit) === BAG.roll)
    ? kit + (BAG.cloth - bagOf(kit)) * KIT.bag
    : kit;
// The same clothes with something else at their side. fit: as outfit() gives it; back: they carry something on their back, where no cloak, shawl or
// headcloth can hang. What comes back is kept, so it may be asked for in every frame.
const slung = new WeakMap();
export function withBag(fit, bag, back = false) {
  if (!fit || fit[0] & KIT.stripped) return fit;
  let kit = fit[0];
  if (back) {
    if (kit & KIT.kerchief) kit += (kit & KIT.coif ? 0 : KIT.coif) - KIT.kerchief;
    kit -= kit & (KIT.cloak | KIT.shawl);
  }
  if (bag !== undefined && !(kit & (KIT.cloak | KIT.shawl))) kit = closed(kit + (bag - bagOf(kit)) * KIT.bag);
  if (kit === fit[0]) return fit;
  let l = slung.get(fit);
  if (!l) slung.set(fit, (l = {}));
  return (l[kit] ??= [kit, ...fit.slice(1)]);
}
// What kind of hat somebody has who has one, by what they do all day, [kind, how many of a hundred of them]. Whoever is left over keeps the plain cap.
// city: only where a hatter lives, in a city. Their shapes are in tailoring.js.
const HATS = {
    hunter: { pointed: 75 },
    woodcutter: { pointed: 25, felt: 35 },
    farmer: { felt: 45 },
    gatherer: { felt: 35 },
    digger: { felt: 30, knit: 20 },
    fisher: { knit: 80 },
    carrier: { flat: 35, felt: 40 },
    porter: { flat: 55, felt: 15 },
    labourer: { flat: 45, felt: 20 },
    raker: { felt: 50 },
    maker: { flat: 60 },
    smith: { flat: 30 },
    cobbler: { flat: 70 },
    cooper: { flat: 65 },
    potter: { flat: 60 },
    chandler: { flat: 55 },
    weaver: { flat: 30, roll: 20 },
    hawker: { felt: 30, flat: 35 },
    trader: { felt: 20, roll: 15, city: { round: 40, cocked: 12, roll: 15 } },
    merchant: { felt: 35, roll: 30, city: { round: 35, cocked: 25, roll: 15 } },
    reckoner: { roll: 60, city: { round: 50, roll: 30 } },
    landlord: { roll: 55, city: { tall: 45, roll: 35 } },
    leader: { roll: 60 },
    elder: { roll: 40, felt: 25 },
    post: { cocked: 100 },
  },
  // Whoever lives by buying and selling, by lending or by rents has a suit made, where enough coin goes round for a tailor (fashion.js, suits).
  TAILORED = new Set(['trader', 'merchant', 'reckoner', 'landlord']),
  // What a tailor has on the shelf for it, and for the waistcoat under it, which is the only part anybody may enjoy
  SUITING = [0x23242c, 0x232c42, 0x3b2c22, 0x24362c, 0x45444a, 0x3c2432, 0x54483a],
  VESTS = [0x74302a, 0x86682a, 0x3a5068, 0x40584a, 0x583244, 0x8c8064, 0x565c64],
  LAW = { scarlet: 0x8c1519, black: 0x1a181c };
const BLUE = 0x2c4372,
  ANY = [0.12, 0, 0.2, 0.08, 0.22, 0.35, 0.1, 0.2, 0.42],
  SHE = /(a|wen|gifu|burh|ild|run|eth|ede)$/,
  pack = ([r, g, b]) => Math.round(r) * 65536 + Math.round(g) * 256 + Math.round(b),
  // Colours travel as the root of how bright they are, 8 bits each.
  root = c =>
    [16, 8, 0].map(s => {
      const v = ((c >> s) & 255) / 255;
      return 255 * Math.sqrt(v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    }),
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// A colour as it is in `fit`, for whoever dresses people by hand.
export const dyed = c => pack(root(c).map(Math.round));

// The same clothes for a day on which everybody has agreed on one cloth: long, plain and in that colour, and still each cut and dyed in their own house.
// fit: theirs, as outfit() gives it; colour: 0xrrggbb. What comes back is kept, so it may be asked for in every frame.
const alike = new WeakMap();
export function inOne(id, fit, colour) {
  if (!fit) return fit;
  let l = alike.get(fit);
  if (l?.colour === colour) return l.fit;
  const v = root(colour),
    pot = k => pack(v.map(x => clamp(x * (0.86 + 0.26 * hash(id, k, 1563)), 0, 255))),
    [kit, , , how, ...rest] = fit,
    // how worn, how long and how it is shut stay theirs
    own = how % 2 ** 7,
    shut = Math.floor(how / 2 ** 9) % 4,
    sex = Math.floor(how / 2 ** 19) % 4;
  l = {
    colour,
    fit: [
      (kit & (KIT.cloak | KIT.shawl | KIT.kerchief | KIT.coif | KIT.cowl | KIT.rope)) | KIT.gown | (kit & (KIT.cloak | KIT.shawl | KIT.cowl) || hash(id, 3, 1563) < 0.4 ? 0 : KIT.cowl), // prettier-ignore
      pot(1),
      pot(2),
      told({ worn: Math.min(6, own % 16), cut: Math.max(4, own >> 4), shut, sex, on: 1 }),
      ...rest,
    ],
  };
  alike.set(fit, l);
  return l.fit;
}

// The same clothes with a strip of cloth tied over them by which others know whom somebody belongs to. how: 0 round the upper arms, 1 round the wrists, 2 over the hair and
// knotted behind, 3 round the neck; colour: 0xrrggbb. What would hide it stays at home. Kept like inOne's.
const tied = new WeakMap(),
  OVER = [KIT.cloak | KIT.shawl, KIT.cloak | KIT.shawl, KIT.coif | KIT.kerchief | KIT.straw | KIT.cap, KIT.shawl | KIT.cowl | KIT.kerchief]; // prettier-ignore
export function banded(fit, how, colour) {
  if (!fit || fit.length < 8) return fit;
  let l = tied.get(fit);
  if (l?.how === how && l.colour === colour) return l.fit;
  const o = [...fit];
  o[0] &= ~OVER[how];
  o[6] = dyed(colour);
  o[7] = (o[7] % 2 ** 21) + (how + 1) * 2 ** 21;
  if (how === 2) o[7] -= (Math.floor(o[7] / 2 ** 10) % 16) * 2 ** 10; // no hat over it
  tied.set(fit, (l = { how, colour, fit: o }));
  return o;
}

// Whether somebody is a woman, 1 or 0: said, or as their name has it.
export const sexOf = p => p.sex ?? (p.name ? +SHE.test(p.name) : undefined);

// What somebody puts on whose living it is to be looked at of an evening: dyed through, woven with a pattern, and for a woman a dress. Each has one of their own.
const SHOWS = ['bawd'],
  gala = (id, age) => {
    const h = k => hash(id, k, 1567),
      of = [0, 1, 2, 3, 6, 8], // crimson, blue, green, purple, sea green, rose
      a = Math.floor(h(1) * of.length),
      hue = DYES[of[a]][1],
      other = DYES[of[(a + 1 + Math.floor(h(2) * (of.length - 1))) % of.length]][1];
    return { rich: 0.5, hue, colour: h(3) < 0.35 ? 0xcfc8b8 : other, motif: 1 + Math.floor(h(4) * 7), metal: Math.floor(h(5) * 3), thread: 2 + Math.floor(h(6) * 5), hair: 1, beard: -1, pieces: age > 34 && h(7) < 0.6 ? FINERY.ruff : 0, dress: 1 }; // prettier-ignore
  };

// id: their own number. trade: what they do (NEEDS above; anything else is somebody of no trade in particular). rank: their means, 0 a beggar .. 1 a noble.
// sex: 0 a man, 1 a woman. age in years. family: a number those of one household share: they dye in the same pots. warm: -1 where it freezes .. 1 a desert.
// made: their means when the clothes were, if that has changed since: somebody put out of a good house goes on in a good coat, worn thin.
// hood: they wear one, up. armed: with whatever they fight in over it.
// mode: the fashion where they live, own: they guard whoever rules; set: they are somebody at a court, and this is what they like (all three: looks.js).
// office: 'judge' or 'clerk' of a court of law, or 'post': what goes with it is not theirs, and whoever has it next is handed it.
// brought: what they have from a far land (faraway.js): 'wrapped', the coat laid over with a sash; 'wound', a cloth round the head; 'border', a pattern on the hem; 'oneblue'.
// Comes back as { fit: [kit, colour, second colour, how, then the four of looks.js], what the graphics card gets, and in words: kit, main, trim, worn, cut, ... }.
export function outfit(
  id,
  {
    trade,
    rank,
    made = rank,
    sex,
    age = 30,
    family = id,
    warm = 0,
    hood = false,
    armed = false,
    livery,
    mode,
    own,
    set,
    brought,
    office = set?.office,
    bound, // 0xrrggbb: they belong to somebody's house (bound.js), and have on what is given out there: cloth as it was shorn, and their forearms in its colour
  } = {},
) {
  if (!set && !armed && age >= 20 && SHOWS.includes(trade)) set = gala(id, age);
  if (set?.rich > 0.16 && !(set.pieces & FINERY.badge)) armed = false; // whoever carries a spear for show is not dressed for it
  const h = k => hash(id, k, 1561),
    f = k => hash(family, k, 1562),
    of = (l, v) => l[Math.floor(v * l.length) % l.length],
    young = age < 13,
    [apron, leather, rolled, straw, cap, pouch, cloak, strips, means] = NEEDS[young ? 'child' : trade] ?? ANY,
    by = means + 0.3 * (f(1) - 0.5) + 0.12 * (h(1) - 0.5),
    r = clamp(made ?? by), // what they could buy then
    now = clamp(rank ?? by),
    she = sex === undefined ? h(2) < 0.5 : !!sex,
    hot = warm > 0.4,
    cold = warm < -0.3;
  // whose cloth: a household has two pots on, and what is left over is worn as it was shorn
  const pots = [0, 1].map(i =>
      f(10 + i) < (r - 0.45) * 1.5 ? of(FINE, f(20 + i)) : hot ? of(PALE, f(20 + i)) : of(HOME, f(20 + i)),
    ),
    raw = of(hot ? PALE : RAW, h(3)),
    pick = v => (v < 0.45 ? pots[0] : v < 0.72 ? pots[1] : raw);
  let main = pick(h(4) + (r < 0.2 ? 0.35 : 0)),
    trim = pick(h(5));
  if (trim === main) trim = main === pots[0] ? raw : pots[0];
  if ((trade === 'hunter' || trade === 'woodcutter') && h(6) < 0.45) main = of(HIDE, h(7));
  if (trade === 'faithful') main = of(PALE, f(3));
  // Those who can, have a coat dyed as they do at court; the rest have a border of it, or nothing. Unless it is forbidden: then only who does not care
  if (mode && !set) {
    let q = h(70);
    for (const [hue, much] of mode.hues) {
      const v = much * clamp(1.5 * r - 0.2);
      if (q < v && (hue !== mode.only || !heeds(id, mode.firm))) {
        if (h(71) < 0.3 + 0.5 * r) main = hue;
        else trim = hue;
        break;
      }
      q -= v;
    }
  }
  if (brought === 'oneblue' && !(set || armed)) main = BLUE;
  const law = { judge: 'scarlet', clerk: 'black' }[office],
    grand = set?.rich > 0.16 && !law,
    // the same people are always the first to have one made; and whoever had one keeps it when the money is gone
    suit = bound === undefined && !law && !grand && !armed && !young && !brought && TAILORED.has(trade) && r > 0.58 && h(80) < (mode?.suits ?? 0) * (0.45 + 0.75 * r); // prettier-ignore
  if (grand) [main, trim] = [set.hue, set.colour];
  if (suit) [main, trim] = [of(SUITING, h(81)), of(VESTS, h(82))];
  if (law) main = LAW[law];
  // the same pot never gives the same colour twice, and a wash and a summer take some of it
  const worn = grand ? 0 : clamp(0.75 - 0.8 * now + 0.7 * (h(8) - 0.4) + (young ? 0.15 : 0)),
    shade = (c, k) => {
      const l = (grand ? 0.8 : 0.77) + (grand ? 0.12 : 0.2) * h(k),
        v = root(c).map((x, i) => x * l * (1 + 0.09 * (h(k + 1 + i) - 0.5)) * [1.02, 1, 0.94][i]),
        m = (v[0] + v[1] + v[2]) / 3;
      return pack(v.map(x => clamp(x + (m * 1.06 - x) * (grand ? 0.27 : 0.18 + 0.4 * worn), 0, 255)));
    };
  // somebody in the street of a city whose great houses, or everybody, dress as in a far land (manners.js)
  brought ??=
    set?.far ?? mode?.far?.[r > 0.72 ? 'high' : 'low'].find(([k, much], i) => h(90 + i) < much)?.[0];
  let kit = 0;
  const has = (k, much, bit) => {
    if (h(k) < much) kit |= bit;
  };
  // from the waist down
  const long = she
    ? young
      ? 0.4
      : 0.8
    : age > 58 || trade === 'faithful' || trade === 'leader'
      ? 0.4
      : r > 0.75
        ? 0.45
        : hot
          ? 0.35
          : 0;
  if (!armed) has(30, long, KIT.gown);
  if (!armed) has(31, clamp(apron * (r > 0.8 ? 0 : 1) + (she && !young && r < 0.7 ? 0.28 : 0)), KIT.apron);
  if (kit & KIT.apron && h(32) < leather) kit |= KIT.leather;
  has(33, pouch, KIT.pouch);
  if (!armed) has(34, now < 0.35 ? 0.55 : 0.08, KIT.rope);
  if (!(kit & KIT.gown)) has(35, hot ? strips * 0.3 : strips, KIT.strips);
  // over the shoulders; nothing over whatever armour there is
  if (!armed && h(36) < clamp(cloak + (cold ? 0.3 : 0) + (r > 0.8 ? 0.3 : 0) - (hot ? 0.15 : 0)))
    kit |= KIT.cloak;
  else if (!armed && she && !young && h(37) < (hot ? 0.1 : cold ? 0.5 : 0.3)) kit |= KIT.shawl;
  else if (!hood) has(38, hot ? 0.05 : 0.24, KIT.cowl);
  // on the head, if there is no hood or helmet there already
  if (!hood && !armed) {
    const q = h(39);
    if (hot) kit |= q < 0.55 ? KIT.kerchief : q < 0.55 + straw * 0.6 ? KIT.straw : 0;
    else if (she && !young)
      kit |= q < straw * 0.7 ? KIT.straw : q < 0.42 + 0.2 * straw ? KIT.kerchief : q < 0.68 ? KIT.coif : 0;
    else
      kit |= q < straw ? KIT.straw : q < straw + cap ? KIT.cap : q > (age > 50 ? 0.8 : 0.92) ? KIT.coif : 0;
  }
  // What kind of hat it is. Where it freezes it is of fur, if they can pay for one
  let hat = 0;
  if (!hood && !armed && !young && !law && bound === undefined && !set?.dress && !SHOWS.includes(trade)) {
    const q = 100 * h(83),
      kinds = HATS[office] ?? HATS[trade] ?? { flat: 20, felt: 15 };
    if (suit) hat = h(84) < 0.5 * r ? HAT.tall : h(84) < 0.75 ? HAT.round : cold ? HAT.fur : 0;
    else if (cold && kit & (KIT.cap | KIT.kerchief) && h(84) < 0.25 + 0.5 * r) hat = HAT.fur;
    else if (she && r > 0.72 && h(84) < 0.45) hat = HAT.steeple;
    else if (
      kit & KIT.cap ||
      office === 'post' ||
      (!hot && !(kit & HEAD) && h(84) < (!HATS[trade] ? 0.08 : she ? 0.12 : 0.34))
    ) {
      let n = 0;
      for (const [k, much] of Object.entries((mode && kinds.city) || kinds)) if (HAT[k] && !hat && q < (n += much)) hat = HAT[k]; // prettier-ignore
    }
    if (cold && hat === HAT.felt) hat = HAT.fur;
    if (hat || suit) kit &= ~HEAD;
  }
  // as it is done where their people came from, and nobody else here does it
  if (brought && !armed && !young) {
    if (brought === 'wrapped') kit = (kit & ~(KIT.apron | KIT.leather)) | KIT.rope;
    if (brought === 'wound' && !hood) hat = 0;
    if (brought === 'wound' && !hood) kit = (kit & ~(KIT.coif | KIT.straw | KIT.cap)) | KIT.kerchief;
  }
  const looks = styled(id, {
      trade,
      rank: now,
      age,
      she,
      guard: trade === 'guard' || trade === 'soldier',
      own,
      armed,
      mode,
      set,
      law: !!law,
      hat,
      suit: suit ? (r > 0.7 || h(85) < 0.3 ? SUIT.chain : SUIT.plain) : 0,
      wig: law ? (office === 'judge' ? WIG.full : WIG.short) : 0,
      robe: law ? ROBE[law] : 0,
    }),
    { pieces } = looks;
  const given = bound !== undefined && !armed && !grand && !law && !young;
  if (given) {
    kit = (kit & (KIT.gown | KIT.apron | KIT.strips | KIT.coif | KIT.kerchief)) | KIT.rope;
    main = of(hot ? PALE : RAW, h(3));
    trim = bound;
  }
  if (law) kit = KIT.gown;
  if (suit)
    kit &= ~(KIT.apron | KIT.leather | KIT.rope | KIT.strips | KIT.pouch | KIT.cowl | KIT.shawl | KIT.cloak);
  if (suit && !she) kit &= ~KIT.gown;
  if (grand) kit &= ~(KIT.apron | KIT.leather | KIT.rope | KIT.strips | KIT.pouch | KIT.cowl | KIT.shawl);
  if (pieces & (FINERY.crown | FINERY.circlet | FINERY.plume)) kit &= ~HEAD;
  if (pieces & (FINERY.mantle | FINERY.chain | FINERY.badge | FINERY.sash | FINERY.braid))
    kit &= ~(KIT.cloak | KIT.shawl | KIT.cowl);
  // under a cloak nobody would see it, and a strap does not go over a court's finery
  if (!armed && !young && !grand && !law && !suit && !looks.dress && !SHOWS.includes(trade) && !(kit & (KIT.cloak | KIT.shawl)) && !(pieces & (FINERY.mantle | FINERY.chain | FINERY.sash)))
    kit += KIT.bag * picked(BAGS[office] ?? BAGS[trade] ?? { cloth: 6, scrip: 5 }, h(86)); // prettier-ignore
  kit = closed(kit);
  if (pieces & FINERY.ruff) kit &= ~(KIT.cowl | KIT.shawl | KIT.kerchief);
  if (h(40) < (armed ? 0.6 : trade === 'leader' ? 0.7 : 0.38)) kit |= KIT.theirs;
  if (SHOWS.includes(trade)) kit &= ~HEAD; // nothing over the hair of somebody who wants to be looked at
  if (looks.dress) {
    kit = (kit | KIT.gown) & ~(HEAD | KIT.cloak | KIT.shawl);
  }
  const o = {
    worn: Math.round(worn * 15),
    // what a child has on was somebody's before
    cut: Math.floor(
      clamp((young ? 0.35 : 0.12) + 0.62 * h(41) + (r > 0.6 ? 0.15 : 0) + (she ? 0.12 : 0), 0, 0.99) * 8,
    ),
    cloth: h(42) < 0.62 ? 0 : h(43) < 0.4 ? 1 : h(43) < 0.62 ? 2 : 3,
    shut: Math.floor(h(44) * 4),
    sleeves: h(45) < rolled ? 2 : h(46) < 0.26 ? 1 : h(46) < 0.26 + 0.35 * worn ? 3 : 0,
    hem: r > 0.7 && h(47) < 0.7 ? 3 : worn > 0.6 && h(47) < 0.6 ? 2 : h(47) < 0.45 ? 1 : 0,
    patches: Math.min(3, Math.floor(clamp(worn * 1.5 - 0.35) * 3.4 * (0.4 + h(48)))),
    livery: grand ? 0 : (livery ?? (trade === 'guard' ? 3 : armed ? 2 : trade === 'leader' ? 1 : 0)),
    sex: she ? 2 : 1,
    on: 1,
  };
  if (o.livery > 1) Object.assign(o, { cloth: 0, patches: Math.min(1, o.patches) });
  if (grand) Object.assign(o, { hem: 0, patches: 0, cloth: 0, sleeves: o.sleeves === 1 ? 1 : 0 });
  if (grand || suit || law || given) kit &= ~KIT.theirs;
  if (given) Object.assign(o, { cloth: 0, hem: 0, sleeves: 1, livery: 0, worn: Math.max(6, o.worn) });
  if (suit) Object.assign(o, { cloth: h(42) < 0.55 ? 0 : h(43) < 0.6 ? 1 : 2, hem: 0, sleeves: 0, patches: 0, livery: 0 }); // prettier-ignore
  if (law)
    Object.assign(o, {
      cloth: 0,
      hem: 0,
      sleeves: 0,
      patches: 0,
      livery: 0,
      worn: office === 'judge' ? 0 : 4,
    });
  main = shade(main, 50);
  if (!given) trim = shade(trim, 60); // the one thing that is dyed again every year
  if (set?.far && grand)
    Object.assign(o, brought === 'wrapped' ? { shut: 3 } : brought === 'border' ? { hem: 3 } : {});
  if (!grand && !law && o.livery < 2) {
    if (brought === 'wrapped') Object.assign(o, { shut: 3, sleeves: 0 });
    if (brought === 'border') o.hem = 3;
  }
  const how = told(o);
  const [hair, , colour, rich] = looks.look;
  return {
    ...looks,
    ...o,
    kit,
    main,
    trim,
    rank: now,
    bare: !(kit & HEAD) && !hood && !looks.hat && !law,
    fit: [kit, main, trim, how, hair, pieces, colour ? shade(set.colour, 80) : 0, rich],
  };
}
