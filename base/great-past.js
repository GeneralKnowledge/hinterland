// How a great building comes about: what was done to it, year by year, by whom and why. The record it fills is what great.js draws, and tell() says it in
// words. Nothing here is random except through `r`, so the same years give the same building.
//   who: { clan: 0..1, name: whose stone and shapes, by: the person who paid }   skill grows by itself with the years
import { hash } from './random.js';
import { heavens } from './moon.js';

const { min, max } = Math,
  skill = year => min(1, max(0, year / 260)), // after two and a half centuries they can do anything
  mine = (who, year, more) => ({
    year,
    clan: who.clan,
    skill: skill(year),
    by: who.by,
    of: who.name,
    pray: who.pray,
    ...more,
  }),
  each = (rec, f) => Object.values(rec.parts).forEach(f),
  whole = p => (p.done ?? 1) >= 1;

// When a faith prays decides how its great church stands: the builders wait for the hour, look where the light comes from, and put the altar and its tall
// windows there, so that it falls through the glass on those who came. By then the sun must be over the roofs, and still low enough to reach far in.
// pray: 'dawn', 'dusk', 'full moon', 'noon' (from straight above: a ring of windows under a dome) or 'new moon' (no light at all: the windows are blind).
// axis: [x, z] along the plot; streets leave only its two ends to choose from. Gives { to: 1 | -1, hour, off, up }: which end the altar is at, the
// time of day the light is in line, by how many radians it still misses, and how high it stands.
const HOURS = {
  dawn: [0.05, 0.17],
  dusk: [0.47, 0.59],
  'full moon': [0.66, 0.98],
  noon: [0.32, 0.32],
  'new moon': [0.75, 0.75],
};
export function aim(pray, axis) {
  const [a, b] = HOURS[pray] ?? HOURS.dawn;
  let best = null;
  for (let i = 0; i <= 60; i++) {
    const hour = a + ((b - a) * i) / 60,
      [x, y, z] = heavens(hour)[pray === 'full moon' ? 'moon' : 'sun'],
      l = Math.hypot(x, z) || 1;
    for (const to of [1, -1]) {
      const off = Math.acos(min(1, max(-1, ((x * axis[0] + z * axis[1]) * to) / l))),
        up = Math.asin(y),
        bad = off + 1.2 * Math.abs(up - 0.4) + (up < 0.25 || up > 0.7 ? 1 : 0);
      if (!best || bad < best.bad) best = { to, hour, off, up, bad };
    }
  }
  return best;
}
export const begin = (seed, size) => ({ seed, use: 'church', size, parts: {}, acts: [] });

// Everything one can do to such a building. Each returns whether it could be done; what it did is in rec.acts.
export const DO = {
  // a plain hall: one room, small windows
  found: (rec, y, who) => ((rec.parts.nave = mine(who, y, { high: rec.size?.high ?? 12.5 })), true),
  // a castle's hall, to be held against others
  fort(rec, y, who) {
    const own = mine(who, y, { born: 'castle' });
    rec.use = 'castle';
    rec.parts.nave = { ...own, high: (rec.size?.high ?? 12.5) * 0.9, war: own };
    return true;
  },
  aisles: (rec, y, who) =>
    !rec.parts.aisles && rec.use === 'church' && ((rec.parts.aisles = mine(who, y)), true),
  arms(rec, y, who) {
    if (rec.parts.transept) return false;
    const own = mine(who, y, { high: rec.parts.nave.high });
    rec.parts.transept = rec.use === 'castle' ? { ...own, born: 'castle', war: own } : own;
    return true;
  },
  // the end where the altar is, higher than what is there; an old one goes for it
  choir(rec, y, who) {
    if (rec.use !== 'church' || (rec.parts.choir && skill(y) - rec.parts.choir.skill < 0.3)) return false;
    rec.parts.choir = mine(who, y, {
      high: rec.parts.nave.high + (skill(y) > 0.5 ? 1.5 : 0),
      ...(who.pray === 'new moon' ? { fill: 'blind' } : {}),
    });
    return true;
  },
  // over the middle: a tower with a spire, or a dome
  middle(rec, y, who, r = 0.5) {
    if (!rec.parts.transept || rec.parts.crossing) return false;
    const own = mine(who, y, { up: 6 + 3 * r });
    rec.parts.crossing =
      rec.use === 'castle'
        ? { ...own, born: 'castle', war: own }
        : who.pray === 'noon' && skill(y) > 0.3
          ? { ...own, kind: 'dome' }
          : own;
    return true;
  },
  front(rec, y, who) {
    if (rec.use !== 'church' || rec.parts.front) return false;
    rec.parts.front = mine(who, y);
    return true;
  },
  // the money seldom lasts for both
  towers(rec, y, who, r = 0.5) {
    if (rec.parts.towers) return false;
    const own = mine(who, y, { up: 5 + 4 * r, each: [{}, r < 0.55 ? { done: 0.55 + 0.35 * r } : {}] });
    if (rec.use === 'castle') Object.assign(own, { up: 4, each: [{}, {}], born: 'castle', war: { ...own } });
    rec.parts.towers = own;
    return true;
  },
  rounds(rec, y, who, r = 0.5) {
    if (rec.use !== 'castle' || rec.parts.rounds) return false;
    rec.parts.rounds = mine(who, y, { cap: r < 0.5 });
    return true;
  },
  finish(rec, y, who) {
    const t = rec.parts.towers,
      i = t?.each?.findIndex(e => (e.done ?? 1) < 1) ?? -1;
    if (i < 0) return false;
    t.each[i] = { ...mine(who, y), done: 1 };
    return true;
  },
  // whoever rules lives here now: the windows are walled up, the roofs come off for men to stand on, the spire is cut down
  castle(rec, y, who) {
    if (rec.use === 'castle') return false;
    rec.use = 'castle';
    const own = mine(who, y);
    each(rec, p => {
      p.war = own;
      p.fill = 'slit';
      p.filled = own;
      p.spired = true;
      p.lost = 0;
    });
    return true;
  },
  // and it is a house for prayer again: slits are cut open, wide and high, in the manner of that day; the battlements stay
  church(rec, y, who) {
    if (rec.use === 'church') return false;
    rec.use = 'church';
    const own = mine(who, y);
    each(rec, p => {
      p.opened = own;
      p.keeps = p.war; // the teeth of the wall may stay: they harm nobody
      delete p.fill;
      delete p.filled;
    });
    // a roof over the middle at least, or it rains on them
    for (const k of ['nave', 'choir']) if (rec.parts[k]) delete rec.parts[k].war;
    return true;
  },
  burn(rec, y, who, r = 0.5) {
    const k = r < 0.4 ? 'nave' : r < 0.7 ? 'choir' : 'aisles',
      p = rec.parts[k];
    if (!p) return false;
    p.lost = min(0.8, (p.lost ?? 0) + 0.35 + 0.3 * r);
    return k;
  },
  mend(rec, y, who) {
    let any = false;
    each(rec, p => {
      if ((p.lost ?? 0) < 0.03) return;
      p.lost = 0;
      p.mended = mine(who, y);
      any = true;
    });
    return any;
  },
  // nobody comes: rain gets in, and those who build near by know where good stone is
  leave(rec, y, who, r = 0.5) {
    each(rec, p => (p.lost = min(0.85, (p.lost ?? 0) + 0.12 + 0.2 * r)));
    rec.use = 'ruin';
    return true;
  },
};
export function act(rec, what, year, who, r = 0.5) {
  if (what !== 'found' && what !== 'fort' && !rec.parts.nave) return false;
  if (rec.use === 'ruin' && what !== 'mend' && what !== 'leave') return false;
  const was = rec.use === 'ruin' ? 'church' : rec.use,
    did = DO[what](rec, year, who, r);
  if (!did) return false;
  if (what === 'mend' && rec.use === 'ruin') rec.use = rec.before ?? 'church';
  if (what === 'leave') rec.before ??= was;
  rec.acts.push({ year, what, by: who.by, of: who.name, ...(typeof did === 'string' ? { part: did } : {}) });
  return true;
}
// A likely life for one, from year `from` to year `to`. clans: [{ clan, name, from }], whoever leads from that year on; who(year, clan) names a
// person. poor(year): 0..1, how little there is. start: 'found' or 'fort'. turns: how often power and faith changed, as { year, what: 'castle'|'church' }.
export function past(
  seed,
  { from = 0, to = 320, clans, who = () => null, poor = () => 0.3, start = 'found', turns = [], size } = {},
) {
  const rec = begin(seed, size),
    r = (i, j = 0) => hash(Math.floor(seed * 9973) + i, j, 1950),
    lead = y => {
      const c = [...clans].reverse().find(q => q.from <= y) ?? clans[0];
      return { ...c, by: who(y, c) };
    },
    next = () =>
      rec.use === 'castle' ? ['arms', 'middle', 'rounds', 'towers'] : ['aisles', 'arms', 'choir', 'middle', 'front', 'towers', 'finish', 'choir']; // prettier-ignore
  let y = from,
    n = 0;
  act(rec, start, from, lead(from));
  for (const t of [...turns, { year: to + 1 }]) {
    for (;;) {
      y += 18 + 30 * r(n, 1) * (1 + poor(y));
      n++;
      if (y >= min(t.year, to)) break;
      const Y = Math.floor(y),
        M = Math.min(to, Y + 3 + Math.floor(9 * r(n, 4)));
      if (r(n, 2) < 0.13) act(rec, 'burn', Y, lead(Y), r(n, 3)) && act(rec, 'mend', M, lead(M));
      else if (r(n, 2) > poor(Y) * 0.6 + 0.1) next().some(k => act(rec, k, Y, lead(Y), r(n, 5)));
    }
    if (t.year <= to) {
      y = t.year;
      act(rec, t.what, t.year, lead(t.year));
    }
  }
  return rec;
}

// ---------------------------------------------------------------- what is known of it
const SAY = {
  found: 'a plain hall, for whoever would come',
  fort: 'a hall with thick walls, to be held',
  aisles: 'a lower room along each side, when they no longer fitted in',
  arms: 'an arm to either side',
  choir: 'the end by the altar, higher than anybody had dared before',
  middle: 'a tower over the middle',
  front: 'a new front, with the great door',
  towers: 'the two towers at the front',
  finish: 'the second tower, at last',
  rounds: 'round towers at the far corners',
  castle: 'the windows walled up, the roofs taken off and battlements put on. Whoever ruled lived here now',
  church: 'the slits cut open and filled with coloured glass. It was a church',
  burn: 'fire',
  mend: 'what was broken put right',
  leave: 'nobody came any more, and the roof was let go',
};
// Lines, oldest first: { year, text, by, of }.
const AGAIN = {
  choir: 'the end by the altar built over again, higher still',
  front: 'another front before the old one',
};
export const tell = rec =>
  rec.acts.map((a, i) => ({
    year: a.year,
    by: a.by,
    of: a.of,
    text:
      a.what === 'church' && rec.acts.slice(0, i).some(q => q.what === 'castle')
        ? 'the stone taken out of the windows again. It was a church once more'
        : a.what === 'middle' && rec.parts.crossing?.kind === 'dome'
          ? 'a dome over the middle'
          : a.what === 'burn'
            ? `fire. It took the roof of the ${a.part}`
            : AGAIN[a.what] && rec.acts.slice(0, i).some(q => q.what === a.what)
              ? AGAIN[a.what]
              : SAY[a.what],
  }));
// How grand it is, 0..1: what it takes to be proud of it, and to keep it standing.
export const grand = rec => min(1, Object.values(rec.parts).filter(whole).length / 7);
