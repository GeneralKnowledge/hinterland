// The weather of a land, one for everybody under it: what falls and when, how long it has been dry, what the year does to the corn. All of it follows from
// the day and the number of the world, like the snow (snow.js), so nobody keeps or saves it, whoever asks gets the same answer, and yesterday
// can be asked for as well as today. It knows nothing of anybody's deeds. A year has a dry spell in it or not; the other days are wet or dry by chance, and a
// wet day is followed by another more often than a dry one.
//   wet(day, seed)       when it rains or snows that day: [{ from, to, hard }] in parts of the day from dawn; [] if it stays dry
//   dry(day, seed)       for how many days nothing has fallen, 0 on a wet one
//   drought(day, seed)   { day, since, until } while people speak of one: more than DRY dry days in the half of the year when corn grows; else null
//   lost(day, seed)      how many such days the corn has had by then, this year's until the harvest, and after it still those of the last one
//   crop(day, seed)      0.45..1.2: what a field gives now, by the last harvest, and from the second season on by how this year's stands
//   heaven(date, seed)   how the sky looks at that hour, a name in KINDS (air.js)
//   quarter(day, seed)   the season that day is in, taken together, for what is reckoned by seasons: { rain, cold, dry, flood, hard }
import { hash } from './random.js';
import { YEAR } from './world.js'; // which asks this file in turn: nothing here may use it before both are read
import { falls } from './snow.js';

const { floor, min, max } = Math,
  known = new Map(),
  half = () => YEAR / 2; // from the first of spring to the harvest
export const DRY = 8;

function year(y, seed) {
  const key = y + ' ' + seed;
  let o = known.get(key);
  if (o) return o;
  if (known.size > 60) known.clear();
  const h = (d, q) => hash(y * 131 + d, (seed % 9973) + q, 1790),
    from = floor(34 * h(0, 1)),
    spell = h(0, 0) < 0.45 ? { from, to: from + 12 + floor(34 * h(0, 2) ** 1.5) } : null,
    snow = falls(y, seed),
    days = [];
  let was = h(0, 3) < 0.35;
  for (let d = 0; d < YEAR; d++) {
    const inside = spell && d >= spell.from && d < spell.to,
      ends = spell && d >= spell.to && d < spell.to + 2, // when it breaks, it pours
      l = [];
    if ((was = !inside && h(d, 4) < (ends ? 0.8 : was ? 0.45 : d < half() ? 0.34 : 0.28)))
      for (let k = 0, n = 1 + (h(d, 5) < 0.4), at = 0.6 * h(d, 6); k < n && at < 0.95; k++) {
        const to = min(1, at + 0.12 + 0.3 * h(d, 7 + k));
        l.push({
          from: at,
          to,
          hard: h(d, 9 + k) < (d >= 20 && d < 62 ? 0.3 : 0.05) || (ends && !k) ? 1 : 0,
        });
        at = to + 0.1 + 0.3 * h(d, 11 + k);
      }
    for (const f of snow)
      if (f.from < d + 1 && f.from + f.lasts > d) {
        l.push({ from: max(0, f.from - d), to: min(1, f.from + f.lasts - d), hard: 0 });
        was = true;
      }
    days.push(l);
  }
  known.set(key, (o = { days, spell, snow }));
  return o;
}
const at = (day, seed) => {
  day = floor(day);
  const y = floor(day / YEAR);
  return [year(y, seed), day - y * YEAR, y];
};
export function wet(day, seed = 0) {
  const [o, d] = at(day, seed);
  return o.days[d];
}
export function dry(day, seed = 0) {
  let n = 0;
  while (n < 90 && !wet(day - n, seed).length) n++;
  return n;
}
export function drought(day, seed = 0) {
  const n = dry(day, seed),
    [o, d] = at(day, seed);
  if (n <= DRY || d >= half()) return null;
  const { spell } = o;
  return {
    day: n,
    since: floor(day) - n + 1,
    until: spell && d < spell.to ? floor(day) - d + spell.to : null,
  };
}
export function lost(day, seed = 0) {
  const [o, d, y] = at(day, seed),
    to = min(d, half() - 1);
  o.lost ??= [];
  if (o.lost[to] === undefined) {
    let n = 0,
      run = dry(y * YEAR - 1, seed);
    for (let k = 0; k < half(); k++) {
      run = o.days[k].length ? 0 : run + 1;
      o.lost[k] = n += run > DRY;
    }
  }
  return o.lost[to];
}
export function crop(day, seed = 0) {
  const d = ((floor(day) % YEAR) + YEAR) % YEAR,
    n = lost(d < YEAR / 4 ? floor(day) - d - 1 : day, seed);
  return max(0.45, min(1.2, 1.2 - 0.027 * n));
}
export function heaven(date, seed = 0) {
  const day = floor(date),
    f = date - day,
    l = wet(day, seed);
  let near = 1;
  for (const r of l) {
    if (f >= r.from && f < r.to) return r.hard ? 'storm' : 'rain';
    near = min(near, f < r.from ? r.from - f : f - r.to);
  }
  const p = hash(day * 7 + floor(f * 7), (seed % 9973) + 3, 1791),
    chance = (d, q) => hash(d, (seed % 9973) + q, 1792),
    cold = day - YEAR * floor(day / YEAR) >= half();
  // cloud hangs low before and after rain
  if (near < 0.07) return p < 0.5 ? 'low' : 'broken';
  // On a still night after rain the ground gives up its wet: fog that the sun takes some hours to clear, mist after it, or mist alone. More of it from the harvest on.
  const dawn = f > 0.5 ? day + 1 : day,
    h = date - dawn,
    damp = wet(dawn - 1, seed).length > 0,
    fog = (damp ? 0.24 : 0.05) * (cold ? 1.5 : 0.7),
    c = f < 0.5 && l.some(r => r.from < f) ? 1 : chance(dawn, 0), // rain since dawn has washed it away
    lifts = 0.07 + 0.13 * chance(dawn, 1);
  if (h > -0.1 && h < lifts + 0.06 && c < fog) return h < lifts ? 'fog' : 'misty';
  if (h > -0.07 && h < 0.13 && c < fog + (damp ? 0.35 : 0.08)) return 'misty';
  if (drought(day, seed)) return p < 0.75 ? 'clear' : 'fair';
  if (chance(day, 2) < (l.length ? 0.22 : 0.05) * (cold ? 1.5 : 0.7)) return 'low'; // a grey day
  return p < 0.25 ? 'clear' : p < (l.length ? 0.6 : 0.78) ? 'fair' : 'broken';
}
export function quarter(day, seed = 0) {
  const [o, d, y] = at(day, seed),
    long = YEAR / 4,
    k = floor(d / long);
  let n = 0;
  for (let i = k * long; i < (k + 1) * long; i++) n += o.days[i].length > 0;
  const gone =
      lost(y * YEAR + (k + 1) * long - 1, seed) - (k && k < 2 ? lost(y * YEAR + k * long - 1, seed) : 0),
    snow = l => l.reduce((a, f) => a + (f.line < 0 ? f.lies : 0.3 * f.lies), 0),
    dry = k < 2 && gone > 13,
    cold = k === 3 ? snow(o.snow) : 0;
  return {
    rain: dry ? max(0.35, 0.75 - 0.025 * gone) : min(1.15, 0.85 + 0.035 * max(0, n - 3)),
    cold: k === 3 ? (cold > 7.5 ? 2 : 0.8 + 0.07 * cold) : 1,
    dry,
    hard: cold > 7.5,
    flood: !dry && ((k === 0 && n + 0.8 * snow(year(y - 1, seed).snow) > 12.8) || (k === 2 && n > 11)),
  };
}
