// What a blow does to a body, beyond how much life it costs: which arm or leg is no longer good for much, a belly cut open, an eye, a limb or a head that comes
// off. Every wound says where it is, how it came about and how deep it went; what somebody can still do follows from all of them together (frail) and from what is
// gone (lost). Small ones pass, bad ones heal into something that stays: a stiff leg, a shoulder that no longer goes all the way up.
//   frail  { legL, legR, armL, armR, belly, back, head }, each 0 (whole) to 1 (of no use). A twisted ankle is legL 0.15
//   lost   [{ what: 'arm' | 'leg' | 'head' | 'eye' | 'scar', side: -1 left | 1 right, low: at the elbow or the knee and not further up, day }]
import { WEAR } from './crowd.js';

const { min, max, exp, abs } = Math,
  chance = () => Math.random(),
  between = (a, b) => a + (b - a) * Math.random(),
  LR = side => (side > 0 ? 'R' : 'L');
// How much has to be behind an edge for it to go right through, where 1 is a good blow with something of one kilogram; see force in brawl.js.
const THROUGH = { arm: [0.8, 0.7], neck: [0.75, 0.75], leg: [1.15, 0.9] }, // the upper part of it, and the lower
  HEALS = 7, // days in which two thirds of it get better
  STAYS = 0.28; // of a bad wound, for life
// Whether that takes it off: only an edge does, straight on, across the bone and not along it, with a great deal behind it, and not through iron.
export function severs(hit, weight, wear = 0) {
  const need = THROUGH[hit.part];
  if (!need || !hit.edge || (hit.part === 'arm' && wear & WEAR.plates)) return null;
  const across = hit.axis
      ? 1 - abs(hit.dx * hit.axis[0] + hit.dy * hit.axis[1] + hit.dz * hit.axis[2]) ** 2
      : 1,
    n = weight * min(1, 0.35 + 0.75 * (hit.square ?? 1)) * across * between(0.8, 1.12);
  if (n < need[hit.low ? 1 : 0] * (wear & WEAR.plates ? 1.25 : 1)) return null;
  return { what: hit.part === 'neck' ? 'head' : hit.part, side: hit.side || 1, low: !!hit.low };
}
export class Wounds {
  constructor() {
    this.of = new WeakMap(); // by who they are
    this.day = 0;
  }
  get(p) {
    return this.of.get(p);
  }
  #its(p) {
    let q = this.of.get(p);
    if (!q) this.of.set(p, (q = { list: [], lost: [], frail: {} }));
    return q;
  }
  // One more. key: of frail; deep: how much of it is of no use for now.
  add(p, key, deep, how = 'blunt') {
    const q = this.#its(p),
      was = q.list.find(w => w.key === key);
    if (was) {
      was.deep = min(1, this.#now(was) + deep);
      was.worst = max(was.worst, was.deep);
      was.day = this.day;
      was.how = how;
    } else q.list.push({ key, deep: min(1, deep), worst: min(1, deep), day: this.day, how });
    this.#sums(q);
    return q.frail[key];
  }
  lose(p, l) {
    const q = this.#its(p);
    if (q.lost.some(o => o.what === l.what && o.side === l.side && l.what !== 'scar' && (!o.low || l.low)))
      return q;
    q.lost = q.lost.filter(o => !(o.what === l.what && o.side === l.side && l.what !== 'scar'));
    q.lost.push({ day: this.day, ...l });
    return q;
  }
  #now(w) {
    const stays = w.worst > 0.6 ? w.worst * STAYS : 0;
    return stays + max(0, w.deep - stays) * exp(-max(0, this.day - w.day) / HEALS);
  }
  #sums(q) {
    q.at = this.day;
    q.list = q.list.filter(w => this.#now(w) > 0.02);
    q.frail = {};
    for (const w of q.list) q.frail[w.key] = min(1, this.#now(w));
  }
  // How they are today, or nothing for somebody who is whole: { frail, lost }.
  now(p) {
    const q = this.of.get(p);
    if (!q) return null;
    if (abs(this.day - q.at) > 0.02) this.#sums(q);
    return q;
  }
  leg(p) {
    const f = this.now(p)?.frail;
    return f ? max(f.legL ?? 0, f.legR ?? 0) : 0;
  }
  has(p, what, side) {
    return !!this.of.get(p)?.lost.some(l => l.what === what && (!side || l.side === side));
  }
  // A blow has met them and done n harm (a part of their life). weight: what was behind it. gone: what came off, from severs().
  struck(p, hit, { n, weight, wear = 0, blunt = false, gone = null }) {
    const side = LR(hit.side || (chance() < 0.5 ? -1 : 1)),
      how = blunt ? 'blunt' : hit.edge ? 'cut' : 'stab';
    if (gone) {
      this.lose(p, gone);
      if (gone.what !== 'head') this.add(p, gone.what + LR(gone.side), 1, 'cut');
      return gone;
    }
    if (hit.deep === 'shoulder') {
      this.add(p, 'arm' + LR(hit.side || 1), 1, 'cut');
      this.add(p, 'back', 0.9, 'cut');
    } else if (hit.part === 'leg') this.add(p, 'leg' + side, n * 0.9 + 0.12 * weight, how);
    else if (hit.part === 'arm') this.add(p, 'arm' + side, n * 1.6 + 0.08 * weight, how);
    // an edge that goes across it, or a point that goes in deep: then it has to be held shut
    else if (hit.part === 'belly')
      this.add(
        p,
        'belly',
        how === 'blunt' ? n * 0.8 : how === 'cut' && n > 0.1 ? between(0.6, 1) : n * 2.2,
        how,
      );
    else if (hit.part === 'chest') this.add(p, 'back', n * 0.9, how);
    else if (hit.part === 'head') {
      this.add(p, 'head', n * 1.2, how);
      if (!blunt && n > 0.12 && !(wear & WEAR.helmet) && chance() < 0.12) this.lose(p, { what: 'eye', side: hit.side || (chance() < 0.5 ? -1 : 1) }); // prettier-ignore
    }
    if (!blunt && n > 0.08 && chance() < 0.3)
      this.lose(p, { what: 'scar', side: hit.side || 1, part: hit.part });
    return null;
  }
}
