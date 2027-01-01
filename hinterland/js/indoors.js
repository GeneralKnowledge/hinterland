// Whose door it is, and what for a room lies behind it: every house in the game that can be gone into, told to base/within.js, which opens one at a time.
// Nothing is kept here. Who lives in a house comes from whoever keeps the people there: the streets (js/street/), the families of Birchholt and Ashcote
// (js/village.js), the farms (js/homesteads/life.js), and in the other villages base/world.js. base/household.js furnishes it from that.
import { Within, toWorld } from 'base/within.js';
import { hash } from 'base/random.js';
import { sexOf } from 'base/clothes.js';
import { lived } from 'base/dwelt.js';
import { count, folk, dweller } from './dweller.js';
import { colours, DAUB, STONE, WOOD } from 'base/homes.js';
import { YEAR } from 'base/world.js';
import { INNER } from 'base/cabins.js';
import { rooms as cabins } from 'base/shaped.js';
import { given as rooms, holds } from 'base/chambers.js';
import { LEAKS, OPEN } from 'base/ruin.js';
import { PIECES as OWN } from 'base/ownroom.js';
import { LIFT, UPSTAIRS } from './fabric.js';
import { roomOf, aloft, storey } from './raise.js';
import { palace } from './palace.js';
import { jobOf } from './thousand.js';
import { near } from './ancestors.js';
import { DESK } from './desks.js';

const { hypot, floor, max, min, abs, round } = Math,
  THICK = 0.3,
  WALL = { wood: WOOD, daub: DAUB, stone: STONE },
  // Most houses of a row are nobody's in particular. What people there live by, the commonest first.
  ROWS = ['labourer', 'spinner', 'hawker', 'labourer', 'cobbler', 'raker', 'weaver'],
  // what is done at home by those who do that in the city (thousand.js), and in a house where nobody sleeps
  WORK = { trader: ['trader', 'trader', 'reckoner', 'landlord'], maker: ['weaver', 'spinner', 'cobbler'], faithful: ['faithful'], guard: ['guard'], carrier: ['porter'], townsman: ROWS },
  MEANS = ['trader', 'maker', 'guard', 'faithful', 'townsman', 'carrier'],
  CRAFT = ['weaver', 'cobbler', 'potter', 'cooper', 'chandler', 'carpenter', 'smith', 'baker'],
  STORE = ['hawker', 'porter', 'woodcutter', 'innkeeper', 'miller', 'hawker'],
  ROOM = { bunk: 'dormitory', watch: 'dormitory', orphans: 'dormitory' }; // prettier-ignore
// A cabin of any shape with its rooms (base/shaped.js), as within.js wants it, and what those who live there made of each.
const as = R => ({ pts: R.pts, high: R.top - R.floor, top: R.top - R.floor + 1, windows: R.windows.map(w => ({ ...w, sill: w.low })), posts: R.posts.map(p => [...p, 0.14]), hearth: R.hearth && { x: R.hearth.x, z: R.hearth.z, yaw: R.hearth.yaw + Math.PI } }), // prettier-ignore
  given = (plan, h, who) => {
    const l = cabins(plan, h),
      [R] = l;
    if (l.length < 2) return { ...as(R), door: R.doors[0], floor0: R.floor };
    // the outline of all of it, and its rooms
    return {
      ...as(cabins({ ...plan, inner: [] }, h)[0]),
      door: R.doors[0],
      floor0: R.floor,
      parts: rooms(l, who, as),
    };
  };
const // for people nobody knows by name, n of them grown: mostly a couple and whoever else, or somebody alone
  some = (n, u) => (n > 1 ? (u < 0.12 ? 0 : u > 0.88 ? n : max(1, round(n / 2))) : +(u < 0.45)),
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

// The room, or rooms, of a cabin somebody has built: { room as household.js wants it, d: where its floor is }. What stands there keeps its place.
export function built(g, o, who) {
  const y = o.y ?? g.sample(o.x, o.z),
    c = Math.cos(o.yaw),
    s = Math.sin(o.yaw),
    has = o.has?.map(p => ({ x: p.x, z: p.z, yaw: p.yaw, w: OWN[p.kind].w, d: OWN[p.kind].d, bed: p.kind === 'bed' })),
    room = o.plan
      ? given(o.plan, (a, b) => g.sample(o.x + a * c + b * s, o.z - a * s + b * c) - y, who)
      : { pts: [[-2.5, -2], [2.5, -2], [2.5, 2], [-2.5, 2]], high: 2.2, top: 3.7, door: { x: 0, z: -2, wide: 1.24 }, windows: [{ x: 1.5, z: -2, wide: 0.5, sill: 0.85 }], taken: has ? [] : [{ x: -1.7, z: 1.15, w: 1, d: 1.9, bed: true }, { x: 1.8, z: 1.4, w: 1.1, d: 0.7 }] }; // prettier-ignore
  if (has) for (const R of room.parts ?? [room]) R.taken = has.filter(p => holds(R.pts, p.x, p.z));
  return { room, d: { x: o.x, y: y + (room.floor0 ?? 0.36), z: o.z, yaw: o.yaw } };
}

export function indoors(g) {
  const { st, stage, cities, sands, vale, woods, farms, edge, here, sound } = g,
    within = new Within(stage, { sound }),
    season = () => floor((((g.date() % YEAR) + YEAR) % YEAR) / (YEAR / 4)),
    // what every home has in common today
    now = o => {
      const s = season(),
        lit = o.heads > 0;
      return { season: s, ...o, lit };
    },
    // what those who draw have hung up there (artists.js)
    drawn = (id, who, f, grand) => {
      const w = g.artists?.wall(
        id,
        () => {
          const o = f();
          return { ...o, at: { means: who.means, trade: who.trade, ...o.at } };
        },
        grand,
        who,
      );
      return w?.shown.length
        ? Object.assign(who, {
            shown: w.shown,
            pictures: w.pictures,
            scraps: w.scraps,
            grand: w.grand,
            drawn: w.sign,
          })
        : who;
    },
    tell = (id, who) =>
      [
        id,
        who.season,
        who.heads,
        who.women,
        who.kids,
        who.babes,
        who.trade,
        round(who.means * 6),
        +who.lit,
        who.drawn,
      ].join();
  const add = (l, o) => {
    if (!o.room.door || o.room.pts.length < 3) return;
    // The same house in another world is another home, and no two villages have the same one.
    o.who.seed = hash([...o.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1e9, floor(o.who.seed * 1e6)), floor(st.seed ?? 1), 2056); // prettier-ignore
    o.sig = tell(o.id, o.who);
    l.push(o);
  };

  // ---------------------------------------------------------------- the cities
  // How much is made of it, in this court's own colours: by whoever rules, and what they think of themselves (base/fashion.js).
  const state = c => {
    const court = c.trade?.court(c.side),
      R = court?.ruler;
    if (!R) return { pomp: 0.5 };
    const W = court.fashion.set(R);
    return { pomp: 0.5 + 0.5 * (court.fashion.s.pomp ?? 0.3), dyes: [...near([W.colour, W.hue]), 0, 13].filter((d, i, l) => l.indexOf(d) === i), brought: court.ways.seat }; // prettier-ignore
  };
  const castles = {},
    cityFaith = c => (c.name === 'meridian' ? 'sun' : 'mother');
  within.from.push((x, z, r) => {
    const l = [];
    for (const c of cities) {
      if (!here(c) || hypot(c.at.x - x, c.at.z - z) > c.site.most + 10) continue;
      const X = x - c.at.x,
        Z = z - c.at.z,
        sand = c.name === 'meridian';
      // the seat of the throne, whose rooms follow its walls (palace.js)
      const p = c.site.place('seat');
      if (p && hypot(p.x - X, p.z - Z) < max(p.wide, p.deep) + r) {
        const q = n => hash(floor(p.x), n, 2021);
        const seat = (castles[c.name] ??= palace(p, !!c.kind.sand));
        // over whatever ground came to lie highest in it
        seat.floor ??= max(
          0.05,
          ...seat.room.parts.flatMap(o =>
            o.pts.map(
              v =>
                g.sample(...toWorld({ x: c.at.x + p.x, z: c.at.z + p.z, yaw: p.yaw }, ...v)) -
                c.at.y -
                p.y +
                0.04,
            ),
          ),
        );
        add(l, { id: `${c.name}:throne`, d: { x: c.at.x + p.x, y: c.at.y + p.y + seat.floor, z: c.at.z + p.z, yaw: p.yaw }, room: seat.room, thick: seat.thick, hollow: seat.hollow, wall: STONE, proud: 0.75, homes: c.homes, who: drawn(`${c.name}:throne`, now({ ...state(c), seed: q(1), sand, faith: cityFaith(c), years: 60, short: 0, sign: sand ? 4 : 6, trade: 'landlord', means: 1, heads: 5, kids: 2, babes: 0, women: 1, old: 0 }), () => ({ kin: [], at: { x: c.at.x, z: c.at.z, place: c.name, city: true } }), () => g.artists.reigning(c)) }); // prettier-ignore
      }
      for (const d of c.doors) {
        if (abs(d.x - X) > r + 2 || abs(d.z - Z) > r + 2) continue;
        let room0; // what the whole of it is for, if it is no home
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
          Object.assign(
            who,
            folk(
              known.folk.map(i => S.s.people[i]),
              p => S.age(p),
            ),
            { trade: known.trade },
          );
          who.means = min(1, { seat: 0.85, key: 0.5, tenant: 0.32, hand: 0.2 }[S.rank(known)] + 0.05 * own); // prettier-ignore
          who.pomp = max(0, 2 * (who.means - 0.75));
          who.short = known.coin < 4 ? 0.6 : 0;
          drawn(id, who, () => ({ kin: g.artists.street(c, known), at: { x: c.at.x, z: c.at.z, place: c.name, city: true } }), who.pomp > 0.15 && (o => g.artists.wealthy(o.kin, { home: id, means: who.means, sand }))); // prettier-ignore
        } else {
          // who really sleeps there, and what they do (lodgings.js); or what is made there, and then nobody does
          const { use, shops, offices } = c.lodging,
            desk = DESK[offices.get(d.i)],
            home = use.get(d.i),
            l = (home?.folk ?? []).filter(i => !(i in c.dead)),
            grown = l.filter(i => jobOf(i) !== 'child'),
            likely = grown.map(jobOf).sort((a, b) => MEANS.indexOf(a) - MEANS.indexOf(b))[0];
          Object.assign(who, {
            heads: l.length,
            kids: l.length - grown.length,
            babes: +(home?.kind === 'family' && l.length > grown.length && grown.length > 1 && q(5) < 0.2),
            old: +(q(6) < 0.2),
            women: count(grown, i => sexOf({ name: c.thousand.nameOf(i) }) === 1),
          });
          who.heads += who.babes; // nobody counts them before they can walk
          if (home?.kind === 'shared') who.shared = home.homes;
          room0 = desk ?? (home ? ROOM[home.kind] : 'workshop');
          const does = home ? (WORK[likely] ?? ROWS) : shops.has(d.i) ? CRAFT : STORE;
          who.trade = desk || room0 === 'dormitory' ? null : does[floor(does.length * q(7))];
        }
        const Q = c.quarter,
          up = d.i >= UPSTAIRS,
          h = Q.house(up ? d.i - UPSTAIRS : d.i);
        if (!h || h.state !== 'stands') continue;
        if (!known) {
          who.means = up ? h.means * 0.5 : h.means;
        }
        who.years = min(who.years, max(0.5, (Q.fabric.s.year ?? 40) - h.since));
        if (known) lived(who, S.past(d.i));
        // of those whom nobody knows by name there hangs what anybody may buy
        else {
          who.pomp = max(0, 2 * (who.means - 0.75));
          drawn(id, who, () => ({ kin: [], at: { x: c.at.x, z: c.at.z, place: c.name, city: true } }), who.pomp > 0.15 && (() => g.artists.wealthy([], { home: id, means: who.means, sand }))); // prettier-ignore
        }
        // what stands about because it is done at court, or in the whole city by now (base/manners.js)
        const far = c.trade?.court(c.side)?.ways.rooms(who.means, w => hash(d.i, [...w].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7), 2057)); // prettier-ignore
        if (far?.length) who.brought = far;
        const top = up ? aloft(h, Q.fabric.top(h)) : null,
          own = top?.house ?? h,
          y = Q.level(h),
          // over whatever ground it was built on, as in the villages
          loft = h.kind === 'loft' ? storey(h) : 0, // they live over the shop
          dug = up || loft || h.kind === 'court' ? 0 : ground((u, v) => [c.at.x + h.mid[0] + u, c.at.z + h.mid[1] + v], 0, 0, c.at.y + y, h.out.map(p => [0, 1].map(k => (p[k] - h.mid[k]) * 0.85))); // prettier-ignore
        if (dug > 0.6) continue; // built into the hill: nobody has dug it out yet
        const room = up ? roomOf(own, own.out.map(() => ({ free: 9, other: null, high: 0 })), THICK) : roomOf(h, Q.fabric.near(h), THICK, loft ? 1 : 0), // prettier-ignore
          stone = own.mat === 'stone' || (own.reused && own.mat === 'daub');
        if (room0) room.use = room0;
        if (!up && dug > 0.05) {
          room.high -= dug;
          if (room.door) room.door.high = 1.95 - dug;
        }
        add(l, {
          id,
          d: { x: c.at.x + own.mid[0], y: c.at.y + 0.03 + y + (top?.y ?? dug + loft) + (h.kind === 'court' ? LIFT : 0), z: c.at.z + own.mid[1], yaw: 0 }, // prettier-ignore
          room,
          wall: stone ? STONE : WALL[own.mat],
          above: own.reused
            ? { mat: own.top || own.mat === 'wood' ? WOOD : DAUB, from: 0.8 + 0.7 * q(9) }
            : null, // old stones below, and what they could get above
          thick: THICK,
          homes: c.homes,
          who: now(who),
        });
      }
    }
    return l;
  });

  // ---------------------------------------------------------------- the villages
  // How high the floor of a house is above y: over whatever ground it was built on.
  const ground = (to, w, d, y, corners) => {
    let h = -9;
    for (const p of corners ?? []) for (const u of [0, 0.5, 1]) h = max(h, g.sample(...to(p[0] * u, p[1] * u)) - y); // prettier-ignore
    if (corners) return max(0, h + 0.03);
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
          const who = dweller(g, h, i, land === sands),
            { people } = who;
          delete who.people;
          if (people?.length)
            drawn(`${h.id}/${i}`, who, () => {
              const kin = g.artists.village(h.world, people);
              for (const p of kin) g.artists.homes.set(p.key, `${h.id}/${i}`);
              return { kin, at: { x: h.x, z: h.z, place: q.name ?? h.world.set?.places?.[h.id]?.name }, all: g.artists.village(h.world, h.world.at(h.id)) }; // prettier-ignore
            });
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
        const who = { seed: p.seed, trade: 'farmer', ...folk(h.folk, q => farms.life.age(q)), means: h.hall ? 0.9 : min(0.7, 0.18 + 0.14 * h.has.length), years: h.hall ? 40 : max(0.3, (farms.life.s.day - h.since) / YEAR), short: h.thin, faith: hash(round(p.x), 1, 2024) < 0.4 ? 'mother' : null }; // prettier-ignore
        if (!h.hall) lived(who, farms.life.past(o, p.i));
        if (h.hall) Object.assign(who, { heads: 3, kids: 0, women: some(3, p.seed), trade: 'landlord' });
        if (h.hall) drawn(`${o.id}/${p.i}`, who, () => ({ kin: [], at: { x: o.x, z: o.z, place: A.name } }));
        else
          drawn(`${o.id}/${p.i}`, who, () => ({
            kin: g.artists.farm(h),
            at: { x: o.x, z: o.z, place: A.name },
          }));
        cot(l, farms.homes, `${o.id}/${p.i}`, p, g.sample(p.x, p.z), who);
      }
    }
    return l;
  });
  // ---------------------------------------------------------------- the woods and the lakes: whoever lives alone, and cabins somebody built
  const trade = { fish: 'fisher', hunt: 'hunter', heal: 'healer', wheel: 'mill', crag: 'hunter' };
  within.from.push((x, z, r) => {
    const l = [];
    if (here(edge))
      for (const e of edge.lone.values()) {
        const { o } = e,
          I = INNER[o.kind]?.(o.k);
        if (!I || hypot(o.x - x, o.z - z) > r + 6) continue;
        const u = n => hash(o.k, n, 2025),
          t = I.thick + 0.06,
          [X, Z] = [I.L / 2 - t, I.D / 2 - t],
          who = { seed: u(1), trade: trade[o.kind], heads: 0, women: 0, means: 0.15 + 0.35 * u(3), years: 2 + 30 * u(4), faith: u(6) < 0.6 ? { fish: 'water', hunt: 'beast', heal: 'mother', wheel: 'water' }[o.kind] : null }; // prettier-ignore
        const mine = [0, 1].slice(0, edge.loners.pair(e) ? 2 : 1).map(i => edge.loners.who(e, i, g.date())).filter(Boolean); // prettier-ignore
        if (mine.length)
          Object.assign(
            who,
            folk(mine, p => g.date() / YEAR - p.born),
          );
        if (o.kind !== 'heal') drawn(`lone ${o.id}`, who, () => ({ kin: mine.map(p => g.artists.alone(edge.loners.world, p)), at: { x: o.x, z: o.z } })); // prettier-ignore
        if (e.lodge) {
          const by = now({ ...who, means: 0.4 + 0.2 * u(3) }),
            room = given(e.lodge, (a, b) => g.sample(...e.to(a, b)) - o.y, by);
          add(l, { id: `lone ${o.id}`, d: { x: o.x, y: o.y + room.floor0, z: o.z, yaw: o.yaw }, room, open: true, homes: edge.homes, who: by }); // prettier-ignore
          continue;
        }
        // in a mill the wheel's own gear is behind a wall on the side of the water, and some of the water with it
        const wet = o.kind === 'wheel' ? 1.15 : 0,
          x0 = -X + (o.up < 0 ? wet : 0),
          x1 = X - (o.up < 0 ? 0 : wet),
          panes = [{ x: I.pane, z: -Z, wide: 0.42, tall: 0.42, sill: 1 }].filter(v => v.x < x1 - 0.3),
          room = { pts: [[x0, -Z], [x1, -Z], [x1, Z], [x0, Z]], high: I.high - I.floor - 0.05, top: I.top - I.floor - 0.25, door: { x: I.door, z: -Z, wide: 0.88, high: 1.72 }, windows: panes }; // prettier-ignore
        add(l, { id: `lone ${o.id}`, d: { x: o.x, y: o.y + I.floor, z: o.z, yaw: o.yaw }, room, wall: { heal: DAUB, crag: STONE }[o.kind] ?? WOOD, thick: t, proud: 0.2, hollow: true, homes: edge.homes, who: now(who) }); // prettier-ignore
      }
    // What the traveller builds stays as empty as they leave it, and what they have set down there stands where they set it (ownroom.js). Whoever moves in
    // brings their own things, and puts them round what is there.
    const { works } = g.roads;
    for (const o of g.ledger.made(x, z, r + 8)) {
      const has = o.has?.length ? o.has : null,
        lives = o.lives?.length > 0;
      if (o.done < 1 || (o.worn ?? 0) > (has ? OPEN : LEAKS) || !(lives || has) || (o.kind !== 'cabin' && !o.plan)) continue; // prettier-ignore
      const u = n => hash(round(o.x), n + round(o.z), 2026),
        who = { seed: u(1), trade: ['hunter', 'woodcutter', 'farmer', 'shepherd'][floor(4 * u(2))], heads: o.lives?.length ?? 0, women: count(o.lives ?? [], name => sexOf({ name }) === 1), means: 0.12 + 0.3 * u(3), years: max(0.1, (g.date() - o.day) / YEAR), faith: u(4) < 0.4 ? 'mother' : null }; // prettier-ignore
      const { room, d } = built(g, o, who),
        h = { id: `work ${o.id}`, d, room, open: true, homes: works.homes, who: now(who) };
      if (has) Object.defineProperty(h, 'plan', { get: () => g.ownroom.plan(o, room, h.who, lives) });
      add(l, h);
      if (has) h.sig += g.ownroom.sig(o);
    }
    return l;
  });
  return within;
}
