// Water wheels, and what they drive. Speed and strength come out of the water that is really there. No drawing in it.
//
//   small   under a brook's bank, its paddles pushed by the stream                 up to 2 m across
//   over    fed from above by a leat; the weight of the water turns it             as high as the fall, at most 3.5 m
//   dam     beside a dam, filled at half its height through a notch in the crest   1.2 to 3 m
//   river   large paddles in a race beside a river                                 up to 5.1 m, as at Greenwich
//
// Medieval limits: wood, leather and pegs. A tide mill of the 12th century dug up at Greenwich had a
// wheel of about 5.1 m, which is taken as the most here. Early
// wheels gave one to three horsepower, good ones up to about eight, however large the river. So a larger river means more wheels, not a
// giant one. Shares of the water's strength that arrive: paddles about a fifth, weight of water from above about six tenths.
const G = 9.81,
  RHO = 1000,
  HP = 745.7;
export const KINDS = {
  small: { name: 'a small paddle wheel', most: 2, least: 1.2, share: 0.22, top: 1.5 * HP, wood: 'one oak, two weeks for two carpenters' },
  over: { name: 'an overshot wheel', most: 3.5, least: 1.5, share: 0.62, top: 8 * HP, wood: 'three oaks, two months for four, and the leat' },
  dam: { name: 'a wheel on a dam', most: 3, least: 1.2, share: 0.5, top: 5 * HP, wood: 'two oaks, a month for three carpenters, and the dam' },
  river: { name: 'a large river wheel', most: 5.1, least: 3, share: 0.25, top: 6 * HP, wood: 'eight oaks, a year for a mill with ten hands' },
};
// What needs how much, in watts at the shaft, and how fast its own part goes for one turn of the wheel.
export const WORK = {
  knocker: { name: 'a knocker that keeps birds off the corn', need: 15 },
  hammer: { name: 'a trip hammer', need: 350, cams: 4 },
  stone: { name: 'a pair of millstones', need: 900, gear: 6 },
  saw: { name: 'a saw', need: 1500, gear: 3 },
  fulling: { name: 'fulling hammers', need: 500, cams: 2 },
};
export class Wheel {
  // kind, r, wide; feed(): { q, v, head } as the water is now: cubic metres a second that reach it, how fast, how far it falls; drowned: how deep
  // the wheel's foot stands in water that does not run away. work: what hangs on the shaft, in the order it is let go of when there is too little.
  constructor({ kind, r, wide, feed, work = [] }) {
    Object.assign(this, { kind, r, wide, feed, work, spin: 0, turn: 0, watts: 0, on: [], idle: true });
    this.heavy = 90 * r * r * r * wide + 60; // how hard it is to get going
  }
  step(dt) {
    const K = KINDS[this.kind],
      { q, v, head, drowned = 0 } = this.feed(),
      { r } = this,
      rim = this.spin * r;
    let push = 0;
    if (this.kind === 'over' || this.kind === 'dam') {
      // buckets fill, ride down half a turn and empty; the faster the rim, the less is in each, and past a point it is thrown out again
      const most = (this.kind === 'dam' ? 0.3 : 0.16) * this.wide * Math.max(0.4, rim), // what the buckets can take at this speed, cubic metres a second
        slow = Math.max(this.spin, 0.4 / r);
      push = ((RHO * G * Math.min(q, most) * Math.min(head, 2 * r) * K.share) / slow) * Math.max(0, 1 - (rim / 2.7) ** 2);
    } else {
      const area = Math.min(q / Math.max(0.1, v), this.wide * 0.55);
      push = 0.5 * RHO * area * v * Math.max(0, v - rim) * 1.75 * r * (K.share / 0.22);
    }
    const drag = 14 * this.heavy * 0.02 + 6 * this.spin * this.heavy * 0.04 + Math.max(0, drowned - 0.12) * 900 * r * this.wide * Math.abs(this.spin);
    // take on work while there is strength for it, and drop it when the wheel would stall
    const has = Math.min(K.top, this.watts);
    let use = 0;
    this.on = [];
    for (const w of this.work) {
      const n = WORK[w].need;
      if (use + n * (this.was?.includes(w) ? 0.75 : 1.05) < has) {
        use += n;
        this.on.push(w);
      }
    }
    this.was = this.on;
    const hold = use / Math.max(0.35, this.spin);
    // what it could give at its best speed, for whoever asks
    const best = this.kind === 'over' || this.kind === 'dam' ? RHO * G * Math.min(q, 0.45 * this.wide) * Math.min(head, 2 * r) * K.share : (0.5 * RHO * Math.min(q / Math.max(0.1, v), this.wide * 0.55) * v ** 3 * K.share) / 0.6;
    this.watts += (Math.min(K.top, best * Math.max(0, 1 - Math.max(0, drowned - 0.12) * 2.5)) - this.watts) * (1 - Math.exp(-dt / 4));
    const force = push - hold - (this.spin > 0.02 ? drag : Math.min(drag, push));
    this.spin = Math.max(0, this.spin + (force / (this.heavy * r)) * dt);
    this.spin = Math.min(this.spin, (this.kind === 'over' || this.kind === 'dam' ? 3.2 : Math.max(0.05, v)) / r);
    this.turn += this.spin * dt;
    this.idle = this.spin < 0.05;
    // why it does no work, in words, for whoever wonders
    this.why = this.on.length
      ? ''
      : drowned > 0.2 + (this.kind === 'river' ? 0.2 : 0)
        ? 'the water below stands too high and holds it back'
        : this.kind === 'over' || this.kind === 'dam'
          ? q < 0.02
            ? 'no water reaches it'
            : head < 0.35
              ? 'the water hardly drops here: a higher dam would drive it'
              : 'there is too little water for work'
          : v < 0.5
            ? 'the water is too still to push it: it needs a stream, or the drop of a dam'
            : 'the stream only just turns it: a dam would give it strength';
  }
  get rpm() {
    return (this.spin * 60) / 6.2831853;
  }
}
// Whether a wheel can stand at a place, how large, and what it could drive: { kind, r, wide, watts, works } or { no }.
// deep: metres of water, v: how fast, across: how wide the stream is, fall: metres it can be made to drop here.
// dam: true beside a dam; then across is how much runs over it, cubic metres a second.
export function site({ deep, v, across, fall = 0, dam = false }) {
  if (fall >= KINDS.over.least + 0.3) {
    const r = Math.min(KINDS.over.most, fall - 0.3) / 2,
      q = Math.min(0.35, deep * v * across);
    return able('over', r, 0.9, RHO * G * q * 2 * r * KINDS.over.share);
  }
  if (dam) {
    if (fall < 0.32) return { no: `The water drops only ${Math.round(Math.max(0, fall) * 100)} cm here. Let the pond fill, or raise the dam.` };
    const r = Math.min(KINDS.dam.most, Math.max(KINDS.dam.least, fall * 1.5)) / 2;
    return able('dam', r, 1.1, RHO * G * Math.min(0.45, across) * Math.min(fall, 2 * r) * KINDS.dam.share);
  }
  if (deep < 0.16) return { no: 'The water is too shallow. The paddles would scrape the stones.' };
  if (v < 0.55) return { no: 'The water is too slow here to push a wheel round.' };
  const kind = across > 8 && deep > 0.5 ? 'river' : 'small',
    K = KINDS[kind],
    r = kind === 'river' ? Math.min(K.most, 3 + 2 * deep) / 2 : Math.min(K.most, 1.2 + 1.6 * deep) / 2,
    wide = kind === 'river' ? 1.8 : 0.7;
  return able(kind, r, wide, (0.5 * RHO * Math.min(deep, 0.55) * wide * v ** 3 * K.share) / 0.6);
}
function able(kind, r, wide, w) {
  const watts = Math.min(KINDS[kind].top, w);
  return { kind, r, wide, watts, works: Object.keys(WORK).filter(k => WORK[k].need < watts), costs: KINDS[kind].wood };
}
