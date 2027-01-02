// What a blow does to a body, beyond how much life it costs: which arm or leg is no longer good for much, a belly cut open, an eye, a limb or a head that comes
// off. Every wound says where it is, how it came about and how deep it went; what somebody can still do follows from all of them together (frail) and from what is
// gone (lost). Small ones pass, bad ones heal into something that stays: a stiff leg, a shoulder that no longer goes all the way up.
//   frail  { legL, legR, armL, armR, belly, back, head }, each 0 (whole) to 1 (of no use). A twisted ankle is legL 0.15
// How it goes on from there is the same sum for everybody, day by day (#goes): a wound that is open and dirty may fester, all the more the deeper it is; whoever
// is in good health fights it off, and whoever is washed, sewn and bound (tend) has it easier. It ends closed, or in a fever that kills, and nobody knows which
// beforehand: hope() is what somebody who knows about these things would say.
//   list   [{ key, deep, worst, day, how: 'cut' | 'stab' | 'blunt' | 'crush' | 'burn', dirt, fest: how far it has festered, 0 to 1, care: how well it was seen to, 0 to 1, luck }]
//   frail.fever   0 to 1, from the worst of them
//   lost   [{ what: 'arm' | 'leg' | 'head' | 'eye' | 'ear' | 'finger' | 'scar' | 'burn', side: -1 left | 1 right, part: where a scar is, or which of frail was burned, n: how many fingers, low: at the elbow or the knee and not further up, day }]
import { WEAR } from './crowd.js';
import { hash } from './random.js';

const { min, max, exp, abs } = Math,
  chance = () => Math.random(),
  between = (a, b) => a + (b - a) * Math.random(),
  LR = side => (side > 0 ? 'R' : 'L');
// How much has to be behind an edge for it to go right through, where 1 is a good blow with something of one kilogram; see force in brawl.js.
const THROUGH = { arm: [0.8, 0.7], neck: [0.75, 0.75], leg: [1.15, 0.9] }, // the upper part of it, and the lower
  HEALS = 7, // days in which two thirds of it get better
  SLOW = 2.4, // times as long, where the skin is gone
  STAYS = 0.28, // of a bad wound, for life
  CROOKED = 0.55, // the same of a limb that was crushed (crushed.js): nobody could put all of that back where it was
  SOIL = { stab: 0.75, cut: 0.55, blunt: 0, crush: 0.2, burn: 0.6 }, // what gets in with it: a blade is not clean, and a point takes a piece of the shirt with it
  WORSE = { belly: 1.75, back: 1.15, head: 1.05 }, // there it goes further in than anybody can wash
  WONDER = 0.3, // of those nobody gives a chance to, the best hands there are bring back so many, once each
  LUCK = [0.3, 1.7], // who fights it off and who does not: nobody can tell beforehand
  STEP = 0.25; // days
export const NAMES = { legL: 'left leg', legR: 'right leg', armL: 'left arm', armR: 'right arm', belly: 'belly', back: 'chest', head: 'head' }; // prettier-ignore
// Whether that takes it off: only an edge does, straight on, across the bone and not along it, with a great deal behind it, and not through iron.
export function severs(hit, weight, wear = 0) {
  const need = THROUGH[hit.part];
  if (!need || !hit.edge || (hit.part === 'arm' && wear & WEAR.plates)) return null;
  const across = hit.axis
      ? 1 - abs(hit.dx * hit.axis[0] + hit.dy * hit.axis[1] + hit.dz * hit.axis[2]) ** 2
      : 1,
    n = weight * min(1, 0.35 + 0.75 * (hit.square ?? 1)) * across * between(0.8, 1.12);
  // what is short of that goes part of the way (partway.js)
  hit.far = n / (need[hit.low ? 1 : 0] * (wear & WEAR.plates ? 1.25 : 1));
  if (hit.far < 1) return null;
  return { what: hit.part === 'neck' ? 'head' : hit.part, side: hit.side || 1, low: !!hit.low };
}
export class Wounds {
  constructor() {
    this.of = new WeakMap(); // by who they are
    this.day = 0;
    this.book = null;
  }
  // For a game that keeps account of who is who: s: plain data, saved with the rest; id(p): under which name somebody is in it, or null for nobody in particular.
  // Several People may share one book, and whoever comes back finds their wounds as they were left, some days on.
  keeps(s, id) {
    this.book = { s, id };
    s.of ??= {};
  }
  get(p) {
    const q = this.of.get(p);
    if (q || !this.book) return q;
    const id = this.book.id(p),
      k = id !== null && id !== undefined && this.book.s.of[id];
    if (k) this.of.set(p, k);
    return k || undefined;
  }
  #its(p) {
    let q = this.get(p);
    if (!q) this.of.set(p, (q = { list: [], lost: [], frail: {}, at: this.day }));
    // also whoever was well again in between, and forgotten
    const id = this.book?.id(p);
    if (id !== null && id !== undefined && !q.dead) this.book.s.of[id] = q;
    return q;
  }
  // The same whoever is looking, or whatever else goes on in the world.
  #luck(p, key, salt = 2501) {
    const n = [...`${p.id}${key}`].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7);
    return hash(n, Math.floor(this.day * 4), salt);
  }
  // One more. key: of frail; deep: how much of it is of no use for now.
  add(p, key, deep, how = 'blunt', soil = SOIL[how] ?? 0.4) {
    const q = this.#its(p),
      was = q.list.find(w => w.key === key);
    delete q.tried;
    this.#goes(q);
    if (was) {
      was.deep = min(1, this.#now(was) + deep);
      was.worst = max(was.worst, was.deep);
      was.day = this.day;
      if (how !== 'blunt' || !was.dirt) was.how = how;
      was.dirt = max(was.dirt, soil);
      was.care *= 0.4; // whatever was sewn has come open again
    } else q.list.push({ key, deep: min(1, deep), worst: min(1, deep), day: this.day, how, dirt: soil, fest: 0, care: 0, luck: LUCK[0] + (LUCK[1] - LUCK[0]) * this.#luck(p, key) }); // prettier-ignore
    this.#sums(q);
    return q.frail[key];
  }
  // Fire has had them there, down to the flesh: it heals slowly, and is to be seen for as long as they live.
  burns(p, key, deep) {
    this.add(p, key, deep, 'burn');
    const side = key.endsWith('L') ? -1 : key.endsWith('R') ? 1 : this.#luck(p, key, 2507) < 0.5 ? -1 : 1;
    this.lose(p, { what: 'burn', side, part: key });
  }
  lose(p, l) {
    const q = this.#its(p);
    if (l.what === 'burn') {
      if (!q.lost.some(o => o.what === 'burn' && o.part === l.part)) q.lost.push({ day: this.day, ...l });
      return q;
    }
    if (
      q.lost.some(
        o => o.what === l.what && o.side === l.side && !/scar|finger/.test(l.what) && (!o.low || l.low),
      )
    )
      return q;
    // nobody has more fingers than five, and after so many scars one more is not told apart
    const of = q.lost.filter(o => o.what === l.what && o.side === l.side);
    if (l.what === 'finger' && of.length)
      return ((of[0].n = min(5, (of[0].n ?? 1) + (l.n ?? 1))), (of[0].day = this.day), q);
    if (l.what === 'scar' && of.length > 4) return q;
    q.lost = q.lost.filter(o => !(o.what === l.what && o.side === l.side && l.what !== 'scar'));
    q.lost.push({ day: this.day, ...l });
    return q;
  }
  #now(w, day = this.day) {
    const stays = w.worst > 0.6 ? w.worst * (w.how === 'crush' ? CROOKED : STAYS) * (1 - 0.35 * w.care) : 0;
    return stays + max(0, w.deep - stays) * exp(-max(0, day - w.day) / (w.how === 'burn' ? HEALS * SLOW : HEALS)); // prettier-ignore
  }
  // How much of what a barber knows is of use here: what is deep in the body nobody can reach.
  #helps(w, open, care) {
    return care * max(0.15, 1 - 0.75 * open * ((WORSE[w.key] ?? 1) - 0.65));
  }
  // One wound, for t days.
  #day(w, day, t) {
    const open = this.#now(w, day),
      care = this.#helps(w, open, w.care),
      grows = 1.8 * w.dirt * (0.2 + 0.95 * open) * (WORSE[w.key] ?? 1) * w.luck * (1 - 0.36 * care),
      held = 0.42 + 0.3 * care;
    w.fest = max(0, min(1, w.fest + t * (w.fest * (grows - held) + 0.06 * w.dirt * open * (1 - 0.8 * w.care)))); // prettier-ignore
    w.dirt = max(0, w.dirt - t * (0.02 + 0.03 * w.care));
    // as long as it festers it does not close
    if (w.fest > 0.25) w.day = min(day, w.day + t * 0.9);
  }
  // Out of how many like this one somebody lives, 0 to 1: the same again for those who fight it off well and those who do not.
  #lives(w, care) {
    const n = 11;
    let live = 0;
    for (let i = 0; i < n; i++) {
      const o = { ...w, luck: LUCK[0] + ((LUCK[1] - LUCK[0]) * (i + 0.5)) / n };
      if (care > o.care)
        ((o.dirt *= 1 - 0.4 * this.#helps(o, this.#now(o), care)),
          (o.fest *= 1 - 0.2 * care),
          (o.care = care));
      for (let d = 0; d < 24 && o.fest < 0.985; d += 0.5) this.#day(o, this.day + d, 0.5);
      if (o.fest < 0.985) live++;
    }
    return live / n;
  }
  // The days since somebody last looked.
  #goes(q) {
    let t = min(60, this.day - q.at);
    if (t <= 0) return;
    for (t = Math.ceil(t / STEP - 1e-9); t > 0; t--) {
      const day = this.day - (t - 1) * STEP;
      for (const w of q.list) {
        if (!w.dirt || q.dead) continue;
        this.#day(w, day, STEP);
        if (w.fest > 0.985) q.dead = { of: w.key, day };
      }
    }
    this.#sums(q);
  }
  #sums(q) {
    q.at = this.day;
    q.list = q.list.filter(w => this.#now(w) > 0.02);
    q.frail = {};
    for (const w of q.list) q.frail[w.key] = min(1, this.#now(w) + 0.35 * w.fest);
    const fever = q.list.reduce((s, w) => max(s, w.fest), 0);
    if (fever > 0.12) q.frail.fever = fever;
  }
  // How they are today, or nothing for somebody who is whole: { frail, lost }.
  now(p) {
    const q = this.get(p);
    if (!q) return null;
    if (this.day - q.at >= STEP) this.#goes(q);
    return q;
  }
  leg(p) {
    const f = this.now(p)?.frail;
    return f ? max(f.legL ?? 0, f.legR ?? 0) : 0;
  }
  has(p, what, side) {
    return !!this.get(p)?.lost.some(l => l.what === what && (!side || l.side === side));
  }
  // What somebody carries who has been through it and lived: { knows: 0 to 1, what it has taught them about fighting; grim: 0 to 1, how others feel who have to
  // stand against somebody who looks like that; lost }. What happened today has taught nobody anything yet.
  tells(p) {
    const q = this.get(p);
    if (!q?.lost.length) return null;
    let sum = 0;
    for (const l of q.lost) if (this.day - l.day > 0.5) sum += { eye: 0.4, arm: 0.45, leg: 0.35, ear: 0.2, finger: 0.12, burn: 0.15, scar: l.part === 'head' || l.part === 'neck' ? 0.25 : 0.12 }[l.what] ?? 0; // prettier-ignore
    return sum ? { knows: 1 - exp(-1.1 * sum), grim: 1 - exp(-1.3 * sum), lost: q.lost } : null;
  }
  // ---- seeing to them
  // What somebody who knows about wounds would say: { worst: the wound that matters most, hope: 0 to 1, how likely they are to live, fever, needs: whether it
  // is worth anybody's while }, or null for somebody who has nothing that has to be seen to.
  hope(p, care = 0) {
    const q = this.now(p);
    return q ? this.#hope(q, care) : null;
  }
  #hope(q, care) {
    let hope = 1,
      worst = null,
      least = 2;
    for (const w of q.list) {
      if (!w.dirt) continue;
      const h = this.#lives(w, care);
      hope *= h;
      if (h < least) ((least = h), (worst = w));
    }
    if (!worst) return null;
    const open = this.#now(worst);
    return { worst, hope: q.dead ? 0 : hope, fever: q.frail.fever ?? 0, needs: worst.care < 0.3 && (open > 0.22 || worst.fest > 0.12) }; // prettier-ignore
  }
  // Somebody washes it, sews it and binds it. skill: 0 to 1: a comrade with a torn shirt 0.3, a barber 0.7, whoever does nothing else 0.85. Returns what they did,
  // [{ key, did: 'bound' | 'sewn' | 'set' | 'off', off, wonder }]: off: { what, side } of an arm or
  // a leg that had to come off; wonder: by all that anybody knows they would have died, and will not. That happens now and then, and more often to some hands.
  tend(p, skill) {
    const q = this.now(p),
      did = [];
    if (!q || q.dead) return did;
    const poor = skill > 0.5 && !q.tried && (this.#hope(q, skill)?.hope ?? 1) < 0.45;
    for (const w of q.list) {
      const open = this.#now(w);
      if (open < 0.06 && w.fest < 0.1) continue;
      const limb = /^(arm|leg)([LR])$/.exec(w.key);
      // a limb that rots is taken off by those who dare to, while there is still somebody to save
      // and one that is crushed to a pulp before it does
      const pulp = w.how === 'crush' && open > 0.85;
      if (limb && skill > 0.6 && (w.fest > 0.55 || pulp) && w.dirt) {
        const off = { what: limb[1], side: limb[2] === 'R' ? 1 : -1, low: true };
        this.lose(p, off);
        Object.assign(w, { deep: 1, worst: 1, day: this.day, how: 'cut', dirt: 0.35, fest: min(0.2, w.fest), care: skill, luck: 0.6 + 0.6 * this.#luck(p, w.key) }); // prettier-ignore
        did.push({ key: w.key, did: 'off', off });
        continue;
      }
      if (w.care < skill) {
        w.care = skill;
        w.dirt *= 1 - 0.4 * this.#helps(w, open, skill);
        w.fest *= 1 - 0.2 * skill;
        did.push({ key: w.key, did: w.how === 'blunt' || w.how === 'crush' ? 'set' : open > 0.3 && skill > 0.5 && w.how !== 'burn' ? 'sewn' : 'bound' }); // prettier-ignore
      }
    }
    if (poor && did.length) {
      q.tried = true;
      if (this.#luck(p, 'wonder', 2503) < WONDER * min(1, max(0, (skill - 0.45) / 0.4))) {
        for (const w of q.list) Object.assign(w, { luck: LUCK[0], fest: w.fest * 0.3, dirt: w.dirt * 0.3, care: max(w.care, skill) }); // prettier-ignore
        did[0].wonder = true;
      }
    }
    this.#sums(q);
    return did;
  }
  // For a game with a book, once a day: everybody in it lives on, whether anybody sees them or not. dies(id, { of }): somebody has not come through it.
  // Those who are well again, with nothing gone, are forgotten.
  passes(dies) {
    if (!this.book) return;
    const { of } = this.book.s;
    for (const id in of) {
      const q = of[id];
      this.#goes(q);
      if (q.dead) {
        delete of[id];
        dies?.(id, q.dead);
      } else if (!q.list.length && !q.lost.length) delete of[id];
    }
  }
  // Those in the book who ought to be seen to: [{ id, worst, hope, fever }], the worst first.
  ailing(is = () => true) {
    const l = [];
    if (this.book)
      for (const id in this.book.s.of) {
        if (!is(id)) continue;
        this.#goes(this.book.s.of[id]);
        const h = this.#hope(this.book.s.of[id], 0);
        if (h?.needs) l.push({ id, ...h });
      }
    return l.sort((a, b) => a.hope - b.hope);
  }
  // The same as tend(), by name.
  tends(id, skill) {
    const q = this.book?.s.of[id];
    if (!q) return [];
    const p = { id };
    this.of.set(p, q);
    return this.tend(p, skill);
  }
  // A blow has met them and done n harm (a part of their life). weight: what was behind it. gone: what came off, from severs().
  struck(p, hit, { n, weight, wear = 0, blunt = false, gone = null }) {
    const side = LR(hit.side || (chance() < 0.5 ? -1 : 1)),
      how = blunt ? 'blunt' : hit.edge ? 'cut' : 'stab';
    if (gone) {
      this.lose(p, gone);
      // cut in two at the waist, as only the one in plate does it
      if (gone.what === 'waist') this.add(p, 'belly', 1, 'cut');
      else if (gone.what !== 'head') this.add(p, gone.what + LR(gone.side), 1, 'cut');
      return gone;
    }
    if (hit.crush)
      this.add(p, hit.part + LR(hit.crush.side), 0.7 + 0.3 * hit.crush.much, 'crush', hit.crush.bone ? 0.75 : 0.2); // prettier-ignore
    else if (hit.deep === 'shoulder') {
      this.add(p, 'arm' + LR(hit.side || 1), 1, 'cut');
      this.add(p, 'back', 0.9, 'cut');
    } else if (hit.deep === 'arm' || hit.deep === 'leg')
      this.add(p, hit.deep + side, 0.7 + 0.3 * (hit.far ?? 1), 'cut');
    else if (hit.deep === 'hand') {
      this.add(p, 'arm' + side, between(0.45, 0.65), 'cut');
      if (chance() < 0.6)
        this.lose(p, { what: 'finger', side: hit.side > 0 ? 1 : -1, n: chance() < 0.3 ? 2 : 1 });
    } else if (hit.deep === 'neck') this.add(p, 'head', 1, 'cut');
    else if (hit.part === 'leg') this.add(p, 'leg' + side, n * 0.9 + 0.12 * weight, how);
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
      else if (hit.edge && !blunt && n > 0.06 && !(wear & WEAR.helmet) && chance() < 0.12) this.lose(p, { what: 'ear', side: hit.side || (chance() < 0.5 ? -1 : 1) }); // prettier-ignore
    }
    if (!blunt && n > 0.08 && chance() < 0.3)
      this.lose(p, { what: 'scar', side: hit.side || 1, part: hit.part });
    return null;
  }
}
