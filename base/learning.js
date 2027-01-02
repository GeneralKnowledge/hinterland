// What a wild people learns from those it has taken. Whoever lives by force finds out sooner or later what force alone cannot do: a blade that bends, a wound that stinks,
// a wall. They do not ask what the matter is, they ask who would know; and that one they fetch. At first it is somebody on a rope who is shouted at until the iron is hot.
// But nobody can be taught by somebody they only shout at, and nobody can go on teaching people they do not know. So both of them change: the band can do something it
// could not do before, and does it in its own way; and whoever taught it sits by the same fire, eats the same, and one day does not look at the road any more.
//
// Part of base/bands.js. Those who are kept are in b.folk.kept (folkways.js), like all the others who are; here they have also `knows`: which of MINDS. Somebody who has stayed for good has
// it still, in b.men: { knows, half: true }. Of the band only this is kept: b.lore: { what: 0..1, how well they can do it }, b.odd: { what: how they do it, which is never quite as they were told }.
// Chance comes from the stream 'learning', so that no band's other days fall differently because of it.
import { because } from './ledger.js';
import { hash } from './random.js';
import { number } from './campday.js';

const { max, min, floor } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  tidy = v => Math.round(v * 1000) / 1000,
  FAR = 4200, // how far they go for one
  HOLDS = 3, // of such people at once
  SEEK = 0.012, // a day, for a band that is out for it
  KNOWN = 0.5; // from here on they can do it

// who: whom they fetch; can: what the band can do then; want(b, c): what makes them think of it; does: what that one is kept for; odd: how they do it
export const MINDS = {
  smith: { who: 'a smith', can: 'forge iron that holds', does: 'teach them iron', want: b => 0.22 + 0.35 * b.folk.admire.force + 0.3 * +(b.folk.lost > 0) + 0.2 * b.folk.admire.craft, odd: ['They hammer only while somebody screams, because the first blade that held was made like that.', 'Every blade is given something to drink before it may be used.', 'They will not use the same hammer twice in one day.'] }, // prettier-ignore
  healer: { who: 'a healer', can: 'close a wound', does: 'sew them up', want: b => 0.3 + 0.35 * +(b.folk.lost > 0) + 0.3 * +b.men.some(m => m.hp < 0.6) + 0.1 * b.folk.admire.mercy, odd: ['They wash every wound three times, and then bite the one who washed it.', 'Whoever is sewn up keeps the thread in their mouth until it is over, and wears it afterwards.', 'They boil the knives, and drink the water.'] }, // prettier-ignore
  builder: { who: 'a master builder', can: 'get over a wall', does: 'draw walls in the sand for them', want: b => 0.1 + 0.3 * b.folk.admire.force + 0.35 * +!!b.horde + 0.2 * b.folk.admire.craft, odd: ['They build each ladder twice and burn the worse one.', 'They measure everything in the length of one dead man’s arm.', 'They have built a piece of wall in the wood, only to run at it.'] }, // prettier-ignore
  farmer: { who: 'somebody who knows seed', can: 'grow their own bread', does: 'plant for them', want: b => 0.2 + 0.6 * +(b.food < b.men.length) + 0.2 * b.folk.live.till, odd: ['They guard the field at night with torches, so that nobody can steal the growing.', 'They shout at the barley, and it has come up, so they go on.', 'Nobody may cut the first ear but the worst runner.'] }, // prettier-ignore
  soldier: { who: 'a sergeant', can: 'stand in a line', does: 'drill them', want: b => 0.2 + 0.4 * b.folk.admire.force + 0.3 * b.folk.admire.order + 0.25 * +(b.folk.lost > 0), odd: ['They march in step, and bark at every fourth one.', 'They stand in a line until the first of them laughs, and then they run.', 'Their orders are all one word, and it is the sergeant’s name.'] }, // prettier-ignore
  clerk: { who: 'a clerk of the court', can: 'say who is who behind the walls', does: 'tell them how a city is ruled', want: b => 0.15 + 0.4 * b.folk.admire.cunning + 0.3 * +!!b.horde + 0.15 * b.folk.admire.wonder, odd: ['They have a seal made of a hoof, and press it on everything.', 'They write lists of what they have, and eat them when they are done.', 'They hold court on a fallen tree, with somebody for the king, and hit him.'] }, // prettier-ignore
};

export class Learning {
  constructor(bands) {
    this.bands = bands;
  }
  r() {
    return this.bands.trade.r('learning');
  }
  #note(b, kind, o, day) {
    return this.bands.trade.ledger?.note(kind, floor(day), b.x, b.z, { by: b.id, w: 1, ...o });
  }
  // How well a band can do something, and whether that is enough to count on.
  much(b, what) {
    return b?.lore?.[what] ?? 0;
  }
  can(b, what) {
    return this.much(b, what) >= KNOWN;
  }
  // Those who taught them, held or not.
  teachers(b) {
    return [...b.folk.kept, ...b.men].filter(m => m.knows);
  }
  // Whether these are people who would fetch somebody: not the kind ones, and not those who want to be left alone.
  seeks(b) {
    const F = b.folk,
      a = F?.admire;
    return !!a && b.men.length > 3 && !b.first && !b.holds && !b.raid && !b.away && a.mercy < 0.35 && (b.ways.ate > 0 || b.ways.cruel > 0 || b.horde || F.says.belong?.is === 'taken' || F.says.strangers?.is === 'keeps' || a.force > 0.3); // prettier-ignore
  }
  day(b, day) {
    this.#learns(b, day);
    if (b.lore) this.#uses(b, day);
    if (this.seeks(b) && !this.bands.held(b) && this.r() < SEEK * (b.horde ? 3 : 1)) this.fetch(b, day);
  }
  #learns(b, day) {
    const had = this.teachers(b);
    if (!had.length && !b.lore) return;
    const lore = (b.lore ??= {}),
      a = b.folk.admire;
    for (const m of had) {
      if (m.out) continue;
      const was = lore[m.knows] ?? 0;
      // what is beaten out of somebody is soon told and badly learned; whoever has stopped looking at the road teaches
      lore[m.knows] = tidy(clamp(was + 0.009 * (0.35 + (m.half ? 1 : m.bond)) * (1 + 0.3 * a.cunning + 0.3 * a.craft))); // prettier-ignore
      if (!m.half) m.bond = tidy(clamp(m.bond + 0.005)); // nobody shouts at them any more, as soon as there is something to show for it
      if (was < KNOWN && lore[m.knows] >= KNOWN) {
        const l = MINDS[m.knows].odd;
        (b.odd ??= {})[m.knows] = floor(l.length * hash(number(b.id), m.knows.length, 2141));
        const e = this.#note(b, 'learned it', { to: m.from, name: m.n, soul: m.i, what: m.knows, odd: b.odd[m.knows], w: 2, why: because(m.why) }, day); // prettier-ignore
        b.ways.because.lore = e?.id;
        a.craft = clamp(a.craft + 0.08, -1, 1);
      }
    }
    // without anybody who really knows it, it goes as it came
    for (const k in lore) if (!had.some(m => m.knows === k)) lore[k] = tidy(max(0, lore[k] - (lore[k] >= KNOWN ? 0.0004 : 0.003))); // prettier-ignore
  }
  #uses(b, day) {
    if (this.can(b, 'healer')) for (const m of b.men) m.hp = min(1.1, m.hp + 0.15);
    if (this.can(b, 'farmer') && floor(day) % 96 < 72) b.food = min(b.food + 0.3 * b.men.length, 7 * b.men.length); // prettier-ignore
  }
  // They go and get one. Where it is known who really lives somewhere nobody is made up for it, so they go elsewhere. True if somebody came back with them.
  fetch(b, day = this.bands.day) {
    const { bands } = this,
      { trade } = bands,
      F = b.folk,
      has = new Set(this.teachers(b).map(m => m.knows));
    if (F.kept.filter(m => m.knows).length >= HOLDS) return false;
    const l = Object.keys(MINDS).filter(k => !has.has(k) && this.much(b, k) < 0.9).map(k => [k, MINDS[k].want(b) + 0.35 * this.r()]); // prettier-ignore
    if (!l.length) return false;
    const [what] = l.reduce((x, y) => (y[1] > x[1] ? y : x)),
      d = n => Math.hypot(n.x - b.x, n.z - b.z),
      at = trade.set.nodes
        .filter(
          n =>
            (what === 'clerk'
              ? n.kind === 'city'
              : n.kind === (what === 'farmer' ? 'farm' : 'town') ||
                (n.kind === 'city' && what !== 'farmer')) &&
            d(n) < FAR * (what === 'clerk' ? 2.5 : 1) &&
            trade.s.nodes[n.id].folk > 6 &&
            !trade.residents.own(n.id) &&
            !trade.near(n.x, n.z),
        ) // prettier-ignore
        .sort((p, q) => d(p) - d(q))[floor(this.r() * 1.8)];
    if (!at) return false;
    // at a court it may be somebody whom everybody knows
    const court = what === 'clerk' && this.r() < 0.5 ? trade.courts[trade.s.nodes[at.id].side] : null,
      great = court && ['ear', 'judge', 'coin'].map(k => court.holder(k)).find(p => p && !p.you && p !== court.lord && court.age(p) > 20), // prettier-ignore
      soul = great && court.soul(great);
    // some have seen them coming
    if (this.r() < 0.3) {
      const e = this.#note(b, 'came for somebody', { to: at.id, what }, day);
      bands.shun(b, at.id, day + 20, e);
      return false;
    }
    const m = great ? { ...trade.man(1, { n: great.name }), from: at.id, why: 'taken', since: floor(day) } : bands.taken(at.id, 'taken', day); // prettier-ignore
    if (!m) return false;
    const post = great && court.post(great);
    if (great) court.dies(great, 'taken');
    const e = this.#note(b, 'took for what they know', { to: at.id, name: m.n, soul: soul ?? m.i, ...(soul && { now: m.i }), what, post: post ?? undefined, w: great ? 3 : 2, why: because(b.ways.because.ate) }, day); // prettier-ignore
    F.kept.push({ i: m.i, n: m.n, from: at.id, since: floor(day), bond: 0, does: MINDS[what].does, knows: what, why: e?.id }); // prettier-ignore
    bands.shun(b, at.id, day + 30, e);
    trade.crime(trade.s.nodes[at.id].side, b.id, at.x, at.z, 0.5, undefined, e);
    bands.onChange(b, 'ways');
    return true;
  }
}
