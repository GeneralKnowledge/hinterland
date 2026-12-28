// What a city has put up to be looked at for ever: its cathedral, and statues of those it does not want to forget (or is told not to). Plain data, worked
// out from the seed of the world and from what has happened since, and nothing kept: the same world always says the same. minster.js shows it.
// Years are counted from the first house of the city, which was AGE years before the first day of play.
import { hash } from 'base/random.js';
import { TO } from 'base/rites.js';
import { YEAR } from 'base/world.js';
import { heavens } from 'base/moon.js';
import { past, aim, tell } from 'base/great-past.js';
import { AGE } from './fabric.js';

const { floor, min, max } = Math,
  up = s => s[0].toUpperCase() + s.slice(1);
export const yearOf = day => AGE + day / YEAR,
  // the building, so large that it fits on its ground with a square before it
  SIZE = { nave: 7.4, aisle: 2.9, arm: 2.7, bay: 4, bays: 4, choir: 1, low: 5.4, high: 12, tower: 4.8 },
  WALLED = 95; // when the city got its wall (fabric.js)

// ---------------------------------------------------------------- who ruled
// Everybody who ruled before the first day of play: { name, k, house, from, to, end: 'died' | 'overthrown', just }. names: [beginnings, endings].
// A house rules until somebody takes it from them.
export function forebears(seed, names, until = AGE) {
  const h = (i, j) => hash(floor(seed * 9973) + i, j, 2101),
    l = [];
  let y = 0,
    house = 0;
  for (let i = 0; y < until; i++) {
    const to = y + 9 + 27 * h(i, 1),
      end = h(i, 2) < 0.2 ? 'overthrown' : 'died',
      name = names[0][floor(h(i, 3) * names[0].length)] + names[1][floor(h(i, 4) * names[1].length)];
    l.push({
      name,
      k: h(i, 5),
      house,
      from: floor(y),
      to: floor(min(to, until)),
      end: to >= until ? 'died' : end,
      just: h(i, 6),
    });
    y = to;
    if (end === 'overthrown') house++;
  }
  return l;
}
// Those since. reigns: everybody who has ruled, as the court keeps them, if there is one: they end with whoever rules now.
// Without it, from what the world remembers (trade.js notes them). side: the city's; ruler: who rules now, or null.
export function since(deeds, side, ruler, reigns) {
  const l = reigns
    ? reigns
        .filter(e => e.to !== undefined)
        .map(e => ({
          name: e.name,
          k: nameKey(e.name),
          day: e.to,
          end: e.went,
          by: e.by,
          loved: e.trust > 0.6,
        }))
    : deeds
        .filter(
          e =>
            e.to === side &&
            (e.kind === 'overthrown' || ((e.kind === 'died' || e.kind === 'slain') && e.what === 'ruler')),
        )
        .sort((a, b) => a.day - b.day)
        .map(e => ({ name: e.name, k: nameKey(e.name), day: e.day, end: e.kind, by: e.by }));
  return {
    gone: l,
    now: ruler ? { name: ruler.name, k: nameKey(ruler.name), since: ruler.since, just: ruler.just } : null,
  };
}
const nameKey = s =>
  hash(
    [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 7),
    1,
    2102,
  );

// ---------------------------------------------------------------- the cathedral
// axis: [x, z] along its ground. Gives { rec, faiths, aim, prays, reigns }. faiths[0] is the one it was built for, and by its hour it was turned; a new
// house on the seat may bring another, and that one has to pray with the light where the others left it.
export function minster(seed, axis, names) {
  const h = i => hash(floor(seed * 9973), i, 2103),
    reigns = forebears(seed, names),
    faith = i => {
      const kinds = ['sun', 'moon', 'tree', 'stone', 'fire', 'lake', 'stag', 'dead'],
        to = kinds[floor(h(10 + i) * kinds.length)],
        q = h(20 + i),
        prays =
          to === 'moon'
            ? 'full moon'
            : to === 'sun'
              ? q < 0.5
                ? 'noon'
                : 'dawn'
              : q < 0.6
                ? 'dawn'
                : 'dusk';
      return { to, prays };
    },
    faiths = [{ ...faith(0), from: 0 }],
    houses = [...new Set(reigns.map(r => r.house))],
    first = 20 + floor(40 * h(1));
  for (const n of houses.slice(1)) {
    const r = reigns.find(q => q.house === n),
      was = faiths.at(-1),
      f = faith(n);
    if (h(30 + n) < 0.4 && f.to !== was.to && r.from > first) faiths.push({ ...f, from: r.from });
  }
  const at = y => reigns.find(r => r.from <= y && y < r.to) ?? reigns.at(-1),
    of = y => faiths.findLast(f => f.from <= y),
    rec = past(h(2), {
      from: first,
      to: AGE - 4,
      size: SIZE,
      clans: reigns.map(r => ({ clan: hash(floor(seed * 9973), r.house, 2104), name: r.house, from: r.from, pray: of(r.from).prays })), // prettier-ignore
      who: y => at(y).name,
      poor: y => 0.5 * hash(floor(y / 40), floor(seed * 9973), 2105),
    });
  rec.sign = faiths.at(-1).to;
  // on its front stand those who ruled while it was built
  const from = rec.parts.towers?.year ?? rec.parts.front?.year ?? AGE;
  rec.kings = reigns
    .filter(r => r.from >= first && r.from < from)
    .slice(-6)
    .map(r => ({ of: 'ruler', k: r.k, clan: hash(floor(seed * 9973), r.house, 2104), years: AGE - r.to, ...(r.end === 'overthrown' ? { head: false } : {}) })); // prettier-ignore
  const look = aim(faiths[0].prays, axis),
    now = faiths.at(-1);
  return {
    rec,
    faiths,
    first,
    reigns,
    aim: look,
    prays: now,
    hour: now === faiths[0] ? look.hour : aim(now.prays, axis).hour,
  };
}
// Whether they come today, and when: { hour, great }. Those who keep to the moon wait for it; the others come every day, and all of them every eighth.
export function service(m, day) {
  const d = floor(day);
  if (m.prays.prays === 'full moon')
    return heavens(d + m.hour).bright > 0.9 ? { hour: m.hour, great: true } : null;
  return { hour: m.hour, great: d % 8 === 0 };
}

// ---------------------------------------------------------------- the statues
// Those that stand in its square today: [{ at: 'old'|'new'|'god'|'hero', q (see base/statues.js), years, text, small }].
export function statues(m, seen, day) {
  const { reigns, rec, faiths } = m,
    now = yearOf(day),
    l = [],
    clan = n => hash(floor(rec.seed * 9973), n, 2106);
  // whoever began the cathedral. If their house was driven out, those who came after put a head of their own on the old shoulders
  const a = reigns.find(r => r.from <= m.first && m.first < r.to) ?? reigns[0],
    last = reigns.findLast(r => r.house === a.house),
    fell = last.end === 'overthrown' ? reigns.find(r => r.house === a.house + 1) : null;
  l.push({
    at: 'old',
    years: now - a.to,
    q: { of: 'ruler', k: a.k, clan: clan(a.house), ...(fell ? { head: { k: fell.k, clan: clan(fell.house) }, foot: { glyph: -5 } } : {}), chipped: true }, // prettier-ignore
    title: fell ? fell.name : a.name,
    text: fell ? `${fell.name}, who ruled from the year ${fell.from}.` : `${a.name}, who ruled from the year ${a.from} to ${a.to}, and began this house.`, // prettier-ignore
    small: fell
      ? `The head is of another stone than the body. Under the name there is an older one, hacked away: ${a.name}, who began this house in the year ${m.first}.`
      : `Set up in the year ${a.to + 2}, by those who came after. The nose is gone.`,
  });
  // whoever ruled last, or rules
  const gone = seen.gone.at(-1),
    p = seen.now,
    ago = gone ? day - gone.day : 1e9,
    who = r => ({ of: 'ruler', k: r.k, clan: r.k });
  if (gone && ago < 24) {
    const down = gone.end === 'overthrown' && ago > 0.4;
    l.push({
      at: 'new',
      years: 6,
      q: {
        ...who(gone),
        ...(down ? { down: true, shamed: true, rope: ago < 6 } : { flowers: ago < 12 ? 5 : 2 }),
      },
      title: gone.name,
      text: down ? 'The name has been hacked off.' : `${gone.name}.`,
      small: down
        ? `Everybody knows whose it was. ${gone.name} was pulled down on the day they lost the city.`
        : gone.end !== 'died'
          ? 'Killed. Somebody has laid down flowers.'
          : 'Dead not long ago. Somebody has laid down flowers.',
    });
  } else if (p) {
    const old = seen.gone.length ? null : reigns.at(-1),
      since = floor(yearOf(max(p.since, -YEAR * 3)));
    l.push({
      at: 'new',
      years: max(0.1, now - since),
      q: {
        ...who(p),
        ...(gone?.end === 'overthrown' ? { foot: { glyph: -5 } } : {}),
        flowers: p.just > 0.6 ? 2 : 0,
      },
      title: p.name,
      text: `${p.name}, who rules this city.`,
      small: `Paid for by ${p.name}.${gone?.end === 'overthrown' ? ` The block is older. ${gone.name} stood on it.` : old ? ` Before that it was ${old.name} who stood here.` : ''}`, // prettier-ignore
    });
  }
  const f = faiths.at(-1);
  l.push({
    at: 'god',
    years: now - max(f.from, m.first),
    q: { of: 'god', k: hash(floor(rec.seed * 9973), 1, 2107), sign: f.to, clan: 0.5, flowers: 4 },
    title: up(TO[f.to].one),
    text: `${up(TO[f.to].one)}, as those who pray here see it.`,
    small: f === faiths[0] ? `It has stood here since the year ${max(f.from, m.first)}.` : `Put here in the year ${f.from}. What stood here before was for ${TO[faiths.at(-2).to].one}.`, // prettier-ignore
  });
  // one who ruled nobody: from the fire the cathedral remembers, or from the year of the wall
  const fire = rec.acts.findLast(e => e.what === 'burn'),
    k = hash(floor(rec.seed * 9973), 2, 2107),
    name = m.hero;
  l.push({
    at: 'hero',
    years: now - (fire?.year ?? WALLED),
    q: { of: 'hero', k, clan: k, tool: fire ? 'staff' : 'spear', flowers: 1 },
    title: name,
    text: fire ? `${name}, who went into the fire of the year ${fire.year} four times and came out three.` : `${name}, who held the gap for a night in the year ${WALLED}, before the wall was closed.`, // prettier-ignore
    small: 'The people of the streets round about paid for it, each what they could.',
  });
  return l;
}
// The cathedral in words, for whoever looks round in it: [{ head } | { text, small }].
const LIGHT = {
  dawn: 'They pray in the morning, when the sun has just cleared the roofs. Then it stands behind the altar and falls through the coloured glass on whoever has come.',
  dusk: 'They pray before evening, while the sun is still over the roofs. Then it stands behind the altar and falls through the coloured glass on whoever has come.',
  noon: 'They pray at noon, when the light comes down from high up in the middle.',
  'full moon': 'They pray in the night of the full moon, when it stands behind the altar.',
};
export function pages(m) {
  const [f] = m.faiths,
    now = m.prays,
    l = [
      {
        text: LIGHT[now.prays],
        small: f === now ? 'Those who built it waited for that hour, and set out the walls by it.' : '',
      },
    ];
  if (f !== now)
    l[0] = {
      text: `It was built for ${TO[f.to].one}, and turned so that the light comes through the glass ${{ dawn: 'in the morning', dusk: 'before evening', noon: 'at noon', 'full moon': 'when the moon is full' }[f.prays]}.`, // prettier-ignore
      small: f.prays === now.prays ? `Those who pray here now pray to ${TO[now.to].one}, and at the same hour.` : `Those who pray here now pray to ${TO[now.to].one}, and at another hour. By then the glass is dark.`, // prettier-ignore
    };
  l.push({ head: 'Who built it' });
  for (const t of tell(m.rec)) l.push({ text: `In the year ${t.year}: ${t.text}.`, small: `Under ${t.by}.` });
  return l;
}
