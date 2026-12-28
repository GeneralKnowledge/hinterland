// Whose door it is, and what for a room lies behind it: every house in the game that can be gone into, told to base/within.js, which opens one at a time.
// Nothing is kept here. Who lives in a house comes from whoever keeps the people there: the streets (js/street/), the families of Birchholt and Ashcote
// (js/village.js), the farms (js/homesteads/life.js), and in the other villages base/world.js. base/household.js furnishes it from that.
import { Within } from 'base/within.js';
import { hash } from 'base/random.js';
import { colours, DAUB, STONE, WOOD, OLD } from 'base/homes.js';
import { YEAR } from 'base/world.js';
import { LIFT } from './fabric.js';
import { roomOf } from './raise.js';
import { roomOf as rowRoom } from './city.js';

const { hypot, floor, max, min, abs, round } = Math,
  THICK = 0.3,
  WALL = { wood: WOOD, daub: DAUB, stone: STONE },
  // Most houses of a row are nobody's in particular. What people there live by, the commonest first.
  ROWS = ['labourer', 'porter', 'weaver', 'spinner', 'cobbler', 'potter', 'hawker', 'cooper', 'guard', 'chandler', 'trader', 'faithful', 'smith', 'carpenter', 'baker'], // prettier-ignore
  GREAT = ['trader', 'reckoner', 'landlord', 'faithful', 'guard'];
const count = (l, f) => l.reduce((n, v) => n + !!f(v), 0),
  // people by age, in years
  ages = l => ({ heads: max(1, l.length), kids: count(l, a => a >= 2 && a < 13), babes: count(l, a => a < 2), old: +l.some(a => a > 58) }), // prettier-ignore
  // four walls, front to -z, as house() in base/homes.js draws them
  four = ({ w, d, h, seed }, r) => {
    const at = max(-0.5, min(0.5, seed - 0.5)) * w * 0.35,
      x = w / 2 - THICK,
      z = d / 2 - THICK;
    return {
      pts: [[-x, -z], [x, -z], [x, z], [-x, z]],
      high: h - 0.04,
      top: h + r - 0.42,
      door: { x: at + 0.0, z: -z, wide: 0.95 },
      windows: [at + 1.35, at - 1.5].filter(v => abs(v) < w / 2 - 0.5).map(v => ({ x: v, z: -z, wide: 0.42, tall: 0.42, sill: 1.05 })),
    }; // prettier-ignore
  };

export function indoors(g) {
  const { st, stage, cities, sands, vale, woods, farms, here, sound } = g,
    within = new Within(stage, { sound }),
    season = () => floor((((g.date() % YEAR) + YEAR) % YEAR) / (YEAR / 4)),
    dark = () => {
      const h = ((st.T % 1) + 1) % 1;
      return h > 0.6 || h < 0.06;
    },
    // what every home has in common today
    now = o => {
      const s = season(),
        lit = o.heads > 0 && (dark() || s === 3 || !o.sand);
      return { season: s, ...o, lit };
    },
    tell = (id, who) =>
      [id, who.season, who.heads, who.kids, who.trade, round(who.means * 6), +who.lit].join();
  const add = (l, o) => {
    if (!o.room.door || o.room.pts.length < 3) return;
    o.sig = tell(o.id, o.who);
    l.push(o);
  };

  // ---------------------------------------------------------------- the cities
  const cityFaith = c => (c.name === 'meridian' ? 'sun' : 'mother');
  within.from.push((x, z, r) => {
    const l = [];
    for (const c of cities) {
      if (!here(c) || hypot(c.at.x - x, c.at.z - z) > 270) continue;
      const X = x - c.at.x,
        Z = z - c.at.z,
        sand = c.name === 'meridian';
      for (const d of c.doors) {
        if (abs(Math.cos(d.a) * d.r - X) > r + 2 || abs(Math.sin(d.a) * d.r - Z) > r + 2) continue;
        const id = `${c.name}:${d.i}`,
          q = n => hash(d.i, n, 2021);
        // whoever keeps the families of a street knows them by name
        const S = c.street?.street,
          known = S?.houses.find(h => h.home === d.i),
          who = {
            seed: hash(d.i, c.name.length, 2022),
            sand,
            faith: q(1) < 0.55 ? cityFaith(c) : q(1) < 0.65 ? 'dead' : null,
            years: 32 * q(2) ** 1.6,
            short: 0,
            sign: sand ? 4 : 6,
          };
        if (known) {
          const own = S.owns(known).length;
          Object.assign(who, ages(known.folk.map(i => S.age(S.s.people[i]))), { trade: known.trade });
          who.means = min(1, { seat: 0.85, key: 0.5, tenant: 0.32, hand: 0.2 }[S.rank(known)] + 0.05 * own); // prettier-ignore
          who.short = known.coin < 4 ? 0.6 : 0;
        } else {
          const grand = d.in?.grand,
            n = 1 + floor(4.5 * q(3)),
            kids = min(n - 1, floor(4 * q(4)));
          Object.assign(who, {
            heads: n,
            kids,
            babes: +(n > 2 && n - kids > 1 && q(5) < 0.2),
            old: +(q(6) < 0.2),
          });
          who.trade = (grand ? GREAT : ROWS)[
            floor((grand ? GREAT : ROWS).length * q(7) ** (grand ? 1 : 1.3))
          ];
          who.means = grand ? 0.75 + 0.25 * q(8) : 0.1 + 0.55 * q(8);
        }
        if (d.in) {
          const room = rowRoom(d.in);
          add(l, { id, d: { ...d.in.d, y: d.in.d.y + 0.16 }, room, wall: room.mat, thick: 0.45, hollow: true, homes: c.homes, who: now(who) }); // prettier-ignore
        } else if (c.quarter) {
          const p = c.quarter.parts.find(p => d.i - 1000 >= p.shift && d.i - 1000 < p.shift + 100000),
            h = p?.fabric?.s.houses.find(h => h.id + 1000 + p.shift === d.i);
          if (!h || h.state !== 'stands') continue;
          if (!known) {
            who.means = h.means;
            if (h.means < 0.6 && GREAT.includes(who.trade) && who.trade !== 'guard') who.trade = 'labourer';
          }
          who.years = min(who.years, max(0.5, (p.fabric.s.year ?? 40) - h.since));
          const stone = h.mat === 'stone' || (h.reused && h.mat === 'daub'),
            y = c.at.y + 0.03 + (p.y ?? 0) + (h.kind === 'court' ? LIFT : 0);
          add(l, {
            id,
            d: { x: c.at.x + h.mid[0], y, z: c.at.z + h.mid[1], yaw: 0 },
            room: roomOf(h, p.fabric.near(h), THICK),
            wall: stone && h.reused ? OLD : WALL[h.mat],
            above: h.reused ? { mat: h.top || h.mat === 'wood' ? WOOD : DAUB, from: 0.8 + 0.7 * q(9) } : null, // old stones below, and what they could get above
            thick: THICK,
            homes: c.homes,
            who: now(who),
          });
        }
      }
    }
    return l;
  });

  // ---------------------------------------------------------------- the villages
  // How high the floor of a house is above y: over whatever ground it was built on.
  const ground = (to, w, d, y) => {
    let h = -9;
    for (const u of [-1, -0.5, 0, 0.5, 1])
      for (const v of [-1, 0, 1]) h = max(h, g.sample(...to((u * w) / 2, (v * d) / 2)) - y);
    return max(0.05, h + 0.04);
  };
  const cot = (l, homes, id, p, y, who) => {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      up = ground((u, v) => [p.x + u * c + v * s, p.z - u * s + v * c], p.w - 0.5, p.d - 0.5, y);
    if (up > 0.5) return; // built into the slope: nobody has dug it out yet
    const room = four(p, p.d * (0.52 + 0.12 * p.seed));
    room.high -= up;
    room.top -= up;
    room.door.high = 1.74 - up;
    add(l, { id, d: { x: p.x, y: y + up, z: p.z, yaw: p.yaw }, room, wall: DAUB, thick: THICK, proud: 0.14, hollow: true, homes, who: now(who) }); // prettier-ignore
  };
  within.from.push((x, z, r) => {
    const l = [];
    for (const land of [sands, vale, woods]) {
      if (!here(land) || !land.homes) continue;
      for (const h of land.homes.list) {
        const q = h.world.s.places[h.id];
        if (!q?.folk || hypot(h.x - x, h.z - z) > 60) continue;
        h.plots.slice(0, q.houses).forEach((p, i) => {
          if (hypot(h.x + p.x - x, h.z + p.z - z) > r + 6) return;
          const u = n => hash(round(h.x + p.x), n, 2023),
            who = { seed: p.seed, sand: land === sands, means: i ? 0.12 + 0.45 * u(1) : 0.7, years: 30 * u(2), faith: u(3) < 0.5 ? ['mother', 'beast', 'water'][floor(u(4) * 3)] : null, sign: colours(h.world, q.folk).sign }, // prettier-ignore
            V = g.village,
            place = V?.at?.(h.id);
          if (place) {
            // a family of Birchholt or Ashcote
            const { L, b } = V,
              house = L.rest.house?.[place] ?? {},
              home = Object.keys(house).find(k => house[k] % max(1, min(h.plots.length, q.houses)) === i);
            if (home && b.is(home)) {
              const l = b.members(home);
              Object.assign(who, ages(l.map(p => L.age(p))), { trade: b.get(home).trade });
              if (!l.length) who.heads = 0;
            } else who.heads = 0;
          } else {
            const all = h.world.at(h.id),
              mine = all.filter(p => (p.house ?? (p.partner ? min(p.id, p.partner) : p.parents[0] ? min(...p.parents) : p.id)) % max(1, min(h.plots.length, h.drawn ?? q.houses)) === i); // prettier-ignore
            Object.assign(who, ages(mine.map(p => h.world.age(p))), { trade: mine.find(p => p.job !== 'child')?.job ?? null }); // prettier-ignore
            if (!mine.length) who.heads = 0;
          }
          cot(l, land.homes, `${h.id}/${i}`, { ...p, x: h.x + p.x, z: h.z + p.z }, h.y, who);
        });
      }
    }
    return l;
  });

  // ---------------------------------------------------------------- the farms
  within.from.push((x, z, r) => {
    const l = [];
    if (!here(farms)) return l;
    for (const o of farms.near ?? []) {
      if (hypot(o.x - x, o.z - z) > 140) continue;
      const A = farms.life.s.at[o.id];
      for (const p of o.plots) {
        const h = p.hall ? { folk: [], built: 1, hall: true } : A.homes.find(h => h.i === p.i);
        if (!h || h.built < 1 || hypot(p.x - x, p.z - z) > r + 6) continue;
        const who = { seed: p.seed, trade: 'farmer', ...ages(h.folk.map(q => farms.life.age(q))), means: h.hall ? 0.9 : min(0.7, 0.18 + 0.14 * h.has.length), years: h.hall ? 40 : max(0.3, (farms.life.s.day - h.since) / YEAR), short: h.thin, faith: hash(round(p.x), 1, 2024) < 0.4 ? 'mother' : null }; // prettier-ignore
        if (h.hall) Object.assign(who, { heads: 3, kids: 0, trade: 'landlord' });
        cot(l, farms.homes, `${o.id}/${p.i}`, p, g.sample(p.x, p.z), who);
      }
    }
    return l;
  });
  return within;
}
