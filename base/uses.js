// What people do with the things in held.js: where the working end is, moment by moment. Everything between two moments, and hands, arms and back
// besides, is worked out (grips.js), so a new kind of work is a few lines in USES.
//
// USES.name = {
//   long     seconds once round; it goes on for ever, and nobody is quite in step with anybody else
//   clip     the recorded movement underneath (moves.js), which has the legs and the head; 'idle-a' unless said. walks: also done on the move
//   once     begun at its first moment and not begun again
//   together everybody takes just as long for it; whoever wants them in step says `time`
//   seat     they sit on something 0.45 m high
//   rests    a share of the time now and then in which they stop: the things stay where the first moment has them
//   high     the height of what they work at, in metres, for uses that can be done at another height
//   lean     how far the back is bent anyway. More follows by itself when something is out of reach, up to `most`
//   things: [{ thing: a name in THINGS,
//     grips  its handles for this use, if they are others than usual
//     hands  which hand has each of its handles: 1 the right, -1 the left, 0 nobody. [1, -1] unless said
//     keys   [{ u: when, 0 to 1, end: where the working end is, from: a point the handle comes from, face: which way its cutting side looks,
//               hit: true if it stops dead there (a blow), open: how far shears are open, slide: [how far each hand is moved along its handle] }]
//            Places are [to their right, up from the ground, in front of them], metres, for somebody 1.8 m tall.
//            What a key leaves out is as in the key before. On a long handle the second hand is as near to `from` as it can be, unless there is a slide
//     tied   it hangs from the end of that one of the things, by number: only which way it points is told, from `from` to `end`
//     still  in a use with a mouth: this one stays where it is. level: it goes to the mouth without being tipped, like a spoon
//     fixed  it stands on the ground, and does not come along when they sit higher or lower
//     when   [from, until]: it is only there between these moments
//     rolls  it turns forwards as they go; its radius in metres
//     hang   it only hangs from the hand and swings a little; no keys }]
//   meets    for two who hand something over: so far ahead of each it changes hands; a person's `reach` says how far apart they really are
//   mouth    [from, there, leaves, gone]: the end goes to the mouth between these moments, and is tipped there like a mug
// }
import { THINGS } from './held.js';
import { add, sub, dot, mix, unit, arm, spot, turned, handle, nearest, curl, second } from './grips.js';
import { smooth, noise, hash } from './random.js';
import { USES as FARM } from './farmtools.js';
import { USES as HOUSE } from './housework.js';
import { USES as THATCHER } from './thatching.js';
import { USES as CAMP } from './camptools.js';
import { USES as TOYS } from './playthings.js';
import { USES as DRILL } from './drill.js';
import { USES as MEALS } from './mealtools.js';
import { USES as BEES } from './beetools.js';
import { USES as PIGEONS } from './pigeontools.js';
import { USES as POSING } from './posing.js';
import { USES as STREET } from './streettools.js';
import { USES as ROAD } from './onroad.js';
import { USES as CRAFT } from './crafttools.js';

const FWD = [0, 0, 1],
  DOWN = [0, -1, 0],
  { sin, cos, max, min, hypot } = Math;

export const TOSS = 2.5; // seconds until it flies
export const USES = {
  sweep: { long: 1.9, lean: 0.06, things: [{ thing: 'broom', keys: [
    { u: 0, end: [0.55, 0.01, 0.6], from: [-0.1, 1.13, 0.3], face: [0, -0.3, 1] },
    { u: 0.42, end: [-0.22, 0.01, 0.78], from: [0.02, 1.12, 0.3] },
    { u: 0.56, end: [-0.27, 0.09, 0.8], from: [0.03, 1.14, 0.3] },
    { u: 0.86, end: [0.53, 0.1, 0.58], from: [-0.09, 1.16, 0.3] },
  ] }] }, // prettier-ignore
  hoe: { long: 2.1, lean: 0.18, things: [{ thing: 'hoe', keys: [
    { u: 0, end: [0.16, 0.0, 0.86], from: [-0.12, 1.0, 0.24], face: DOWN },
    { u: 0.24, end: [0.14, 0.02, 0.64], from: [-0.13, 1.04, 0.2] },
    { u: 0.62, end: [0.2, 0.78, 1.25], from: [-0.08, 0.98, 0.24] },
    { u: 0.7, end: [0.2, 0.8, 1.25], from: [-0.08, 0.98, 0.24] },
    { u: 0.86, end: [0.16, -0.03, 0.9], from: [-0.12, 1.0, 0.26], hit: true },
  ] }] }, // prettier-ignore
  rake: { long: 2.4, lean: 0.1, things: [{ thing: 'rake', keys: [
    { u: 0, end: [0.2, 0.03, 1.28], from: [-0.1, 1.04, 0.32], face: DOWN },
    { u: 0.55, end: [0.18, 0.02, 0.8], from: [-0.14, 1.12, 0.2] },
    { u: 0.66, end: [0.18, 0.15, 0.82], from: [-0.14, 1.12, 0.22] },
    { u: 0.92, end: [0.2, 0.15, 1.28], from: [-0.1, 1.05, 0.32] },
  ] }] }, // prettier-ignore
  split: { long: 2.1, things: [{ thing: 'axe', keys: [
    { u: 0, end: [0, 0.5, 0.78], from: [0.0, 0.76, 0.25], face: DOWN },
    { u: 0.1, end: [0, 0.56, 0.77], from: [0.0, 0.82, 0.25] },
    { u: 0.3, end: [0.06, 1.6, 0.68], from: [0.03, 1.2, 0.3], face: [0, 0.3, 1] },
    { u: 0.48, end: [0.09, 1.95, -0.2], from: [0.04, 1.62, 0.2], face: [0, 1, 0.3], slide: [0.2, 0] },
    { u: 0.55, end: [0.09, 1.93, -0.22], from: [0.04, 1.64, 0.19] },
    { u: 0.64, end: [0.05, 1.72, 0.7], from: [0.03, 1.3, 0.34], face: [0, 0.2, 1], slide: [0.05, 0] },
    { u: 0.7, end: [0, 0.48, 0.8], from: [0.0, 0.76, 0.26], face: DOWN, slide: [0, 0], hit: true },
  ] }] }, // prettier-ignore
  saw: { long: 1.25, lean: 0.34, high: 0.8, things: [{ thing: 'saw', hands: [1], keys: [
    { u: 0, end: [0.02, 0.8, 0.98], from: [0.08, 0.98, 0.3], face: DOWN },
    { u: 0.5, end: [0.02, 0.77, 0.7], from: [0.08, 0.98, 0.02] },
  ] }], rests: 0.12, on: [null, { at: [-0.2, 0.88, 0.38], flat: [0, 1, 0] }] }, // prettier-ignore
  // the bench or anvil is 0.55 m in front of them
  smith: { long: 1.15, lean: 0.12, high: 0.77, rests: 0.25, things: [
    { thing: 'hammer', hands: [1], keys: [
      { u: 0, end: [0.02, 0.83, 0.55], from: [0.2, 0.93, 0.27], face: DOWN },
      { u: 0.14, end: [0.03, 0.9, 0.53], from: [0.21, 0.96, 0.25] },
      { u: 0.55, end: [0.2, 1.52, 0.3], from: [0.28, 1.28, 0.22], face: [-0.2, 0.2, 1] },
      { u: 0.64, end: [0.2, 1.53, 0.28], from: [0.28, 1.29, 0.21] },
      { u: 0.84, end: [0.02, 0.815, 0.55], from: [0.2, 0.92, 0.27], face: DOWN, hit: true },
    ] },
    { thing: 'tongs', hands: [-1], keys: [
      { u: 0, end: [0.02, 0.785, 0.55], from: [-0.24, 0.95, 0.2], face: DOWN },
      { u: 0.84, end: [0.02, 0.785, 0.55], from: [-0.24, 0.95, 0.2] },
      { u: 0.9, end: [0.02, 0.8, 0.55], from: [-0.24, 0.965, 0.2] },
    ] },
  ] }, // prettier-ignore
  hammer: { long: 0.95, lean: 0.12, high: 0.9, rests: 0.2, things: [{ thing: 'hammer', hands: [1], keys: [
    { u: 0, end: [0.05, 0.94, 0.5], from: [0.2, 1.02, 0.26], face: DOWN },
    { u: 0.5, end: [0.14, 1.32, 0.42], from: [0.24, 1.12, 0.24], face: [0, 0, 1] },
    { u: 0.6, end: [0.14, 1.32, 0.42], from: [0.24, 1.12, 0.24] },
    { u: 0.8, end: [0.05, 0.935, 0.5], from: [0.2, 1.02, 0.26], face: DOWN, hit: true },
  ] }], on: [null, { at: [-0.12, 0.93, 0.44], flat: [0, 1, 0] }] }, // prettier-ignore
  bellows: { long: 2.6, high: 1.05, things: [{ thing: 'lever', keys: [
    { u: 0, end: [0, 1.25, 0.45], from: [0, 0.2, 0.45], face: FWD },
    { u: 0.38, end: [0, 0.84, 0.43], from: [0, -0.2, 0.43] },
    { u: 0.46, end: [0, 0.84, 0.43], from: [0, -0.2, 0.43] },
  ] }] }, // prettier-ignore
  whittle: { long: 1.5, seat: true, clip: 'sitting-idle', lean: 0.2, rests: 0.22, things: [
    { thing: 'whittled', hands: [-1], keys: [
      { u: 0, end: [0.03, 0.86, 0.4], from: [-0.15, 0.72, 0.31], face: [1, 0, 0] },
      { u: 0.6, end: [0.03, 0.85, 0.39], from: [-0.15, 0.715, 0.305] },
    ] },
    { thing: 'knife', hands: [1], keys: [
      { u: 0, end: [-0.03, 0.835, 0.365], from: [0.17, 0.815, 0.33], face: [0.35, 0.45, 0.8] },
      { u: 0.5, end: [0.06, 0.9, 0.425], from: [0.25, 0.9, 0.38], face: [0.5, 0.55, 0.65] },
      { u: 0.66, end: [0.08, 0.93, 0.42], from: [0.27, 0.92, 0.36] },
      { u: 0.9, end: [-0.02, 0.87, 0.36], from: [0.18, 0.85, 0.32] },
    ] },
  ] }, // prettier-ignore
  snip: { long: 1.7, lean: 0.1, rests: 0.15, things: [
    { thing: 'sprig', hands: [-1], keys: [
      { u: 0, end: [0.0, 1.22, 0.42], from: [-0.17, 1.02, 0.33], face: FWD },
      { u: 0.5, end: [0.02, 1.2, 0.42], from: [-0.16, 1.01, 0.34] },
    ] },
    { thing: 'shears', hands: [1], keys: [
      { u: 0, end: [0.03, 1.17, 0.41], from: [0.2, 1.08, 0.33], face: [0.3, 1, 0], open: 0.32 },
      { u: 0.16, end: [0.015, 1.175, 0.415], from: [0.19, 1.085, 0.335], open: 0.02 },
      { u: 0.3, end: [0.035, 1.18, 0.41], from: [0.2, 1.09, 0.33], open: 0.34 },
      { u: 0.46, end: [0.02, 1.185, 0.415], from: [0.19, 1.095, 0.335], open: 0.02 },
      { u: 0.7, end: [0.08, 1.19, 0.4], from: [0.24, 1.09, 0.32], open: 0.3 },
    ] },
  ] }, // prettier-ignore
  stir: { long: 2.6, lean: 0.12, things: [{ thing: 'paddle', keys: [
    { u: 0, end: [0.13, 0.16, 0.66], from: [0.06, 1.02, 0.34], face: FWD },
    { u: 0.25, end: [0, 0.16, 0.8], from: [0.02, 1.02, 0.37] },
    { u: 0.5, end: [-0.13, 0.16, 0.66], from: [-0.02, 1.02, 0.34] },
    { u: 0.75, end: [0, 0.16, 0.53], from: [0.02, 1.02, 0.31] },
  ] }] }, // prettier-ignore
  // on a seat, with a table 0.72 m high or their own knee under the mug
  drink: { long: 6.5, seat: true, clip: 'sitting-idle', high: 0.72, mouth: [0.18, 0.32, 0.55, 0.7], things: [{ thing: 'mug', hands: [1], keys: [
    { u: 0, end: [0.12, 0.83, 0.36], from: [0.12, 0.2, 0.36], face: FWD },
  ] }] }, // prettier-ignore
  // the same on their feet: held before the chest, and now and then a long pull
  quaff: { long: 8, mouth: [0.3, 0.4, 0.52, 0.62], things: [{ thing: 'mug', hands: [1], keys: [
    { u: 0, end: [0.17, 1.1, 0.34], from: [0.17, 0.5, 0.34], face: FWD },
    { u: 0.8, end: [0.14, 1.13, 0.36], from: [0.14, 0.5, 0.36] },
  ] }] }, // prettier-ignore
  fish: { long: 7, seat: true, clip: 'sitting-idle', things: [{ thing: 'rod', keys: [
    { u: 0, end: [-0.12, 1.75, 3.0], from: [0.13, 0.7, 0.28], face: DOWN },
    { u: 0.5, end: [-0.12, 1.75, 3.0], from: [0.13, 0.7, 0.28] },
    { u: 0.57, end: [-0.12, 2.2, 2.85], from: [0.13, 0.72, 0.28] },
    { u: 0.62, end: [-0.12, 2.2, 2.85], from: [0.13, 0.72, 0.28] },
    { u: 0.74, end: [-0.12, 1.75, 3.0], from: [0.13, 0.7, 0.28] },
  ] }] }, // prettier-ignore
  haul: { long: 1.6, lean: -0.12, things: [{ thing: 'rod', keys: [
    { u: 0, end: [0.2, 3.1, 1.9], from: [0.13, 0.88, 0.2], face: DOWN },
    { u: 0.5, end: [-0.2, 3.3, 1.6], from: [0.13, 0.95, 0.18] },
  ] }] }, // prettier-ignore
  pour: { long: 5, lean: 0.16, high: 0.7, things: [{ thing: 'bucket',
    // by its sides: the right hand near the rim, the left under it
    grips: [{ at: [0.125, -0.27, 0], way: [1, 0, 0], flat: true }, { at: [-0.05, -0.44, 0], way: [0, -1, 0], flat: true }], keys: [
    { u: 0, end: [0, 1.06, 0.5], from: [0, 0.2, 0.4], face: FWD },
    { u: 0.25, end: [0, 1.04, 0.55], from: [0, 0.6, 0.2] },
    { u: 0.45, end: [0, 0.96, 0.62], from: [0, 1.04, 0.1] },
    { u: 0.75, end: [0, 0.96, 0.62], from: [0, 1.08, 0.1] },
  ] }] }, // prettier-ignore
  // a pail let down into a basin that comes up to one's waist, held under and lifted out full; dip: the same into a brook, from the bank
  ...Object.fromEntries([['scoop', 0.78, 0.86, 0.34], ['dip', 0.34, 0.72, 0.85]].map(([name, y, z, lean]) => [name, { long: 4.6, lean, high: y, most: 0.9, things: [{ thing: 'bucket',
    grips: [{ at: [0.125, -0.27, 0], way: [1, 0, 0], flat: true }, { at: [-0.05, -0.44, 0], way: [0, -1, 0], flat: true }], keys: [
    { u: 0, end: [0, y + 0.34, 0.5], from: [0, 0.2, 0.42], face: FWD },
    { u: 0.22, end: [0, y + 0.12, z], from: [0, y + 0.3, 0.3] },
    { u: 0.42, end: [0, y, z], from: [0, y + 0.05, 0.3] },
    { u: 0.62, end: [0, y + 0.1, z], from: [0, y - 0.6, z - 0.1] },
    { u: 0.82, end: [0, y + 0.36, 0.48], from: [0, 0.2, 0.42] },
  ] }] }])), // prettier-ignore
  // flung out with a swing: held, drawn back, thrown at 0.55, shaken out
  toss: { long: TOSS / 0.55, once: true, lean: 0.12, things: [{ thing: 'bucket',
    grips: [{ at: [0.125, -0.27, 0], way: [1, 0, 0], flat: true }, { at: [-0.05, -0.44, 0], way: [0, -1, 0], flat: true }], keys: [
    { u: 0, end: [0, 1.16, 0.36], from: [0, 0.3, 0.33], face: FWD },
    { u: 0.3, end: [0, 1.18, 0.38], from: [0, 0.3, 0.36] },
    { u: 0.45, end: [0.1, 1.12, 0.22], from: [0.08, 0.5, 0.42] },
    { u: 0.55, end: [0, 1.3, 0.78], from: [0, 1.1, 0.2] },
    { u: 0.68, end: [0, 1.08, 0.84], from: [0, 1.4, 0.3] },
    { u: 0.9, end: [0, 1.06, 0.7], from: [0, 1.36, 0.24] },
    { u: 1, end: [0, 1.06, 0.68], from: [0, 1.36, 0.24] },
  ] }] }, // prettier-ignore
  // a bucketful over the ground in front of them, to wash something away: low, and with a sweep to the side
  swill: { long: TOSS / 0.55, once: true, lean: 0.24, things: [{ thing: 'bucket',
    grips: [{ at: [0.125, -0.27, 0], way: [1, 0, 0], flat: true }, { at: [-0.05, -0.44, 0], way: [0, -1, 0], flat: true }], keys: [
    { u: 0, end: [0, 1.0, 0.36], from: [0, 0.2, 0.33], face: FWD },
    { u: 0.3, end: [0.04, 0.98, 0.36], from: [0.03, 0.2, 0.36] },
    { u: 0.45, end: [0.2, 0.92, 0.26], from: [0.18, 0.3, 0.36] },
    { u: 0.55, end: [0.02, 0.84, 0.74], from: [0.03, 0.96, 0.16] },
    { u: 0.68, end: [-0.12, 0.72, 0.72], from: [-0.06, 1.16, 0.3] },
    { u: 0.9, end: [-0.06, 0.74, 0.66], from: [-0.03, 1.16, 0.26] },
    { u: 1, end: [-0.06, 0.74, 0.64], from: [-0.03, 1.16, 0.26] },
  ] }] }, // prettier-ignore
  // the first of these leaning out of a window. sill: they lie on it, and their legs are in the room behind them, where nobody sees them
  tossdown: { long: TOSS / 0.55, once: true, sill: true, lean: 0.62, most: 0.75, things: [{ thing: 'bucket',
    grips: [{ at: [0.125, -0.27, 0], way: [1, 0, 0], flat: true }, { at: [-0.05, -0.44, 0], way: [0, -1, 0], flat: true }], keys: [
    { u: 0, end: [0, 1.36, 0.72], from: [0, 0.5, 0.7], face: FWD },
    { u: 0.3, end: [0, 1.38, 0.74], from: [0, 0.5, 0.72] },
    { u: 0.45, end: [0.06, 1.38, 0.62], from: [0.05, 0.7, 0.72] },
    { u: 0.55, end: [0, 1.32, 1.06], from: [0, 1.34, 0.5] },
    { u: 0.68, end: [0, 1.1, 1.02], from: [0, 1.6, 0.66] },
    { u: 0.9, end: [0, 1.1, 0.96], from: [0, 1.6, 0.6] },
    { u: 1, end: [0, 1.1, 0.95], from: [0, 1.6, 0.6] },
  ] }] }, // prettier-ignore
  // ---- carried
  bucket: { walks: true, things: [{ thing: 'bucket', hands: [1], hang: true }] },
  buckets: { walks: true, things: [{ thing: 'bucket', hands: [1], hang: true }, { thing: 'bucket', hands: [-1], hang: true }] }, // prettier-ignore
  // a bucket in one hand and a broom over the other shoulder
  cleaner: { long: 1, walks: true, things: [{ thing: 'bucket', hands: [1], hang: true }, { thing: 'broom', hands: [-1], keys: [
    { u: 0, end: [-0.3, 1.86, -0.42], from: [-0.2, 1.12, 0.3], face: [0, 1, 0] },
  ] }] }, // prettier-ignore
  basket: { walks: true, things: [{ thing: 'basket', hands: [1], hang: true }] },
  catch: { walks: true, things: [{ thing: 'catch', hands: [1], hang: true }] },
  water: { walks: true, things: [{ thing: 'can', hands: [1], hang: true }] },
  hamper: { long: 1, walks: true, lean: -0.06, things: [{ thing: 'hamper', keys: [
    { u: 0, end: [0, 1.0, 0.36], from: [0, 0, 0.36], face: FWD },
  ] }] }, // prettier-ignore
  armful: { long: 1, walks: true, lean: -0.06, things: [{ thing: 'armful', keys: [
    { u: 0, end: [0, 0.98, 0.33], from: [0, 0, 0.33], face: FWD },
  ] }] }, // prettier-ignore
  sack: { long: 1, walks: true, lean: 0.08, things: [{ thing: 'sack', hands: [1], keys: [
    { u: 0, end: [0.21, 1.57, 0.0], from: [0.21, 0, 0.0], face: FWD },
  ] }] }, // prettier-ignore
  tray: { long: 1, walks: true, lean: -0.05, things: [{ thing: 'tray', keys: [
    { u: 0, end: [0, 1.06, 0.42], from: [0, 0, 0.42], face: FWD },
  ] }] }, // prettier-ignore
  barrow: { long: 1, walks: true, lean: 0.12, things: [{ thing: 'barrow', keys: [
    { u: 0, end: [0, 0, 1.3], from: [0, -1, 1.3], face: FWD },
  ] }] }, // prettier-ignore
  lantern: { long: 2.6, walks: true, things: [{ thing: 'lantern', hands: [1], keys: [
    { u: 0, end: [0.34, 2.15, 0.44], from: [0.3, 1.1, 0.36], face: FWD },
    { u: 0.5, end: [0.32, 2.16, 0.47], from: [0.3, 1.11, 0.36] },
  ] }] }, // prettier-ignore
  // sitting on the ground with one hand held out, palm up
  beg: { long: 4, clip: 'sit-ground-idle', things: [], on: [{ at: [0.24, 0.62, 0.34], flat: DOWN }] },
  // between the shafts of a cart that stands or rolls where it does: a person says where, holds: { x, y, z, yaw }
  pull: { walks: true, lean: 0.1, things: [{ thing: 'cart', stands: true }] },
  ...FARM,
  ...HOUSE,
  ...THATCHER,
  ...CAMP,
  ...TOYS,
  ...DRILL,
  ...MEALS,
  ...BEES,
  ...PIGEONS,
  ...POSING,
  ...STREET,
  ...ROAD,
  ...CRAFT,
};

// What a recorded movement is done with. The recorded right hand leads, the thing is in it, and the left hand finds the other handle.
export const LED = {
  'shovel-dig': 'spade',
  'chop-tree': 'axe',
  'chop-wood': 'axe',
  hammering: 'hammer',
  mining: 'pick',
  'farm-watering': 'can',
};

// ---- from key to key. A value goes evenly through a key it is on its way past, and comes to rest where it turns round, so it never overshoots.
const FIELDS = ['end', 'from', 'face', 'open', 'slide'];
function ready(o) {
  if (o.track) return o.track;
  const was = { face: FWD, open: 0, slide: [0, 0] };
  o.free = !o.keys.some(k => k.slide);
  const rows = o.keys.map(k => FIELDS.flatMap(f => (was[f] = k[f] ?? was[f]))),
    n = rows.length,
    U = o.keys.map(k => k.u),
    // slopes on the way into and out of each key
    into = rows.map(r => r.map(() => 0)),
    out = rows.map(r => r.map(() => 0)),
    gap = i => (n < 2 ? 1 : U[(i + 1) % n] - U[i] + (i === n - 1 ? 1 : 0) || 1);
  for (let i = 0; i < n && n > 1; i++) {
    const p = (i + n - 1) % n;
    rows[i].forEach((v, c) => {
      const a = (v - rows[p][c]) / gap(p),
        b = (rows[(i + 1) % n][c] - v) / gap(i);
      if (o.keys[i].hit) into[i][c] = 2 * a;
      else if (a * b > 0) into[i][c] = out[i][c] = (2 * a * b) / (a + b);
    });
  }
  return (o.track = { rows, U, into, out, gap, n, now: rows[0].slice() });
}
function sample(o, u) {
  const { rows, U, into, out, gap, n, now } = ready(o);
  if (n < 2) return rows[0].slice();
  let i = n - 1;
  while (i > 0 && U[i] > u) i--;
  if (U[i] > u) u += 1;
  const g = gap(U[i] > u ? n - 1 : i),
    s = max(0, min(1, (u - U[i]) / g)),
    j = (i + 1) % n,
    s2 = s * s,
    s3 = s2 * s,
    a = 2 * s3 - 3 * s2 + 1,
    b = (s3 - 2 * s2 + s) * g,
    c = 3 * s2 - 2 * s3,
    d = (s3 - s2) * g;
  for (let q = 0; q < now.length; q++)
    now[q] = rows[i][q] * a + out[i][q] * b + rows[j][q] * c + into[j][q] * d;
  return now;
}

// The same with the stroke as it is this time. What stops dead stops where it did, and what is on the ground stays there.
function differs(o, v, [x, y, z, k, a, b]) {
  if (o.fixed) return v;
  if (k && o.keys.length > 1) {
    o.mid ??= (() => {
      const hit = o.keys.findIndex(q => q.hit),
        { rows } = o.track;
      return hit >= 0 ? rows[hit].slice(0, 3) : [0, 1, 2].map(i => (i === 1 ? Math.min(...rows.map(r => r[1])) : rows.reduce((s, r) => s + r[i], 0) / rows.length)); // prettier-ignore
    })();
    for (let i = 0; i < 3; i++) v[i] += (v[i] - o.mid[i]) * k;
  }
  v[0] += x;
  v[2] += z;
  v[1] += y;
  v[3] += x + a;
  v[4] += y;
  v[5] += z + b;
  return v;
}

// ---- one body at work. The caller says where its shoulders are and draws the result; everything is in the body's own space: x to its right, y up
// from the ground, z behind it, 1.8 m tall.
const own = p => [p[0], p[1], -p[2]],
  mix2 = (Y, Z, c, s) => Y.map((v, i) => v * c + Z[i] * s);
export class Worker {
  constructor(id = 0) {
    this.id = id;
    this.t = (id * 0.37) % 1;
    this.arms = [null, null]; // left, right: what arm() gave for each
    this.w = [0, 0]; // how much each arm is given over to it
    this.shut = [-1, -1]; // how thick what each hand holds is; below 0: nothing
    this.swing = [0, 0];
    this.lean = this.turn = 0;
    this.name = null;
    this.round = 0;
    this.list = [];
    this.hung = [];
  }
  // name: of USES. dt; o: { high: the height of what they work at, stands: where a cart is, in this space, as { at, X, Y, Z }, mouth: a point,
  // by: how far seat.js has moved them, v: metres a second, ground(x, z): how high the ground is there over their feet, time: seconds into it, if that is told }.
  // Leaves in `list` what there is and where ([{ thing, T, open }]), and in `want` what each hand holds, [left, right].
  begin(name, dt, o = {}) {
    const U = USES[name];
    if (name !== this.name) {
      this.name = name;
      this.t = U.rests || U.mouth || U.once ? 0 : this.t % 1;
      this.arms = [null, null];
      this.round = 0;
    }
    const long = U.once || U.together ? U.long : (U.long ?? 1) * this.#pace();
    if (o.time !== undefined) this.t = U.once ? min(0.999, o.time / long) : (o.time / long) % 1;
    else if (dt > 0) {
      // now and then a breath, before the next one is begun
      const rest = U.rests && this.t === 0 && noise(this.round * 0.77, this.id, 1951) > 0.72 - U.rests * 0.3;
      if (rest && (this.stop = (this.stop ?? 0) + dt) < 1.6 + ((this.id * 0.37) % 1)) dt = 0;
      else {
        this.stop = 0;
        this.t += dt / long;
        if (U.once) this.t = min(this.t, 0.999);
        if (this.t >= 1) {
          this.t = U.rests ? 0 : this.t % 1;
          this.round++;
        }
      }
    }
    const u = this.t,
      by = (U.seat && o.by) || [0, 0, 0], // whoever sits elsewhere than the movement has them takes their work along
      lift = U.high && o.high ? o.high - U.high : by[1];
    this.use = U;
    this.low = o.low ?? 0;
    this.want = [null, null];
    this.list = [];
    this.hung = [];
    const own1 = this.#stroke(U);
    for (const p of U.things) {
      const K = THINGS[p.thing],
        grips = p.grips ?? K.grips ?? [],
        hands = p.hands ?? [1, -1];
      if (p.hang) {
        this.hung.push([p.thing, hands[0] > 0 ? 1 : 0]);
        continue;
      }
      if (p.when && (u < p.when[0] || u > p.when[1])) continue;
      let T,
        slide = [0, 0],
        open = 0;
      if (p.stands) {
        if (!o.stands) continue;
        T = o.stands;
      } else {
        const v = differs(p, sample(p, u), own1),
          [x, y, z] = p.fixed ? [0, 0, 0] : [by[0], lift, by[2]],
          end = [v[0] + x, v[1] + y, v[2] - z],
          from = [v[3] + x, v[4] + y, v[5] - z];
        if (U.meets && o.reach) {
          // two who stand farther apart than the movement has them, or nearer: both reach for the middle
          const k = (o.reach / 2 - U.meets) * smooth(0.02, 0.4, u) * (1 - smooth(0.6, 0.95, u));
          ((end[2] += k), (from[2] += k));
        }
        if (o.low && U.walks) {
          // on its way up from the ground before their feet
          const y = 0.06,
            [dy, dz] = [(y - end[1]) * o.low, (0.42 - end[2]) * o.low];
          ((end[1] += dy), (from[1] += dy), (end[2] += dz), (from[2] += dz));
        }
        if (o.ground && !U.high && end[1] < 0.3) end[1] += o.ground(end[0], -end[2]);
        T = turned(own(sub(end, from)), own([v[6], v[7], v[8]]));
        if (U.mouth && o.mouth && !p.still) {
          // lifted to the mouth and tipped
          const [a, b, c, d] = U.mouth,
            m = smooth(a, b, u) * (1 - smooth(c, d, u)),
            tip = smooth(b - 0.06, b + 0.05, u) * (1 - smooth(c - 0.04, c + 0.05, u));
          if (!p.level) T = turned([0, 1 - 0.55 * tip, 0.8 * tip], [0, 0, -1]);
          const e = own(end),
            to = add(o.mouth, [0, -0.012, -0.012]);
          for (let i = 0; i < 3; i++) end[i] = e[i] + (to[i] - e[i]) * m;
          end[2] *= -1;
          this.sip = tip;
        }
        if (p.rolls) {
          // as far round as it has come
          const a = (this.gone = ((this.gone ?? 0) + ((o.v ?? 0) * dt) / p.rolls) % 6.2832),
            { Y, Z } = T;
          T.Y = mix2(Y, Z, cos(a), -sin(a));
          T.Z = mix2(Y, Z, sin(a), cos(a));
        }
        T.at = [0, 0, 0];
        T.at = sub(own(end), spot(T, K.end));
        open = v[9];
        slide = [v[10], v[11]];
        if (p.free && grips[1]?.free && hands[1]) {
          const q = nearest(T, grips[1], own(from));
          slide = [max(grips[0].free[0], min(grips[0].free[1], q)), q];
        }
        this.list.push({ thing: p.thing, T, open, to: p.tied === undefined ? null : this.list[p.tied] });
      }
      hands.forEach((s, i) => {
        if (s) this.want[s > 0 ? 1 : 0] = { T, h: grips[i], slide: slide[i], fast: p.stands };
      });
    }
    (U.on ?? []).forEach((q, i) => {
      if (q) this.want[i ? 0 : 1] = { rest: { at: own([q.at[0], q.at[1] + lift, q.at[2]]), way: own(q.flat), flat: true, r: 0 } }; // prettier-ignore
    });
    return this;
  }
  // Nobody works at just the same speed as another, nor at the same speed all the time.
  #pace() {
    const h = i => hash(this.id, i, 5605) - 0.5,
      r = this.round + smooth(0.7, 1, this.t);
    return 1 + 0.26 * h(1) + 0.2 * noise(r * 0.9, this.id, 1953);
  }
  // How this stroke differs from how the work is written down: [aside, up, ahead, how much larger, how the handle is held aside and ahead], in metres.
  // All they hold goes along, so that a knife stays on its stick. It goes over from one stroke to the next at the end of the first.
  #stroke(U) {
    const h = (i, n) => hash(this.id * 13 + n, i, 5606) - 0.5,
      k = smooth(0.75, 1, this.t),
      r = this.round ?? 0,
      way = [1, 2, 3, 4, 5, 6].map(i => 1.3 * h(i, -1) + h(i, r) + (h(i, r + 1) - h(i, r)) * k),
      // at a bench, an anvil or a mouth there is less room for it
      near = U.high || U.mouth || U.things.some(p => p.fixed || p.stands) ? 0.35 : 1;
    const much = [0.07 * near, U.seat ? 0.025 : 0, 0.08 * near, U.things.length === 1 && !U.mouth ? 0.24 : 0, 0.06 * near, 0.05 * near]; // prettier-ignore
    return way.map((v, i) => v * much[i]);
  }
  // How far the back has to bend and turn for both hands to get there. hinge: where it bends; S: the shoulders, left and right, when it is straight;
  // reach: how long an arm is. Leaves it in `lean` and `turn`.
  back(hinge, S, reach, dt) {
    let lean = this.use.lean ?? 0,
      turn = 0;
    const want = this.want.map(
      q => q && (q.rest?.at ?? spot(q.T, add(q.h.at, q.h.way ?? [0, 1, 0], q.slide))),
    );
    // towards the side the work is on
    const l = want.filter(Boolean);
    if (l.length && !this.use.walks) {
      const m = l.reduce((a, p) => add(a, p, 1 / l.length), [0, 0, 0]);
      turn = max(-0.45, min(0.45, 0.55 * Math.atan2(m[0] - (l.length < 2 ? 0.12 * (want[1] ? 1 : -1) : 0), 0.25 - m[2]))); // prettier-ignore
    }
    for (let k = 0; k < 4; k++) {
      let short = 0;
      want.forEach((p, i) => {
        if (p) short = max(short, hypot(...sub(p, bent(S[i], hinge, lean, turn))) - reach * 0.93);
      });
      if (short < 0.004) break;
      lean = min(
        this.low > 0.05 ? 1.3 : (this.use.most ?? (this.use.walks || this.use.seat ? 0.35 : 0.8)),
        lean + short * 1.5,
      );
    }
    const e = dt > 0 && this.set ? 1 - Math.exp(-dt * 14) : 1;
    this.set = true;
    this.lean += (lean - this.lean) * e;
    this.turn += (turn - this.turn) * e;
  }
  // The arms. S: where the shoulders are now, left and right; body: as arm() wants it. A hand that cannot get there slides along the handle; if that is
  // not enough the thing comes to the hand; and from something that cannot come (a cart) the hand lets go.
  reach(S, body, dt) {
    const hold = i => {
      const q = this.want[i];
      let g = q.rest;
      if (!g) {
        g = handle(q.T, q.h, q.slide);
        const far = hypot(...sub(g.at, S[i])) - (body.upper + body.fore + body.palm) * 0.95;
        if (far > 0 && q.h.free) {
          const s = dot(sub(S[i], g.at), g.way) > 0 ? 1 : -1;
          q.slide = max(q.h.free[0], min(q.h.free[1], q.slide + s * far * 1.3));
          g = handle(q.T, q.h, q.slide);
        }
      }
      this.shut[i] = g.flat ? -1 : g.r;
      return (this.arms[i] = arm(S[i], i ? 1 : -1, g, body, this.arms[i]));
    };
    for (const i of [0, 1]) if (this.want[i]) hold(i);
    for (let k = 0; k < 3; k++) {
      const i = [0, 1]
        .filter(i => this.want[i]?.T && !this.want[i].fast && this.arms[i].miss > 0.004)
        .sort((a, b) => this.arms[b].miss - this.arms[a].miss)[0];
      if (i === undefined) break;
      const { T } = this.want[i];
      T.at = add(T.at, this.arms[i].off);
      for (const j of [0, 1]) if (this.want[j]?.T === T) hold(j);
    }
    for (const { T, to } of this.list ?? []) if (to) T.at = spot(to.T, THINGS[to.thing].end);
    for (const i of [0, 1]) {
      let on = 0;
      if (this.want[i]) {
        const { miss } = this.arms[i];
        on = miss < 0.05 ? 1 : miss < 0.12 ? (0.12 - miss) / 0.07 : 0;
      } else if (!this.hung.some(h => h[1] === i)) this.shut[i] = -1;
      this.w[i] += (on - this.w[i]) * (dt > 0 && this.seen ? 1 - Math.exp(-dt * 11) : 1);
    }
    this.seen = true;
  }
  // What hangs from hand i, whose fist is round `at` and whose thumb points along `way`: upright, swinging a little behind the hand.
  hang(thing, i, at, way, dt) {
    const h = THINGS[thing].grips[0],
      flat = unit([way[0], 0, way[2]]),
      fast = dt > 0 && this.hangs?.[i] ? (at[2] - this.hangs[i][2]) / dt : 0,
      s = (this.sway ??= [0, 0, 0, 0]);
    // a weight on a short string, pulled by the hand
    const d = min(dt, 0.05);
    s[i + 2] += ((-max(-2, min(2, fast)) * 0.16 - s[i]) * 60 - s[i + 2] * 7) * d;
    s[i] += s[i + 2] * d;
    (this.hangs ??= [])[i] = at.slice();
    this.shut[i] = h.r;
    const Y = unit([0, 1, s[i]]),
      // its bar goes the way the thumb does
      a = h.way,
      T = a[0] ? turned(Y, [flat[2], 0, -flat[0]]) : turned(Y, flat.map(v => v)); // prettier-ignore
    T.at = [0, 0, 0];
    T.at = sub(at, spot(T, h.at));
    this.list.push({ thing, T, open: 0 });
    return T;
  }
}
// Where p is when the back has bent forward and turned about the hinge.
export function bent(p, hinge, lean, turn) {
  const [x, y, z] = sub(p, hinge),
    c = cos(lean),
    s = sin(lean),
    Y = c * y + s * z,
    Z = c * z - s * y,
    ct = cos(turn),
    st = sin(turn);
  return add(hinge, [ct * x - st * Z, Y, ct * Z + st * x]);
}
export { arm, handle, nearest, spot, turned, curl, second, add, sub, dot, mix, unit };
