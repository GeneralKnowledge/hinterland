// Who had a house before those who have it now, and what is left of them round it. Nothing here is drawn (belongings.js does that) and nothing is
// saved: the same facts always give the same past, up to the first day of play.
//   People need things done: somewhere to sit, a dry way to the door, a roof for the hens. For each they first look at what lies there already, and
//   take it if it will do at all; only then do they make something. Whoever leaves takes what can be carried, and leaves the rest to the next.
//   So a plank that a carter laid over the mud may hold up beans two households later, and the side of the cart keeps the rain off the wood.
// household { id, trade, from, to, means, why }     from and to are years, negative before the first day; `to` is null for those who are there now
// thing     { id, what, job, side, last, past: [{ year, by, did, job, why }], of }
//           job null: it lies idle. did: made, used, broke, mended, took, moved, left. of: the thing it was made from. idle: for how many years by now
import { hash } from './random.js';

const { floor, min, max } = Math;

// What there is, how many years it lasts out of doors, whether it is too heavy to take along, and how well it does what it is asked to do.
export const STUFF = {
  plank: { last: 28, does: { bridge: 0.85, seat: 0.75, board: 0.7, cover: 0.5, shelter: 0.45, table: 0.45 } },
  cartside: { last: 34, does: { shelter: 0.85, cover: 0.8, board: 0.7, bridge: 0.7, table: 0.5 } },
  door: { last: 36, does: { cover: 0.85, table: 0.8, shelter: 0.75, bridge: 0.72, board: 0.5 } },
  table: { last: 36, does: { table: 1, cover: 0.6, shelter: 0.6, board: 0.5, bridge: 0.45 } },
  rack: { last: 22, does: { climb: 0.9, board: 0.5, shelter: 0.45, bridge: 0.35 } },
  wheel: { last: 42, does: { climb: 0.8, prop: 0.3 } },
  shaft: { last: 26, does: { line: 0.9, prop: 0.85, climb: 0.6 } },
  barrel: { last: 24, does: { rain: 0.95, herbs: 0.7, shelter: 0.6, water: 0.6, seat: 0.5 } },
  crate: { last: 13, does: { herbs: 0.65, shelter: 0.6, seat: 0.55 } },
  boat: { last: 48, heavy: 1, does: { shelter: 0.95, herbs: 0.6, seat: 0.35 } },
  net: { last: 10, does: { climb: 0.7 } },
  stump: { last: 18, does: { chop: 1, seat: 0.8 } },
  cauldron: { last: 70, does: { herbs: 0.75, water: 0.55, rain: 0.5 } },
  plough: { last: 44, heavy: 1, does: {} },
  millstone: { last: 1e9, heavy: 1, does: { step: 0.95, seat: 0.7, table: 0.5 } },
  block: { last: 1e9, heavy: 1, does: { step: 0.9, seat: 0.75 } },
  trough: { last: 1e9, heavy: 1, does: { water: 1, herbs: 0.8, rain: 0.45, seat: 0.3 } },
};
// What has to be done round a house: where, and what somebody makes for it who finds nothing. need(o): how likely that household wants it.
export const JOBS = {
  chop: { where: 'yard', make: 'stump', need: () => 0.8 },
  seat: { where: 'front', make: 'plank', need: o => 0.55 + 0.3 * (o.old > 0) },
  step: { where: 'door', make: 'block', need: () => 0.3 },
  bridge: { where: 'mud', make: 'plank', need: o => (o.sand ? 0 : 0.4) },
  rain: { where: 'corner', make: 'barrel', need: o => (o.sand ? 0.25 : 0.6) },
  cover: { where: 'wood', make: null, need: o => (o.sand ? 0.2 : 0.75) },
  herbs: { where: 'wall', make: 'crate', need: o => 0.3 + 0.35 * (o.women > 0) },
  climb: { where: 'wall', make: 'shaft', need: o => (o.sand ? 0.1 : 0.4) },
  shelter: { where: 'back', make: 'crate', need: o => (/farmer|shepherd|miller/.test(o.trade) ? 0.8 : 0.35) },
  water: { where: 'back', make: 'trough', need: o => (/farmer|shepherd|carter/.test(o.trade) ? 0.75 : 0.12) },
  line: { where: 'yard', make: 'shaft', need: o => 0.25 + 0.12 * min(4, o.heads ?? 2) },
  table: { where: 'side', make: 'plank', need: o => (/baker|butcher|potter|weaver|fisher|healer|tanner/.test(o.trade) ? 0.7 : 0.22) }, // prettier-ignore
  board: { where: 'window', make: 'plank', need: o => 0.32 - 0.3 * (o.means ?? 0.4) },
  prop: { where: 'lean', make: 'shaft', need: o => 0.28 - 0.25 * (o.means ?? 0.4) },
};
// What people of a trade have about them, and how often some of it stays behind.
const KITS = {
  farmer: { plough: 0.35, cartside: 0.3, trough: 0.35, shaft: 0.4, rack: 0.2 },
  carter: { wheel: 0.8, cartside: 0.7, shaft: 0.6, plank: 0.4 },
  cooper: { barrel: 0.8, crate: 0.3, plank: 0.4 },
  fisher: { net: 0.6, boat: 0.4, rack: 0.4, crate: 0.4 },
  miller: { millstone: 0.75, crate: 0.3, wheel: 0.2 },
  mason: { block: 0.85, trough: 0.4, plank: 0.3 },
  smith: { cauldron: 0.6, trough: 0.45, wheel: 0.35, shaft: 0.3 },
  weaver: { rack: 0.6, barrel: 0.35, table: 0.3 },
  tanner: { rack: 0.6, barrel: 0.6, trough: 0.4 },
  potter: { crate: 0.6, rack: 0.45, wheel: 0.2 },
  shepherd: { trough: 0.5, shaft: 0.5, rack: 0.3 },
  woodcutter: { stump: 0.7, plank: 0.6, shaft: 0.6, cartside: 0.2 },
  carpenter: { plank: 0.8, door: 0.6, table: 0.4, shaft: 0.3 },
  baker: { table: 0.5, trough: 0.35, crate: 0.4 },
  hunter: { rack: 0.6, shaft: 0.5, crate: 0.2 },
  healer: { cauldron: 0.6, crate: 0.4, rack: 0.3 },
  brewer: { barrel: 0.8, cauldron: 0.4, trough: 0.3 },
  trader: { crate: 0.7, cartside: 0.4, barrel: 0.4, table: 0.2 },
  charcoal: { cartside: 0.4, shaft: 0.5, stump: 0.4 },
  labourer: { crate: 0.3, plank: 0.3 },
  guard: { crate: 0.25, plank: 0.2 },
};
export const TRADES = Object.keys(KITS);
// What the game's many keepers of people call their work, in the words above.
const SAME = [
  [/farm|sow|field|reap|villein|landlord/, 'farmer'], [/fish/, 'fisher'], [/mill/, 'miller'], [/smith|armour/, 'smith'], [/weav|spin|dye|tailor|cobbl/, 'weaver'],
  [/hunt|trap|bow/, 'hunter'], [/wood|forest|fell/, 'woodcutter'], [/cart|porter|drover|groom/, 'carter'], [/mason|quarr|build|dig|mine/, 'mason'], [/coop/, 'cooper'],
  [/pot/, 'potter'], [/shep|herd|goat/, 'shepherd'], [/bak|cook/, 'baker'], [/heal|herb|priest|faith/, 'healer'], [/ale|brew|inn|tavern|hawk/, 'brewer'],
  [/trad|merch|chandl|reckon/, 'trader'], [/coal/, 'charcoal'], [/tan|leather/, 'tanner'], [/carp|joiner/, 'carpenter'], [/guard|soldier|watch/, 'guard'],
]; // prettier-ignore
export const tradeOf = job => (KITS[job] ? job : (SAME.find(([r]) => r.test(job ?? ''))?.[1] ?? 'labourer'));
const WHY = ['died', 'married away', 'owed too much', 'went to the city', 'fell ill', 'quarrelled', 'found something better', 'were driven out']; // prettier-ignore

// o: { seed 0..1, id, age: how many years the house has stood, local: trades that people there live by, sand, now: { trade, means 0..1, heads, women, kids, old, years: how long
// they have been there } or null when it is empty, got: how much came from wrecked carts lately }. Gives { households, things }.
export function tenure(o) {
  const K = floor(o.seed * 1e6),
    h = (a, b = 0) => hash(K + a * 131, b, 2081),
    local = o.local?.length ? o.local : ['farmer', 'woodcutter', 'carter', 'labourer', 'shepherd'],
    age = max(1, o.age ?? 25),
    own = min(age, max(0.5, o.now?.years ?? 6)),
    households = [];
  // ---- who
  for (let t = -age, i = 0; t < -own - 0.01 && i < 9; i++) {
    const stay = 5 + 24 * h(i, 1) ** 1.3,
      to = -own - (t + stay) < 4 ? -own : t + stay,
      // some work runs with a house, most is what people there live by, and now and then somebody comes from elsewhere
      trade = h(i, 2) < 0.18 ? TRADES[floor(h(i, 3) * TRADES.length)] : tradeOf(local[floor(h(i, 3) * local.length)]); // prettier-ignore
    households.push({ id: `${o.id ?? K}~${i}`, trade, from: t, to, means: 0.1 + 0.6 * h(i, 4) ** 1.4, why: WHY[floor(h(i, 5) * WHY.length)], heads: 1 + floor(5 * h(i, 6)), women: +(h(i, 7) < 0.8), old: +(h(i, 8) < 0.25), neat: h(i, 9) }); // prettier-ignore
    t = to;
  }
  if (o.now)
    households.push({ id: o.id ?? String(K), means: 0.4, heads: 2, women: 1, old: 0, neat: h(77, 9), ...o.now, trade: tradeOf(o.now.trade), from: -own, to: null, why: null }); // prettier-ignore
  // ---- and what they did with what they found
  let things = [],
    n = 0;
  const make = (what, by, year, did, job, why) => {
    const t = { id: n++, what, job: null, side: h(n, 20) < 0.5 ? -1 : 1, last: year + STUFF[what].last * (0.7 + 0.7 * h(n, 21)), past: [{ year, by: by.id, did, job, why }] }; // prettier-ignore
    things.push(t);
    return t;
  };
  households.forEach((p, i) => {
    const end = p.to ?? 0,
      kit = Object.entries(KITS[p.trade]),
      r = q => h(i + 11, q),
      say = (t, did, job, year = p.from, why) =>
        t.past.push({ year, by: p.id, did, job, ...(why && { why }) });
    // what they no longer want for what it did lies idle; the tidy, and those who are cold, burn some of it
    const wants = Object.keys(JOBS).filter((k, q) => r(30 + q) < JOBS[k].need({ ...p, sand: o.sand }));
    for (const t of things)
      if (t.job && !wants.includes(t.job)) {
        t.job = null;
        t.since = p.from;
      }
    things = things.filter((t, q) => t.job || STUFF[t.what].last > 1e3 || r(50 + q) > 0.18 + 0.4 * p.neat * p.means); // prettier-ignore
    // their own things come with them; what they had out of doors is there to be used as well
    const mine = kit.filter((e, q) => r(70 + q) < e[1]).map(([what]) => make(what, p, p.from + 0.7 * (end - p.from) * r(80), 'made', p.trade)); // prettier-ignore
    for (let q = 0; q < (p.to === null ? (o.got ?? 0) : 0); q++)
      make(['cartside', 'wheel', 'shaft', 'plank'][floor(r(90 + q) * 4)], p, 0, 'took', null, 'from a cart that broke down'); // prettier-ignore
    for (const job of wants) {
      if (things.some(t => t.job === job)) continue;
      const good = t => (STUFF[t.what].does[job] ?? 0) * (0.75 + 0.5 * r(100 + t.id));
      let best = null;
      for (const t of things)
        if (!t.job && t.gone === undefined && good(t) > (best ? good(best) : 0.2 + 0.2 * p.means)) best = t;
      if (best) {
        best.job = job;
        say(best, 'used', job, min(end, max(p.from, best.past.at(-1).year) + 0.3));
      } else if (JOBS[job].make && r(140 + job.length * 7 + job.charCodeAt(0)) < 0.34 + 0.45 * p.means)
        make(JOBS[job].make, p, p.from + min(end - p.from, 1 + 5 * r(150)) * r(151), 'made', job).job = job;
    }
    // what the weather did to it all by the time they left
    for (const t of things) {
      if (t.last > end || t.gone !== undefined) continue;
      if (t.job && r(160 + t.id) < 0.4) {
        // propped, tied and nailed, it holds a few years more
        say(t, 'mended', t.job, max(t.last, t.past.at(-1).year));
        t.last = end + 2 + 9 * r(170 + t.id);
        t.mended = (t.mended ?? 0) + 1;
      } else {
        say(t, 'broke', null, max(t.last, t.past.at(-1).year));
        t.job = null;
        t.gone = t.last;
      }
    }
    things = things.filter(t => t.gone === undefined || (end - t.gone < 14 && r(180 + t.id) < 0.3 && WEEDS.has(t.what))); // prettier-ignore
    if (p.to === null) return;
    // and what they could carry and still had a use for went with them
    things = things.filter(t => STUFF[t.what].heavy || !mine.includes(t) || t.job || r(190 + t.id) < 0.62);
    for (const t of things) {
      if (mine.includes(t)) say(t, 'left', t.job, end, p.why);
      if (!t.job) t.since ??= end;
    }
  });
  for (const t of things) t.idle = t.job ? 0 : -(t.since ?? t.past[0].year);
  // nobody's yard is a store: beyond a few, idle things have been burnt or carried off
  const idle = things.filter(t => !t.job).sort((a, b) => a.idle - b.idle);
  for (const t of idle.slice(2 + floor(2.5 * h(5, 30)))) things.splice(things.indexOf(t), 1);
  return { households, things };
}
const WEEDS = new Set(['wheel', 'plank', 'barrel', 'plough', 'cartside', 'boat']); // what is left lying when it is past use

// ---- in words, for whoever looks at it
const NAME = { plank: 'plank', cartside: 'side of a cart', door: 'old door', table: 'table top', rack: 'drying rack', wheel: 'cartwheel', shaft: 'pole', barrel: 'barrel', crate: 'crate', boat: 'old boat', net: 'fishing net', stump: 'block of oak', cauldron: 'cauldron', plough: 'plough', millstone: 'millstone', block: 'cut stone', trough: 'stone trough' }, // prettier-ignore
  DOES = { chop: 'wood is split on it', seat: 'it is somewhere to sit', step: 'it is the doorstep', bridge: 'it keeps feet out of the mud', rain: 'it catches the rain', cover: 'it keeps the firewood dry', herbs: 'herbs grow in it', climb: 'beans climb it', shelter: 'the hens sleep under it', water: 'animals drink from it', line: 'the washing hangs on it', table: 'it is the table out here', board: 'it shuts a hole in the wall', prop: 'it holds the wall up' }, // prettier-ignore
  DID = { chop: 'wood was split on it', seat: 'people sat on it', step: 'it was the doorstep', bridge: 'it lay over the mud', rain: 'it caught the rain', cover: 'it kept firewood dry', herbs: 'herbs grew in it', climb: 'beans climbed it', shelter: 'hens slept under it', water: 'animals drank from it', line: 'washing hung on it', table: 'it was a table', board: 'it shut a hole in the wall', prop: 'it held up the wall' }, // prettier-ignore
  COUNT = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
  cap = s => s[0].toUpperCase() + s.slice(1);
export const nameOf = t => NAME[t.what];
// Whether there is more to say about it than what one sees.
export const storied = (t, households) =>
  t.past.some(e => e.by !== households.at(-1)?.id || e.did === 'took');
export function tell(t, households) {
  const at = e => households.findIndex(p => p.id === e.by),
    first = t.past[0],
    ago = households.length - 1 - at(first),
    who = households[at(first)]?.trade ?? 'somebody',
    l = [`${/^[aeiou]/.test(NAME[t.what]) ? 'An' : 'A'} ${NAME[t.what]}.`],
    whose = who === 'charcoal' ? 'charcoal burner' : who;
  if (first.did === 'took') l.push('It came off a cart that broke down on the road.');
  else if (!ago) l.push(first.job === t.job ? 'Those who live here now made it.' : `It is the ${whose}’s who lives here now.`); // prettier-ignore
  else l.push(`A ${whose} ${first.job === who ? 'left' : 'made'} it, ${ago === 1 ? 'the household before this one' : `${COUNT[ago]} households ago`}.`); // prettier-ignore
  const jobs = t.past
      .filter(e => (e.did === 'used' || (e.did === 'made' && DID[e.job])) && e.job)
      .map(e => e.job),
    was = jobs.slice(0, t.job ? -1 : undefined).filter((j, i, a) => j !== a[i - 1]);
  const still = was.at(-1) === t.job && was.pop();
  if (was.length) l.push(cap(`${was.map(j => DID[j]).join(', then ')}.`));
  l.push(
    t.job ? cap(`${was.length && !still ? 'now ' : ''}${DOES[t.job]}.`) : 'Nobody has a use for it now.',
  );
  if (t.mended && t.job) l.push(t.mended > 1 ? 'It has been mended more than once.' : 'It has been mended.');
  return l.join(' ');
}
