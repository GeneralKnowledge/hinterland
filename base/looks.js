// What somebody is like from the neck up, and what they put on to be looked at: hair that goes grey or goes, beards, glasses, and the finery of those who can pay
// for it. Hair and beard follow from their number and their age, bent by the fashion of where they live (`mode`, fashion.js); whoever is somebody at a court has
// looks of their own (`set`), which are kept. Nothing here draws: crowd.js has the pieces, glsl-folk.js the cloth. clothes.js asks it for everybody.
import { hash, smooth } from './random.js';

// One bit each. In crowd.js piece number i has bone 60 + i.
export const FINERY = {
  crown: 1,
  circlet: 2,
  sabre: 4,
  badge: 8, // on the left breast; how many, `marks`
  chain: 16, // of office, over both shoulders
  glasses: 32,
  sash: 64, // from the right shoulder to the left hip
  ruff: 128,
  mantle: 256, // to the ground, with an edge of white fur
  plume: 512, // on a hat with a brim
  braid: 1024, // on the shoulders
  // what people in the wild wear so that one knows them by it (folkways.js BADGES), out of whatever there is
  yoke: 2048, // half an iron collar, cut open, with links hanging off it
  tatters: 4096, // strips of two banners over one shoulder and round the waist
  pot: 8192, // a clay pot of embers on the back
  bones: 16384, // laced together over the breast
  visor: 32768, // boards before the face, with a slit
  charm: 65536, // something on a string
  spaulder: 131072, // one shoulder of iron, from somebody who had two
  burnt: 262144, // a crown of charred sticks, still glowing at the tips
};
// What somebody has with them at their side or over a shoulder (bags.js), as three bits of `fit` from KIT.bag on. pilgrim: a scrip, and a gourd to drink from.
export const BAG = { none: 0, scrip: 1, cloth: 2, wallet: 3, roll: 4, pilgrim: 5 };
export const CUT = { short: 1, long: 2, ring: 3, thin: 4, none: 5 }, // ring: bald but for the sides; thin: it has begun to go
  BEARD = { none: 0, stubble: 1, full: 2, point: 3, lip: 4, great: 5 }, // lip: only that, great: down to the breast
  FORMS = ['full', 'point', 'lip', 'great'],
  MOTIFS = ['plain', 'lattice', 'suns', 'leaves', 'scales', 'waves', 'stripes', 'stars'],
  METALS = ['gold', 'silver', 'bronze'];
// Dyes that somebody has to be able to pay for. A court has two of them.
export const DYES = [
  ['crimson', 0x9a1420],
  ['deep blue', 0x1f3a8a],
  ['green', 0x1d6238],
  ['purple', 0x5c2280],
  ['saffron', 0xc8841a],
  ['black', 0x1c1a20],
  ['sea green', 0x137070],
  ['white', 0xcfc8b8],
  ['rose', 0xa83a5e],
  ['grey', 0x6f747c],
];
// How the numbers are put together; hair and rich in glsl-folk.js take them apart in this order.
export const HAIR = [['cut', 3], ['beard', 3], ['grey', 4], ['form', 3], ['on', 1]], // prettier-ignore
  RICH = [['motif', 3], ['metal', 2], ['thread', 3], ['marks', 2], ['hat', 4], ['suit', 2], ['wig', 2], ['robe', 2], ['dress', 1], ['band', 3]]; // prettier-ignore
// The last number of a look without the hat (from bit 10) and the wig (from 16), for as long as there is a helmet on that head.
export const topped = (rich, wear) =>
  wear > 0 && wear & 16
    ? rich - (Math.floor(rich / 1024) % 16) * 1024 - (Math.floor(rich / 65536) % 4) * 65536
    : rich;
// What kind of hat (tailoring.js has their shapes): 1 to 5 anybody's, from 6 on a city's or a rich house's.
export const HAT = {
    flat: 1,
    felt: 2,
    pointed: 3,
    fur: 4,
    knit: 5,
    round: 6,
    tall: 7,
    roll: 8,
    steeple: 9,
    cocked: 10,
  },
  SUIT = { plain: 1, chain: 2 }, // coat, waistcoat and breeches; chain: with something on a chain in its pocket
  WIG = { short: 1, full: 2 },
  ROBE = { black: 1, scarlet: 2 };
const pack = (l, o) => l.reduce(([v, at], [k, bits]) => [v + (o[k] ?? 0) * at, at * 2 ** bits], [0, 1])[0],
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  // who has to read or to see something small
  READS = { reckoner: 0.55, healer: 0.4, landlord: 0.35, leader: 0.35, faithful: 0.2, merchant: 0.3, trader: 0.12, weaver: 0.2, cobbler: 0.15, elder: 0.2 }; // prettier-ignore

// What a liking for beards, -1 .. 1 and further, comes to on a face.
export const bearded = (v, form = 0) =>
  v < -0.16 ? BEARD.none : v < 0.5 ? BEARD.stubble : BEARD[FORMS[form]];
// How somebody was made: when their hair turns and when it goes. cares: 0 .. 1, what they have had to worry about; it turns sooner.
export function turning(id, { age = 30, she = false, cares = 0 } = {}) {
  const h = k => hash(id, k, 2311),
    from = 29 + 27 * h(1) - 12 * cares,
    goes = !she && h(2) < 0.46 ? 25 + 34 * h(3) : Infinity;
  return {
    grey: age < 22 ? 0 : smooth(from, from + 12 + 16 * h(4), age),
    bald: age > goes + 7 ? 2 : age > goes ? 1 : 0,
  };
}
// Whether somebody of the people does as a law says. Whoever is brave enough and thinks little of it does not, and there are always some.
export const heeds = (id, firm) => hash(id, 9, 2312) < 0.35 + 0.65 * firm;

// id: their number. trade, rank, age, she: as in clothes.js. guard: they are one; own: of those who stand beside whoever rules.
// mode: the fashion where they live, as Fashion.mode has it, or none. set: { beard, form, hair, pieces, colour, motif, metal, thread, marks, crown, cares, dress }: looks of
// their own. law: they are in the robe of a court; hat, suit, wig, robe: what clothes.js has given them of tailoring.js. Comes back as { look: [hair, pieces, colour, rich], what the graphics card gets, and cut, beard, grey, pieces in words' stead }.
export function styled(
  id,
  { trade, rank = 0.4, age = 30, she = false, guard = false, own = false, armed = false, mode, set, law = false, hat = 0, suit = 0, wig = 0, robe = 0 } = {}, // prettier-ignore
) {
  const h = k => hash(id, k, 2312),
    { grey, bald } = turning(id, { age, she, cares: set?.cares }),
    grown = age >= 17;
  // the hair of their head
  const likes = 2 * h(1) - 1 + (set ? 0 : (mode?.hair ?? 0) * (0.5 + rank)),
    long = set ? set.hair > 0.2 : she ? likes > -0.86 : likes > 0.36;
  let cut = long ? CUT.long : !she && likes < -0.93 ? CUT.none : CUT.short;
  if (bald === 2) cut = h(3) < 0.25 ? CUT.none : CUT.ring;
  else if (bald === 1 && !long) cut = CUT.thin;
  // and of their chin
  let beard = 0;
  if (!she && grown) {
    if (set) beard = bearded(set.beard, set.form);
    else {
      const law = mode?.law,
        must = law && heeds(id, mode.firm);
      let v = 2 * h(4) - 1 + (mode?.beard ?? 0) * (0.55 + 0.6 * rank);
      if (guard) v += mode?.guard ?? 0;
      if (must && (law === 'shaven' || (law === 'guard only' && !own))) v = -1;
      if (must && ((law === 'guard bearded' && guard) || (law === 'guard only' && own))) v = 1;
      const q = h(5),
        form = q < 0.72 * (mode?.many ?? 0) ? mode.form : [0, 0, 0, 1, 2, 3][Math.floor(h(6) * 6)];
      beard = bearded(v, form);
    }
    if (age < 20 && beard > 1) beard = 1;
  }
  let pieces = set?.pieces ?? 0;
  if (law) pieces = 0; // the robe is enough
  if (pieces & (FINERY.crown | FINERY.circlet | FINERY.plume)) hat = 0;
  const reads = READS[trade] ?? (rank > 0.7 ? 0.12 : 0);
  if (armed) pieces &= ~(FINERY.plume | FINERY.mantle | FINERY.ruff);
  if (!armed && rank > 0.4 && h(7) < reads * (age > 44 ? 1 : age > 25 ? 0.18 : 0)) pieces |= FINERY.glasses;
  const o = {
    cut,
    beard,
    grey: Math.round(15 * grey),
    form: set?.crown ?? 0,
    on: 1,
    pieces,
    motif: law ? 0 : (set?.motif ?? 0),
    metal: set?.metal ?? 0,
    thread: law ? 0 : (set?.thread ?? 0),
    marks: clamp(set?.marks ?? 0, 0, 3),
    hat,
    suit,
    wig,
    robe,
    dress: +(!!set?.dress && she && age >= 20 && !armed && !law), // for grown women only, whatever `set` says
  };
  return { ...o, look: [pack(HAIR, o), pieces, set?.colour ?? 0, pack(RICH, o)] };
}
