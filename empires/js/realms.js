// Who rules whom. A realm lives on what its towns can spare. The larger it is the more it takes in, and the more it has to pay: officials for every
// town, more for far ones, soldiers for every stretch of border. What is left over is what a palace, a temple or a school is built from.
import { clamp, ln, hash } from '../../history/sums.js';
import { most } from './ages.js';
import { Queue } from './isle.js';
import { knows, forget } from './minds.js';
const { min, max, round } = Math;
export const GLORY = ['court', 'temple', 'school', 'works'];
export const EMPIRE = { share: 0.3, places: 10, folks: 2, years: 12 }; // what counts as one: nearly a third of everybody, ten towns, more than one people, for a dozen years

export function free(w, p, why = 0) {
  const r = {
    id: w.realms.length, name: p.name, seat: p, rule: 'elders', ruler: 0, places: [], since: w.year, end: null, coin: 0, tax: 0.08, paid: 1, army: 0, vets: 0, lost: 0, glory: { court: 0, temple: 0, school: 0, works: 0 }, had: { court: 0.25, temple: 0.25, school: 0.1, works: 0.4 },
    wars: [], pacts: new Map(), grudge: new Map(), folk: p.folk, creed: p.creed, pop: p.pop, peak: 0, hue: hash(w.seed, 'hue', w.realms.length) / 4294967296, crisis: 0, from: 0, wins: 0, names: [], bent: '', event: why, titled: 0, near: new Map(), edge: 0, arms: 1, force: 0, rev: 0, calm: 0,
  }; // prettier-ignore
  w.realms.push(r);
  join(w, p, r, 0.85);
  return r;
}
export function leave(w, p) {
  const r = w.realms[p.realm];
  p.realm = 0;
  if (!r) return;
  r.places.splice(r.places.indexOf(p), 1);
  if (!r.places.length) end(w, r, p.fell ?? 0);
  else if (r.seat === p) move(w, r);
}
export function join(w, p, r, loyal = 0.5) {
  leave(w, p);
  p.realm = r.id;
  p.loyal = loyal;
  p.ruled = w.year;
  r.places.push(p);
}
function end(w, r, why) {
  if (r.end !== null) return;
  r.end = w.year;
  const l = w.people[r.ruler];
  if (l && l.died === null) l.gone = w.year;
  for (const x of r.wars) stop(w, x, 'over');
  if (r.titled) w.log('fallen', { realm: r.id, n: w.year - r.titled }, [why], 3);
}
function move(w, r) {
  r.seat = r.places.reduce((a, b) => (b.pop * b.loyal > a.pop * a.loyal ? b : a));
  r.moved = w.year;
}
export const largest = r => r.places.reduce((a, b) => (b.pop > a.pop ? b : a));
// What a realm was called in some year: the last entry of `names` before it.
export const title = (w, r) => name(r.name, r.titled ? 'empire' : r.places.length > 2 ? 'realm' : r.places.length > 1 ? 'pair' : 'one', r.rule);
export const titleOf = (w, r, year = w.year) => {
  let t = r.name;
  for (const [y, n] of r.names) if (y <= year) t = n;
  return t;
};
function name(n, size, rule) {
  if (rule === 'elders') return n;
  if (size === 'empire') return rule === 'priests' ? `the Holy Empire of ${n}` : rule === 'council' || rule === 'league' ? `the Commonwealth of ${n}` : `the Empire of ${n}`;
  if (rule === 'league') return `the League of ${n}`;
  if (rule === 'council') return size === 'one' ? `the free town of ${n}` : `the Republic of ${n}`;
  if (rule === 'priests') return `the Holy Land of ${n}`;
  return size === 'realm' ? `the Kingdom of ${n}` : `the Lordship of ${n}`;
}

export function year(w) {
  const l = w.realms.filter(r => r && r.end === null);
  for (const r of l) {
    r.pop = 0;
    for (const p of r.places) r.pop += p.pop;
    r.peak = max(r.peak, r.pop);
  }
  const all = w.alive.reduce((s, p) => s + p.pop, 0);
  borders(w, l);
  for (const r of l) if (r.end === null) reign(w, r);
  for (const r of l) if (r.end === null) purse(w, r);
  for (const r of l) if (r.end === null) mood(w, r);
  for (const r of l) if (r.end === null) neighbours(w, r, all);
  fight(w);
  for (const r of l) if (r.end === null) look(w, r, all);
}
// Who touches whom, and where.
function borders(w, l) {
  for (const r of l) {
    r.near = new Map();
    r.edge = 0;
  }
  for (const p of w.alive)
    for (const { to, l: k } of p.links) {
      if (to.realm === p.realm || to.end !== null || k.hours > 9) continue;
      const r = w.realms[p.realm];
      if (!r.near.has(to.realm)) r.near.set(to.realm, []);
      r.near.get(to.realm).push({ p, to, h: w.hours(k) });
    }
  for (const r of l) {
    const s = new Set();
    for (const a of r.near.values()) for (const e of a) s.add(e.p);
    r.edge = s.size;
    // how far each of its towns is from the ruler's seat, by the realm's own roads
    const d = new Map([[r.seat, 0]]),
      heap = new Queue();
    heap.put(0, r.seat);
    while (heap.size) {
      const h = heap.k[0],
        p = heap.take();
      if (d.get(p) < h) continue;
      for (const { to, l: k } of p.links) {
        const v = h + w.hours(k) * (to.realm === r.id ? 1 : 1.6);
        if (v < 60 && !(d.get(to) <= v) && (to.realm === r.id || h < 30)) {
          d.set(to, v);
          heap.put(v, to);
        }
      }
    }
    for (const p of r.places) p.hours = d.get(p) ?? 40;
  }
}
// -------------------------------------------------------------------- rulers
function reign(w, r) {
  const c = w.c('rule'),
    seat = r.seat;
  if (r.rule === 'elders') {
    r.folk = seat.folk;
    r.creed = seat.creed;
    if (seat.pop > 420 || r.places.length > 1) {
      r.rule = c() < 0.16 + 0.25 * min(1, seat.trade / 160) - 0.2 * w.folks[seat.folk].bold ? 'council' : 'king';
      crown(w, r, 0, 'first');
    }
    return;
  }
  const l = w.people[r.ruler],
    age = l ? w.year - l.born : 99;
  if (!l || l.died !== null || c() < 0.0025 + 0.00006 * 1.105 ** max(0, age - 18) * (seat.sick > 0.5 ? 3 : 1)) {
    if (l && l.died === null) {
      l.died = w.year;
      w.log('dead', { realm: r.id, who: l.id, n: w.year - l.from }, [], r.titled ? 2 : 0);
    }
    succeed(w, r, l);
  } else if (r.regent && w.year - l.born >= 18) {
    // the child is grown. Whoever ruled for them may not like it
    if (w.people[r.regent].bold + w.people[r.regent].able * 0.5 > 0.55 + l.able * 0.5) {
      l.died = w.year;
      const g = r.regent;
      r.regent = 0;
      crown(w, r, w.log('regent', { realm: r.id, who: g, to: l.id }, [], 2), 'kept', w.people[g]);
      r.crisis = max(r.crisis, 0.6);
    } else r.regent = 0;
  }
  r.crisis *= 0.8;
}
function crown(w, r, why, how, who = null) {
  const old = w.people[r.ruler],
    l = who ?? w.person(r.seat.folk, { age: w.c('rule').int(26, 50) });
  l.from = w.year;
  l.how = how;
  l.realm = r.id;
  r.ruler = l.id;
  r.folk = l.folk;
  r.creed = r.rule === 'priests' || !old || w.c('rule')() < 0.7 ? r.seat.creed : r.creed;
  return l;
}
function succeed(w, r, old) {
  const c = w.c('rule');
  // who really decides it: whoever has most people of their own at the seat
  const S = r.seat,
    court = S.court + 60,
    temple = S.temple * (0.6 + 0.8 * S.zeal) + 20,
    school = S.school * 1.1 + 0.25 * S.trade * (r.rule === 'council' ? 3 : 1),
    arms = r.army * (1.1 + 0.6 * r.wars.length + (r.paid < 0.8 ? 1 : 0)) * 0.55,
    all = court + temple + school + arms;
  if (r.rule === 'council' || r.rule === 'league') {
    const l = crown(w, r, 0, 'chosen');
    l.able = max(l.able, c.bell() / 2);
    if (arms > all * 0.42 && c() < 0.35) turn(w, r, 'king', 'coup', l);
    return;
  }
  if (r.rule === 'priests') {
    const l = crown(w, r, 0, 'chosen');
    l.pious = max(l.pious, 0.4);
    if (temple < all * 0.25 && c() < 0.5) turn(w, r, 'king', 'crown', l);
    return;
  }
  // a king: children, if there are any
  const heirs = c.int(0, 3) + (c() < 0.4 ? 1 : 0),
    age = old ? w.year - old.born - c.int(19, 36) : 25;
  if (temple > all * 0.52 && c() < 0.45) return void turn(w, r, 'priests', 'priests');
  if (school > all * 0.45 && c() < 0.4) return void turn(w, r, 'council', 'council');
  if (arms > all * 0.45 && r.places.length > 3 && c() < 0.4) {
    const l = crown(w, r, 0, 'coup', w.person(r.folk, { bold: 1, age: c.int(32, 50), female: false }));
    w.log('coup', { realm: r.id, who: l.id, to: old?.id ?? 0 }, [], 2);
    r.crisis = 0.7;
    r.shaken = w.year;
    return;
  }
  if (!heirs) {
    // somebody else's family, and not everybody agrees
    const kin = [...r.near.keys()].map(k => w.realms[k]).filter(o => o.rule === 'king' && o.creed === r.creed && (r.grudge.get(o.id) ?? 0) < 0.3 && !o.wars.some(x => x.a === r.id || x.b === r.id) && w.people[o.ruler]);
    if (kin.length && r.places.length > 1 && c() < 0.16) {
      const o = c.pick(kin),
        [big, small] = o.pop > r.pop ? [o, r] : [r, o],
        e = w.log('union', { realm: big.id, to: small.id, who: o.ruler }, [], 2);
      for (const p of [...small.places]) join(w, p, big, 0.6);
      if (big === r) crown(w, r, e, 'union', w.people[o.ruler]);
      small.end ?? end(w, small, e);
      return;
    }
    crown(w, r, 0, 'cousin');
    r.crisis = max(r.crisis, 0.45 + 0.3 * c());
  } else {
    const l = crown(w, r, 0, 'heir', w.person(r.folk, { line: old?.line, age: clamp(age, 1, 60) }));
    l.parent = old?.id ?? 0;
    if (w.year - l.born < 16) {
      const g = w.person(r.folk, { age: c.int(30, 50) });
      r.regent = g.id;
      w.log('child', { realm: r.id, who: l.id, to: g.id, n: w.year - l.born }, [], r.titled ? 2 : 1);
      r.crisis = max(r.crisis, 0.35);
    } else r.crisis = max(r.crisis, heirs > 2 ? 0.3 * c() + 0.1 : 0.08);
  }
  // a governor far away with soldiers of their own may think they would do better
  if (r.places.length > 5 && r.crisis > 0.35) {
    const far = r.places.filter(p => p.hours > 4 && p.pop > 0.15 * S.pop && p !== S).sort((a, b) => b.pop * (1 - b.loyal) - a.pop * (1 - a.loyal))[0];
    if (far && c() < 0.7 * r.crisis + 0.6 * (0.6 - far.loyal)) split(w, r, far, 'heir');
  }
}
function turn(w, r, rule, how) {
  const was = r.rule;
  r.rule = rule;
  const l = crown(w, r, 0, how, w.person(r.seat.folk, { ...(rule === 'priests' ? { pious: 1.3 } : rule === 'council' ? { keen: 0.9, just: 0.6 } : { bold: 0.9 }), age: w.c('rule').int(35, 58) }));
  r.regent = 0;
  r.shaken = w.year;
  w.log('turn', { realm: r.id, who: l.id, what: rule, was }, [], r.places.length > 4 ? 3 : 1);
  r.crisis = max(r.crisis, 0.4);
}
// -------------------------------------------------------------------- what comes in and what it goes to
function purse(w, r) {
  const l = w.people[r.ruler] ?? { bold: 0, vain: 0, pious: 0, keen: 0, just: 0, able: 0 },
    seat = r.seat,
    n = r.places.length,
    lore = knows(seat, 'letters');
  let rev = 0,
    officials = 0;
  r.grain = 0;
  for (const p of r.places) {
    const own = p === seat,
      reach = own ? 1 : clamp(1.05 - p.hours / (lore ? 42 : 24), 0.25, 1);
    p.tax = r.tax * reach * r.paid * (0.45 + 0.55 * p.loyal) * (1 - 0.25 * min(1, p.temple / 900));
    p.gives = (0.32 * p.made + 0.8 * p.income) * p.tax;
    p.coin = max(0, p.coin - p.gives * 0.6);
    p.spent = 0;
    rev += p.gives;
    // the part that is paid in grain has to get to the ruler's town
    if (!own) {
      const grain = min(max(0, p.store) * 0.8, 0.32 * p.made * p.tax);
      p.store -= grain;
      r.grain += grain * clamp(1 - p.hours / 45, 0, 1);
    }
    officials += own ? 1 + 0.004 * p.pop : (1.5 + 0.007 * p.pop) * (1 + p.hours / (lore ? 20 : 10));
  }
  // every town answers to somebody, who answers to somebody: the ladder grows faster than the realm
  officials *= (1 + n / (lore ? 60 : 28)) * (knows(seat, 'print') ? 0.85 : 1);
  // and it never gets shorter by itself: only an upheaval clears it out
  r.ladder = min(1.5, (w.year - (r.shaken ?? r.since)) / 230);
  officials *= 1 + r.ladder;
  if (r.rule === 'elders') officials *= 0.2;
  if (r.rule === 'league') officials *= 0.55;
  // soldiers: for the border, and against the strongest who might come
  let fear = 0;
  for (const [k] of r.near) fear = max(fear, w.realms[k].force * (0.55 + (r.grudge.get(k) ?? 0) + (w.realms[k].rule === 'elders' ? -0.5 : 0)));
  const want = r.rule === 'elders' ? 0 : min(0.055 * r.pop, 0.004 * r.pop + 3.5 * r.edge + 0.6 * fear + (r.wars.length ? 0.02 * r.pop : 0) + max(0, l.bold) * 0.008 * r.pop),
    cost = 1.25;
  r.rev = rev;
  r.officials = officials;
  const purse = rev + max(0, r.coin) * 0.12,
    army = min(want, max(0, purse - officials * 0.8) * (r.wars.length ? 0.85 : 0.6) / cost);
  r.army += (army - r.army) * (army > r.army ? 0.35 : 0.25);
  // palaces, temples and schools have to be kept up, whoever built them
  const keep = (r.keep = 0.006 * r.places.reduce((s, p) => s + p.court + p.temple + 0.5 * p.school, 0)),
    must = officials + r.army * cost + keep,
    left = purse - must;
  r.paid += (clamp(purse / max(1, must), 0.3, 1) - r.paid) * 0.4;
  r.coin += rev - must - max(0, left);
  r.coin = max(-0.5 * rev, r.coin);
  r.vets = r.vets * 0.93 + (r.wars.length ? r.army * 0.07 : 0);
  const spare = (r.spare = max(0, left));

  // What is left goes where the ruler, the times and those who already live by it pull. A school asks for schools, a temple for temples.
  const { had } = r,
    dread = seat.dread,
    worlds = min(1, seat.close.filter(q => q.to.folk !== seat.folk).length / 8), // how many strangers come by
    pull = {
      court: max(0.05, 0.42 + 0.5 * l.vain - 0.25 * l.just + 0.25 * min(1, r.calm / 40) + 0.12 * r.wins - 0.5 * dread) * (r.rule === 'council' || r.rule === 'league' ? 0.5 : r.rule === 'priests' ? 0.6 : 1),
      temple: max(0.05, 0.19 + 0.4 * l.pious + 0.75 * dread + 0.35 * (seat.zeal ?? 0)) * (r.rule === 'priests' ? 1.9 : 1),
      school: max(0.03, 0.06 + 0.35 * l.keen + 0.4 * worlds + 0.25 * lore + 0.25 * knows(seat, 'print') + min(0.35, officials / 1500) - 0.3 * max(0, (seat.zeal ?? 0) - 0.7)) * (lore ? 1 : 0.15) * (r.rule === 'council' ? 1.6 : 1),
      works: max(0.1, 0.35 + 0.3 * l.just + 0.25 * l.able + (r.edge > 4 ? 0.15 : 0)),
    };
  let sum = 0;
  for (const k of GLORY) sum += pull[k] = pull[k] * (0.16 + had[k]) ** 0.85;
  for (const k of GLORY) {
    had[k] += (pull[k] / sum - had[k]) * 0.06;
    r.glory[k] = spare * had[k];
  }
  // most of it is spent where the ruler is, some in the largest of the other towns
  const others = r.places.filter(p => p !== seat && p.pop > 500).sort((a, b) => b.pop - a.pop).slice(0, 5),
    here = others.length ? 0.68 : 1,
    give = (p, s) => {
      p.court += r.glory.court * s;
      p.temple += r.glory.temple * s;
      p.school += r.glory.school * s;
      p.works += r.glory.works * s;
      p.spent += spare * s;
    };
  give(seat, here);
  for (const p of others) give(p, (1 - here) / others.length);
  seat.spent += officials * 0.55 + r.army * 0.35;
  for (const p of r.places) if (p !== seat) p.spent += ((officials * 0.45 + r.army * 0.65) * p.pop) / max(1, r.pop - seat.pop);
  if (n === 1) seat.spent += officials * 0.45 + r.army * 0.65;
  for (const p of r.places) {
    p.court *= p === seat ? 0.985 : 0.975;
    p.temple *= 0.988;
    p.school *= p === seat ? 0.97 : 0.965;
    walls(w, r, p);
    great(w, r, p);
  }
  // roads out of what is meant for works
  let w0 = r.glory.works * 0.4 + (r.roads ?? 0);
  const paved = knows(seat, 'arches');
  for (const p of [...r.places].sort((a, b) => a.hours - b.hours)) {
    for (const { to, l: k } of p.links) {
      const next = k.road + 1;
      if (to.realm !== r.id || next > (paved ? 2 : 1) || k.wear < (next === 2 ? 35 : 12)) continue;
      const price = k.way.length * (next === 2 ? 5 : 1.5);
      if (w0 < price) continue;
      w0 -= price;
      k.road = next;
      k.by = r.id;
    }
    if (w0 < 20) break;
  }
  r.roads = min(w0, 4000);
  // taxes creep up when money is short or tastes are dear, and down when people have had enough
  const mean = r.places.reduce((s, p) => s + p.loyal * p.pop, 0) / max(1, r.pop);
  r.mean = mean;
  const aim = r.rule === 'elders' ? 0.04 : r.rule === 'league' ? 0.1 : 0.15 + (r.paid < 0.95 ? 0.07 : 0) + 0.04 * l.vain - 0.035 * l.just + (r.wars.length ? 0.04 : 0) - 0.14 * max(0, 0.5 - mean) + 0.05 * (r.titled ? 1 : 0) + 0.32 * max(0, max(r.had.court, r.had.temple, r.had.school) - 0.5); // what has grown large asks for more
  r.tax += clamp(aim - r.tax, -0.012, 0.012);
}
function walls(w, r, p) {
  // whoever is afraid builds, as well as they can pay for it
  const cost = [0, 260, 1500, 5200][p.wall + 1];
  if (!cost || p.pop < [0, 420, 1900, 5500][p.wall + 1] || (p.wall === 1 && !p.ore.stone && p.coin < 500) || (p.wall === 2 && !knows(p, 'arches'))) return;
  const edge = p.links.some(l => l.to.realm !== p.realm) || p === r.seat ? 1 : 0.25;
  p.fort += (0.012 * p.income + 0.1 * r.glory.works * (p === r.seat ? 1 : 0.2)) * edge * (r.wars.length ? 3 : 1);
  if (p.fort < cost) return;
  p.fort = 0;
  p.wall++;
  w.log('wall', { place: p.id, n: p.wall }, [r.wars[0]?.event ?? 0], p.wall);
}
// What people will still talk of when the realm is gone.
const GREAT = { court: [500, 5000, 30000], temple: [500, 5000, 30000], school: [350, 3000, 16000] };
function great(w, r, p) {
  for (const [q, k] of Object.keys(GREAT).entries()) {
    const had = (p.great >> (q * 2)) & 3;
    if (had < 3 && p[k] > GREAT[k][had]) {
      p.great += 1 << (q * 2);
      w.log('great', { place: p.id, realm: r.id, what: k, n: had + 1, who: r.ruler }, [], had + 1);
    }
  }
}
// -------------------------------------------------------------------- who is content with it
function mood(w, r) {
  if (r.places.length < 2) return void (r.seat.loyal = 0.9);
  const c = w.c('mood'),
    l = w.people[r.ruler] ?? { just: 0, able: 0 },
    shine = min(0.16, 0.04 * ln(1 + r.seat.court / 800)),
    lore = knows(r.seat, 'letters') ? 1.6 : 1,
    learned = min(0.08, 0.02 * ln(1 + r.seat.school / 600)),
    // with nobody left to fear, people ask what the ruler is for; and the more there are, the less each of them counts
    ease = 0.2 * min(1, r.calm / 90) * (1 - min(1, r.edge / 12)) + 0.045 * ln(1 + r.places.length / 12);
  const angry = [];
  for (const p of r.places) {
    if (p === r.seat) {
      p.loyal = 0.9;
      continue;
    }
    const kin = p.folks[r.folk] ?? 0,
      same = p.creeds[r.creed] ?? 0,
      zeal = max(p.zeal ?? 0, r.rule === 'priests' ? 0.6 : 0.2),
      aim =
        0.44 + shine + learned + 0.19 * kin + 0.2 * (same - 0.55) * (0.4 + zeal) + 0.07 * l.just + 0.05 * l.able + 0.12 * min(1, (w.year - p.ruled) / 90) - ease +
        (r.edge ? 0.05 : 0) + (w.year - p.ruled < 15 && p.hurt ? 0.07 : 0) + 0.06 * min(1, p.works / 400) + 0.05 * min(1, (p.temple * same) / 300) -
        1.25 * max(0, p.tax - 0.05) - 0.24 * min(1.4, p.hours / 14 / lore) - 0.5 * (1 - p.fed) - 0.3 * (1 - r.paid) - 0.3 * r.crisis - 0.13 * r.lost - 0.1 * max(0, p.crowd - 0.95) -
        0.16 * min(1.2, p.pop / r.seat.pop) * min(1, p.pop / 1500); // prettier-ignore
    p.loyal = min(0.95, p.loyal + clamp(aim - p.loyal, -0.07, 0.03));
    // those who are ruled long enough begin to call themselves what their rulers do
    const near = 0.0015 * (0.4 + shine * 2) * (p.loyal > 0.4 ? 1 : 0.3);
    if (kin < 1) {
      for (const k in p.folks) p.folks[k] *= 1 - near;
      p.folks[r.folk] = (p.folks[r.folk] ?? 0) + near;
      p.folk = most(p.folks);
    }
    const push = (r.rule === 'priests' ? 0.012 : 0.003) * w.creeds[r.creed].zeal * (0.5 + min(1.5, r.seat.temple / 600));
    if (same < 1) {
      for (const k in p.creeds) p.creeds[k] *= 1 - push;
      p.creeds[r.creed] = (p.creeds[r.creed] ?? 0) + push;
      p.creed = most(p.creeds);
      if (r.rule === 'priests' && same < 0.5) p.loyal -= 0.008;
    }
    if (p.loyal < 0.32) angry.push(p);
  }
  r.lost *= 0.9;
  angry.sort((a, b) => b.pop - a.pop || a.id - b.id);
  const guard = min(0.6, r.army / (r.pop * 0.03 + 1) / 2);
  if (angry.length && c() < (0.34 - angry[0].loyal) * 1.6 * (1 - guard) + 0.012 * angry.length) split(w, r, angry[0], 'anger');
}
// A town leaves, and takes along whoever near it thinks the same.
function split(w, r, p, how) {
  const o = [p],
    seen = new Set(o);
  for (let k = 0; k < o.length; k++)
    for (const { to } of o[k].links) {
      if (seen.has(to) || to.realm !== r.id || to === r.seat || to.end !== null) continue;
      seen.add(to);
      const mind = to.loyal + (to.folk === p.folk ? -0.08 : 0.08) + (to.creed === p.creed ? -0.04 : 0.08) - (how === 'heir' ? 0.14 : 0) + 0.02 * max(0, to.pop / p.pop - 1);
      if (mind < 0.41 || (to.hours > p.hours && mind < 0.5)) o.push(to);
    }
  const reasons = [
      ['hunger', (1 - p.fed) * 3],
      ['taxes', (p.tax - 0.08) * 3.5],
      ['belief', p.creed !== r.creed ? 0.25 * (p.zeal ?? 0) + 0.12 : 0],
      ['people', p.folk !== r.folk ? 0.2 : 0],
      ['distance', p.hours / 60],
      ['unpaid', (1 - r.paid) * 0.6],
      ['heir', how === 'heir' ? 1 : r.crisis * 0.4],
      ['war', r.lost * 0.3],
    ].sort((a, b) => b[1] - a[1]),
    was = r.places.length;
  const e = w.log(how === 'heir' ? 'claim' : 'revolt', { place: p.id, realm: r.id, n: o.length, what: reasons[0][0] }, [p.lean > w.year - 8 ? p.famine : 0], o.length > 7 || r.titled ? 3 : o.length > 2 ? 2 : 1),
    n = free(w, p, e);
  n.from = r.id;
  for (const q of o) if (q !== p) join(w, q, n, 0.72);
  p.loyal = 0.9;
  n.rule = how !== 'heir' && w.folks[p.folk].bold < 0 && p.trade > 80 ? 'council' : 'king';
  n.tax = r.tax * 0.6;
  n.army = r.army * (o.length / was) * 0.7;
  r.army *= 1 - (o.length / was) * 0.6;
  n.creed = p.creed;
  crown(w, n, e, how === 'heir' ? 'claimed' : 'rose', w.person(p.folk, { bold: 0.9 }));
  n.grudge.set(r.id, 0.9);
  r.grudge.set(n.id, 0.9);
  r.lost += 0.3;
  r.calm = 0;
  if (o.length > was * 0.3) r.shaken = w.year;
  w.events[e].by = n.id;
  w.events[e].who = n.ruler;
  if (r.places.length > 2 || r.army > 40) war(w, r, n, e, how === 'heir' ? 'throne' : 'rising');
}
export function seize(w, p, folk, n, why) {
  const o = w.realms[p.realm],
    creed = w.folks[folk].creed;
  p.pop *= 0.82;
  w.settle(p, n, { [folk]: 1 }, { [creed]: 1 });
  p.dread = min(1, p.dread + 0.35);
  p.hurt = w.log('seized', { place: p.id, folk, realm: o.id, n }, [why], 3);
  p.folks = { [folk]: 0.6, [p.folk]: 0.4 };
  p.folk = folk;
  const r = free(w, p, p.hurt);
  r.rule = 'king';
  r.army = n * 0.25;
  r.vets = r.army;
  crown(w, r, p.hurt, 'seized', w.person(folk, { bold: 1.1 }));
  if (o.end === null) (o.grudge.set(r.id, 1), r.grudge.set(o.id, 0.5));
}
// -------------------------------------------------------------------- neighbours
const arms = (w, r) => {
  const p = r.seat;
  return (1 + 0.35 * knows(p, 'steel') + 0.6 * knows(p, 'powder') + 0.3 * min(1, r.vets / max(20, r.army)) + 0.15 * w.folks[r.folk].bold) * (0.6 + 0.4 * r.paid);
};
function neighbours(w, r, all) {
  const c = w.c('war'),
    l = w.people[r.ruler];
  r.arms = arms(w, r);
  r.force = (r.army + 0.022 * r.pop) * r.arms;
  if (r.wars.length) r.calm = 0;
  else r.calm++;
  if (r.wins) r.wins *= 0.95;
  for (const [k, v] of r.grudge) v < 0.05 || w.realms[k].end !== null ? r.grudge.delete(k) : r.grudge.set(k, v * 0.975);
  if (r.rule === 'elders' || !l) {
    // a village without a lord looks for one when somebody dangerous is near, or joins with others like it
    const p = r.seat;
    for (const [k, at] of r.near) {
      const o = w.realms[k];
      if (o.rule === 'elders' || o.pop < 2.5 * r.pop || at[0].h > 5 + 0.25 * min(16, o.places.length)) continue;
      const like = 0.35 + 0.3 * (o.folk === p.folk) + 0.2 * (o.creed === p.creed) + 0.25 * p.dread + 0.06 * ln(1 + o.seat.court / 300) - 1.3 * o.tax;
      if (c() < 0.022 * like * (o.rule === 'council' ? 0.7 : 1)) {
        join(w, p, o, 0.55 + 0.15 * (o.folk === p.folk));
        w.log('sworn', { place: p.id, realm: o.id }, [], 0);
        return;
      }
    }
    return;
  }
  // free towns that trade with each other and fear the same neighbour stand together
  if (r.rule === 'council' && r.places.length < 5 && !r.wars.length && c() < 0.05) {
    const big = [...r.near.keys()].map(k => w.realms[k]).sort((a, b) => b.force - a.force)[0];
    if (big && big.force > 2.2 * r.force) {
      const o = [...r.near.keys()].map(k => w.realms[k]).filter(o => o !== big && ['council', 'league'].includes(o.rule) && !o.wars.length);
      if (o.length) {
        const m = c.pick(o),
          [a, b] = m.pop > r.pop ? [m, r] : [r, m],
          e = w.log('league', { realm: a.id, to: b.id, by: big.id }, [], 2);
        a.rule = 'league';
        for (const p of [...b.places]) join(w, p, a, 0.72);
        return;
      }
    }
  }
  if (r.wars.length > (r.titled ? 1 : 0) || r.paid < 0.75 || r.crisis > 0.4) return;
  // is there something to be had, and can it be had?
  let best = null;
  for (const [k, at] of r.near) {
    const o = w.realms[k];
    if (r.pacts.get(k) > w.year || o.end !== null) continue;
    let help = 0;
    for (const [q] of o.near) if (q !== r.id && w.realms[q].end === null && (w.realms[q].grudge.get(r.id) ?? 0) + (r.pop > 0.2 * all ? 0.5 : 0) > 0.4) help += w.realms[q].force * 0.4;
    const odds = r.force / (r.force + (o.force + help) * 1.45 + 8),
      prize = min(1, at.reduce((s, e) => s + e.to.income + 0.3 * e.to.made + (e.to.ore.silver ? 250 : 0) + (e.to.ore.iron && !r.places.some(p => p.ore.iron) ? 150 : 0), 0) / 1100),
      creed = o.creed !== r.creed ? 0.35 * min(1, r.seat.zeal ?? 0) * (r.rule === 'priests' ? 2 : 1) : 0,
      want = 0.35 * prize + 0.5 * (r.grudge.get(k) ?? 0) + 0.4 * l.bold + creed + (o.rule === 'elders' ? 0.25 : 0) + (r.places.some(p => p.fed < 0.93) ? 0.25 : 0) + 0.1 * r.wins - 0.2 * (o.creed === r.creed && o.folk === r.folk) - 0.25 * (r.rule === 'council') - 0.5 * (r.rule === 'league') - 0.25 * max(0, r.officials / max(1, r.rev) - 0.35);
    const v = want * (odds - 0.42);
    if (odds > 0.52 && want > 0.1 && (!best || v > best.v)) best = { v, o, why: [['belief', creed], ['old wrongs', 0.5 * (r.grudge.get(k) ?? 0)], ['riches', 0.35 * prize], ['glory', 0.4 * l.bold]].sort((a, b) => b[1] - a[1])[0][0] };
  }
  if (best && c() < 0.55 * best.v) {
    const o = best.o;
    // the weak sometimes open the gate
    if (o.places.length < 3 && o.force < 0.3 * r.force && c() < 0.5) {
      w.log('yield', { realm: r.id, to: o.id, place: o.seat.id }, [], o.rule === 'elders' ? 0 : 1);
      for (const p of [...o.places]) join(w, p, r, 0.42);
      return;
    }
    war(w, r, o, 0, best.why);
  }
}
function war(w, a, b, why, what) {
  const x = { id: w.wars?.length ?? 0, a: a.id, b: b.id, since: w.year, end: null, tired: 0, what, dead: 0, took: 0, event: 0 };
  (w.wars ??= []).push(x);
  x.event = w.log('war', { realm: a.id, to: b.id, what }, [why], a.pop + b.pop > 15000 ? 3 : b.rule === 'elders' ? 0 : 1);
  a.wars.push(x);
  b.wars.push(x);
}
function stop(w, x, how) {
  if (x.end !== null) return;
  x.end = w.year;
  for (const k of [x.a, x.b]) {
    const r = w.realms[k];
    r.wars = r.wars.filter(y => y !== x);
    // whoever has shown that they can hold out is left alone for a generation
    r.pacts.set(x.a === k ? x.b : x.a, w.year + (x.what === 'rising' ? 30 : 12));
  }
  if (how !== 'over') w.log('peace', { realm: x.a, to: x.b, n: w.year - x.since, dead: round(x.dead) }, [x.event], x.dead > 1500 ? 2 : 0);
}
function fight(w) {
  const c = w.c('battle');
  for (const x of w.wars ?? []) {
    if (x.end !== null) continue;
    const A = w.realms[x.a],
      B = w.realms[x.b],
      ab = A.near.get(B.id),
      ba = B.near.get(A.id);
    if (A.end !== null || B.end !== null) {
      stop(w, x, 'over');
      continue;
    }
    if (!ab || !ba) {
      if (w.year - x.since > 1) stop(w, x, 'peace');
      continue;
    }
    // some have to stay and watch the other borders and the towns that are not content
    const field = r => (r.army * (1 - min(0.65, (2.2 * r.edge + 1.5 * r.places.length) / (r.army + 20)))) / max(1, r.wars.length),
      plan = (R, O, l) => {
        let best = null;
        for (const { p, to, h } of l) {
          if (to.realm !== O.id || p.realm !== R.id) continue;
          const at = (field(R) * R.arms) / (1 + (p.hours + h) / 16) + 0.03 * p.pop * R.arms,
            levy = to.pop * 0.05 * (1 - 0.5 * (to.loyal < 0.35)),
            wall = [1, 1.5, 2.2, 3.1][to.wall] * (knows(R.seat, 'powder') && to.wall ? 0.6 : 1),
            de = levy * O.arms * wall + ((field(O) * O.arms) / (1 + to.hours / 16)) * (to.wall ? 1.25 : 1);
          const v = at / (de + 1) + 0.0001 * to.pop + (to === O.seat ? 0.15 : 0);
          if (!best || v > best.v) best = { v, at, de, p, to };
        }
        return best;
      },
      pa = plan(A, B, ab),
      pb = plan(B, A, ba);
    if (!pa && !pb) continue;
    const first = !pb || (pa && pa.v * (1.15 + 0.3 * c()) > pb.v * (0.8 + 0.4 * c())),
      [R, O, f] = first ? [A, B, pa] : [B, A, pb];
    if (f.at / f.de < 0.45) x.tired += 0.25;
    else {
      const luck = 0.6 + 0.8 * c(),
        s = (f.at * luck) ** 2,
        win = s > f.de ** 2 * (0.6 + 0.8 * c()),
        men = min(R.army, f.at / R.arms),
        foe = min(O.army, f.de / O.arms),
        lost = (win ? 0.1 : 0.24) * men,
        slain = (win ? 0.26 : 0.1) * foe;
      R.army = max(0, R.army - lost * 0.7);
      O.army = max(0, O.army - slain * 0.7);
      const dead = lost + slain;
      x.dead += dead;
      f.to.pop = max(10, f.to.pop - dead * 0.35 - 0.02 * f.to.pop);
      const big = dead > 260 ? 2 : dead > 90 ? 1 : 0;
      x.last = f.to.id;
      if (dead > 40) w.log('battle', { place: f.to.id, realm: R.id, to: O.id, n: round(dead), win }, [x.event], big);
      if (win) {
        const seat = f.to === O.seat,
          t = f.to,
          sack = c() < 0.1 + 0.25 * (t.creed !== R.creed) * (R.seat.zeal ?? 0) + 0.2 * (R.grudge.get(O.id) ?? 0) + (R.paid < 0.85 ? 0.2 : 0);
        x.took++;
        R.wins += 0.5 + 0.8 * seat;
        O.lost += 0.35 + 0.4 * seat;
        x.tired = max(0, x.tired - 0.1);
        const e = w.log(sack ? 'sacked' : 'taken', { place: t.id, realm: R.id, to: O.id, n: round(t.pop) }, [x.event], seat || t.pop > 3000 ? (O.titled || t.pop > 8000 ? 3 : 2) : t.pop > 900 ? 1 : 0);
        t.hurt = e;
        t.dread = min(1, t.dread + (sack ? 0.5 : 0.18));
        if (sack) {
          t.pop *= 0.68;
          R.coin += t.coin * 0.6 + t.court * 0.35;
          t.coin *= 0.3;
          for (const k of ['court', 'temple', 'school']) t[k] *= 0.4;
          t.wall = max(0, t.wall - 1);
          t.great = 0;
          for (const [q, k] of ['court', 'temple', 'school'].entries()) for (let g = 0; g < 3; g++) if (t[k] > GREAT[k][g]) t.great = (t.great & ~(3 << (q * 2))) | ((g + 1) << (q * 2));
          forget(w, t, 0.3);
        }
        const rest = O.places.filter(p => p !== t);
        join(w, t, R, sack ? 0.3 : 0.4);
        for (const p of rest) {
          // with the seat gone, those who were never fond of the old ruler do not wait to be besieged
          const like = p.loyal + 0.1 * (p.folk === O.folk) - 0.1 * (p.folk === R.folk) - 0.1 * (p.creed === R.creed);
          if (seat && O.end === null && like < 0.5 + 0.1 * c() && p.links.some(k => k.to.realm === R.id)) join(w, p, R, 0.42);
        }
        if (O.end === null && seat && O.places.length && O.places.length < 3 && O.force < 0.3 * R.force) for (const p of [...O.places]) join(w, p, R, 0.4);
        if (x.what === 'rising' && !first && x.took > 1) x.tired += 0.4;
      } else R.lost += 0.2;
    }
    x.tired += 0.1 + 0.1 * (A.paid < 0.9) + 0.1 * (B.paid < 0.9);
    if (A.end !== null || B.end !== null) stop(w, x, 'over');
    else if (c() < x.tired - 0.35) {
      for (const [r, o] of [[A, B], [B, A]]) r.grudge.set(o.id, min(1, (r.grudge.get(o.id) ?? 0) + 0.35)); // prettier-ignore
      stop(w, x, 'peace');
    }
  }
  w.wars = (w.wars ?? []).filter(x => x.end === null);
}
// -------------------------------------------------------------------- what others would say it has become
function look(w, r, all) {
  const n = r.places.length,
    share = r.pop / all,
    folks = new Set(r.places.map(p => p.folk)).size;
  if (n > (r.most ?? 0)) r.most = n;
  r.held = share > EMPIRE.share && n >= EMPIRE.places && folks >= EMPIRE.folks && all > 9000 ? (r.held ?? 0) + 1 : 0;
  if (!r.titled && r.held > EMPIRE.years) {
    r.titled = w.year;
    w.log('empire', { realm: r.id, who: r.ruler, n: round(r.pop), places: n }, [], 3);
  } else if (r.titled && share < 0.14) {
    w.log('faded', { realm: r.id, n }, [], 3);
    r.titled = 0;
  }
  // when does one thing outweigh everything else? Counted in the hands that live by it
  if (n > 2 && r.pop > 2000 && r.spare > 0) {
    const [k, v] = ['court', 'temple', 'school'].map(k => [k, r.had[k]]).sort((a, b) => b[1] - a[1])[0],
      hands = r.glory[k] / r.pop,
      deep = v > 0.5 && hands > 0.012 ? k : '';
    r.leans = v > 0.42 ? k : '';
    if (deep && deep === r.bend) r.years = (r.years ?? 0) + 1;
    else ((r.bend = deep), (r.years = 0));
    if (r.years === 20 && r.bent !== deep) {
      r.bent = deep;
      w.log('bent', { realm: r.id, what: deep, n: round(1 / hands), who: r.ruler }, [], 3);
    } else if (r.bent && v < 0.4) ((r.bent = ''), (r.further = 0));
    // and some do not stop there
    if (r.bent === k && hands > 0.036 && !r.further && r.years > 25) {
      r.further = w.year;
      w.log('further', { realm: r.id, what: k, n: round(1 / hands), who: r.ruler }, [], 3);
    }
  } else r.leans = '';
  const t = title(w, r);
  if (r.names.at(-1)?.[1] !== t) r.names.push([w.year, t]);
}
